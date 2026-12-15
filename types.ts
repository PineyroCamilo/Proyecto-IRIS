export type Role = "owner" | "admin" | "collaborator" | "viewer";
export type Lifecycle = "planned" | "development" | "testing" | "published" | "paused" | "archived";
export type Currency = "USD" | "UYU";
export type LedgerKind = "revenue" | "expense";
export type LedgerStage = "estimated" | "confirmed" | "received" | "paid";
export type TaskPriority = "low" | "medium" | "high" | "critical";
export type TaskStatus = "backlog" | "planned" | "in_progress" | "done";
export type IntegrationStatus = "disconnected" | "connected" | "stale" | "error";
export type TimeActivity = "development" | "maintenance" | "administration" | "support";
export type RevenueStage = "estimated" | "confirmed" | "received";
export type SyncStatus = "running" | "success" | "error" | "skipped";
export type AlertStatus = "open" | "read" | "resolved";
export type HealthStatus = "unknown" | "up" | "degraded" | "down";

export interface Session {
  email: string;
  role: Role;
  displayName: string;
  environment: string;
}

export interface Brand {
  id: string;
  slug: string;
  name: string;
  color: string;
  logoPath: string | null;
  domain: string | null;
  description: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  productCount?: number;
  activeProductCount?: number;
}

export interface Product {
  id: string;
  brandId: string;
  brandName: string;
  brandColor: string;
  code: string;
  name: string;
  lifecycle: Lifecycle;
  platform: string;
  url: string | null;
  monetization: string;
  owner: string | null;
  notes: string;
  description: string;
  launchDate: string | null;
  autonomyScore: number | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerEntry {
  id: string;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  brandId: string | null;
  brandName: string | null;
  kind: LedgerKind;
  stage: LedgerStage;
  amountMinor: number;
  currency: Currency;
  entryDate: string;
  description: string;
  source: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RoadmapTask {
  id: string;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  title: string;
  description: string;
  priority: TaskPriority;
  status: TaskStatus;
  owner: string | null;
  dueDate: string | null;
  estimatedHours: number | null;
  acceptanceCriteria: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Integration {
  id: string;
  provider: string;
  displayName: string;
  status: IntegrationStatus;
  config: Record<string, unknown>;
  lastSuccessAt: string | null;
  lastError: string | null;
  updatedAt: string;
}

export interface SourceMapping {
  id: string;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  integrationId: string;
  provider: string;
  displayName: string;
  sourceType: "analytics" | "revenue";
  scopeKey: string;
  externalScope: string;
  streamId: string | null;
  metricFamily: string;
  allocationRule: "direct" | "unattributed" | "manual";
  config: Record<string, unknown>;
  verifiedAt: string | null;
  active: boolean;
  updatedAt: string;
}

export interface AnalyticsPoint {
  date: string;
  activeUsers: number | null;
  totalUsers: number | null;
  sessions: number | null;
  pageViews: number | null;
  sourceCount: number;
}

export interface AnalyticsCountry {
  countryCode: string;
  countryName: string;
  activeUsers: number | null;
  sessions: number | null;
  pageViews: number | null;
  sourceCount: number;
}

export interface MetricComparison {
  current: number | null;
  previous: number | null;
  changePercent: number | null;
}

export interface AnalyticsCenterData {
  period: { from: string; to: string; previousFrom: string; previousTo: string };
  points: AnalyticsPoint[];
  countries: AnalyticsCountry[];
  totals: {
    activeUsers: number | null;
    totalUsers: number | null;
    sessions: number | null;
    pageViews: number | null;
    uniqueMetricsComparable: boolean;
  };
  comparisons: {
    sessions: MetricComparison;
    pageViews: MetricComparison;
  };
  sourceCount: number;
  lastUpdatedAt: string | null;
  coverage: "empty" | "partial" | "complete";
}

export interface RevenueRecord {
  id: string;
  mappingId: string | null;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  provider: string;
  externalId: string;
  externalScope: string;
  revenueDate: string;
  stage: RevenueStage;
  amountMinor: number;
  currency: Currency;
  attributionStatus: "attributed" | "unattributed";
  sourceUpdatedAt: string | null;
  updatedAt: string;
}

export interface RevenueCurrencySummary {
  currency: Currency;
  estimatedMinor: number;
  confirmedMinor: number;
  receivedMinor: number;
  unattributedMinor: number;
  recordCount: number;
}

export interface RevenueCenterData {
  records: PagedResult<RevenueRecord>;
  summary: RevenueCurrencySummary[];
}

export interface TimeEntry {
  id: string;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  brandId: string | null;
  brandName: string | null;
  activity: TimeActivity;
  minutes: number;
  entryDate: string;
  hourlyCostMinor: number | null;
  currency: Currency | null;
  notes: string;
  archivedAt: string | null;
  createdAt: string;
}

export interface TimeSummary {
  totalMinutes: number;
  maintenanceMinutesCurrentMonth: number;
  imputedCosts: Array<{ currency: Currency; costMinor: number }>;
}

export interface ProfitabilityRow {
  productId: string;
  code: string;
  name: string;
  brandName: string;
  currency: Currency | null;
  revenueRecognizedMinor: number | null;
  expenseRecognizedMinor: number | null;
  operatingResultMinor: number | null;
  minutes: number;
  maintenanceMinutes: number;
  profitPerHourMinor: number | null;
  investmentRecoveryPercent: number | null;
  growthPercent: number | null;
  autonomyScore: number | null;
}

export interface SyncRun {
  id: string;
  integrationId: string | null;
  provider: string;
  triggerType: "cron" | "manual" | "test";
  status: SyncStatus;
  startedAt: string;
  completedAt: string | null;
  recordsProcessed: number;
  errorMessage: string | null;
  nextScheduledAt: string | null;
}

export interface Alert {
  id: string;
  alertType: "sync_error" | "stale_source" | "product_down" | "expense_spike";
  severity: "info" | "warning" | "critical";
  status: AlertStatus;
  dedupeKey: string;
  entityType: string;
  entityId: string;
  title: string;
  message: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface HealthCheck {
  checkedAt: string;
  status: HealthStatus;
  httpStatus: number | null;
  latencyMs: number | null;
  errorMessage: string | null;
}

export interface InfrastructureAsset {
  id: string;
  productId: string | null;
  productCode: string | null;
  productName: string | null;
  brandId: string | null;
  brandName: string | null;
  assetType: "domain" | "repository" | "production_url" | "staging_url" | "cloudflare_service";
  name: string;
  url: string | null;
  environment: "development" | "staging" | "production";
  recurringCostMinor: number | null;
  currency: Currency | null;
  renewalDate: string | null;
  notes: string;
  latestCheck: HealthCheck | null;
  archivedAt: string | null;
}

export interface AutomationData {
  integrations: Integration[];
  runs: SyncRun[];
  alerts: Alert[];
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface CurrencySummary {
  currency: Currency;
  revenueRecognizedMinor: number;
  revenueEstimatedMinor: number;
  expenseRecognizedMinor: number;
  expenseEstimatedMinor: number;
  operatingResultMinor: number;
  entryCount: number;
}

export interface DashboardData {
  period: { from: string; to: string };
  coverage: {
    analytics: "unknown" | "partial" | "complete";
    finance: "empty" | "partial";
  };
  brands: Brand[];
  products: Product[];
  finance: CurrencySummary[];
  counts: {
    products: number;
    publishedProducts: number;
    connectedIntegrations: number;
    totalIntegrations: number;
  };
}

export interface ProductDetail {
  product: Product;
  finance: CurrencySummary[];
  tasks: RoadmapTask[];
  analytics: AnalyticsCenterData;
  mappings: SourceMapping[];
  time: {
    totalMinutes: number;
    maintenanceMinutesCurrentMonth: number;
    imputedCosts: Array<{ currency: Currency; costMinor: number }>;
  };
  profitability: ProfitabilityRow[];
  availability: HealthCheck | null;
}

export interface ApiEnvelope<T> {
  data: T;
}

export interface ApiFailure {
  error: { code: string; message: string; details?: unknown };
}
