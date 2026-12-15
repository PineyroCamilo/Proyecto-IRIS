PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS brands (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  color TEXT NOT NULL,
  logo_path TEXT,
  domain TEXT,
  description TEXT NOT NULL DEFAULT '',
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  brand_id TEXT NOT NULL REFERENCES brands(id),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  lifecycle TEXT NOT NULL CHECK (lifecycle IN (
    'planned', 'development', 'testing', 'published', 'paused', 'archived'
  )),
  platform TEXT NOT NULL DEFAULT 'web',
  url TEXT,
  monetization TEXT NOT NULL DEFAULT '',
  owner TEXT,
  notes TEXT NOT NULL DEFAULT '',
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TRIGGER IF NOT EXISTS products_code_immutable
BEFORE UPDATE OF code ON products
WHEN OLD.code <> NEW.code
BEGIN
  SELECT RAISE(ABORT, 'product code is immutable');
END;

CREATE TABLE IF NOT EXISTS integrations (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('disconnected', 'connected', 'stale', 'error')),
  config_nonsecret TEXT NOT NULL DEFAULT '{}',
  last_success_at TEXT,
  last_error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES products(id),
  brand_id TEXT REFERENCES brands(id),
  kind TEXT NOT NULL CHECK (kind IN ('revenue', 'expense')),
  stage TEXT NOT NULL CHECK (stage IN ('estimated', 'confirmed', 'received', 'paid')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency TEXT NOT NULL CHECK (currency IN ('USD', 'UYU')),
  entry_date TEXT NOT NULL,
  description TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual',
  external_id TEXT,
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (product_id IS NOT NULL OR brand_id IS NOT NULL)
);

CREATE UNIQUE INDEX IF NOT EXISTS ledger_external_identity
ON ledger_entries(source, external_id)
WHERE external_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS roadmap_tasks (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES products(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  status TEXT NOT NULL CHECK (status IN ('backlog', 'planned', 'in_progress', 'done')),
  owner TEXT,
  due_date TEXT,
  estimated_hours REAL CHECK (estimated_hours IS NULL OR estimated_hours >= 0),
  acceptance_criteria TEXT NOT NULL DEFAULT '',
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'collaborator', 'viewer')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  changes_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS products_brand_idx ON products(brand_id, archived_at);
CREATE INDEX IF NOT EXISTS products_lifecycle_idx ON products(lifecycle, archived_at);
CREATE INDEX IF NOT EXISTS ledger_date_idx ON ledger_entries(entry_date, archived_at);
CREATE INDEX IF NOT EXISTS ledger_product_idx ON ledger_entries(product_id, entry_date);
CREATE INDEX IF NOT EXISTS ledger_brand_idx ON ledger_entries(brand_id, entry_date);
CREATE INDEX IF NOT EXISTS roadmap_status_idx ON roadmap_tasks(status, archived_at);
CREATE INDEX IF NOT EXISTS audit_entity_idx ON audit_events(entity_type, entity_id, created_at);

