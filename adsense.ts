import { z } from "zod";
import type { Currency, SourceMapping } from "../../src/lib/types";

const reportSchema = z.object({
  headers: z
    .array(
      z.object({
        name: z.string(),
        type: z.string().optional(),
        currencyCode: z.string().optional(),
      }),
    )
    .default([]),
  rows: z
    .array(z.object({ cells: z.array(z.object({ value: z.string().default("") })) }))
    .default([]),
  totalMatchedRows: z.string().optional(),
});

function appendDate(params: URLSearchParams, prefix: string, date: string): void {
  const [year, month, day] = date.split("-");
  if (!year || !month || !day) throw new Error("Fecha inválida para AdSense.");
  params.set(`${prefix}.year`, year);
  params.set(`${prefix}.month`, String(Number(month)));
  params.set(`${prefix}.day`, String(Number(day)));
}

function decimalToMinor(value: string): number {
  if (!/^\d+(?:\.\d+)?$/.test(value)) throw new Error("AdSense devolvió un importe no válido.");
  const [units = "0", fraction = ""] = value.split(".");
  const padded = `${fraction}000`;
  let minor = BigInt(units) * 100n + BigInt(padded.slice(0, 2));
  if (Number(padded[2]) >= 5) minor += 1n;
  const result = Number(minor);
  if (!Number.isSafeInteger(result))
    throw new Error("El importe de AdSense excede el rango seguro.");
  return result;
}

function configString(config: Record<string, unknown>, key: string): string | null {
  const value = config[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export async function syncAdsenseMapping(
  env: Env,
  accessToken: string,
  mapping: SourceMapping,
  from: string,
  to: string,
): Promise<number> {
  const account = configString(mapping.config, "account");
  if (!account || !/^accounts\/[A-Za-z0-9-]+$/.test(account)) {
    throw new Error("El ámbito AdSense no tiene una cuenta válida en config.account.");
  }
  const filter = configString(mapping.config, "filter");
  if (mapping.allocationRule === "direct" && !filter) {
    throw new Error("La atribución directa de AdSense requiere un filtro verificable.");
  }
  if (filter && !/^[A-Z_]+==[A-Za-z0-9:._/-]+$/.test(filter)) {
    throw new Error("El filtro de AdSense no cumple el formato permitido.");
  }
  const configuredCurrency = configString(mapping.config, "currency");
  if (configuredCurrency && configuredCurrency !== "USD" && configuredCurrency !== "UYU") {
    throw new Error("La moneda del ámbito AdSense debe ser USD o UYU.");
  }
  const params = new URLSearchParams();
  params.append("dimensions", "DATE");
  params.append("metrics", "ESTIMATED_EARNINGS");
  params.set("dateRange", "CUSTOM");
  appendDate(params, "startDate", from);
  appendDate(params, "endDate", to);
  params.set("limit", "100000");
  params.set("languageCode", "es");
  if (filter) params.append("filters", filter);
  if (configuredCurrency) params.set("currencyCode", configuredCurrency);
  const response = await fetch(
    `https://adsense.googleapis.com/v2/${account}/reports:generate?${params.toString()}`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );
  if (!response.ok) throw new Error(`Google AdSense respondió HTTP ${response.status}.`);
  const parsed = reportSchema.safeParse(await response.json());
  if (!parsed.success)
    throw new Error("La respuesta de Google AdSense no tiene el formato esperado.");
  const dateIndex = parsed.data.headers.findIndex((item) => item.name === "DATE");
  const earningsIndex = parsed.data.headers.findIndex((item) => item.name === "ESTIMATED_EARNINGS");
  if (dateIndex < 0 || earningsIndex < 0) throw new Error("AdSense omitió columnas obligatorias.");
  const currencyValue = parsed.data.headers[earningsIndex]?.currencyCode ?? configuredCurrency;
  if (currencyValue !== "USD" && currencyValue !== "UYU") {
    throw new Error("AdSense devolvió una moneda no habilitada.");
  }
  const currency: Currency = currencyValue;
  const statements: D1PreparedStatement[] = [];
  for (const row of parsed.data.rows) {
    const date = row.cells[dateIndex]?.value;
    const amount = row.cells[earningsIndex]?.value;
    if (!date || !amount || !/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const externalId = `${mapping.id}:${date}:${mapping.scopeKey}`;
    statements.push(
      env.DB.prepare(
        `INSERT INTO revenue_records
          (id, mapping_id, product_id, provider, external_id, external_scope,
           revenue_date, stage, amount_minor, currency, attribution_status,
           source_updated_at, updated_at)
         VALUES (?, ?, ?, 'adsense', ?, ?, ?, 'estimated', ?, ?, ?, datetime('now'), datetime('now'))
         ON CONFLICT(provider, external_id) DO UPDATE SET
           amount_minor = CASE WHEN revenue_records.stage = 'estimated'
             THEN excluded.amount_minor ELSE revenue_records.amount_minor END,
           currency = excluded.currency, source_updated_at = datetime('now'),
           updated_at = datetime('now')`,
      ).bind(
        crypto.randomUUID(),
        mapping.id,
        mapping.allocationRule === "unattributed" ? null : mapping.productId,
        externalId,
        mapping.externalScope,
        date,
        decimalToMinor(amount),
        currency,
        mapping.allocationRule === "unattributed" ? "unattributed" : "attributed",
      ),
    );
  }
  for (let index = 0; index < statements.length; index += 75) {
    await env.DB.batch(statements.slice(index, index + 75));
  }
  return statements.length;
}
