import type {
  PagedResult,
  ProfitabilityRow,
  Session,
  TimeEntry,
  TimeSummary,
} from "../src/lib/types";
import { ApiError } from "./http";
import { auditedWrite } from "./repository";
import type { TimeEntryCreateInput } from "./validation";

interface CountRow {
  count: number;
}

interface TimeAggregateRow {
  totalMinutes: number | null;
  maintenanceMinutesCurrentMonth: number | null;
}

interface CostRow {
  currency: "USD" | "UYU";
  costMinor: number;
}

const timeSelect = `SELECT t.id, t.product_id AS productId, p.code AS productCode,
  p.name AS productName, COALESCE(t.brand_id, p.brand_id) AS brandId,
  b.name AS brandName, t.activity, t.minutes, t.entry_date AS entryDate,
  t.hourly_cost_minor AS hourlyCostMinor, t.currency, t.notes,
  t.archived_at AS archivedAt, t.created_at AS createdAt
FROM time_entries t
LEFT JOIN products p ON p.id = t.product_id
LEFT JOIN brands b ON b.id = COALESCE(t.brand_id, p.brand_id)`;

export async function listTimeEntries(
  env: Env,
  params: URLSearchParams,
): Promise<PagedResult<TimeEntry>> {
  const conditions = ["t.archived_at IS NULL"];
  const values: unknown[] = [];
  for (const [param, column] of [
    ["product", "t.product_id"],
    ["brand", "COALESCE(t.brand_id, p.brand_id)"],
    ["activity", "t.activity"],
  ] as const) {
    const value = params.get(param);
    if (value) {
      conditions.push(`${column} = ?`);
      values.push(value);
    }
  }
  const from = params.get("from");
  const to = params.get("to");
  if (from) {
    conditions.push("t.entry_date >= ?");
    values.push(from);
  }
  if (to) {
    conditions.push("t.entry_date <= ?");
    values.push(to);
  }
  const where = `WHERE ${conditions.join(" AND ")}`;
  const limitValue = Number(params.get("limit") ?? "50");
  const offsetValue = Number(params.get("offset") ?? "0");
  const limit = Number.isInteger(limitValue) ? Math.min(Math.max(limitValue, 1), 100) : 50;
  const offset = Number.isInteger(offsetValue) ? Math.max(offsetValue, 0) : 0;
  const [rows, count] = await Promise.all([
    env.DB.prepare(
      `${timeSelect} ${where} ORDER BY t.entry_date DESC, t.created_at DESC LIMIT ? OFFSET ?`,
    )
      .bind(...values, limit, offset)
      .all<TimeEntry>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS count FROM time_entries t
       LEFT JOIN products p ON p.id = t.product_id ${where}`,
    )
      .bind(...values)
      .first<CountRow>(),
  ]);
  return { items: rows.results, total: count?.count ?? 0, limit, offset };
}

export async function createTimeEntry(
  env: Env,
  session: Session,
  input: TimeEntryCreateInput,
): Promise<TimeEntry> {
  if (input.productId) {
    const product = await env.DB.prepare(
      "SELECT id FROM products WHERE id = ? AND archived_at IS NULL",
    )
      .bind(input.productId)
      .first();
    if (!product) throw new ApiError(404, "not_found", "El producto no existe.");
  }
  if (input.brandId) {
    const brand = await env.DB.prepare("SELECT id FROM brands WHERE id = ? AND archived_at IS NULL")
      .bind(input.brandId)
      .first();
    if (!brand) throw new ApiError(404, "not_found", "La marca no existe.");
  }
  const id = crypto.randomUUID();
  const statement = env.DB.prepare(
    `INSERT INTO time_entries
      (id, product_id, brand_id, activity, minutes, entry_date, hourly_cost_minor, currency, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    input.productId,
    input.brandId,
    input.activity,
    input.minutes,
    input.entryDate,
    input.hourlyCostMinor,
    input.currency,
    input.notes,
  );
  await auditedWrite(env, statement, session, "create", "time_entry", id, input);
  const row = await env.DB.prepare(`${timeSelect} WHERE t.id = ?`).bind(id).first<TimeEntry>();
  if (!row) throw new ApiError(500, "write_failed", "No se pudo recuperar el tiempo registrado.");
  return row;
}

export async function archiveTimeEntry(env: Env, session: Session, id: string): Promise<void> {
  const exists = await env.DB.prepare("SELECT id FROM time_entries WHERE id = ?").bind(id).first();
  if (!exists) throw new ApiError(404, "not_found", "El registro de tiempo no existe.");
  await auditedWrite(
    env,
    env.DB.prepare(
      "UPDATE time_entries SET archived_at = datetime('now'), updated_at = datetime('now') WHERE id = ?",
    ).bind(id),
    session,
    "archive",
    "time_entry",
    id,
    {},
  );
}

export async function getTimeSummary(env: Env, productId?: string): Promise<TimeSummary> {
  const productCondition = productId ? "AND product_id = ?" : "";
  const bindings = productId ? [productId] : [];
  const [aggregate, costs] = await Promise.all([
    env.DB.prepare(
      `SELECT SUM(minutes) AS totalMinutes,
        SUM(CASE WHEN activity = 'maintenance' AND entry_date >= date('now', 'start of month')
          THEN minutes ELSE 0 END) AS maintenanceMinutesCurrentMonth
       FROM time_entries WHERE archived_at IS NULL ${productCondition}`,
    )
      .bind(...bindings)
      .first<TimeAggregateRow>(),
    env.DB.prepare(
      `SELECT currency,
        CAST(ROUND(SUM(hourly_cost_minor * minutes / 60.0)) AS INTEGER) AS costMinor
       FROM time_entries
       WHERE archived_at IS NULL AND hourly_cost_minor IS NOT NULL ${productCondition}
       GROUP BY currency ORDER BY currency`,
    )
      .bind(...bindings)
      .all<CostRow>(),
  ]);
  return {
    totalMinutes: aggregate?.totalMinutes ?? 0,
    maintenanceMinutesCurrentMonth: aggregate?.maintenanceMinutesCurrentMonth ?? 0,
    imputedCosts: costs.results,
  };
}

export async function getProfitabilityRankings(env: Env): Promise<ProfitabilityRow[]> {
  const rows = await env.DB.prepare(
    `WITH movements AS (
       SELECT l.product_id AS productId, l.currency, l.kind, l.stage, l.amount_minor AS amountMinor
       FROM ledger_entries l
       WHERE l.archived_at IS NULL AND l.product_id IS NOT NULL
       UNION ALL
       SELECT r.product_id AS productId, r.currency, 'revenue' AS kind, r.stage,
              r.amount_minor AS amountMinor
       FROM revenue_records r WHERE r.product_id IS NOT NULL
     ), finance AS (
       SELECT productId, currency,
         SUM(CASE WHEN kind = 'revenue' AND stage IN ('confirmed', 'received') THEN amountMinor ELSE 0 END) AS revenueRecognizedMinor,
         SUM(CASE WHEN kind = 'expense' AND stage IN ('confirmed', 'paid') THEN amountMinor ELSE 0 END) AS expenseRecognizedMinor
       FROM movements GROUP BY productId, currency
     ), time_totals AS (
       SELECT product_id AS productId, SUM(minutes) AS minutes,
         SUM(CASE WHEN activity = 'maintenance' AND entry_date >= date('now', 'start of month')
             THEN minutes ELSE 0 END) AS maintenanceMinutes
       FROM time_entries WHERE archived_at IS NULL AND product_id IS NOT NULL GROUP BY product_id
     ), analytics_current AS (
       SELECT product_id AS productId, SUM(sessions) AS sessions
       FROM daily_analytics
       WHERE metric_date >= date('now', '-29 days') GROUP BY product_id
     ), analytics_previous AS (
       SELECT product_id AS productId, SUM(sessions) AS sessions
       FROM daily_analytics
       WHERE metric_date BETWEEN date('now', '-59 days') AND date('now', '-30 days') GROUP BY product_id
     )
     SELECT p.id AS productId, p.code, p.name, b.name AS brandName, f.currency,
       f.revenueRecognizedMinor, f.expenseRecognizedMinor,
       CASE WHEN f.currency IS NULL THEN NULL
         ELSE f.revenueRecognizedMinor - f.expenseRecognizedMinor END AS operatingResultMinor,
       COALESCE(tt.minutes, 0) AS minutes,
       COALESCE(tt.maintenanceMinutes, 0) AS maintenanceMinutes,
       CASE WHEN tt.minutes > 0 AND f.currency IS NOT NULL
         THEN CAST(ROUND((f.revenueRecognizedMinor - f.expenseRecognizedMinor) * 60.0 / tt.minutes) AS INTEGER)
         ELSE NULL END AS profitPerHourMinor,
       CASE WHEN f.expenseRecognizedMinor > 0
         THEN f.revenueRecognizedMinor * 100.0 / f.expenseRecognizedMinor ELSE NULL END AS investmentRecoveryPercent,
       CASE WHEN ap.sessions > 0 AND ac.sessions IS NOT NULL
         THEN (ac.sessions - ap.sessions) * 100.0 / ap.sessions ELSE NULL END AS growthPercent,
       p.autonomy_score AS autonomyScore
     FROM products p
     JOIN brands b ON b.id = p.brand_id
     LEFT JOIN finance f ON f.productId = p.id
     LEFT JOIN time_totals tt ON tt.productId = p.id
     LEFT JOIN analytics_current ac ON ac.productId = p.id
     LEFT JOIN analytics_previous ap ON ap.productId = p.id
     WHERE p.archived_at IS NULL
     ORDER BY operatingResultMinor IS NULL, operatingResultMinor DESC, p.code`,
  ).all<ProfitabilityRow>();
  return rows.results;
}
