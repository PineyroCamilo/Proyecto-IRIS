import type {
  Brand,
  CurrencySummary,
  DashboardData,
  Integration,
  LedgerEntry,
  PagedResult,
  Product,
  RoadmapTask,
  Session,
} from "../src/lib/types";
import { ApiError } from "./http";
import type {
  BrandCreateInput,
  BrandUpdateInput,
  LedgerCreateInput,
  ProductCreateInput,
  ProductUpdateInput,
  TaskCreateInput,
  TaskUpdateInput,
} from "./validation";

interface CountRow {
  count: number;
}

interface IntegrationRow extends Omit<Integration, "config"> {
  configJson: string;
}

export function auditStatement(
  env: Env,
  session: Session,
  action: string,
  entityType: string,
  entityId: string,
  changes: unknown,
): D1PreparedStatement {
  return env.DB.prepare(
    `INSERT INTO audit_events
      (id, actor_email, action, entity_type, entity_id, changes_json)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).bind(crypto.randomUUID(), session.email, action, entityType, entityId, JSON.stringify(changes));
}

export async function auditedWrite(
  env: Env,
  statement: D1PreparedStatement,
  session: Session,
  action: string,
  entityType: string,
  entityId: string,
  changes: unknown,
): Promise<void> {
  await env.DB.batch([
    statement,
    auditStatement(env, session, action, entityType, entityId, changes),
  ]);
}

export async function listBrands(env: Env, includeArchived = false): Promise<Brand[]> {
  const where = includeArchived ? "" : "WHERE b.archived_at IS NULL";
  const result = await env.DB.prepare(
    `SELECT
       b.id, b.slug, b.name, b.color, b.logo_path AS logoPath, b.domain,
       b.description, b.archived_at AS archivedAt, b.created_at AS createdAt,
       b.updated_at AS updatedAt,
       COUNT(p.id) AS productCount,
       SUM(CASE WHEN p.archived_at IS NULL AND p.lifecycle = 'published' THEN 1 ELSE 0 END) AS activeProductCount
     FROM brands b
     LEFT JOIN products p ON p.brand_id = b.id
     ${where}
     GROUP BY b.id
     ORDER BY b.created_at, b.name`,
  ).all<Brand>();
  return result.results;
}

export async function getBrand(env: Env, id: string): Promise<Brand> {
  const row = await env.DB.prepare(
    `SELECT id, slug, name, color, logo_path AS logoPath, domain, description,
            archived_at AS archivedAt, created_at AS createdAt, updated_at AS updatedAt
     FROM brands WHERE id = ?`,
  )
    .bind(id)
    .first<Brand>();
  if (!row) throw new ApiError(404, "not_found", "La marca no existe.");
  return row;
}

export async function createBrand(
  env: Env,
  session: Session,
  input: BrandCreateInput,
): Promise<Brand> {
  const id = crypto.randomUUID();
  const statement = env.DB.prepare(
    `INSERT INTO brands (id, slug, name, color, domain, description)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).bind(id, input.slug, input.name, input.color, input.domain, input.description);
  await auditedWrite(env, statement, session, "create", "brand", id, input);
  return getBrand(env, id);
}

export async function updateBrand(
  env: Env,
  session: Session,
  id: string,
  input: BrandUpdateInput,
): Promise<Brand> {
  await getBrand(env, id);
  const fields: string[] = [];
  const values: unknown[] = [];
  const mapping: Record<keyof BrandUpdateInput, string> = {
    name: "name",
    slug: "slug",
    color: "color",
    domain: "domain",
    description: "description",
  };
  for (const key of Object.keys(input) as (keyof BrandUpdateInput)[]) {
    fields.push(`${mapping[key]} = ?`);
    values.push(input[key]);
  }
  fields.push("updated_at = datetime('now')");
  const statement = env.DB.prepare(`UPDATE brands SET ${fields.join(", ")} WHERE id = ?`).bind(
    ...values,
    id,
  );
  await auditedWrite(env, statement, session, "update", "brand", id, input);
  return getBrand(env, id);
}

export async function archiveBrand(env: Env, session: Session, id: string): Promise<void> {
  await getBrand(env, id);
  const active = await env.DB.prepare(
    "SELECT COUNT(*) AS count FROM products WHERE brand_id = ? AND archived_at IS NULL",
  )
    .bind(id)
    .first<CountRow>();
  if ((active?.count ?? 0) > 0) {
    throw new ApiError(
      409,
      "brand_has_products",
      "Archiva primero los productos activos de la marca.",
    );
  }
  const statement = env.DB.prepare(
    "UPDATE brands SET archived_at = datetime('now'), updated_at = datetime('now') WHERE id = ?",
  ).bind(id);
  await auditedWrite(env, statement, session, "archive", "brand", id, {});
}

const productSelect = `SELECT
  p.id, p.brand_id AS brandId, b.name AS brandName, b.color AS brandColor,
  p.code, p.name, p.lifecycle, p.platform, p.url, p.monetization, p.owner, p.notes,
  p.description, p.launch_date AS launchDate, p.autonomy_score AS autonomyScore,
  p.archived_at AS archivedAt, p.created_at AS createdAt, p.updated_at AS updatedAt
FROM products p JOIN brands b ON b.id = p.brand_id`;

export async function listProducts(env: Env, params: URLSearchParams): Promise<Product[]> {
  const conditions: string[] = [];
  const values: unknown[] = [];
  if (params.get("includeArchived") !== "true") conditions.push("p.archived_at IS NULL");
  const brand = params.get("brand");
  if (brand) {
    conditions.push("p.brand_id = ?");
    values.push(brand);
  }
  const lifecycle = params.get("lifecycle");
  if (lifecycle) {
    conditions.push("p.lifecycle = ?");
    values.push(lifecycle);
  }
  const search = params.get("search")?.trim();
  if (search) {
    conditions.push("(lower(p.name) LIKE ? OR lower(p.code) LIKE ?)");
    values.push(`%${search.toLowerCase()}%`, `%${search.toLowerCase()}%`);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const result = await env.DB.prepare(`${productSelect} ${where} ORDER BY p.code`)
    .bind(...values)
    .all<Product>();
  return result.results;
}

export async function getProduct(env: Env, id: string): Promise<Product> {
  const row = await env.DB.prepare(`${productSelect} WHERE p.id = ?`).bind(id).first<Product>();
  if (!row) throw new ApiError(404, "not_found", "El producto no existe.");
  return row;
}

export async function createProduct(
  env: Env,
  session: Session,
  input: ProductCreateInput,
): Promise<Product> {
  await getBrand(env, input.brandId);
  const id = crypto.randomUUID();
  const statement = env.DB.prepare(
    `INSERT INTO products
      (id, brand_id, code, name, lifecycle, platform, url, monetization, owner, notes,
       description, launch_date, autonomy_score)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    input.brandId,
    input.code,
    input.name,
    input.lifecycle,
    input.platform,
    input.url,
    input.monetization,
    input.owner,
    input.notes,
    input.description,
    input.launchDate,
    input.autonomyScore,
  );
  await auditedWrite(env, statement, session, "create", "product", id, input);
  return getProduct(env, id);
}

export async function updateProduct(
  env: Env,
  session: Session,
  id: string,
  input: ProductUpdateInput,
): Promise<Product> {
  await getProduct(env, id);
  if (input.brandId) await getBrand(env, input.brandId);
  const fields: string[] = [];
  const values: unknown[] = [];
  const mapping: Record<keyof ProductUpdateInput, string> = {
    brandId: "brand_id",
    name: "name",
    lifecycle: "lifecycle",
    platform: "platform",
    url: "url",
    monetization: "monetization",
    owner: "owner",
    notes: "notes",
    description: "description",
    launchDate: "launch_date",
    autonomyScore: "autonomy_score",
  };
  for (const key of Object.keys(input) as (keyof ProductUpdateInput)[]) {
    fields.push(`${mapping[key]} = ?`);
    values.push(input[key]);
  }
  fields.push("updated_at = datetime('now')");
  const statement = env.DB.prepare(`UPDATE products SET ${fields.join(", ")} WHERE id = ?`).bind(
    ...values,
    id,
  );
  await auditedWrite(env, statement, session, "update", "product", id, input);
  return getProduct(env, id);
}

export async function archiveProduct(env: Env, session: Session, id: string): Promise<void> {
  await getProduct(env, id);
  const statement = env.DB.prepare(
    `UPDATE products
     SET archived_at = datetime('now'), lifecycle = 'archived', updated_at = datetime('now')
     WHERE id = ?`,
  ).bind(id);
  await auditedWrite(env, statement, session, "archive", "product", id, {});
}

const ledgerSelect = `SELECT
  l.id, l.product_id AS productId, p.code AS productCode, p.name AS productName,
  COALESCE(l.brand_id, p.brand_id) AS brandId, b.name AS brandName,
  l.kind, l.stage, l.amount_minor AS amountMinor, l.currency,
  l.entry_date AS entryDate, l.description, l.source,
  l.archived_at AS archivedAt, l.created_at AS createdAt, l.updated_at AS updatedAt
FROM ledger_entries l
LEFT JOIN products p ON p.id = l.product_id
LEFT JOIN brands b ON b.id = COALESCE(l.brand_id, p.brand_id)`;

export async function listLedger(
  env: Env,
  params: URLSearchParams,
): Promise<PagedResult<LedgerEntry>> {
  const conditions: string[] = [];
  const values: unknown[] = [];
  if (params.get("includeArchived") !== "true") conditions.push("l.archived_at IS NULL");
  for (const [param, column] of [
    ["product", "l.product_id"],
    ["currency", "l.currency"],
    ["kind", "l.kind"],
  ] as const) {
    const value = params.get(param);
    if (value) {
      conditions.push(`${column} = ?`);
      values.push(value);
    }
  }
  const brand = params.get("brand");
  if (brand) {
    conditions.push("COALESCE(l.brand_id, p.brand_id) = ?");
    values.push(brand);
  }
  const from = params.get("from");
  if (from) {
    conditions.push("l.entry_date >= ?");
    values.push(from);
  }
  const to = params.get("to");
  if (to) {
    conditions.push("l.entry_date <= ?");
    values.push(to);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const limitValue = Number(params.get("limit") ?? "50");
  const offsetValue = Number(params.get("offset") ?? "0");
  const limit = Number.isInteger(limitValue) ? Math.min(Math.max(limitValue, 1), 100) : 50;
  const offset = Number.isInteger(offsetValue) ? Math.max(offsetValue, 0) : 0;
  const [result, count] = await Promise.all([
    env.DB.prepare(
      `${ledgerSelect} ${where} ORDER BY l.entry_date DESC, l.created_at DESC LIMIT ? OFFSET ?`,
    )
      .bind(...values, limit, offset)
      .all<LedgerEntry>(),
    env.DB.prepare(
      `SELECT COUNT(*) AS count
       FROM ledger_entries l
       LEFT JOIN products p ON p.id = l.product_id
       LEFT JOIN brands b ON b.id = COALESCE(l.brand_id, p.brand_id)
       ${where}`,
    )
      .bind(...values)
      .first<CountRow>(),
  ]);
  return {
    items: result.results,
    total: count?.count ?? 0,
    limit,
    offset,
  };
}

export async function listAllLedgerEntries(
  env: Env,
  params: URLSearchParams,
): Promise<LedgerEntry[]> {
  const items: LedgerEntry[] = [];
  let offset = 0;
  while (true) {
    const pageParams = new URLSearchParams(params);
    pageParams.set("limit", "100");
    pageParams.set("offset", String(offset));
    const page = await listLedger(env, pageParams);
    items.push(...page.items);
    offset += page.items.length;
    if (offset >= page.total || page.items.length === 0) return items;
  }
}

export async function getFinanceSummary(
  env: Env,
  params: URLSearchParams,
): Promise<CurrencySummary[]> {
  const ledgerConditions = ["l.archived_at IS NULL"];
  const revenueConditions: string[] = [];
  const ledgerValues: unknown[] = [];
  const revenueValues: unknown[] = [];
  const from = params.get("from");
  const to = params.get("to");
  const brand = params.get("brand");
  const product = params.get("product");
  if (from) {
    ledgerConditions.push("l.entry_date >= ?");
    revenueConditions.push("r.revenue_date >= ?");
    ledgerValues.push(from);
    revenueValues.push(from);
  }
  if (to) {
    ledgerConditions.push("l.entry_date <= ?");
    revenueConditions.push("r.revenue_date <= ?");
    ledgerValues.push(to);
    revenueValues.push(to);
  }
  if (brand) {
    ledgerConditions.push("COALESCE(l.brand_id, lp.brand_id) = ?");
    revenueConditions.push("rp.brand_id = ?");
    ledgerValues.push(brand);
    revenueValues.push(brand);
  }
  if (product) {
    ledgerConditions.push("l.product_id = ?");
    revenueConditions.push("r.product_id = ?");
    ledgerValues.push(product);
    revenueValues.push(product);
  }
  const revenueWhere =
    revenueConditions.length > 0 ? `WHERE ${revenueConditions.join(" AND ")}` : "";
  const result = await env.DB.prepare(
    `WITH movements AS (
       SELECT l.currency, l.kind, l.stage, l.amount_minor AS amountMinor
       FROM ledger_entries l
       LEFT JOIN products lp ON lp.id = l.product_id
       WHERE ${ledgerConditions.join(" AND ")}
       UNION ALL
       SELECT r.currency, 'revenue' AS kind, r.stage, r.amount_minor AS amountMinor
       FROM revenue_records r
       LEFT JOIN products rp ON rp.id = r.product_id
       ${revenueWhere}
     )
     SELECT
       currency,
       SUM(CASE WHEN kind = 'revenue' AND stage IN ('confirmed', 'received') THEN amountMinor ELSE 0 END) AS revenueRecognizedMinor,
       SUM(CASE WHEN kind = 'revenue' AND stage = 'estimated' THEN amountMinor ELSE 0 END) AS revenueEstimatedMinor,
       SUM(CASE WHEN kind = 'expense' AND stage IN ('confirmed', 'paid') THEN amountMinor ELSE 0 END) AS expenseRecognizedMinor,
       SUM(CASE WHEN kind = 'expense' AND stage = 'estimated' THEN amountMinor ELSE 0 END) AS expenseEstimatedMinor,
       COUNT(*) AS entryCount
     FROM movements
     GROUP BY currency
     ORDER BY currency`,
  )
    .bind(...ledgerValues, ...revenueValues)
    .all<Omit<CurrencySummary, "operatingResultMinor">>();
  return result.results.map((row) => ({
    ...row,
    operatingResultMinor: row.revenueRecognizedMinor - row.expenseRecognizedMinor,
  }));
}

export async function createLedgerEntry(
  env: Env,
  session: Session,
  input: LedgerCreateInput,
): Promise<LedgerEntry> {
  if (input.productId) await getProduct(env, input.productId);
  if (input.brandId) await getBrand(env, input.brandId);
  const id = crypto.randomUUID();
  const statement = env.DB.prepare(
    `INSERT INTO ledger_entries
      (id, product_id, brand_id, kind, stage, amount_minor, currency, entry_date, description, source)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'manual')`,
  ).bind(
    id,
    input.productId,
    input.brandId,
    input.kind,
    input.stage,
    input.amountMinor,
    input.currency,
    input.entryDate,
    input.description,
  );
  await auditedWrite(env, statement, session, "create", "ledger_entry", id, input);
  const row = await env.DB.prepare(`${ledgerSelect} WHERE l.id = ?`).bind(id).first<LedgerEntry>();
  if (!row) throw new ApiError(500, "write_failed", "No se pudo recuperar el movimiento creado.");
  return row;
}

export async function archiveLedgerEntry(env: Env, session: Session, id: string): Promise<void> {
  const exists = await env.DB.prepare("SELECT id FROM ledger_entries WHERE id = ?")
    .bind(id)
    .first();
  if (!exists) throw new ApiError(404, "not_found", "El movimiento no existe.");
  const statement = env.DB.prepare(
    "UPDATE ledger_entries SET archived_at = datetime('now'), updated_at = datetime('now') WHERE id = ?",
  ).bind(id);
  await auditedWrite(env, statement, session, "archive", "ledger_entry", id, {});
}

const taskSelect = `SELECT
  t.id, t.product_id AS productId, p.code AS productCode, p.name AS productName,
  t.title, t.description, t.priority, t.status, t.owner, t.due_date AS dueDate,
  t.estimated_hours AS estimatedHours, t.acceptance_criteria AS acceptanceCriteria,
  t.archived_at AS archivedAt, t.created_at AS createdAt, t.updated_at AS updatedAt
FROM roadmap_tasks t LEFT JOIN products p ON p.id = t.product_id`;

export async function listTasks(env: Env, params: URLSearchParams): Promise<RoadmapTask[]> {
  const conditions: string[] = [];
  const values: unknown[] = [];
  if (params.get("includeArchived") !== "true") conditions.push("t.archived_at IS NULL");
  const product = params.get("product");
  if (product) {
    conditions.push("t.product_id = ?");
    values.push(product);
  }
  const status = params.get("status");
  if (status) {
    conditions.push("t.status = ?");
    values.push(status);
  }
  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
  const result = await env.DB.prepare(
    `${taskSelect} ${where}
     ORDER BY CASE t.priority WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
              t.due_date IS NULL, t.due_date, t.created_at`,
  )
    .bind(...values)
    .all<RoadmapTask>();
  return result.results;
}

export async function createTask(
  env: Env,
  session: Session,
  input: TaskCreateInput,
): Promise<RoadmapTask> {
  if (input.productId) await getProduct(env, input.productId);
  const id = crypto.randomUUID();
  const statement = env.DB.prepare(
    `INSERT INTO roadmap_tasks
      (id, product_id, title, description, priority, status, owner, due_date, estimated_hours, acceptance_criteria)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(
    id,
    input.productId,
    input.title,
    input.description,
    input.priority,
    input.status,
    input.owner,
    input.dueDate,
    input.estimatedHours,
    input.acceptanceCriteria,
  );
  await auditedWrite(env, statement, session, "create", "roadmap_task", id, input);
  const row = await env.DB.prepare(`${taskSelect} WHERE t.id = ?`).bind(id).first<RoadmapTask>();
  if (!row) throw new ApiError(500, "write_failed", "No se pudo recuperar la tarea creada.");
  return row;
}

export async function updateTask(
  env: Env,
  session: Session,
  id: string,
  input: TaskUpdateInput,
): Promise<RoadmapTask> {
  const exists = await env.DB.prepare("SELECT id FROM roadmap_tasks WHERE id = ?").bind(id).first();
  if (!exists) throw new ApiError(404, "not_found", "La tarea no existe.");
  if (input.productId) await getProduct(env, input.productId);
  const fields: string[] = [];
  const values: unknown[] = [];
  const mapping: Record<keyof TaskUpdateInput, string> = {
    productId: "product_id",
    title: "title",
    description: "description",
    priority: "priority",
    status: "status",
    owner: "owner",
    dueDate: "due_date",
    estimatedHours: "estimated_hours",
    acceptanceCriteria: "acceptance_criteria",
  };
  for (const key of Object.keys(input) as (keyof TaskUpdateInput)[]) {
    fields.push(`${mapping[key]} = ?`);
    values.push(input[key]);
  }
  fields.push("updated_at = datetime('now')");
  const statement = env.DB.prepare(
    `UPDATE roadmap_tasks SET ${fields.join(", ")} WHERE id = ?`,
  ).bind(...values, id);
  await auditedWrite(env, statement, session, "update", "roadmap_task", id, input);
  const row = await env.DB.prepare(`${taskSelect} WHERE t.id = ?`).bind(id).first<RoadmapTask>();
  if (!row) throw new ApiError(500, "write_failed", "No se pudo recuperar la tarea actualizada.");
  return row;
}

export async function archiveTask(env: Env, session: Session, id: string): Promise<void> {
  const exists = await env.DB.prepare("SELECT id FROM roadmap_tasks WHERE id = ?").bind(id).first();
  if (!exists) throw new ApiError(404, "not_found", "La tarea no existe.");
  const statement = env.DB.prepare(
    "UPDATE roadmap_tasks SET archived_at = datetime('now'), updated_at = datetime('now') WHERE id = ?",
  ).bind(id);
  await auditedWrite(env, statement, session, "archive", "roadmap_task", id, {});
}

export async function listIntegrations(env: Env): Promise<Integration[]> {
  const result = await env.DB.prepare(
    `SELECT id, provider, display_name AS displayName, status,
            config_nonsecret AS configJson, last_success_at AS lastSuccessAt,
            last_error AS lastError, updated_at AS updatedAt
     FROM integrations ORDER BY display_name`,
  ).all<IntegrationRow>();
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
      provider: row.provider,
      displayName: row.displayName,
      status: row.status,
      config,
      lastSuccessAt: row.lastSuccessAt,
      lastError: row.lastError,
      updatedAt: row.updatedAt,
    };
  });
}

export async function getDashboard(env: Env, params: URLSearchParams): Promise<DashboardData> {
  const today = new Date().toISOString().slice(0, 10);
  const fromDate = new Date();
  fromDate.setUTCDate(fromDate.getUTCDate() - 29);
  const from = params.get("from") ?? fromDate.toISOString().slice(0, 10);
  const to = params.get("to") ?? today;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) {
    throw new ApiError(422, "invalid_period", "El período solicitado no es válido.");
  }

  const productParams = new URLSearchParams();
  const brand = params.get("brand");
  const product = params.get("product");
  if (brand) productParams.set("brand", brand);
  const products = await listProducts(env, productParams);
  const brands = await listBrands(env);

  const ledgerParams = new URLSearchParams({ from, to });
  if (brand) ledgerParams.set("brand", brand);
  if (product) ledgerParams.set("product", product);
  const finance = await getFinanceSummary(env, ledgerParams);
  const integrations = await listIntegrations(env);
  const visibleProducts = product ? products.filter((item) => item.id === product) : products;

  return {
    period: { from, to },
    coverage: {
      analytics: "unknown",
      finance: finance.reduce((sum, item) => sum + item.entryCount, 0) === 0 ? "empty" : "partial",
    },
    brands,
    products: visibleProducts,
    finance,
    counts: {
      products: visibleProducts.length,
      publishedProducts: visibleProducts.filter((item) => item.lifecycle === "published").length,
      connectedIntegrations: integrations.filter((item) => item.status === "connected").length,
      totalIntegrations: integrations.length,
    },
  };
}
