import { buildingIds, goodIds, lineIds, type BuildingId, type Family, type GoodId, type LineId, makerIds, type MakerId, rules, type TechId } from './data';

export const SAVE_VERSION = 6;
export type Policy = 'auto' | 'sell' | 'keep';
export interface Plant { level: number; crew: number; belt: boolean }
export interface Order { id: number; good: GoodId; qty: number; place: number; pay: number; ideas: number }
export interface Stats { taps: number; hired: number; orders: number; made: Record<GoodId, number>; played: number; bestRate: number; tuned: number; plans: number; perfect: number; streak: number; drives: number; clean: number; fast: number; rides: number; parcels: number; pets: number }
export interface State {
  v: number;
  created: number;
  /** Wall clock of the last simulated moment, and the latest one ever seen. */
  seen: number;
  high: number;
  /** Where the clock was before a jump back that was forgiven; 0 if there was none. */
  peak: number;
  money: number;
  ideas: number;
  /** Earned since this park was founded, and in the whole life of the company. */
  earned: number;
  total: number;
  stock: Record<GoodId, number>;
  pile: Record<GoodId, number>;
  policy: Record<GoodId, Policy>;
  plants: Record<BuildingId, Plant>;
  links: string[];
  tech: TechId[];
  orders: Order[];
  nextOrder: number;
  /** Seconds until the town sends another order. */
  orderWait: number;
  seed: number;
  /** Buildings the orders have raised in the town. */
  town: number;
  /** Which ones, in the order they went up. */
  raised: number[];
  patents: number;
  lines: Record<LineId, number>;
  vocation: Family | null;
  mastery: Record<Family, number>;
  parks: number;
  /** Workshop asking for a tune-up, seconds to the next call, and seconds left of each one given. */
  call: MakerId | null;
  callWait: number;
  tuned: Record<MakerId, number>;
  /** Places of this park whose plan was already picked up. */
  plans: number[];
  /** Feats achieved in the whole life of the company. */
  feats: string[];
  /** First steps: current lesson, progress in it, and whether they were skipped. */
  tut: { step: number; n: number; skipped: boolean };
  /** Campaign: current mission, orders counted when it began, what the site has received, what the current work asks for and for which mission (step + 1; 0 if not set yet), and when the story ended (0 if not yet). */
  camp: { step: number; base: number; got: Record<GoodId, number>; need: Record<GoodId, number>; at: number; end: number };
  stats: Stats;
}

const each = <K extends string, V>(keys: readonly K[], make: (k: K) => V) => Object.fromEntries(keys.map((k) => [k, make(k)])) as Record<K, V>;
export const zeroGoods = () => each(goodIds, () => 0);

export function newState(now: number, seed = (now % 2147483647) | 1): State {
  const plants = each(buildingIds, () => ({ level: 0, crew: 0, belt: false }));
  plants.sawmill.level = 1;
  return {
    v: SAVE_VERSION, created: now, seen: now, high: now, peak: 0,
    money: 0, ideas: 0, earned: 0, total: 0,
    stock: zeroGoods(), pile: zeroGoods(), policy: each(goodIds, () => 'auto' as Policy),
    plants, links: [], tech: [], orders: [], nextOrder: 1, orderWait: 0, seed,
    town: 0, raised: [], patents: 0, lines: each(lineIds, () => 0), vocation: null,
    mastery: { wood: 0, mineral: 0, metal: 0, tech: 0 }, parks: 0,
    call: null, callWait: rules.tune.first, tuned: each(makerIds, () => 0), plans: [], feats: [], tut: { step: 0, n: 0, skipped: false }, camp: { step: 0, base: 0, got: zeroGoods(), need: zeroGoods(), at: 0, end: 0 },
    stats: { taps: 0, hired: 0, orders: 0, made: zeroGoods(), played: 0, bestRate: 0, tuned: 0, plans: 0, perfect: 0, streak: 0, drives: 0, clean: 0, fast: 0, rides: 0, parcels: 0, pets: 0 },
  };
}
