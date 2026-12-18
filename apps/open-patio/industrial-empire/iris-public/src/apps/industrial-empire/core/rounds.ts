// What there is to do on foot. Two reasons to walk the floor: a workshop that
// asks for a tune-up, and plans left around the park. Both are a bonus; nothing
// breaks, expires or slows down when nobody comes.
import { makerIds, rules, techIds, techs, type MakerId } from './data';
import { cap, labRate, techOpen } from './economy';
import { random } from './orders';
import { earn } from './earn';
import type { State } from './state';

/** Counts down the tune-ups and, when it is time, one workshop calls. */
export function rounds(s: State, dt: number, running: (id: MakerId) => boolean): void {
  for (const id of makerIds) if (s.tuned[id] > 0) s.tuned[id] = Math.max(0, s.tuned[id] - dt);
  if (s.call) return;
  s.callWait = Math.max(0, s.callWait - dt);
  if (s.callWait > 0) return;
  const able = makerIds.filter((id) => running(id) && !s.tuned[id]);
  if (able.length) s.call = able[Math.floor(random(s) * able.length)]!;
}
export function tuneUp(s: State, id: MakerId): boolean {
  if (s.call !== id) return false;
  s.call = null; s.callWait = rules.tune.rest; s.tuned[id] = rules.tune.seconds; s.stats.tuned++;
  return true;
}

/** Places where a plan can turn up, in tiles. Six of them in each park. */
export const planSpots: readonly (readonly [number, number])[] = [[1.1, 13.6], [12.2, 5.2], [29.2, 4.6], [37.2, 16.4], [8.2, 28.6], [14.9, 11.6], [29.2, 21.2], [47.4, 0.3], [57.2, 13.2], [49.4, 26.6], [35.6, 28.6], [0.2, 33.1], [26.4, 33.2], [22.1, 1.2], [28.9, 7.2], [60.9, 29.2], [41.9, 31.1], [8.1, 8.9]];
export const planCount = 6;
/** Which places hold a plan in this park; always the same for the same park. */
export function plansOf(s: State): number[] {
  const all = planSpots.map((_, i) => i); let seed = (Math.imul(Math.floor(s.created / 1000) ^ (s.parks + 1) * 7919, 2654435761) >>> 0) || 1;
  for (let i = all.length - 1; i > 0; i--) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; const j = seed % (i + 1); [all[i], all[j]] = [all[j]!, all[i]!]; }
  return all.slice(0, planCount);
}
/** A plan is worth part of the cheapest research within reach. */
export function planWorth(s: State): number {
  const next = techIds.filter((t) => techOpen(s, t)).reduce((n, t) => Math.min(n, techs[t].cost), Infinity);
  return Math.max(10, Math.ceil((Number.isFinite(next) ? next : 10) * 0.12));
}
export function pickPlan(s: State, spot: number): number {
  if (s.plans.includes(spot) || !plansOf(s).includes(spot)) return 0;
  const n = planWorth(s); s.plans.push(spot); s.ideas = cap(s.ideas + n); s.stats.plans++;
  return n;
}

/** Striking at the right moment: more at each one in a row, up to twenty. */
export const strikeGain = (streak: number): number => 5 * (1 + Math.min(20, streak) * 0.05);

/** What driving an order adds to its pay, for arriving, for hurrying and for care. */
export const tripGain = [0.25, 0.6, 1] as const;
export interface Trip { seconds: number; par: number; crates: number }
export const tripStars = (t: Trip): 1 | 2 | 3 => (1 + (t.seconds <= t.par ? 1 : 0) + (t.crates >= 5 ? 1 : 0)) as 1 | 2 | 3;

export interface Parcel { money: number; ideas: number }
/** A parcel holds a minute and a half of work; every third one, ideas instead. */
export function openParcel(s: State, income: number): Parcel {
  const ideas = s.plants.lab.level > 0 && s.stats.parcels % 3 === 2, out = ideas ? { money: 0, ideas: Math.max(8, Math.ceil(labRate(s) * 90)) } : { money: Math.max(25, Math.ceil(income * 90)), ideas: 0 };
  s.stats.parcels++; s.ideas = cap(s.ideas + out.ideas); earn(s, out.money);
  return out;
}
