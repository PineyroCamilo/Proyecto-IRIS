import type { HealthCheck, ProductDetail } from "../src/lib/types";
import { getAnalyticsCenter, listSourceMappings } from "./analytics";
import { getFinanceSummary, getProduct, listTasks } from "./repository";
import { getProfitabilityRankings, getTimeSummary } from "./time";

export async function getProductIntelligence(env: Env, id: string): Promise<ProductDetail> {
  const product = await getProduct(env, id);
  const analyticsParams = new URLSearchParams({ product: id });
  const today = new Date();
  const from = new Date(today);
  from.setUTCDate(from.getUTCDate() - 29);
  analyticsParams.set("from", from.toISOString().slice(0, 10));
  analyticsParams.set("to", today.toISOString().slice(0, 10));
  const productParams = new URLSearchParams({ product: id });
  const [finance, tasks, analytics, mappings, time, rankings, availability] = await Promise.all([
    getFinanceSummary(env, productParams),
    listTasks(env, productParams),
    getAnalyticsCenter(env, analyticsParams),
    listSourceMappings(env, productParams),
    getTimeSummary(env, id),
    getProfitabilityRankings(env),
    env.DB.prepare(
      `SELECT hc.checked_at AS checkedAt, hc.status, hc.http_status AS httpStatus,
        hc.latency_ms AS latencyMs, hc.error_message AS errorMessage
       FROM health_checks hc
       JOIN infrastructure_assets ia ON ia.id = hc.infrastructure_asset_id
       WHERE ia.product_id = ? AND ia.asset_type = 'production_url' AND ia.archived_at IS NULL
       ORDER BY hc.checked_at DESC LIMIT 1`,
    )
      .bind(id)
      .first<HealthCheck>(),
  ]);
  return {
    product,
    finance,
    tasks,
    analytics,
    mappings,
    time,
    profitability: rankings.filter((item) => item.productId === id),
    availability,
  };
}
