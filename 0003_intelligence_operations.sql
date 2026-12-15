ALTER TABLE products ADD COLUMN description TEXT NOT NULL DEFAULT '';
ALTER TABLE products ADD COLUMN launch_date TEXT;
ALTER TABLE products ADD COLUMN autonomy_score INTEGER CHECK (
  autonomy_score IS NULL OR (autonomy_score >= 0 AND autonomy_score <= 100)
);

CREATE TABLE IF NOT EXISTS source_mappings (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES products(id),
  integration_id TEXT NOT NULL REFERENCES integrations(id),
  source_type TEXT NOT NULL CHECK (source_type IN ('analytics', 'revenue')),
  scope_key TEXT NOT NULL,
  external_scope TEXT NOT NULL,
  stream_id TEXT,
  metric_family TEXT NOT NULL,
  allocation_rule TEXT NOT NULL CHECK (allocation_rule IN ('direct', 'unattributed', 'manual')),
  config_nonsecret TEXT NOT NULL DEFAULT '{}',
  verified_at TEXT,
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (integration_id, source_type, scope_key)
);

CREATE TABLE IF NOT EXISTS daily_analytics (
  id TEXT PRIMARY KEY,
  mapping_id TEXT NOT NULL REFERENCES source_mappings(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  metric_date TEXT NOT NULL,
  active_users INTEGER,
  total_users INTEGER,
  sessions INTEGER,
  page_views INTEGER,
  source_scope TEXT NOT NULL,
  source_timezone TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (active_users IS NULL OR active_users >= 0),
  CHECK (total_users IS NULL OR total_users >= 0),
  CHECK (sessions IS NULL OR sessions >= 0),
  CHECK (page_views IS NULL OR page_views >= 0),
  UNIQUE (mapping_id, metric_date)
);

CREATE TABLE IF NOT EXISTS daily_analytics_countries (
  id TEXT PRIMARY KEY,
  mapping_id TEXT NOT NULL REFERENCES source_mappings(id),
  product_id TEXT NOT NULL REFERENCES products(id),
  metric_date TEXT NOT NULL,
  country_code TEXT NOT NULL,
  country_name TEXT NOT NULL,
  active_users INTEGER,
  sessions INTEGER,
  page_views INTEGER,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (active_users IS NULL OR active_users >= 0),
  CHECK (sessions IS NULL OR sessions >= 0),
  CHECK (page_views IS NULL OR page_views >= 0),
  UNIQUE (mapping_id, metric_date, country_code)
);

CREATE TABLE IF NOT EXISTS revenue_records (
  id TEXT PRIMARY KEY,
  mapping_id TEXT REFERENCES source_mappings(id),
  product_id TEXT REFERENCES products(id),
  provider TEXT NOT NULL,
  external_id TEXT NOT NULL,
  external_scope TEXT NOT NULL,
  revenue_date TEXT NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN ('estimated', 'confirmed', 'received')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'UYU')),
  attribution_status TEXT NOT NULL CHECK (attribution_status IN ('attributed', 'unattributed')),
  source_updated_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (provider, external_id)
);

CREATE TABLE IF NOT EXISTS revenue_stage_history (
  id TEXT PRIMARY KEY,
  revenue_record_id TEXT NOT NULL REFERENCES revenue_records(id),
  from_stage TEXT,
  to_stage TEXT NOT NULL CHECK (to_stage IN ('estimated', 'confirmed', 'received')),
  actor_email TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS time_entries (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES products(id),
  brand_id TEXT REFERENCES brands(id),
  activity TEXT NOT NULL CHECK (activity IN ('development', 'maintenance', 'administration', 'support')),
  minutes INTEGER NOT NULL CHECK (minutes > 0 AND minutes <= 1440),
  entry_date TEXT NOT NULL,
  hourly_cost_minor INTEGER CHECK (hourly_cost_minor IS NULL OR hourly_cost_minor >= 0),
  currency TEXT CHECK (currency IS NULL OR currency IN ('USD', 'UYU')),
  notes TEXT NOT NULL DEFAULT '',
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (product_id IS NOT NULL OR brand_id IS NOT NULL),
  CHECK (
    (hourly_cost_minor IS NULL AND currency IS NULL) OR
    (hourly_cost_minor IS NOT NULL AND currency IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS sync_runs (
  id TEXT PRIMARY KEY,
  integration_id TEXT REFERENCES integrations(id),
  provider TEXT NOT NULL,
  trigger_type TEXT NOT NULL CHECK (trigger_type IN ('cron', 'manual', 'test')),
  status TEXT NOT NULL CHECK (status IN ('running', 'success', 'error', 'skipped')),
  started_at TEXT NOT NULL,
  completed_at TEXT,
  records_processed INTEGER NOT NULL DEFAULT 0 CHECK (records_processed >= 0),
  error_message TEXT,
  next_scheduled_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sync_locks (
  integration_id TEXT PRIMARY KEY REFERENCES integrations(id),
  run_id TEXT NOT NULL,
  acquired_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS alerts (
  id TEXT PRIMARY KEY,
  alert_type TEXT NOT NULL CHECK (alert_type IN (
    'sync_error', 'stale_source', 'product_down', 'expense_spike'
  )),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  status TEXT NOT NULL CHECK (status IN ('open', 'read', 'resolved')),
  dedupe_key TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS alerts_open_dedupe_idx
ON alerts(dedupe_key) WHERE status <> 'resolved';

CREATE TABLE IF NOT EXISTS infrastructure_assets (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES products(id),
  brand_id TEXT REFERENCES brands(id),
  asset_type TEXT NOT NULL CHECK (asset_type IN (
    'domain', 'repository', 'production_url', 'staging_url', 'cloudflare_service'
  )),
  name TEXT NOT NULL,
  url TEXT,
  environment TEXT NOT NULL DEFAULT 'production' CHECK (environment IN ('development', 'staging', 'production')),
  recurring_cost_minor INTEGER CHECK (recurring_cost_minor IS NULL OR recurring_cost_minor >= 0),
  currency TEXT CHECK (currency IS NULL OR currency IN ('USD', 'UYU')),
  renewal_date TEXT,
  notes TEXT NOT NULL DEFAULT '',
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (
    (recurring_cost_minor IS NULL AND currency IS NULL) OR
    (recurring_cost_minor IS NOT NULL AND currency IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS health_checks (
  id TEXT PRIMARY KEY,
  infrastructure_asset_id TEXT NOT NULL REFERENCES infrastructure_assets(id),
  checked_at TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('unknown', 'up', 'degraded', 'down')),
  http_status INTEGER,
  latency_ms INTEGER CHECK (latency_ms IS NULL OR latency_ms >= 0),
  error_message TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS fx_rates (
  id TEXT PRIMARY KEY,
  rate_date TEXT NOT NULL,
  base_currency TEXT NOT NULL CHECK (base_currency IN ('USD', 'UYU')),
  quote_currency TEXT NOT NULL CHECK (quote_currency IN ('USD', 'UYU')),
  rate_numerator INTEGER NOT NULL CHECK (rate_numerator > 0),
  rate_denominator INTEGER NOT NULL CHECK (rate_denominator > 0),
  source TEXT NOT NULL,
  is_manual INTEGER NOT NULL DEFAULT 1 CHECK (is_manual IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (rate_date, base_currency, quote_currency, source),
  CHECK (base_currency <> quote_currency)
);

CREATE INDEX IF NOT EXISTS source_mappings_product_idx ON source_mappings(product_id, source_type, active);
CREATE INDEX IF NOT EXISTS daily_analytics_date_idx ON daily_analytics(metric_date, product_id);
CREATE INDEX IF NOT EXISTS daily_countries_date_idx ON daily_analytics_countries(metric_date, product_id);
CREATE INDEX IF NOT EXISTS revenue_date_idx ON revenue_records(revenue_date, product_id, currency);
CREATE INDEX IF NOT EXISTS time_entries_date_idx ON time_entries(entry_date, product_id, brand_id);
CREATE INDEX IF NOT EXISTS sync_runs_started_idx ON sync_runs(started_at DESC, provider);
CREATE INDEX IF NOT EXISTS health_checks_asset_idx ON health_checks(infrastructure_asset_id, checked_at DESC);

UPDATE integrations
SET config_nonsecret = '{"mode":"read-only","contractVersion":2,"schedule":"15 6 * * *","scope":"https://www.googleapis.com/auth/analytics.readonly"}',
    updated_at = datetime('now')
WHERE provider = 'ga4';

UPDATE integrations
SET config_nonsecret = '{"mode":"read-only","contractVersion":2,"schedule":"15 6 * * *","scope":"https://www.googleapis.com/auth/adsense.readonly"}',
    updated_at = datetime('now')
WHERE provider = 'adsense';

UPDATE integrations
SET config_nonsecret = '{"mode":"future","contractVersion":2,"scope":"https://www.googleapis.com/auth/admob.readonly"}',
    updated_at = datetime('now')
WHERE provider = 'admob';

