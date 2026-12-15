INSERT OR IGNORE INTO brands (id, slug, name, color, description, domain) VALUES
  ('brand-open-patio', 'open-patio', 'Open Patio', '#EAE5D9', 'Herramientas digitales útiles para tareas cotidianas.', NULL),
  ('brand-buen-norte', 'buen-norte', 'Buen Norte', '#173C32', 'Productos de estilo de vida y productividad.', NULL),
  ('brand-pineyro-autos', 'pineyro-autos', 'Piñeyro Autos', '#0C2139', 'Ecosistema automotor existente; integraciones pendientes de verificación.', 'pineyroautos.com');

INSERT OR IGNORE INTO products (
  id, brand_id, code, name, lifecycle, platform, monetization, notes
) VALUES
  ('product-op-001', 'brand-open-patio', 'OP-001', 'PixelFit', 'planned', 'web', 'Publicidad web', ''),
  ('product-op-002', 'brand-open-patio', 'OP-002', 'TimeLedger', 'planned', 'web', 'Publicidad web', ''),
  ('product-op-003', 'brand-open-patio', 'OP-003', 'DocPilot', 'planned', 'web', 'Publicidad web', ''),
  ('product-op-004', 'brand-open-patio', 'OP-004', 'CalcAtlas', 'planned', 'web', 'Publicidad web', ''),
  ('product-op-005', 'brand-open-patio', 'OP-005', 'Cargo Rush', 'planned', 'game', 'Publicidad de juegos', ''),
  ('product-op-006', 'brand-open-patio', 'OP-006', 'Industrial Empire', 'planned', 'game', 'Publicidad de juegos', ''),
  ('product-bn-001', 'brand-buen-norte', 'BN-001', 'Monetra', 'planned', 'web', 'Publicidad web', ''),
  ('product-bn-002', 'brand-buen-norte', 'BN-002', 'ShiftFlow', 'planned', 'web', 'Publicidad web', ''),
  ('product-bn-003', 'brand-buen-norte', 'BN-003', 'MotorLog', 'planned', 'web', 'Publicidad web', ''),
  ('product-bn-004', 'brand-buen-norte', 'BN-004', 'IntervalX', 'planned', 'web', 'Publicidad web', ''),
  ('product-pa-001', 'brand-pineyro-autos', 'PA-001', 'Marketplace', 'published', 'web', 'Comisiones', 'Existente; integración por verificar.'),
  ('product-pa-002', 'brand-pineyro-autos', 'PA-002', 'Financiación', 'published', 'web', 'Comisiones e intereses propios', 'Existente; integración por verificar.'),
  ('product-pa-003', 'brand-pineyro-autos', 'PA-003', 'Noticias', 'published', 'web', 'Publicidad si se configura', 'Existente; integración por verificar.'),
  ('product-pa-004', 'brand-pineyro-autos', 'PA-004', 'Servicios', 'published', 'web', 'Comisiones y servicios', 'Existente; integración por verificar.');

INSERT OR IGNORE INTO integrations (id, provider, display_name, status, config_nonsecret) VALUES
  ('integration-ga4', 'ga4', 'Google Analytics 4', 'disconnected', '{"mode":"read-only","contractVersion":1}'),
  ('integration-adsense', 'adsense', 'Google AdSense', 'disconnected', '{"mode":"read-only","contractVersion":1}'),
  ('integration-admob', 'admob', 'Google AdMob', 'disconnected', '{"mode":"future","contractVersion":1}');

