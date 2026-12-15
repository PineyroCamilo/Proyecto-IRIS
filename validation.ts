import { z } from "zod";
import { isSafeExternalUrl } from "./urls";

const dateString = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), "Fecha inválida");
const secureUrl = z
  .url()
  .max(500)
  .refine(
    isSafeExternalUrl,
    "Solo se permiten URLs HTTPS públicas sin credenciales ni puertos no estándar.",
  );
const nullableUrl = z
  .union([secureUrl, z.literal(""), z.null()])
  .transform((value) => (value === "" ? null : value));
const nullableText = (max: number) =>
  z.union([z.string().trim().max(max), z.null()]).transform((value) => value || null);

export const brandCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
      .max(80),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
    domain: z
      .union([
        z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/),
        z.literal(""),
        z.null(),
      ])
      .transform((value) => value || null),
    description: z.string().trim().max(600).default(""),
  })
  .strict();

export const brandUpdateSchema = brandCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Debe indicar al menos un campo.");

export const productCreateSchema = z
  .object({
    brandId: z.string().trim().min(1).max(80),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2,4}-\d{3}$/),
    name: z.string().trim().min(2).max(120),
    lifecycle: z.enum(["planned", "development", "testing", "published", "paused", "archived"]),
    platform: z.string().trim().min(2).max(40),
    url: nullableUrl,
    monetization: z.string().trim().max(160).default(""),
    owner: nullableText(120),
    notes: z.string().trim().max(2000).default(""),
    description: z.string().trim().max(2000).default(""),
    launchDate: dateString.nullable().default(null),
    autonomyScore: z.number().int().min(0).max(100).nullable().default(null),
  })
  .strict();

export const productUpdateSchema = productCreateSchema
  .omit({ code: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Debe indicar al menos un campo.");

export const ledgerCreateSchema = z
  .object({
    productId: z.string().trim().min(1).max(80).nullable(),
    brandId: z.string().trim().min(1).max(80).nullable(),
    kind: z.enum(["revenue", "expense"]),
    stage: z.enum(["estimated", "confirmed", "received", "paid"]),
    amountMinor: z.number().int().positive().safe(),
    currency: z.enum(["USD", "UYU"]),
    entryDate: dateString,
    description: z.string().trim().min(2).max(500),
  })
  .strict()
  .refine((value) => value.productId !== null || value.brandId !== null, {
    message: "El movimiento debe estar asociado a una marca o producto.",
  })
  .refine(
    (value) =>
      value.stage === "estimated" ||
      value.stage === "confirmed" ||
      (value.kind === "revenue" && value.stage === "received") ||
      (value.kind === "expense" && value.stage === "paid"),
    {
      message: "El estado no corresponde al tipo de movimiento.",
      path: ["stage"],
    },
  );

export const taskCreateSchema = z
  .object({
    productId: z.string().trim().min(1).max(80).nullable(),
    title: z.string().trim().min(2).max(160),
    description: z.string().trim().max(2000).default(""),
    priority: z.enum(["low", "medium", "high", "critical"]),
    status: z.enum(["backlog", "planned", "in_progress", "done"]),
    owner: nullableText(120),
    dueDate: dateString.nullable(),
    estimatedHours: z.number().min(0).max(10000).nullable(),
    acceptanceCriteria: z.string().trim().max(2000).default(""),
  })
  .strict();

export const taskUpdateSchema = taskCreateSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Debe indicar al menos un campo.");

export const sourceMappingCreateSchema = z
  .object({
    productId: z.string().trim().min(1).max(80).nullable(),
    integrationId: z.string().trim().min(1).max(80),
    sourceType: z.enum(["analytics", "revenue"]),
    scopeKey: z
      .string()
      .trim()
      .min(2)
      .max(255)
      .regex(/^[A-Za-z0-9_./:=-]+$/),
    externalScope: z
      .string()
      .trim()
      .min(2)
      .max(255)
      .regex(/^[A-Za-z0-9_./:=-]+$/),
    streamId: nullableText(120),
    metricFamily: z.string().trim().min(2).max(80),
    allocationRule: z.enum(["direct", "unattributed", "manual"]),
    config: z.record(z.string(), z.unknown()).default({}),
  })
  .strict();

export const revenueTransitionSchema = z
  .object({
    stage: z.enum(["confirmed", "received"]),
    reason: z.string().trim().min(2).max(500),
  })
  .strict();

export const timeEntryCreateSchema = z
  .object({
    productId: z.string().trim().min(1).max(80).nullable(),
    brandId: z.string().trim().min(1).max(80).nullable(),
    activity: z.enum(["development", "maintenance", "administration", "support"]),
    minutes: z.number().int().positive().max(1440),
    entryDate: dateString,
    hourlyCostMinor: z.number().int().min(0).safe().nullable(),
    currency: z.enum(["USD", "UYU"]).nullable(),
    notes: z.string().trim().max(1000).default(""),
  })
  .strict()
  .refine((value) => value.productId !== null || value.brandId !== null, {
    message: "El tiempo debe estar asociado a una marca o producto.",
  })
  .refine(
    (value) =>
      (value.hourlyCostMinor === null && value.currency === null) ||
      (value.hourlyCostMinor !== null && value.currency !== null),
    { message: "El costo horario y la moneda deben indicarse juntos." },
  );

const infrastructureSchema = z
  .object({
    productId: z.string().trim().min(1).max(80).nullable(),
    brandId: z.string().trim().min(1).max(80).nullable(),
    assetType: z.enum([
      "domain",
      "repository",
      "production_url",
      "staging_url",
      "cloudflare_service",
    ]),
    name: z.string().trim().min(2).max(160),
    url: nullableUrl,
    environment: z.enum(["development", "staging", "production"]),
    recurringCostMinor: z.number().int().min(0).safe().nullable(),
    currency: z.enum(["USD", "UYU"]).nullable(),
    renewalDate: dateString.nullable(),
    notes: z.string().trim().max(1000).default(""),
  })
  .strict();

export const infrastructureCreateSchema = infrastructureSchema.refine(
  (value) =>
    (value.recurringCostMinor === null && value.currency === null) ||
    (value.recurringCostMinor !== null && value.currency !== null),
  { message: "El costo recurrente y la moneda deben indicarse juntos." },
);

export const infrastructureUpdateSchema = infrastructureSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, "Debe indicar al menos un campo.")
  .refine(
    (value) => {
      const hasCost = value.recurringCostMinor !== undefined;
      const hasCurrency = value.currency !== undefined;
      if (!hasCost && !hasCurrency) return true;
      return (
        hasCost &&
        hasCurrency &&
        ((value.recurringCostMinor === null && value.currency === null) ||
          (value.recurringCostMinor !== null && value.currency !== null))
      );
    },
    { message: "El costo recurrente y la moneda deben actualizarse juntos." },
  );

export const alertUpdateSchema = z.object({ status: z.enum(["read", "resolved"]) }).strict();

export type BrandCreateInput = z.infer<typeof brandCreateSchema>;
export type BrandUpdateInput = z.infer<typeof brandUpdateSchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type LedgerCreateInput = z.infer<typeof ledgerCreateSchema>;
export type TaskCreateInput = z.infer<typeof taskCreateSchema>;
export type TaskUpdateInput = z.infer<typeof taskUpdateSchema>;
export type SourceMappingCreateInput = z.infer<typeof sourceMappingCreateSchema>;
export type RevenueTransitionInput = z.infer<typeof revenueTransitionSchema>;
export type TimeEntryCreateInput = z.infer<typeof timeEntryCreateSchema>;
export type InfrastructureCreateInput = z.infer<typeof infrastructureCreateSchema>;
export type InfrastructureUpdateInput = z.infer<typeof infrastructureUpdateSchema>;
