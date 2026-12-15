import type {
  AnalyticsCenterData,
  AnalyticsCountry,
  AnalyticsPoint,
  MetricComparison,
  Session,
  SourceMapping,
} from "../src/lib/types";
import { ApiError } from "./http";
import { auditedWrite } from "./repository";
import type { SourceMappingCreateInput } from "./validation";

interface MappingRow extends Omit<SourceMapping, "active" | "config"> {
  activeValue: number;
  configJson: string;
}

interface PreviousTotalsRow {
  sessions: number | null;
  pageViews: number | null;
}

interface AnalyticsMetaRow {
  lastUpdatedAt: string | null;
  recordedDays: number;
}

function parseDateRange(params: URLSearchParams): {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  dayCount: number;
} {
  const to = params.get("to") ?? new Date().toISOString().slice(0, 10);
  const fallbackFrom = new Date(`${to}T00:00:00Z`);
  fallbackFrom.setUTCDate(fallbackFrom.getUTCDate() - 29);
  const from = params.get("from") ?? fallbackFrom.toISOString().slice(0, 10);
  const pattern = /^\d{4}-\d{2}-\d{2}$/;
  if (!pattern.test(from) || !pattern.test(to) || from > to) {
    throw new ApiError(422, "invalid_period", "El período solicitado no es válido.");
  }
  const fromDate = new Date(`${from}T00:00:00Z`);
  const toDate = new Date(`${to}T00:00:00Z`);
  const dayCount = Math.floor((toDate.getTime() - fromDate.getTime()) / 86_400_000) + 1;
  if (dayCount > 366) {
    throw new ApiError(422, "period_too_large", "El período máximo de consulta es de 366 días.");
  }
  const previousToDate = new Date(fromDate);
  previousToDate.setUTCDate(previousToDate.getUTCDate() - 1);
  const previousFromDate = new Date(previousToDate);
  previousFromDate.setUTCDate(previousFromDate.getUTCDate() - dayCount + 1);
  return {
    from,
    to,
    previousFrom: previousFromDate.toISOString().slice(0, 10),
    previousTo: previousToDate.toISOString().slice(0, 10),
    dayCount,
  };
}

function comparison(current: number | null, previous: number | null): MetricComparison {
  return {
    current,
    previous,
    changePercent:
      current === null || previous === null || previous === 0
        ? null
        : ((current - previous) / previous) * 100,
  };
}

export async function listSourceMappings(
  env: Env,
  params = new URLSearchParams(),
): Promise<SourceMapping[]> {
  const conditions = ["sm.archived_at IS NULL"];
  const values: unknown[] = [];
  const product = params.get("product");
  const sourceType = params.get("sourceType");
  const integration = params.get("integration");
  if (product) {
    conditions.push("sm.product_id = ?");
    values.push(product);
  }
  if (sourceType) {
    conditions.push("sm.source_type = ?");
    values.push(sourceType);
  }
  if (integration) {
    conditions.push("sm.integration_id = ?");
    values.push(integration);
  }
  const result = await env.DB.prepare(
    `SELECT sm.id, sm.product_id AS productId, p.code AS productCode, p.name AS productName,
            sm.integration_id AS integrationId, i.provider, i.display_name AS displayName,
            sm.source_type AS sourceType, sm.scope_key AS scopeKey,
            sm.external_scope AS externalScope, sm.stream_id AS streamId,
            sm.metric_family AS metricFamily, sm.allocation_rule AS allocationRule,
            sm.config_nonsecret AS configJson, sm.verified_at AS verifiedAt,
            sm.active AS activeValue, sm.updated_at AS updatedAt
     FROM source_mappings sm
     LEFT JOIN products p ON p.id = sm.product_id
     JOIN integrations i ON i.id = sm.integration_id
     WHERE ${conditions.join(" AND ")}
     ORDER BY p.code, i.provider, sm.scope_key`,
  )
    .bind(...values)
    .all<MappingRow>();
  return result.results.map((row) => {
    let config: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(row.configJson);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        config = parsed as Record<string, unknown>;
      }
    } catch {
      config = {};
    }
    return {
      id: row.id,
      productId: row.productId,
      productCode: row.productCode,
      productName: row.productName,
      integrationId: row.integrationId,
      provider: row.provider,
      displayName: row.displayName,
      sourceType: row.sourceType,
      scopeKey: row.scopeKey,
      externalScope: row.externalScope,
      streamId: row.streamId,
      metricFamily: row.metricFamily,
      allocationRule: row.allocationRule,
      config,
      verifiedAt: row.verifiedAt,
      active: row.activeValue === 1,
      updatedAt: row.updatedAt,
    };
  });
}

export async function createSourceMapping(
  env: Env,
  session: Session,
  input: SourceMappingCreateInput,
): Promise<SourceMapping> {
  const [product, integration] = await Promise.all([
    input.productId
      ? env.DB.prepare("SELECT id FROM products WHERE id = ? AND archived_at IS NULL")
          .bind(input.productId)
          .first()
      : Promise.resolve(null),
    env.DB.prepare("SELECT id, provider FROM integrations WHERE id = ?")
      .bind(input.integrationId)
      .first<{ id: string; provider: string }>(),
  ]);
  if (input.productId && !product) throw new ApiError(404, "not_found", "El producto no existe.");
  if (!integration) throw new ApiError(404, "not_found", "La integración no existe.");
  if (integration.provider === "ga4" && input.sourceType !== "analytics") {
    throw new ApiError(422, "invalid_mapping", "GA4 solo admite ámbitos analíticos.");
  }
  if (integration.provider === "ga4" && !input.productId) {
    throw new ApiError(
      422,
      "invalid_mapping",
      "Un ámbito analítico debe estar asociado a un producto.",
    );
  }
  if (integration.provider === "ga4" && !/^properties\/\d+$/.test(input.externalScope)) {
    throw new ApiError(
      422,
      "invalid_mapping",
      "La propiedad GA4 debe usar el formato properties/123456.",
    );
  }
  if (integration.provider === "adsense" && input.sourceType !== "revenue") {
    throw new ApiError(422, "invalid_mapping", "AdSense solo admite ámbitos de ingresos.");
  }
  if (input.allocationRule === "direct" && !input.productId) {
    throw new ApiError(422, "invalid_mapping", "La atribución directa requiere un producto.");
  }
  if (input.allocationRule === "unattributed" && input.productId) {
    throw new ApiError(
      422,
      "invalid_mapping",
      "El ámbito sin atribuir no debe vincularse a un producto.",
    );
  }
  if (integration.provider === "admob") {
    throw new ApiError(
      409,
      "provider_not_ready",
      "AdMob está preparado para una fase futura, pero aún no puede activarse.",
    );
  }
  const id = crypto.randomUUID();
  const statement = env.DB.prepare(
    `INSERT INTO source_mappings
      (id, product_id, integration_id, source_type, scope_key, external_scope, stream_id,
       metric_family, allocation_rule, config_nonsecret)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    input.productId,
    input.integrationId,
    input.sourceType,
    input.scopeKey,
    input.externalScope,
    input.streamId,
    input.metricFamily,
    input.allocationRule,
    JSON.stringify(input.config),
  );
  await auditedWrite(env, statement, session, "create", "source_mapping", id, input);
  const mappingParams = new URLSearchParams();
  if (input.productId) mappingParams.set("product", input.productId);
  const mappings = await listSourceMappings(env, mappingParams);
  const created = mappings.find((item) => item.id === id);
  if (!created) throw new ApiError(500, "write_failed", "No se pudo recuperar el ámbito creado.");
  return created;
}

export async function getAnalyticsCenter(
  env: Env,
  params: URLSearchParams,
): Promise<AnalyticsCenterData> {
  const period = parseDateRange(params);
  const conditions = ["a.metric_date >= ?", "a.metric_date <= ?"];
  const values: unknown[] = [period.from, period.to];
  const previousConditions = ["a.metric_date >= ?", "a.metric_date <= ?"];
  const previousValues: unknown[] = [period.previousFrom, period.previousTo];
  const countryConditions = ["c.metric_date >= ?", "c.metric_date <= ?"];
  const countryValues: unknown[] = [period.from, period.to];
  const brand = params.get("brand");
  const product = params.get("product");
  if (brand) {
    conditions.push("p.brand_id = ?");
    previousConditions.push("p.brand_id = ?");
    countryConditions.push("p.brand_id = ?");
    values.push(brand);
    previousValues.push(brand);
    countryValues.push(brand);
  }
  if (product) {
    conditions.push("a.product_id = ?");
    previousConditions.push("a.product_id = ?");
    countryConditions.push("c.product_id = ?");
    values.push(product);
    previousValues.push(product);
    countryValues.push(product);
  }

  const pointsQuery = `SELECT a.metric_date AS date,
      CASE WHEN COUNT(DISTINCT a.mapping_id) = 1 THEN MAX(a.active_users) ELSE NULL END AS activeUsers,
      CASE WHEN COUNT(DISTINCT a.mapping_id) = 1 THEN MAX(a.total_users) ELSE NULL END AS totalUsers,
      SUM(a.sessions) AS sessions, SUM(a.page_views) AS pageViews,
      COUNT(DISTINCT a.mapping_id) AS sourceCount
    FROM daily_analytics a JOIN products p ON p.id = a.product_id
    WHERE ${conditions.join(" AND ")}
    GROUP BY a.metric_date ORDER BY a.metric_date`;
  const previousQuery = `SELECT SUM(a.sessions) AS sessions, SUM(a.page_views) AS pageViews
    FROM daily_analytics a JOIN products p ON p.id = a.product_id
    WHERE ${previousConditions.join(" AND ")}`;
  const countriesQuery = `SELECT c.country_code AS countryCode, c.country_name AS countryName,
      CASE WHEN ? = 1 AND COUNT(DISTINCT c.mapping_id) = 1 THEN MAX(c.active_users) ELSE NULL END AS activeUsers,
      SUM(c.sessions) AS sessions, SUM(c.page_views) AS pageViews,
      COUNT(DISTINCT c.mapping_id) AS sourceCount
    FROM daily_analytics_countries c JOIN products p ON p.id = c.product_id
    WHERE ${countryConditions.join(" AND ")}
    GROUP BY c.country_code, c.country_name
    ORDER BY SUM(c.sessions) DESC LIMIT 50`;
  const metaQuery = `SELECT MAX(a.updated_at) AS lastUpdatedAt,
      COUNT(DISTINCT a.metric_date) AS recordedDays
    FROM daily_analytics a JOIN products p ON p.id = a.product_id
    WHERE ${conditions.join(" AND ")}`;

  const [pointsResult, previous, countriesResult, meta] = await Promise.all([
    env.DB.prepare(pointsQuery)
      .bind(...values)
      .all<AnalyticsPoint>(),
    env.DB.prepare(previousQuery)
      .bind(...previousValues)
      .first<PreviousTotalsRow>(),
    env.DB.prepare(countriesQuery)
      .bind(period.dayCount === 1 ? 1 : 0, ...countryValues)
      .all<AnalyticsCountry>(),
    env.DB.prepare(metaQuery)
      .bind(...values)
      .first<AnalyticsMetaRow>(),
  ]);
  const points = pointsResult.results;
  const sourceCount = Math.max(0, ...points.map((item) => item.sourceCount));
  const sessions =
    points.length === 0 ? null : points.reduce((sum, item) => sum + (item.sessions ?? 0), 0);
  const pageViews =
    points.length === 0 ? null : points.reduce((sum, item) => sum + (item.pageViews ?? 0), 0);
  const uniqueMetricsComparable = period.dayCount === 1 && sourceCount === 1;
  const onlyPoint = uniqueMetricsComparable ? (points[0] ?? null) : null;
  return {
    period: {
      from: period.from,
      to: period.to,
      previousFrom: period.previousFrom,
      previousTo: period.previousTo,
    },
    points,
    countries: countriesResult.results,
    totals: {
      activeUsers: onlyPoint?.activeUsers ?? null,
      totalUsers: onlyPoint?.totalUsers ?? null,
      sessions,
      pageViews,
      uniqueMetricsComparable,
    },
    comparisons: {
      sessions: comparison(sessions, previous?.sessions ?? null),
      pageViews: comparison(pageViews, previous?.pageViews ?? null),
    },
    sourceCount,
    lastUpdatedAt: meta?.lastUpdatedAt ?? null,
    coverage:
      points.length === 0
        ? "empty"
        : (meta?.recordedDays ?? 0) >= period.dayCount
          ? "complete"
          : "partial",
  };
}
