import type { Product } from '../content/catalog';
import { siteUrl } from '../lib/seo';
import { apps, type AppEntry } from './registry';

export type PublicStatus = 'planned' | 'preview' | 'online';

/** Same rule for every page: is this tool part of the current build? */
export const isVisible = (app: AppEntry, dev = import.meta.env.DEV, origin = siteUrl): boolean => app.launched || dev || origin === null;

export function appOf(product: Product): AppEntry | null {
  const app = apps[product.slug];
  return app && isVisible(app) ? app : null;
}

export function statusOf(product: Product): PublicStatus {
  const app = appOf(product);
  if (!app) return product.status;
  return app.launched ? 'online' : 'preview';
}
