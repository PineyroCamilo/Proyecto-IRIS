import type { HealthCheck, InfrastructureAsset, Session } from "../src/lib/types";
import { ApiError } from "./http";
import { auditedWrite } from "./repository";
import { isSafeExternalUrl } from "./urls";
import type { InfrastructureCreateInput, InfrastructureUpdateInput } from "./validation";

interface InfrastructureRow extends Omit<InfrastructureAsset, "latestCheck"> {
  checkedAt: string | null;
  healthStatus: HealthCheck["status"] | null;
  httpStatus: number | null;
  latencyMs: number | null;
  healthError: string | null;
}

const infrastructureSelect = `SELECT ia.id, ia.product_id AS productId,
  p.code AS productCode, p.name AS productName, ia.brand_id AS brandId,
  b.name AS brandName, ia.asset_type AS assetType, ia.name, ia.url, ia.environment,
  ia.recurring_cost_minor AS recurringCostMinor, ia.currency,
  ia.renewal_date AS renewalDate, ia.notes, ia.archived_at AS archivedAt,
  hc.checked_at AS checkedAt, hc.status AS healthStatus, hc.http_status AS httpStatus,
  hc.latency_ms AS latencyMs, hc.error_message AS healthError
FROM infrastructure_assets ia
LEFT JOIN products p ON p.id = ia.product_id
LEFT JOIN brands b ON b.id = ia.brand_id
LEFT JOIN health_checks hc ON hc.id = (
  SELECT h.id FROM health_checks h
  WHERE h.infrastructure_asset_id = ia.id
  ORDER BY h.checked_at DESC LIMIT 1
)`;

function mapInfrastructure(row: InfrastructureRow): InfrastructureAsset {
  return {
    id: row.id,
    productId: row.productId,
    productCode: row.productCode,
    productName: row.productName,
    brandId: row.brandId,
    brandName: row.brandName,
    assetType: row.assetType,
    name: row.name,
    url: row.url,
    environment: row.environment,
    recurringCostMinor: row.recurringCostMinor,
    currency: row.currency,
    renewalDate: row.renewalDate,
    notes: row.notes,
    latestCheck:
      row.checkedAt && row.healthStatus
        ? {
            checkedAt: row.checkedAt,
            status: row.healthStatus,
            httpStatus: row.httpStatus,
            latencyMs: row.latencyMs,
            errorMessage: row.healthError,
          }
        : null,
    archivedAt: row.archivedAt,
  };
}

export async function listInfrastructure(env: Env): Promise<InfrastructureAsset[]> {
  const result = await env.DB.prepare(
    `${infrastructureSelect} WHERE ia.archived_at IS NULL ORDER BY ia.environment, ia.asset_type, ia.name`,
  ).all<InfrastructureRow>();
  return result.results.map(mapInfrastructure);
}

async function getInfrastructure(env: Env, id: string): Promise<InfrastructureAsset> {
  const row = await env.DB.prepare(`${infrastructureSelect} WHERE ia.id = ?`)
    .bind(id)
    .first<InfrastructureRow>();
  if (!row) throw new ApiError(404, "not_found", "El activo de infraestructura no existe.");
  return mapInfrastructure(row);
}

async function validateReferences(
  env: Env,
  input: InfrastructureCreateInput | InfrastructureUpdateInput,
) {
  if (input.productId) {
    const exists = await env.DB.prepare(
      "SELECT id FROM products WHERE id = ? AND archived_at IS NULL",
    )
      .bind(input.productId)
      .first();
    if (!exists) throw new ApiError(404, "not_found", "El producto no existe.");
  }
  if (input.brandId) {
    const exists = await env.DB.prepare(
      "SELECT id FROM brands WHERE id = ? AND archived_at IS NULL",
    )
      .bind(input.brandId)
      .first();
    if (!exists) throw new ApiError(404, "not_found", "La marca no existe.");
  }
}

export async function createInfrastructure(
  env: Env,
  session: Session,
  input: InfrastructureCreateInput,
): Promise<InfrastructureAsset> {
  await validateReferences(env, input);
  const id = crypto.randomUUID();
  const statement = env.DB.prepare(
    `INSERT INTO infrastructure_assets
      (id, product_id, brand_id, asset_type, name, url, environment,
       recurring_cost_minor, currency, renewal_date, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    input.productId,
    input.brandId,
    input.assetType,
    input.name,
    input.url,
    input.environment,
    input.recurringCostMinor,
    input.currency,
    input.renewalDate,
    input.notes,
  );
  await auditedWrite(env, statement, session, "create", "infrastructure_asset", id, input);
  return getInfrastructure(env, id);
}

export async function updateInfrastructure(
  env: Env,
  session: Session,
  id: string,
  input: InfrastructureUpdateInput,
): Promise<InfrastructureAsset> {
  await getInfrastructure(env, id);
  await validateReferences(env, input);
  const fields: string[] = [];
  const values: unknown[] = [];
  const mapping: Record<keyof InfrastructureUpdateInput, string> = {
    productId: "product_id",
    brandId: "brand_id",
    assetType: "asset_type",
    name: "name",
    url: "url",
    environment: "environment",
    recurringCostMinor: "recurring_cost_minor",
    currency: "currency",
    renewalDate: "renewal_date",
    notes: "notes",
  };
  for (const key of Object.keys(input) as (keyof InfrastructureUpdateInput)[]) {
    fields.push(`${mapping[key]} = ?`);
    values.push(input[key]);
  }
  fields.push("updated_at = datetime('now')");
  await auditedWrite(
    env,
    env.DB.prepare(`UPDATE infrastructure_assets SET ${fields.join(", ")} WHERE id = ?`).bind(
      ...values,
      id,
    ),
    session,
    "update",
    "infrastructure_asset",
    id,
    input,
  );
  return getInfrastructure(env, id);
}

export async function archiveInfrastructure(env: Env, session: Session, id: string): Promise<void> {
  await getInfrastructure(env, id);
  await auditedWrite(
    env,
    env.DB.prepare(
      "UPDATE infrastructure_assets SET archived_at = datetime('now'), updated_at = datetime('now') WHERE id = ?",
    ).bind(id),
    session,
    "archive",
    "infrastructure_asset",
    id,
    {},
  );
}

async function setAvailabilityAlert(
  env: Env,
  asset: InfrastructureAsset,
  status: HealthCheck["status"],
): Promise<void> {
  const key = `product-down:${asset.id}`;
  if (status === "up") {
    await env.DB.prepare(
      `UPDATE alerts SET status = 'resolved', resolved_at = datetime('now'), updated_at = datetime('now')
       WHERE dedupe_key = ? AND status <> 'resolved'`,
    )
      .bind(key)
      .run();
    return;
  }
  if (status !== "down") return;
  const existing = await env.DB.prepare(
    "SELECT id FROM alerts WHERE dedupe_key = ? AND status <> 'resolved'",
  )
    .bind(key)
    .first<{ id: string }>();
  if (existing) {
    await env.DB.prepare("UPDATE alerts SET updated_at = datetime('now'), message = ? WHERE id = ?")
      .bind(`La comprobación HTTPS de ${asset.name} falló.`, existing.id)
      .run();
  } else {
    await env.DB.prepare(
      `INSERT INTO alerts
        (id, alert_type, severity, status, dedupe_key, entity_type, entity_id, title, message)
       VALUES (?, 'product_down', 'critical', 'open', ?, 'infrastructure_asset', ?, ?, ?)`,
    )
      .bind(
        crypto.randomUUID(),
        key,
        asset.id,
        `${asset.name} no está disponible`,
        `La comprobación HTTPS de ${asset.name} falló.`,
      )
      .run();
  }
}

export async function checkInfrastructureAsset(env: Env, id: string): Promise<HealthCheck> {
  const asset = await getInfrastructure(env, id);
  if (!asset.url || !isSafeExternalUrl(asset.url)) {
    throw new ApiError(422, "unsafe_url", "El activo no tiene una URL HTTPS pública verificable.");
  }
  const started = performance.now();
  let status: HealthCheck["status"] = "unknown";
  let httpStatus: number | null = null;
  let errorMessage: string | null = null;
  try {
    const timeout = Math.min(Math.max(Number(env.HEALTHCHECK_TIMEOUT_MS) || 8000, 1000), 15000);
    const response = await fetch(asset.url, {
      method: "HEAD",
      redirect: "manual",
      signal: AbortSignal.timeout(timeout),
      headers: { "User-Agent": "IRIS-Control-Center/1.1 health-check" },
    });
    httpStatus = response.status;
    status =
      response.status >= 200 && response.status < 400
        ? "up"
        : response.status < 500
          ? "degraded"
          : "down";
  } catch (error) {
    status = "down";
    errorMessage = error instanceof Error ? error.message.slice(0, 500) : "Error de red";
  }
  const check: HealthCheck = {
    checkedAt: new Date().toISOString(),
    status,
    httpStatus,
    latencyMs: Math.max(0, Math.round(performance.now() - started)),
    errorMessage,
  };
  await env.DB.prepare(
    `INSERT INTO health_checks
      (id, infrastructure_asset_id, checked_at, status, http_status, latency_ms, error_message)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      crypto.randomUUID(),
      asset.id,
      check.checkedAt,
      check.status,
      check.httpStatus,
      check.latencyMs,
      check.errorMessage,
    )
    .run();
  await setAvailabilityAlert(env, asset, status);
  return check;
}

export async function checkAllInfrastructure(env: Env): Promise<number> {
  const assets = await listInfrastructure(env);
  let processed = 0;
  for (const asset of assets) {
    if (!asset.url) continue;
    try {
      await checkInfrastructureAsset(env, asset.id);
      processed += 1;
    } catch (error) {
      console.error(
        JSON.stringify({
          message: "health check failed",
          assetId: asset.id,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
    }
  }
  return processed;
}
