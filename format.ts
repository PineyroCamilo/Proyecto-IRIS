import type { Currency, Lifecycle, TaskPriority, TaskStatus } from "./types";

const moneyFormatters = new Map<Currency, Intl.NumberFormat>();

export function formatMoney(amountMinor: number, currency: Currency): string {
  let formatter = moneyFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("es-UY", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    moneyFormatters.set(currency, formatter);
  }
  return formatter.format(amountMinor / 100);
}

export function parseMoneyToMinor(value: string): number | null {
  const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [units = "0", cents = ""] = normalized.split(".");
  const amount = Number(units) * 100 + Number(cents.padEnd(2, "0"));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}

export function formatDate(value: string | null): string {
  if (!value) return "Sin fecha";
  const date = new Date(`${value.length === 10 ? `${value}T00:00:00` : value}`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-UY", { dateStyle: "medium" }).format(date);
}

export function formatDateTime(value: string | null): string {
  if (!value) return "Nunca";
  const date = new Date(value.endsWith("Z") ? value : `${value}Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("es-UY", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export const lifecycleLabels: Record<Lifecycle, string> = {
  planned: "Planificado",
  development: "En desarrollo",
  testing: "En pruebas",
  published: "Publicado",
  paused: "Pausado",
  archived: "Archivado",
};

export const taskStatusLabels: Record<TaskStatus, string> = {
  backlog: "Backlog",
  planned: "Planificada",
  in_progress: "En curso",
  done: "Terminada",
};

export const priorityLabels: Record<TaskPriority, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  critical: "Crítica",
};

export function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function dateRangeForPreset(preset: string): { from: string; to: string } {
  const today = new Date();
  const to = isoDate(today);
  const from = new Date(today);
  if (preset === "today") return { from: to, to };
  if (preset === "7d") from.setUTCDate(from.getUTCDate() - 6);
  else if (preset === "year") from.setUTCMonth(0, 1);
  else if (preset === "month") from.setUTCDate(1);
  else from.setUTCDate(from.getUTCDate() - 29);
  return { from: isoDate(from), to };
}
