import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CurrencySummary, SourceMapping } from "../src/lib/types";
import worker from "../worker/index";
import { syncGa4Mapping } from "../worker/integrations/ga4";

const baseUrl = "https://iris.test";

async function seedUsers(): Promise<void> {
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users (id, email, display_name, role) VALUES (?, ?, ?, ?)").bind(
      "user-owner",
      "owner@iris.test",
      "Owner",
      "owner",
    ),
    env.DB.prepare("INSERT INTO users (id, email, display_name, role) VALUES (?, ?, ?, ?)").bind(
      "user-viewer",
      "viewer@iris.test",
      "Viewer",
      "viewer",
    ),
  ]);
}

function request(path: string, email = "owner@iris.test", init: RequestInit = {}): Request {
  const headers = new Headers(init.headers);
  headers.set("X-IRIS-Test-Email", email);
  if (init.body) headers.set("Content-Type", "application/json");
  return new Request(`${baseUrl}${path}`, { ...init, headers });
}

async function data<T>(response: Response): Promise<T> {
  const body = (await response.json()) as { data: T };
  return body.data;
}

beforeEach(seedUsers);

describe("autenticación y permisos", () => {
  it("impide escrituras a un viewer y rechaza una escritura cross-site", async () => {
    const payload = JSON.stringify({
      brandId: "brand-open-patio",
      code: "OP-999",
      name: "Restricted",
      lifecycle: "planned",
      platform: "web",
      url: null,
      monetization: "",
      owner: null,
      notes: "",
      description: "",
      launchDate: null,
      autonomyScore: null,
    });
    const viewerResponse = await worker.fetch(
      request("/api/products", "viewer@iris.test", { method: "POST", body: payload }),
      env,
    );
    expect(viewerResponse.status).toBe(403);

    const crossSiteResponse = await worker.fetch(
      request("/api/products", "owner@iris.test", {
        method: "POST",
        body: payload,
        headers: { Origin: "https://attacker.example", "Sec-Fetch-Site": "cross-site" },
      }),
      env,
    );
    expect(crossSiteResponse.status).toBe(403);
  });
});

describe("invariantes financieras y de producto", () => {
  it("mantiene inmutable el código permanente a nivel de base de datos", async () => {
    await expect(
      env.DB.prepare("UPDATE products SET code = 'OP-777' WHERE id = 'product-op-001'").run(),
    ).rejects.toThrow(/immutable/i);
    const product = await env.DB.prepare(
      "SELECT code FROM products WHERE id = 'product-op-001'",
    ).first<{ code: string }>();
    expect(product?.code).toBe("OP-001");
  });

  it("calcula los totales sobre más de 500 movimientos sin depender de paginación", async () => {
    const statements = Array.from({ length: 501 }, (_, index) =>
      env.DB.prepare(
        `INSERT INTO ledger_entries
          (id, product_id, kind, stage, amount_minor, currency, entry_date, description)
         VALUES (?, 'product-op-001', 'revenue', 'confirmed', 100, 'USD', '2026-12-01', 'Prueba')`,
      ).bind(`ledger-${index}`),
    );
    for (let index = 0; index < statements.length; index += 75) {
      await env.DB.batch(statements.slice(index, index + 75));
    }

    const listResponse = await worker.fetch(request("/api/ledger?limit=50"), env);
    const list = await data<{ items: unknown[]; total: number }>(listResponse);
    expect(list.items).toHaveLength(50);
    expect(list.total).toBe(501);

    const summaryResponse = await worker.fetch(request("/api/finance"), env);
    const summary = await data<CurrencySummary[]>(summaryResponse);
    expect(summary).toEqual([
      expect.objectContaining({
        currency: "USD",
        revenueRecognizedMinor: 50_100,
        operatingResultMinor: 50_100,
        entryCount: 501,
      }),
    ]);
  });

  it("avanza ingresos sin duplicar la operación ni su historial", async () => {
    await env.DB.prepare(
      `INSERT INTO revenue_records
        (id, product_id, provider, external_id, external_scope, revenue_date, stage,
         amount_minor, currency, attribution_status)
       VALUES ('revenue-1', 'product-op-001', 'adsense', 'external-1', 'accounts/test',
         '2026-12-01', 'estimated', 1250, 'USD', 'attributed')`,
    ).run();
    const confirm = JSON.stringify({ stage: "confirmed", reason: "Cierre del proveedor" });
    expect(
      (
        await worker.fetch(
          request("/api/revenue/revenue-1/stage", "owner@iris.test", {
            method: "PUT",
            body: confirm,
          }),
          env,
        )
      ).status,
    ).toBe(200);
    expect(
      (
        await worker.fetch(
          request("/api/revenue/revenue-1/stage", "owner@iris.test", {
            method: "PUT",
            body: confirm,
          }),
          env,
        )
      ).status,
    ).toBe(200);
    const history = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM revenue_stage_history WHERE revenue_record_id = 'revenue-1'",
    ).first<{ count: number }>();
    expect(history?.count).toBe(1);
    const center = await data<{
      summary: Array<{ confirmedMinor: number; receivedMinor: number }>;
    }>(await worker.fetch(request("/api/revenue"), env));
    expect(center.summary[0]).toMatchObject({ confirmedMinor: 1250, receivedMinor: 0 });
  });
});

describe("sincronización idempotente", () => {
  it("actualiza la misma fecha y país de GA4 sin crear duplicados", async () => {
    await env.DB.prepare(
      `INSERT INTO source_mappings
        (id, product_id, integration_id, source_type, scope_key, external_scope,
         metric_family, allocation_rule, config_nonsecret)
       VALUES ('mapping-ga4', 'product-op-001', 'integration-ga4', 'analytics',
         'properties/123', 'properties/123', 'ga4-core', 'direct', '{}')`,
    ).run();
    const mapping: SourceMapping = {
      id: "mapping-ga4",
      productId: "product-op-001",
      productCode: "OP-001",
      productName: "PixelFit",
      integrationId: "integration-ga4",
      provider: "ga4",
      displayName: "Google Analytics 4",
      sourceType: "analytics",
      scopeKey: "properties/123",
      externalScope: "properties/123",
      streamId: null,
      metricFamily: "ga4-core",
      allocationRule: "direct",
      config: {},
      verifiedAt: null,
      active: true,
      updatedAt: "2026-12-15T00:00:00Z",
    };
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as { dimensions: Array<{ name: string }> };
      const countryReport = body.dimensions.length > 1;
      return Response.json(
        countryReport
          ? {
              rows: [
                {
                  dimensionValues: [{ value: "20261214" }, { value: "Uruguay" }, { value: "UY" }],
                  metricValues: [{ value: "8" }, { value: "9" }, { value: "10" }, { value: "11" }],
                },
              ],
              rowCount: 1,
            }
          : {
              rows: [
                {
                  dimensionValues: [{ value: "20261214" }],
                  metricValues: [{ value: "8" }, { value: "9" }, { value: "10" }, { value: "11" }],
                },
              ],
              rowCount: 1,
              metadata: { timeZone: "America/Montevideo" },
            },
      );
    });
    vi.stubGlobal("fetch", fetchMock);
    await syncGa4Mapping(env, "test-token", mapping, "2026-12-14", "2026-12-14");
    await syncGa4Mapping(env, "test-token", mapping, "2026-12-14", "2026-12-14");
    vi.unstubAllGlobals();

    const daily = await env.DB.prepare("SELECT COUNT(*) AS count FROM daily_analytics").first<{
      count: number;
    }>();
    const countries = await env.DB.prepare(
      "SELECT COUNT(*) AS count FROM daily_analytics_countries",
    ).first<{ count: number }>();
    expect(daily?.count).toBe(1);
    expect(countries?.count).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
