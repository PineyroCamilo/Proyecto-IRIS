import { casIds, toolIds } from './abaco/ids';
import { workspaces } from './abaco/workspaces';
import type { ProductSlug } from '../content/catalog';

// Tools that run inside this site. `launched` is the owner's switch: while it
// is false the tool only exists in `npm run dev` and in builds without a
// confirmed domain. A production build doesn't contain it or mention it.
export interface AppEntry {
  /** Permanent inventory code, shared with the private inventory. */
  code: string;
  path: string;
  launched: boolean;
  /** Addresses under `path` that search engines may index once launched. */
  pages?: readonly string[];
}

export const apps: Partial<Record<ProductSlug, AppEntry>> = {
  pixelfit: { code: 'OP-001', path: 'apps/pixelfit/', launched: false },
  abaco: { code: 'OP-004', path: 'apps/abaco/', launched: false, pages: [...workspaces.map((w) => w.path), ...[...casIds, ...toolIds].map((id) => `${id}/`)] },
};
