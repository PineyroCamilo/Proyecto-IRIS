import { brandIds, products } from '../content/catalog';
import { siteConfig } from '../content/site';

/** Every public path below a locale. Used by the sitemap and by the tests. */
export const legalPaths = ['privacy/', 'terms/', 'accessibility/'];
export const contentPaths = [
  '',
  'brands/',
  ...brandIds.map((b) => `brands/${b}/`),
  'products/',
  ...products.map((p) => `products/${p.slug}/`),
  'about/',
  'contact/',
];
export const allPaths = [...contentPaths, ...legalPaths];
export const indexablePaths = siteConfig.legalReviewed ? allPaths : contentPaths;
