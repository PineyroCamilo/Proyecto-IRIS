import type {
  RevenueCenterData,
  RevenueCurrencySummary,
  RevenueRecord,
  Session,
} from "../src/lib/types";
import { ApiError } from "./http";
import { auditStatement } from "./repository";
import type { RevenueTransitionInput } from "./validation";

interface CountRow {
  count: number;
}

const revenueSelect = `SELECT r.id, r.mapping_id AS mappingId, r.product_id AS productId,
  p.code AS productCode, p.name AS productName, r.provider, r.external_id AS externalId,
  r.external_scope AS externalScope, r.revenue_date AS revenueDate, r.stage,
  r.amount_minor AS amountMinor, r.currency, r.attribution_status AS attributionStatus,
  r.source_updated_at AS sourceUpdatedAt, r.updated_at AS updatedAt
FROM revenue_records r LEFT JOIN products p ON p.id = r.product_id`;

async function getRevenueRecord(env: Env, id: string): Promise<RevenueRecord> {
  const row = await env.DB.prepare(`${revenueSelect} WHERE r.id = ?`)
    .bind(id)
    .first<RevenueRecord>();
  if (!row) throw new ApiError(404, "not_found", "El registro de ingresos no existe.");
  return row;
}

export async function getRevenueCenter(
  env: Env,
  params: URLSearchParams,
): Promise<RevenueCenterData> {
  const conditions: string[] = [];
  const values: unknown[] = [];
  const from = params.get("from");
  const to = params.get("to");
  const product = params.get("product");
  const provider = params.get("provider");
  if (from) {
    conditions.push("r.revenue_date >= ?");
    values.push(from);
  }
  if (to) {
    conditions.push("r.revenue_date <= ?");
    values.push(to);
  }
  if (product) {
    conditions.push("r.product_id = ?");
    values.push(product);
  }
  if (provider) {
    conditions.push("r.provider = ?");
    values.push(provider);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const limitValue = Number(params.get("limit") ?? "50");
  const offsetValue = Number(params.get("offset") ?? "0");
  const limit = Number.isInteger(limitValue) ? Math.min(Math.max(limitValue, 1), 100) : 50;
  const offset = Number.isInteger(offsetValue) ? Math.max(offsetValue, 0) : 0;

  const ledgerConditions = ["l.archived_at IS NULL", "l.kind = 'revenue'"];
  const ledgerValues: unknown[] = [];
  if (from) {
    ledgerConditions.push("l.entry_date >= ?");
    ledgerValues.push(from);
  }
  if (to) {
    ledgerConditions.push("l.entry_date <= ?");
    ledgerValues.push(to);
  }
  if (product) {
    ledgerConditions.push("l.product_id = ?");
    ledgerValues.push(product);
  }
  if (provider) ledgerConditions.push("1 = 0");

  const [recordsResult, total, summaryResult] = await Promise.all([
    env.DB.prepare(
      `${revenueSelect} ${where} ORDER BY r.revenue_date DESC, r.updated_at DESC LIMIT ? OFFSET ?`,
    )
      .bind(...values, limit, offset)
      .all<RevenueRecord>(),
    env.DB.prepare(`SELECT COUNT(*) AS count FROM revenue_records r ${where}`)
      .bind(...values)
      .first<CountRow>(),
    env.DB.prepare(
      `WITH revenue_union AS (
         SELECT r.currency, r.stage, r.amount_minor AS amountMinor,
                r.attribution_status AS attributionStatus
         FROM revenue_records r ${where}
         UNION ALL
         SELECT l.currency,
                CASE WHEN l.stage = 'paid' THEN 'confirmed' ELSE l.stage END AS stage,
                l.amount_minor AS amountMinor,
                CASE WHEN l.product_id IS NULL THEN 'unattributed' ELSE 'attributed' END AS attributionStatus
         FROM ledger_entries l
         WHERE ${ledgerConditions.join(" AND ")}
       )
       SELECT currency,
         SUM(CASE WHEN stage = 'estimated' THEN amountMinor ELSE 0 END) AS estimatedMinor,
         SUM(CASE WHEN stage = 'confirmed' THEN amountMinor ELSE 0 END) AS confirmedMinor,
         SUM(CASE WHEN stage = 'received' THEN amountMinor ELSE 0 END) AS receivedMinor,
         SUM(CASE WHEN attributionStatus = 'unattributed' THEN amountMinor ELSE 0 END) AS unattributedMinor,
         COUNT(*) AS recordCount
       FROM revenue_union GROUP BY currency ORDER BY currency`,
    )
      .bind(...values, ...ledgerValues)
      .all<RevenueCurrencySummary>(),
  ]);
  return {
    records: {
      items: recordsResult.results,
      total: total?.count ?? 0,
      limit,
      offset,
    },
    summary: summaryResult.results,
  };
}

export async function transitionRevenueStage(
  env: Env,
  session: Session,
  id: string,
  input: RevenueTransitionInput,
): Promise<RevenueRecord> {
  const current = await getRevenueRecord(env, id);
  const order = { estimated: 0, confirmed: 1, received: 2 } as const;
  if (input.stage === current.stage) return current;
  if (order[input.stage] <= order[current.stage]) {
    throw new ApiError(409, "invalid_transition", "Los estados de ingresos solo pueden avanzar.");
  }
  const now = new Date().toISOString();
  await env.DB.batch([
    env.DB.prepare(
      "UPDATE revenue_records SET stage = ?, updated_at = ? WHERE id = ? AND stage = ?",
    ).bind(input.stage, now, id, current.stage),
    env.DB.prepare(
      `INSERT INTO revenue_stage_history
        (id, revenue_record_id, from_stage, to_stage, actor_email, reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).bind(crypto.randomUUID(), id, current.stage, input.stage, session.email, input.reason, now),
    auditStatement(env, session, "transition", "revenue_record", id, {
      from: current.stage,
      to: input.stage,
      reason: input.reason,
    }),
  ]);
  return getRevenueRecord(env, id);
}
