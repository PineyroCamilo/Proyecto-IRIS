// Feats: things worth having done. Each one leaves two per cent more output for
// good, in this park and in those that follow. None expires, none is hidden.
import { buildingIds, goodIds, perChapter } from './data';
import type { State } from './state';

const made = (s: State): number => goodIds.reduce((n, g) => n + s.stats.made[g], 0);
export const feats = {
  perfect: { tiers: [10, 100, 600], of: (s: State) => s.stats.perfect },
  streak: { tiers: [8, 20, 40], of: (s: State) => s.stats.streak },
  drives: { tiers: [1, 10, 40], of: (s: State) => s.stats.drives },
  clean: { tiers: [1, 10, 30], of: (s: State) => s.stats.clean },
  fast: { tiers: [1, 10, 30], of: (s: State) => s.stats.fast },
  rides: { tiers: [1, 15], of: (s: State) => s.stats.rides },
  tuned: { tiers: [1, 15, 60], of: (s: State) => s.stats.tuned },
  plans: { tiers: [1, 6, 24], of: (s: State) => s.stats.plans },
  parcels: { tiers: [1, 10, 40], of: (s: State) => s.stats.parcels },
  pets: { tiers: [1, 10], of: (s: State) => s.stats.pets },
  built: { tiers: [5, 12, 18], of: (s: State) => buildingIds.filter((b) => s.plants[b].level > 0).length },
  top: { tiers: [50, 200, 500], of: (s: State) => Math.max(...buildingIds.map((b) => s.plants[b].level)) },
  hired: { tiers: [10, 40, 120], of: (s: State) => s.stats.hired },
  town: { tiers: [6, 24, 72], of: (s: State) => s.town },
  made: { tiers: [1e4, 1e8, 1e12], of: made },
  parks: { tiers: [1, 3, 10], of: (s: State) => s.parks },
  school: { tiers: [1], of: (s: State) => (s.tut.step >= 12 && !s.tut.skipped ? 1 : 0) },
  story: { tiers: [3, 6, 10], of: (s: State) => Math.floor(Math.min(10 * perChapter, s.camp.step) / perChapter) },
} as const satisfies Record<string, { tiers: readonly number[]; of: (s: State) => number }>;
export type FeatKind = keyof typeof feats;
export const featKinds = Object.keys(feats) as FeatKind[];
export const featIds: string[] = featKinds.flatMap((k) => feats[k].tiers.map((n) => `${k}-${n}`));
export const FEAT_GAIN = 0.02;

/** Writes down what has just been achieved and answers with it. */
export function award(s: State): string[] {
  if (s.feats.length === featIds.length) return [];
  const out: string[] = [];
  for (const k of featKinds) { const { tiers, of } = feats[k], now = of(s); for (const n of tiers) { const id = `${k}-${n}`; if (now >= n && !s.feats.includes(id)) { s.feats.push(id); out.push(id); } } }
  return out;
}
export interface Next { k: FeatKind; n: number; at: number }
/** The tier each kind is working towards; null once all are done. */
export const nextTier = (s: State, k: FeatKind): Next | null => { const n = feats[k].tiers.find((t) => !s.feats.includes(`${k}-${t}`)); return n === undefined ? null : { k, n, at: Math.min(n, feats[k].of(s)) }; };
/** What to suggest to someone who is waiting: the closest feat that is done on foot. */
export function suggest(s: State): Next | null {
  const open: FeatKind[] = ['perfect', 'streak', 'plans', 'pets', ...(s.plants.dock.level && s.plants.kiln.level ? ['drives', 'clean', 'fast'] as const : []), ...(s.links.length ? ['rides'] as const : []), ...(s.stats.tuned || s.call ? ['tuned'] as const : [])];
  return open.map((k) => nextTier(s, k)).filter((q): q is Next => !!q).sort((a, b) => b.at / b.n - a.at / a.n || open.indexOf(a.k) - open.indexOf(b.k))[0] ?? null;
}
