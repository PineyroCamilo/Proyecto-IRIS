import type { Category } from './tools/types';

/**
 * The workspaces of Ábaco. A new one is a line here, a page under
 * src/pages/[locale]/apps/abaco/ and its texts: the bar, the cover, the
 * sitemap and the tests read this list. Only what works is listed; what is
 * planned lives in docs/ABACO-ROADMAP.md.
 */
export const workspaces = [
  { id: 'graph', path: 'graph/' },
  { id: 'geometry', path: 'geometry/' },
  { id: 'data', path: 'data/' },
  { id: 'algebra', path: 'algebra/', categories: ['algebra'] },
  { id: 'calculus', path: 'calculus/', categories: ['calculus'] },
  { id: 'calculators', path: 'calculators/', categories: ['numbers', 'geometry', 'money', 'time'] },
  { id: 'converters', path: 'converters/', categories: ['convert'] },
] as const satisfies readonly { id: string; path: string; categories?: readonly Category[] }[];
export type WorkspaceId = (typeof workspaces)[number]['id'];
