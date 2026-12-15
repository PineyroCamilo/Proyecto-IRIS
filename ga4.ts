import { z } from "zod";
import type { SourceMapping } from "../../src/lib/types";

const valueSchema = z.object({ value: z.string().default("") });
const reportSchema = z.object({
  rows: z
    .array(
      z.object({
        dimensionValues: z.array(valueSchema),
        metricValues: z.array(valueSchema),
      }),
    )
    .default([]),
  rowCount: z.number().int().nonnegative().optional(),
  metadata: z.object({ timeZone: z.string().optional() }).optional(),
});

type Report = z.infer<typeof reportSchema>;

function parseMetric(report: Report, rowIndex: number, metricIndex: number): number | null {
  const raw = report.rows[rowIndex]?.metricValues[metricIndex]?.value;
  if (raw === undefined || raw === "") return null;
  const value = Number(raw);
  return Number.isSafeInteger(value) && value >= 0 ? value : null;
}

function gaDate(value: string | undefined): string | null {
  if (!value || !/^\d{8}$/.test(value)) return null;
  return `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
}

async function runReport(
  accessToken: string,
  mapping: SourceMapping,
  from: string,
  to: string,
  dimensions: string[],
): Promise<Report> {
  const dimensionFilter = mapping.streamId
    ? {
        filter: {
          fieldName: "streamId",
          stringFilter: { matchType: "EXACT", value: mapping.streamId },
        },
      }
    : undefined;
  const body: Record<string, unknown> = {
    dateRanges: [{ startDate: from, endDate: to }],
    dimensions: dimensions.map((name) => ({ name })),
    metrics: ["activeUsers", "totalUsers", "sessions", "screenPageViews"].map((name) => ({ name })),
    keepEmptyRows: true,
    limit: "10000",
  };
  if (dimensionFilter) body.dimensionFilter = dimensionFilter;
  const response = await fetch(
    `https://analyticsdata.googleapis.com/v1beta/${mapping.externalScope}:runReport`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    },
  );
  if (!response.ok) {
    throw new Error(`Google Analytics respondió HTTP ${response.status}.`);
  }
  const parsed = reportSchema.safeParse(await response.json());
  if (!parsed.success)
    throw new Error("La respuesta de Google Analytics no tiene el formato esperado.");
  if ((parsed.data.rowCount ?? parsed.data.rows.length) > 10_000) {
    throw new Error("El informe GA4 excede el límite seguro de 10.000 filas para este ciclo.");
  }
  return parsed.data;
}

async function runBatches(env: Env, statements: D1PreparedStatement[]): Promise<void> {
  for (let index = 0; index < statements.length; index += 75) {
    await env.DB.batch(statements.slice(index, index + 75));
  }
}

export async function syncGa4Mapping(
  env: Env,
  accessToken: string,
  mapping: SourceMapping,
  from: string,
  to: string,
): Promise<number> {
  if (!mapping.productId) throw new Error("El ámbito GA4 no tiene un producto asociado.");
  const [daily, countries] = await Promise.all([
    runReport(accessToken, mapping, from, to, ["date"]),
    runReport(accessToken, mapping, from, to, ["date", "country", "countryId"]),
  ]);
  const statements: D1PreparedStatement[] = [];
  for (let index = 0; index < daily.rows.length; index += 1) {
    const row = daily.rows[index];
    const date = gaDate(row?.dimensionValues[0]?.value);
    if (!date) continue;
    statements.push(
      env.DB.prepare(
        `INSERT INTO daily_analytics
          (id, mapping_id, product_id, metric_date, active_users, total_users,
           sessions, page_views, source_scope, source_timezone, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(mapping_id, metric_date) DO UPDATE SET
           active_users = excluded.active_users, total_users = excluded.total_users,
           sessions = excluded.sessions, page_views = excluded.page_views,
           source_scope = excluded.source_scope, source_timezone = excluded.source_timezone,
           updated_at = datetime('now')`,
      ).bind(
        crypto.randomUUID(),
        mapping.id,
        mapping.productId,
        date,
        parseMetric(daily, index, 0),
        parseMetric(daily, index, 1),
        parseMetric(daily, index, 2),
        parseMetric(daily, index, 3),
        mapping.externalScope,
        daily.metadata?.timeZone ?? null,
      ),
    );
  }
  for (let index = 0; index < countries.rows.length; index += 1) {
    const row = countries.rows[index];
    const date = gaDate(row?.dimensionValues[0]?.value);
    if (!date) continue;
    const countryName = row?.dimensionValues[1]?.value || "Desconocido";
    const countryCode = row?.dimensionValues[2]?.value || "ZZ";
    statements.push(
      env.DB.prepare(
        `INSERT INTO daily_analytics_countries
          (id, mapping_id, product_id, metric_date, country_code, country_name,
           active_users, sessions, page_views, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
         ON CONFLICT(mapping_id, metric_date, country_code) DO UPDATE SET
           country_name = excluded.country_name, active_users = excluded.active_users,
           sessions = excluded.sessions, page_views = excluded.page_views,
           updated_at = datetime('now')`,
      ).bind(
        crypto.randomUUID(),
        mapping.id,
        mapping.productId,
        date,
        countryCode,
        countryName,
        parseMetric(countries, index, 0),
        parseMetric(countries, index, 2),
        parseMetric(countries, index, 3),
      ),
    );
  }
  await runBatches(env, statements);
  return statements.length;
}
