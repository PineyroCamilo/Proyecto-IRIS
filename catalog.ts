// Public catalogue. This file is the explicit allowlist of what IRIS publishes:
// it is written by hand and never generated from D1 or the private API.
export const brandIds = ['open-patio', 'buen-norte', 'pineyro-autos'] as const;
export type BrandId = (typeof brandIds)[number];

export interface Brand {
  id: BrandId;
  name: string;
  url: string | null;
}

export const brands: Record<BrandId, Brand> = {
  'open-patio': { id: 'open-patio', name: 'Open Patio', url: null },
  'buen-norte': { id: 'buen-norte', name: 'Buen Norte', url: null },
  'pineyro-autos': { id: 'pineyro-autos', name: 'Piñeyro Autos', url: 'https://pineyroautos.com/' },
};

export const productTypes = ['tool', 'game', 'service'] as const;
export type ProductType = (typeof productTypes)[number];

export const statuses = ['planned', 'online'] as const;
export type Status = (typeof statuses)[number];

export type ProductSlug =
  | 'pixelfit' | 'timeledger' | 'docpilot' | 'calcatlas' | 'cargo-rush' | 'industrial-empire'
  | 'monetra' | 'shiftflow' | 'motorlog' | 'intervalx'
  | 'pineyro-marketplace' | 'pineyro-financing' | 'pineyro-news' | 'pineyro-services';

export interface Product {
  /** Permanent inventory code. Never shown to visitors. */
  code: string;
  slug: ProductSlug;
  /** null when the name is a common noun and comes from the dictionary. */
  name: string | null;
  brand: BrandId;
  type: ProductType;
  status: Status;
  /** Only real, verified addresses. null renders no button. */
  url: string | null;
  related: ProductSlug[];
}

export const products: Product[] = [
  { code: 'OP-001', slug: 'pixelfit', name: 'PixelFit', brand: 'open-patio', type: 'tool', status: 'planned', url: null, related: ['docpilot', 'calcatlas', 'timeledger'] },
  { code: 'OP-002', slug: 'timeledger', name: 'TimeLedger', brand: 'open-patio', type: 'tool', status: 'planned', url: null, related: ['intervalx', 'shiftflow', 'calcatlas'] },
  { code: 'OP-003', slug: 'docpilot', name: 'DocPilot', brand: 'open-patio', type: 'tool', status: 'planned', url: null, related: ['pixelfit', 'calcatlas', 'timeledger'] },
  { code: 'OP-004', slug: 'calcatlas', name: 'CalcAtlas', brand: 'open-patio', type: 'tool', status: 'planned', url: null, related: ['monetra', 'docpilot', 'pixelfit'] },
  { code: 'OP-005', slug: 'cargo-rush', name: 'Cargo Rush', brand: 'open-patio', type: 'game', status: 'planned', url: null, related: ['industrial-empire', 'pixelfit', 'intervalx'] },
  { code: 'OP-006', slug: 'industrial-empire', name: 'Industrial Empire', brand: 'open-patio', type: 'game', status: 'planned', url: null, related: ['cargo-rush', 'calcatlas', 'monetra'] },
  { code: 'BN-001', slug: 'monetra', name: 'Monetra', brand: 'buen-norte', type: 'tool', status: 'planned', url: null, related: ['shiftflow', 'calcatlas', 'motorlog'] },
  { code: 'BN-002', slug: 'shiftflow', name: 'ShiftFlow', brand: 'buen-norte', type: 'tool', status: 'planned', url: null, related: ['intervalx', 'monetra', 'timeledger'] },
  { code: 'BN-003', slug: 'motorlog', name: 'MotorLog', brand: 'buen-norte', type: 'tool', status: 'planned', url: null, related: ['pineyro-services', 'monetra', 'shiftflow'] },
  { code: 'BN-004', slug: 'intervalx', name: 'IntervalX', brand: 'buen-norte', type: 'tool', status: 'planned', url: null, related: ['timeledger', 'shiftflow', 'cargo-rush'] },
  { code: 'PA-001', slug: 'pineyro-marketplace', name: null, brand: 'pineyro-autos', type: 'service', status: 'online', url: 'https://pineyroautos.com/catalogo.html', related: ['pineyro-financing', 'pineyro-services', 'motorlog'] },
  { code: 'PA-002', slug: 'pineyro-financing', name: null, brand: 'pineyro-autos', type: 'service', status: 'online', url: 'https://pineyroautos.com/financiacion.html', related: ['pineyro-marketplace', 'pineyro-services', 'monetra'] },
  { code: 'PA-003', slug: 'pineyro-news', name: null, brand: 'pineyro-autos', type: 'service', status: 'online', url: 'https://pineyroautos.com/noticias.html', related: ['pineyro-marketplace', 'pineyro-financing', 'motorlog'] },
  { code: 'PA-004', slug: 'pineyro-services', name: null, brand: 'pineyro-autos', type: 'service', status: 'online', url: 'https://pineyroautos.com/servicios', related: ['motorlog', 'pineyro-marketplace', 'pineyro-financing'] },
];

export const productsOf = (brand: BrandId): Product[] => products.filter((p) => p.brand === brand);

export const productBySlug = (slug: ProductSlug): Product => {
  const product = products.find((p) => p.slug === slug);
  if (!product) throw new Error(`Unknown product: ${slug}`);
  return product;
};
