import type { LedgerEntry } from "../src/lib/types";
import { createSourceMapping, getAnalyticsCenter, listSourceMappings } from "./analytics";
import { authenticate, requireWrite } from "./auth";
import { ApiError, errorResponse, json, parseJson } from "./http";
import {
  archiveInfrastructure,
  checkInfrastructureAsset,
  createInfrastructure,
  listInfrastructure,
  updateInfrastructure,
} from "./infrastructure";
import { getProductIntelligence } from "./intelligence";
import {
  archiveBrand,
  archiveLedgerEntry,
  archiveProduct,
  archiveTask,
  createBrand,
  createLedgerEntry,
  createProduct,
  createTask,
  getDashboard,
  getFinanceSummary,
  getProduct,
  listAllLedgerEntries,
  listBrands,
  listIntegrations,
  listLedger,
  listProducts,
  listTasks,
  updateBrand,
  updateProduct,
  updateTask,
} from "./repository";
import { getRevenueCenter, transitionRevenueStage } from "./revenue";
import {
  getAutomationData,
  runIntegrationSync,
  runScheduledOperations,
  updateAlertStatus,
} from "./sync";
import {
  archiveTimeEntry,
  createTimeEntry,
  getProfitabilityRankings,
  getTimeSummary,
  listTimeEntries,
} from "./time";
import {
  alertUpdateSchema,
  brandCreateSchema,
  brandUpdateSchema,
  infrastructureCreateSchema,
  infrastructureUpdateSchema,
  ledgerCreateSchema,
  productCreateSchema,
  productUpdateSchema,
  revenueTransitionSchema,
  sourceMappingCreateSchema,
  taskCreateSchema,
  taskUpdateSchema,
  timeEntryCreateSchema,
} from "./validation";

function requireWriteRequest(
  request: Request,
  session: Awaited<ReturnType<typeof authenticate>>,
): void {
  requireWrite(session);
  const url = new URL(request.url);
  const origin = request.headers.get("Origin");
  const fetchSite = request.headers.get("Sec-Fetch-Site");
  if ((origin && origin !== url.origin) || fetchSite === "cross-site") {
    throw new ApiError(
      403,
      "cross_site_write",
      "Las operaciones de escritura deben ser del mismo origen.",
    );
  }
}

function csvCell(value: string | number | null): string {
  if (value === null) return "";
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

function ledgerCsv(productCode: string, entries: LedgerEntry[]): string {
  const header = [
    "producto",
    "fecha",
    "tipo",
    "estado",
    "importe_menor",
    "moneda",
    "descripcion",
    "fuente",
  ];
  const lines = [header.map(csvCell).join(",")];
  if (entries.length === 0) {
    lines.push(
      [productCode, null, null, null, null, null, "Sin movimientos", null].map(csvCell).join(","),
    );
  } else {
    for (const entry of entries) {
      lines.push(
        [
          productCode,
          entry.entryDate,
          entry.kind,
          entry.stage,
          entry.amountMinor,
          entry.currency,
          entry.description,
          entry.source,
        ]
          .map(csvCell)
          .join(","),
      );
    }
  }
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

async function route(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments[0] !== "api") throw new ApiError(404, "not_found", "Ruta no encontrada.");

  const session = await authenticate(request, env);
  const resource = segments[1];
  const id = segments[2];
  const action = segments[3];

  if (resource === "session" && request.method === "GET") return json(session);
  if (resource === "dashboard" && request.method === "GET") {
    return json(await getDashboard(env, url.searchParams));
  }
  if (resource === "finance" && request.method === "GET") {
    return json(await getFinanceSummary(env, url.searchParams));
  }
  if (resource === "integrations" && !id && request.method === "GET") {
    return json(await listIntegrations(env));
  }
  if (resource === "integrations" && id && action === "sync" && request.method === "POST") {
    requireWriteRequest(request, session);
    return json(await runIntegrationSync(env, id, "manual"));
  }
  if (resource === "analytics" && request.method === "GET") {
    return json(await getAnalyticsCenter(env, url.searchParams));
  }
  if (resource === "mappings") {
    if (request.method === "GET") return json(await listSourceMappings(env, url.searchParams));
    if (request.method === "POST") {
      requireWriteRequest(request, session);
      return json(
        await createSourceMapping(
          env,
          session,
          await parseJson(request, sourceMappingCreateSchema),
        ),
        { status: 201 },
      );
    }
  }
  if (resource === "revenue") {
    if (!id && request.method === "GET") return json(await getRevenueCenter(env, url.searchParams));
    if (id && action === "stage" && request.method === "PUT") {
      requireWriteRequest(request, session);
      return json(
        await transitionRevenueStage(
          env,
          session,
          id,
          await parseJson(request, revenueTransitionSchema),
        ),
      );
    }
  }
  if (resource === "time") {
    if (!id && request.method === "GET") return json(await listTimeEntries(env, url.searchParams));
    if (!id && request.method === "POST") {
      requireWriteRequest(request, session);
      return json(
        await createTimeEntry(env, session, await parseJson(request, timeEntryCreateSchema)),
        { status: 201 },
      );
    }
    if (id && request.method === "DELETE") {
      requireWriteRequest(request, session);
      await archiveTimeEntry(env, session, id);
      return json({ ok: true });
    }
  }
  if (resource === "time-summary" && request.method === "GET") {
    return json(await getTimeSummary(env, url.searchParams.get("product") ?? undefined));
  }
  if (resource === "rankings" && request.method === "GET") {
    return json(await getProfitabilityRankings(env));
  }
  if (resource === "automation" && request.method === "GET") {
    return json(await getAutomationData(env));
  }
  if (resource === "alerts" && id && request.method === "PATCH") {
    requireWriteRequest(request, session);
    const input = await parseJson(request, alertUpdateSchema);
    await updateAlertStatus(env, session, id, input.status);
    return json({ ok: true });
  }
  if (resource === "infrastructure") {
    if (!id && request.method === "GET") return json(await listInfrastructure(env));
    if (!id && request.method === "POST") {
      requireWriteRequest(request, session);
      return json(
        await createInfrastructure(
          env,
          session,
          await parseJson(request, infrastructureCreateSchema),
        ),
        { status: 201 },
      );
    }
    if (id && action === "check" && request.method === "POST") {
      requireWriteRequest(request, session);
      return json(await checkInfrastructureAsset(env, id));
    }
    if (id && request.method === "PUT") {
      requireWriteRequest(request, session);
      return json(
        await updateInfrastructure(
          env,
          session,
          id,
          await parseJson(request, infrastructureUpdateSchema),
        ),
      );
    }
    if (id && request.method === "DELETE") {
      requireWriteRequest(request, session);
      await archiveInfrastructure(env, session, id);
      return json({ ok: true });
    }
  }

  if (resource === "brands") {
    if (!id && request.method === "GET") {
      return json(await listBrands(env, url.searchParams.get("includeArchived") === "true"));
    }
    if (!id && request.method === "POST") {
      requireWriteRequest(request, session);
      return json(await createBrand(env, session, await parseJson(request, brandCreateSchema)), {
        status: 201,
      });
    }
    if (id && request.method === "PUT") {
      requireWriteRequest(request, session);
      return json(await updateBrand(env, session, id, await parseJson(request, brandUpdateSchema)));
    }
    if (id && request.method === "DELETE") {
      requireWriteRequest(request, session);
      await archiveBrand(env, session, id);
      return json({ ok: true });
    }
  }

  if (resource === "products") {
    if (!id && request.method === "GET") return json(await listProducts(env, url.searchParams));
    if (!id && request.method === "POST") {
      requireWriteRequest(request, session);
      return json(
        await createProduct(env, session, await parseJson(request, productCreateSchema)),
        {
          status: 201,
        },
      );
    }
    if (id && action === "export" && request.method === "GET") {
      const product = await getProduct(env, id);
      const params = new URLSearchParams({ product: id });
      const csv = ledgerCsv(product.code, await listAllLedgerEntries(env, params));
      return new Response(csv, {
        headers: {
          "Cache-Control": "no-store",
          "Content-Disposition": `attachment; filename="${product.code.toLowerCase()}-historial.csv"`,
          "Content-Type": "text/csv; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }
    if (id && request.method === "GET") return json(await getProductIntelligence(env, id));
    if (id && request.method === "PUT") {
      requireWriteRequest(request, session);
      return json(
        await updateProduct(env, session, id, await parseJson(request, productUpdateSchema)),
      );
    }
    if (id && request.method === "DELETE") {
      requireWriteRequest(request, session);
      await archiveProduct(env, session, id);
      return json({ ok: true });
    }
  }

  if (resource === "ledger") {
    if (!id && request.method === "GET") return json(await listLedger(env, url.searchParams));
    if (!id && request.method === "POST") {
      requireWriteRequest(request, session);
      return json(
        await createLedgerEntry(env, session, await parseJson(request, ledgerCreateSchema)),
        {
          status: 201,
        },
      );
    }
    if (id && request.method === "DELETE") {
      requireWriteRequest(request, session);
      await archiveLedgerEntry(env, session, id);
      return json({ ok: true });
    }
  }

  if (resource === "tasks") {
    if (!id && request.method === "GET") return json(await listTasks(env, url.searchParams));
    if (!id && request.method === "POST") {
      requireWriteRequest(request, session);
      return json(await createTask(env, session, await parseJson(request, taskCreateSchema)), {
        status: 201,
      });
    }
    if (id && request.method === "PUT") {
      requireWriteRequest(request, session);
      return json(await updateTask(env, session, id, await parseJson(request, taskUpdateSchema)));
    }
    if (id && request.method === "DELETE") {
      requireWriteRequest(request, session);
      await archiveTask(env, session, id);
      return json({ ok: true });
    }
  }

  throw new ApiError(404, "not_found", "Ruta no encontrada.");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await route(request, env);
    } catch (error) {
      return errorResponse(error, request);
    }
  },
  scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): void {
    ctx.waitUntil(runScheduledOperations(env));
  },
} satisfies ExportedHandler<Env>;
