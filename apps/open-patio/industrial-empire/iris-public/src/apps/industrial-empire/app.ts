import type { AppEntry } from '../registry';

/**
 * Industrial Empire in pre-production. This entry has the same shape as the
 * ones in `apps/registry.ts`; once the patch in docs is applied there, the page
 * reads it from the registry and this constant stops being needed.
 */
export const industrialEmpire: AppEntry = { code: 'OP-006', path: 'apps/industrial-empire/', launched: false };
