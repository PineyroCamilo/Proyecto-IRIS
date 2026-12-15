# Arquitectura técnica — propuesta revisable

## Stack

Repositorio privado `iris-control-center`, separado de Piñeyro Autos. React + TypeScript + Vite, Cloudflare Worker con assets estáticos y API, D1 con migraciones SQL y Wrangler. R2 solo si se necesitan archivos; evitar costos innecesarios. Usar patrón sencillo de módulos, no microservicios. Cloudflare Access para UI y API privadas, validación del JWT (firma, issuer, audience, exp) o mecanismo oficial equivalente verificado; proteger también workers.dev, previews y rutas alternativas, desactivar rutas no necesarias. Owner inicial configurado por variable de entorno/allowlist y mapeo de roles en D1. Dev auth explícita únicamente en local, fail closed en producción. Configurar ambientes dev/staging/prod con DB separadas. No asumir dominio, cuenta ni IDs.

## Modelo relacional orientativo

brands(id, slug, name, color, logo, description, archived_at); products(id, brand_id, code UNIQUE, name, lifecycle, platform, url, monetization, owner, archived_at); integrations(id, provider, status, config_nonsecret, last_success_at); product_source_mappings(id, product_id, integration_id, scope_key, metric_family, allocation_rule, valid_from, valid_to); daily_analytics(product_id, source_id, source_scope, date, metric_name, value, updated_at, unique identity); daily_revenue(product_id nullable for unattributed, source_id, external_scope, date, stage, amount_minor, currency, updated_at, unique identity); ledger_entries(id, product_id nullable, brand_id nullable, kind, stage, amount_minor, currency, date, description, source, external_id); cost_allocations; fx_rates; time_entries; roadmap_tasks; users; role_scopes; sync_runs; alerts; audit_events; health_checks. Adapt schema with migrations and indices; store UTC timestamps and provider reporting dates/timezone separately. Unknown != zero. Money integer minor units (or exact decimal if necessary); never float for ledger totals. Secrets via Worker secrets, not plaintext DB/JS. OAuth tokens encrypted if persistence is needed; no log tokens. Seed inventory only, not fake metrics. Database writes idempotent; enforce ownership/uniqueness constraints and archive behavior.

## Data and attribution

- GA4: read-only Data API via authorized identity with access to each property; use separate properties or validated stream/path filters. Distinguish views, sessions, active users; users cannot be summed across products as unique people. Keep provider timezone and scope; report unknown for insufficient coverage. Store only aggregate data; consent configuration in source apps as applicable.
- AdSense: Management API v2 with OAuth read-only authorized user flow; use supported report dimensions and existing site/URL channel/ad unit/custom channel mapping that is actually available in account. Some dimensions overlap or may not be combinable. Assign non-overlapping scopes, reconcile against account totals, retain unattributed bucket; no allocating shared revenue based on traffic unless explicitly marked estimate and enabled. Distinguish estimated report earnings from account-level payments, do not count both as extra revenue. Do not promise exact per-app payout or near-real-time earnings. Ad approval, ad units and consent configuration are external prerequisites. Advertising placements: no popups, deceptive download links or forced ads for core tasks.
- AdMob: later use authorized reporting API with app/ad unit identifiers; no fake API keys. Games: only integrate if publisher reporting API/CSV exists. Piñeyro: existing D1/Worker read-only authorized API or exports; distinguish gross vehicle sale, financed principal, commission, interest recognized, actual collections, costs. No access to unrelated customer records; never modify current Piñeyro production.
- Financial totals: prevent duplicates between auto report and manual entries, segregate stage, currency and source, reconcile discrepancies. Shared costs allocated once with explicit rule; preserve original amount. Show completeness and whether totals are partial. For benefit per hour, use recorded hours only. No tax advice or invented tax totals.

## API sketch

GET /api/dashboard?from=&to=&brand=&product= ; CRUD /api/brands, /api/products, /api/ledger, /api/time, /api/tasks; GET /api/products/:id/metrics; GET /api/integrations, /api/sync-runs, /api/alerts; POST /api/integrations/:id/sync ; CSV exports. Validate inputs, paginate, bind SQL parameters, authorize each endpoint/record; no data exposure on unauthorized requests. Use transaction/batch where appropriate, audit writes and sync configuration. Public ingestion not necessary in phase A; if added later, validate origin/size/rate, use per-product scoped server credentials for server-to-server only. Avoid visitor IDs or raw personal data in central API. Use shared typed contracts and meaningful error states.

## Synchronization

Cloudflare Cron Triggers invoke scheduled handler, initially daily (UTC schedule explicitly mapped to reporting timezone); add manual sync, provider pagination, bounded backfill, retries with exponential backoff, rate limit, timeout and concurrency guard. Upsert provider results per stable scope/date/metric. Re-fetch recent dates for adjustments; keep audit log and last successful timestamp. Missing/expired authorization -> disconnected/stale/error state, not zero. Avoid scheduled writes against demo or wrong environment. No external writes without user consent. Document source setup, consent, quotas and cost checks. Test with fixtures/mocked responses and explicitly mark them as test-only.

## Quality & delivery

Provide README with exact commands, env sample without credentials, D1 migration/seed, local dev, deploy checklist with Cloudflare Access enabled before exposure, backup/restore procedure, cost estimates and rollback. Add scripts dev/build/typecheck/lint/test; unit tests for finance, attribution, unknown data, date filters, permissions; integration tests for D1 CRUD and API auth, UI smoke tests if possible. GitHub workflow for CI without secrets. Use accessible loading/empty/error states. No production deploy or paid resource provisioning without explicit authorization. Keep scope of current task to phase A unless user requests otherwise.

## Official references

- Codex repository guidance: https://developers.openai.com/cookbook/examples/codex/iterating-development-workflows-with-codex
- D1: https://developers.cloudflare.com/d1/worker-api/
- Workers cron: https://developers.cloudflare.com/workers/configuration/cron-triggers/
- Wrangler: https://developers.cloudflare.com/workers/wrangler/configuration/
- Cloudflare Access/alternate routes: https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
- GA4 Data API: https://developers.google.com/analytics/devguides/reporting/data/v1
- AdSense reporting: https://developers.google.com/adsense/management/getting_started and https://developers.google.com/adsense/management/metrics-dimensions
- AdMob API: https://developers.google.com/admob/api
