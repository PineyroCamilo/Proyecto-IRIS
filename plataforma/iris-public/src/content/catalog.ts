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

export const statuses = ['planned', 'preview', 'online'] as const;
export type Status = (typeof statuses)[number];

export type ProductSlug =
  | 'industrial-empire' | 'strata'
  | 'pixelfit' | 'abaco' | 'monetra'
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
  /** Key art for games: /art/<slug>.webp and /art/<slug>-small.webp. */
  cover?: string;
}

// Only what can be used today. Open Patio publishes games and nothing else;
// Buen Norte everything else; Piñeyro Autos its automotive services.
// Codes are permanent: they don't change when a product moves between brands.
export const products: Product[] = [
  { code: 'OP-006', slug: 'industrial-empire', name: 'Industrial Empire', brand: 'open-patio', type: 'game', status: 'preview', url: 'https://industrial-empire.pineyroautos.com/', related: ['strata'], cover: '/art/industrial-empire' },
  { code: 'OP-007', slug: 'strata', name: 'STRATA', brand: 'open-patio', type: 'game', status: 'preview', url: 'https://strata.pineyroautos.com/', related: ['industrial-empire'], cover: '/art/strata' },
  { code: 'OP-001', slug: 'pixelfit', name: 'PixelFit', brand: 'buen-norte', type: 'tool', status: 'preview', url: null, related: ['abaco', 'monetra'] },
  { code: 'OP-004', slug: 'abaco', name: 'Ábaco', brand: 'buen-norte', type: 'tool', status: 'preview', url: null, related: ['pixelfit', 'monetra'] },
  { code: 'BN-001', slug: 'monetra', name: 'Monetra', brand: 'buen-norte', type: 'tool', status: 'preview', url: null, related: ['abaco', 'pixelfit'] },
  { code: 'PA-001', slug: 'pineyro-marketplace', name: null, brand: 'pineyro-autos', type: 'service', status: 'online', url: 'https://pineyroautos.com/catalogo.html', related: ['pineyro-financing', 'pineyro-services'] },
  { code: 'PA-002', slug: 'pineyro-financing', name: null, brand: 'pineyro-autos', type: 'service', status: 'online', url: 'https://pineyroautos.com/financiacion.html', related: ['pineyro-marketplace', 'pineyro-services'] },
  { code: 'PA-003', slug: 'pineyro-news', name: null, brand: 'pineyro-autos', type: 'service', status: 'online', url: 'https://pineyroautos.com/noticias.html', related: ['pineyro-marketplace', 'pineyro-financing'] },
  { code: 'PA-004', slug: 'pineyro-services', name: null, brand: 'pineyro-autos', type: 'service', status: 'online', url: 'https://pineyroautos.com/servicios', related: ['pineyro-marketplace', 'pineyro-financing'] },
];

export const productsOf = (brand: BrandId): Product[] => products.filter((p) => p.brand === brand);

export const productBySlug = (slug: ProductSlug): Product => {
  const product = products.find((p) => p.slug === slug);
  if (!product) throw new Error(`Unknown product: ${slug}`);
  return product;
};
