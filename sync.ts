import type { Alert, AutomationData, Session, SyncRun } from "../src/lib/types";
import { listSourceMappings } from "./analytics";
import { checkAllInfrastructure } from "./infrastructure";
import { syncAdsenseMapping } from "./integrations/adsense";
import { syncGa4Mapping } from "./integrations/ga4";
import { getGoogleAccessToken, MissingGoogleCredentialsError } from "./integrations/google-auth";
import { auditedWrite, listIntegrations } from "./repository";

type TriggerType = "cron" | "manual" | "test";

interface IntegrationRow {
  id: string;
  provider: string;
  status: string;
}

interface ExpenseSpikeRow {
  productId: string;
  productCode: string;
  currency: string;
  currentMinor: number;
  previousMinor: number;
}

function nextScheduledAt(now = new Date()): string {
  const next = new Date(now);
  next.setUTCDate(next.getUTCDate() + 1);
  next.setUTCHours(6, 15, 0, 0);
  return next.toISOString();
}

async function upsertOpenAlert(
  env: Env,
  input: {
    type: Alert["alertType"];
    severity: Alert["severity"];
    key: string;
    entityType: string;
    entityId: string;
    title: string;
    message: string;
  },
): Promise<void> {
  const existing = await env.DB.prepare(
    "SELECT id FROM alerts WHERE dedupe_key = ? AND status <> 'resolved'",
  )
    .bind(input.key)
    .first<{ id: string }>();
  if (existing) {
    await env.DB.prepare(
      `UPDATE alerts SET severity = ?, title = ?, message = ?, updated_at = datetime('now')
       WHERE id = ?`,
    )
      .bind(input.severity, input.title, input.message, existing.id)
      .run();
    return;
  }
  await env.DB.prepare(
    `INSERT INTO alerts
      (id, alert_type, severity, status, dedupe_key, entity_type, entity_id, title, message)
     VALUES (?, ?, ?, 'open', ?, ?, ?, ?, ?)`,
  )
    .bind(
      crypto.randomUUID(),
      input.type,
      input.severity,
      input.key,
      input.entityType,
      input.entityId,
      input.title,
      input.message,
    )
    .run();
}

async function resolveAlert(env: Env, key: string): Promise<void> {
  await env.DB.prepare(
    `UPDATE alerts SET status = 'resolved', resolved_at = datetime('now'), updated_at = datetime('now')
     WHERE dedupe_key = ? AND status <> 'resolved'`,
  )
    .bind(key)
    .run();
}

async function finishRun(
  env: Env,
  runId: string,
  status: SyncRun["status"],
  records: number,
  errorMessage: string | null,
): Promise<void> {
  await env.DB.prepare(
    `UPDATE sync_runs SET status = ?, records_processed = ?, error_message = ?,
       completed_at = datetime('now'), next_scheduled_at = ? WHERE id = ?`,
  )
    .bind(status, records, errorMessage, nextScheduledAt(), runId)
    .run();
}

export async function runIntegrationSync(
  env: Env,
  integrationId: string,
  triggerType: TriggerType,
): Promise<SyncRun> {
  const integration = await env.DB.prepare(
    "SELECT id, provider, status FROM integrations WHERE id = ?",
  )
    .bind(integrationId)
    .first<IntegrationRow>();
  if (!integration) throw new Error("La integración no existe.");
  const runId = crypto.randomUUID();
  const startedAt = new Date().toISOString();
  await env.DB.prepare(
    `INSERT INTO sync_runs
      (id, integration_id, provider, trigger_type, status, started_at, next_scheduled_at)
     VALUES (?, ?, ?, ?, 'running', ?, ?)`,
  )
    .bind(runId, integration.id, integration.provider, triggerType, startedAt, nextScheduledAt())
    .run();
  await env.DB.prepare("DELETE FROM sync_locks WHERE expires_at < datetime('now')").run();
  try {
    const expiresAt = new Date(Date.now() + 10 * 60_000).toISOString();
    await env.DB.prepare(
      "INSERT INTO sync_locks (integration_id, run_id, acquired_at, expires_at) VALUES (?, ?, ?, ?)",
    )
      .bind(integration.id, runId, startedAt, expiresAt)
      .run();
  } catch {
    await finishRun(env, runId, "skipped", 0, "Otra sincronización del proveedor está en curso.");
    return getSyncRun(env, runId);
  }

  let records = 0;
  try {
    if (integration.provider === "admob") {
      await finishRun(env, runId, "skipped", 0, "AdMob está reservado para una fase futura.");
      return getSyncRun(env, runId);
    }
    const mappingParams = new URLSearchParams({ integration: integration.id });
    const mappings = (await listSourceMappings(env, mappingParams)).filter((item) => item.active);
    if (mappings.length === 0) {
      await finishRun(env, runId, "skipped", 0, "No hay ámbitos activos configurados.");
      return getSyncRun(env, runId);
    }
    const accessToken = await getGoogleAccessToken(env);
    const lookback = Math.min(Math.max(Number(env.SYNC_LOOKBACK_DAYS) || 7, 1), 30);
    const toDate = new Date();
    toDate.setUTCDate(toDate.getUTCDate() - 1);
    const fromDate = new Date(toDate);
    fromDate.setUTCDate(fromDate.getUTCDate() - lookback + 1);
    const from = fromDate.toISOString().slice(0, 10);
    const to = toDate.toISOString().slice(0, 10);
    for (const mapping of mappings) {
      if (integration.provider === "ga4") {
        records += await syncGa4Mapping(env, accessToken, mapping, from, to);
      } else if (integration.provider === "adsense") {
        records += await syncAdsenseMapping(env, accessToken, mapping, from, to);
      }
      await env.DB.prepare(
        "UPDATE source_mappings SET verified_at = datetime('now'), updated_at = datetime('now') WHERE id = ?",
      )
        .bind(mapping.id)
        .run();
    }
    await env.DB.prepare(
      `UPDATE integrations SET status = 'connected', last_success_at = datetime('now'),
       last_error = NULL, updated_at = datetime('now') WHERE id = ?`,
    )
      .bind(integration.id)
      .run();
    await resolveAlert(env, `sync-error:${integration.id}`);
    await finishRun(env, runId, "success", records, null);
  } catch (error) {
    if (error instanceof MissingGoogleCredentialsError) {
      await env.DB.prepare(
        `UPDATE integrations SET status = 'disconnected', last_error = NULL,
         updated_at = datetime('now') WHERE id = ?`,
      )
        .bind(integration.id)
        .run();
      await finishRun(env, runId, "skipped", records, error.message);
    } else {
      const message = error instanceof Error ? error.message.slice(0, 1000) : "Error desconocido";
      await env.DB.prepare(
        `UPDATE integrations SET status = 'error', last_error = ?,
         updated_at = datetime('now') WHERE id = ?`,
      )
        .bind(message, integration.id)
        .run();
      await upsertOpenAlert(env, {
        type: "sync_error",
        severity: "critical",
        key: `sync-error:${integration.id}`,
        entityType: "integration",
        entityId: integration.id,
        title: `Error de sincronización: ${integration.provider}`,
        message,
      });
      await finishRun(env, runId, "error", records, message);
    }
  } finally {
    await env.DB.prepare("DELETE FROM sync_locks WHERE integration_id = ? AND run_id = ?")
      .bind(integration.id, runId)
      .run();
  }
  return getSyncRun(env, runId);
}

async function getSyncRun(env: Env, id: string): Promise<SyncRun> {
  const run = await env.DB.prepare(
    `SELECT id, integration_id AS integrationId, provider, trigger_type AS triggerType,
      status, started_at AS startedAt, completed_at AS completedAt,
      records_processed AS recordsProcessed, error_message AS errorMessage,
      next_scheduled_at AS nextScheduledAt FROM sync_runs WHERE id = ?`,
  )
    .bind(id)
    .first<SyncRun>();
  if (!run) throw new Error("No se pudo recuperar la ejecución de sincronización.");
  return run;
}

async function evaluateStaleSources(env: Env): Promise<void> {
  await env.DB.prepare(
    `UPDATE alerts SET status = 'resolved', resolved_at = datetime('now'), updated_at = datetime('now')
     WHERE alert_type = 'stale_source' AND status <> 'resolved'`,
  ).run();
  const stale = await env.DB.prepare(
    `SELECT id, provider FROM integrations
     WHERE status = 'connected' AND (last_success_at IS NULL OR last_success_at < datetime('now', '-2 days'))`,
  ).all<{ id: string; provider: string }>();
  for (const item of stale.results) {
    await upsertOpenAlert(env, {
      type: "stale_source",
      severity: "warning",
      key: `stale-source:${item.id}`,
      entityType: "integration",
      entityId: item.id,
      title: `Fuente desactualizada: ${item.provider}`,
      message: "La fuente no registra una sincronización correcta en las últimas 48 horas.",
    });
  }
}

async function evaluateExpenseSpikes(env: Env): Promise<void> {
  await env.DB.prepare(
    `UPDATE alerts SET status = 'resolved', resolved_at = datetime('now'), updated_at = datetime('now')
     WHERE alert_type = 'expense_spike' AND status <> 'resolved'`,
  ).run();
  const spikes = await env.DB.prepare(
    `WITH current_period AS (
       SELECT product_id AS productId, currency, SUM(amount_minor) AS amount
       FROM ledger_entries
       WHERE archived_at IS NULL AND kind = 'expense' AND stage IN ('confirmed', 'paid')
         AND product_id IS NOT NULL AND entry_date >= date('now', '-29 days')
       GROUP BY product_id, currency
     ), previous_period AS (
       SELECT product_id AS productId, currency, SUM(amount_minor) AS amount
       FROM ledger_entries
       WHERE archived_at IS NULL AND kind = 'expense' AND stage IN ('confirmed', 'paid')
         AND product_id IS NOT NULL
         AND entry_date BETWEEN date('now', '-59 days') AND date('now', '-30 days')
       GROUP BY product_id, currency
     )
     SELECT c.productId, p.code AS productCode, c.currency,
       c.amount AS currentMinor, COALESCE(pr.amount, 0) AS previousMinor
     FROM current_period c JOIN products p ON p.id = c.productId
     LEFT JOIN previous_period pr ON pr.productId = c.productId AND pr.currency = c.currency
     WHERE c.amount >= 1000 AND c.amount > COALESCE(pr.amount, 0) * 1.5`,
  ).all<ExpenseSpikeRow>();
  for (const spike of spikes.results) {
    await upsertOpenAlert(env, {
      type: "expense_spike",
      severity: "warning",
      key: `expense-spike:${spike.productId}:${spike.currency}`,
      entityType: "product",
      entityId: spike.productId,
      title: `Aumento de gastos en ${spike.productCode}`,
      message: `Los gastos de los últimos 30 días (${spike.currentMinor} ${spike.currency} en unidades menores) superan en más de 50% el período anterior (${spike.previousMinor}).`,
    });
  }
}

export async function runScheduledOperations(env: Env): Promise<void> {
  const connected = await env.DB.prepare(
    "SELECT id FROM integrations WHERE status = 'connected'",
  ).all<{ id: string }>();
  for (const integration of connected.results) {
    await runIntegrationSync(env, integration.id, "cron");
  }
  await checkAllInfrastructure(env);
  await evaluateStaleSources(env);
  await evaluateExpenseSpikes(env);
}

export async function getAutomationData(env: Env): Promise<AutomationData> {
  const [integrations, runs, alerts] = await Promise.all([
    listIntegrations(env),
    env.DB.prepare(
      `SELECT id, integration_id AS integrationId, provider, trigger_type AS triggerType,
        status, started_at AS startedAt, completed_at AS completedAt,
        records_processed AS recordsProcessed, error_message AS errorMessage,
        next_scheduled_at AS nextScheduledAt
       FROM sync_runs ORDER BY started_at DESC LIMIT 100`,
    ).all<SyncRun>(),
    env.DB.prepare(
      `SELECT id, alert_type AS alertType, severity, status, dedupe_key AS dedupeKey,
        entity_type AS entityType, entity_id AS entityId, title, message,
        created_at AS createdAt, updated_at AS updatedAt, resolved_at AS resolvedAt
       FROM alerts ORDER BY status = 'resolved', created_at DESC LIMIT 200`,
    ).all<Alert>(),
  ]);
  return { integrations, runs: runs.results, alerts: alerts.results };
}

export async function updateAlertStatus(
  env: Env,
  session: Session,
  id: string,
  status: "read" | "resolved",
): Promise<void> {
  const exists = await env.DB.prepare("SELECT id FROM alerts WHERE id = ?").bind(id).first();
  if (!exists) throw new Error("La alerta no existe.");
  await auditedWrite(
    env,
    env.DB.prepare(
      `UPDATE alerts SET status = ?, updated_at = datetime('now'),
        resolved_at = CASE WHEN ? = 'resolved' THEN datetime('now') ELSE resolved_at END
       WHERE id = ?`,
    ).bind(status, status, id),
    session,
    "update_status",
    "alert",
    id,
    { status },
  );
}
