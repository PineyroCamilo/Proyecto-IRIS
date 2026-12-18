// The campaign: ten chapters of six missions that follow the first steps and
// take the plot from a yard with a sawmill to an industrial city. Each mission
// asks for something real in the game; works of the town ask for materials
// that have to be made and handed over. The last one ends the story.
import { goodIds, makerFor, makerIds, perChapter, type BuildingId, type MakerId, type GoodId, type TechId } from './data';
import { cap, techOpen, workRate } from './economy';
import { earn } from './earn';
import { planWorth } from './rounds';
import type { State } from './state';
import { tutorDone } from './tutor';

export const workIds = ['fence', 'school', 'bridge', 'station', 'market', 'lights', 'hospital', 'tramway', 'depot', 'port', 'tower', 'city'] as const;
export type WorkId = (typeof workIds)[number];
export type Count = 'crew' | 'belts' | 'links' | 'techs' | 'town' | 'parks' | 'orders';
export type Aim =
  | { k: 'level'; b: BuildingId; n: number }
  | { k: 'every'; n: number }
  | { k: Count; n: number }
  | { k: 'tech'; t: TechId }
  | { k: 'give'; w: WorkId; need: Partial<Record<GoodId, number>> };
/** Pay is in seconds of the income of the moment; ideas, in plans' worth. */
export interface Mission { i: number; ch: number; aim: Aim; pay: number; ideas: number }

const L = (b: BuildingId, n: number): Aim => ({ k: 'level', b, n });
const C = (k: Count, n: number): Aim => ({ k, n });
const G = (w: WorkId, need: Partial<Record<GoodId, number>>): Aim => ({ k: 'give', w, need });
const T = (t: TechId): Aim => ({ k: 'tech', t });

// A work asks for minutes of what the plant makes when the mission begins, so
// it takes a while whatever the pace of the player; never less than the floor.
const plot: Aim[][] = [
  // 1. The first yard
  [L('sawmill', 50), L('kiln', 25), C('crew', 10), L('dock', 25), L('joinery', 25), G('fence', { planks: 4, bricks: 4 })],
  // 2. The workshop
  [L('mine', 25), C('techs', 8), L('foundry', 25), L('lab', 10), C('links', 3), G('school', { furniture: 5, bricks: 5 })],
  // 3. Iron and steam
  [L('power', 25), L('sawmill', 100), L('machineshop', 25), C('orders', 6), L('quarry', 10), G('bridge', { steel: 6, parts: 6 })],
  // 4. Precision
  [L('glassworks', 10), L('joinery', 75), C('crew', 30), C('techs', 14), L('cableworks', 1), G('station', { parts: 6, glass: 6, bricks: 6 })],
  // 5. Glass
  [L('quarry', 50), L('glassworks', 25), L('mine', 100), L('power', 50), C('town', 50), G('market', { glass: 8, furniture: 8 })],
  // 6. Current
  [L('cableworks', 25), L('electronics', 10), C('techs', 20), C('links', 8), G('lights', { cable: 8, circuits: 8 }), C('parks', 1)],
  // 7. Second wind
  [L('sawmill', 100), L('motorworks', 10), L('electronics', 25), G('hospital', { circuits: 10, glass: 10, steel: 10 }), C('town', 150), C('parks', 3)],
  // 8. Motors
  [L('motorworks', 25), L('assembly', 10), L('cableworks', 75), G('tramway', { motors: 10, cable: 10 }), C('town', 250), C('parks', 5)],
  // 9. Robots
  [L('robotics', 1), L('assembly', 25), G('depot', { trams: 12, robots: 12 }), T('automation'), G('port', { robots: 12, trams: 12, circuits: 12 }), C('parks', 8)],
  // 10. The industrial city
  [C('parks', 10), L('robotics', 50), C('techs', 25), { k: 'every', n: 50 }, G('tower', { robots: 15, trams: 15 }), G('city', { robots: 20, trams: 20, circuits: 20 })],
];
/** Units of each material that every work needs at the very least. */
const floor: Record<GoodId, number> = { planks: 2000, bricks: 300, ore: 500, sand: 200, furniture: 50, steel: 100, glass: 20, parts: 20, cable: 10, circuits: 5, motors: 4, trams: 2, robots: 1 };

export const missions: Mission[] = plot.flatMap((list, ch) => list.map((aim, j) => {
  const i = ch * perChapter + j, last = j === perChapter - 1;
  return { i, ch, aim, pay: (aim.k === 'give' ? 150 : 60) * (last ? 2 : 1), ideas: aim.k === 'give' || last ? 2 : 1 };
}));
export const chapterCount = plot.length;

export const missionOf = (s: State): Mission | null => (tutorDone(s) && s.camp.step < missions.length ? missions[s.camp.step]! : null);
export const storyDone = (s: State): boolean => s.camp.step >= missions.length;
function count(s: State, k: Count): number {
  switch (k) {
    case 'crew': return Object.values(s.plants).reduce((n, p) => n + p.crew, 0);
    case 'belts': return makerIds.filter((m) => s.plants[m].belt).length;
    case 'links': return s.links.length;
    case 'techs': return s.tech.length;
    case 'town': return s.town;
    case 'parks': return s.parks;
    case 'orders': return s.stats.orders - s.camp.base;
  }
}
/** How far along a mission is: done is a whole share of need. */
export function progress(s: State, m: Mission): { a: number; b: number } {
  const a = m.aim;
  switch (a.k) {
    case 'level': return { a: Math.min(a.n, s.plants[a.b].level), b: a.n };
    case 'every': return { a: makerIds.filter((id) => s.plants[id].level >= a.n).length, b: makerIds.length };
    case 'tech': return { a: s.tech.includes(a.t) ? 1 : 0, b: 1 };
    case 'give': { if (s.camp.at !== s.camp.step + 1) return { a: 0, b: 1 }; let got = 0, need = 0; for (const g of goodIds) { const n = needOf(s, g); need += n; got += Math.min(n, s.camp.got[g]); } return { a: got, b: need }; }
    default: return { a: Math.min(a.n, Math.max(0, count(s, a.k))), b: a.n };
  }
}
export const missionDone = (s: State, m: Mission): boolean => { const p = progress(s, m); return p.a >= p.b; };
/** What the site still waits for, of one material. */
export function wanted(s: State, g: GoodId): number {
  const m = missionOf(s); if (!m || m.aim.k !== 'give') return 0;
  return Math.max(0, needOf(s, g) - s.camp.got[g]);
}
/** What the current work asks for, of one material; fixed when the mission begins. */
export const needOf = (s: State, g: GoodId): number => (s.camp.at === s.camp.step + 1 ? s.camp.need[g] : 0);
/** Sets what the current work asks for. Runs on every step; does nothing once set. */
export function prepare(s: State): void {
  const m = missionOf(s); if (!m || s.camp.at === s.camp.step + 1) return;
  if (missing(s, m)) return;
  s.camp.at = s.camp.step + 1;
  for (const g of goodIds) {
    const min = m.aim.k === 'give' ? m.aim.need[g] : undefined;
    s.camp.need[g] = min === undefined ? 0 : Math.round(sig(Math.max(floor[g] * 2 ** m.ch, min * 60 * workRate(s, makerFor[g]))));
  }
}
/** A workshop the work needs that isn't running yet: until then the work waits. */
export function missing(s: State, m: Mission): MakerId | null {
  if (m.aim.k !== 'give') return null;
  for (const g of goodIds) if (m.aim.need[g] !== undefined) { const id = makerFor[g]; if (!s.plants[id].level || !s.plants[id].crew) return id; }
  return null;
}
/** Two significant figures: works ask for round numbers. */
const sig = (n: number): number => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.ceil(n / p) * p; };
/** What could go to the site right now, from the warehouse. */
export function giveable(s: State): number { return goodIds.reduce((n, g) => n + Math.min(wanted(s, g), Math.floor(s.stock[g])), 0); }
/** Takes from the warehouse whatever the site still needs. Returns the units handed over. */
export function handOver(s: State): number {
  let n = 0;
  for (const g of goodIds) { const k = Math.min(wanted(s, g), Math.floor(s.stock[g])); if (k > 0) { s.stock[g] -= k; s.camp.got[g] += k; n += k; } }
  return n;
}
/** The workshops a mission is about, to point at them. */
export function missionAt(m: Mission | null): BuildingId | null {
  if (!m) return null; const a = m.aim;
  return a.k === 'level' ? a.b : a.k === 'give' ? 'warehouse' : a.k === 'orders' || a.k === 'town' ? 'dock' : a.k === 'tech' || a.k === 'techs' ? 'lab' : null;
}
/** What a mission pays at the income of the moment. */
export const missionPay = (s: State, m: Mission, income: number): { money: number; ideas: number } => ({ money: cap(Math.max(40 * 2 ** m.ch * (1 + (m.i % perChapter)), income * m.pay)), ideas: Math.round(planWorth(s) * m.ideas) });
export interface Reward { m: Mission; money: number; ideas: number; chapter: boolean; end: boolean }
/** Pays a finished mission and opens the next. */
export function advance(s: State, income: number): Reward | null {
  const m = missionOf(s); if (!m || !missionDone(s, m)) return null;
  const { money, ideas } = missionPay(s, m, income);
  earn(s, money); s.ideas = cap(s.ideas + ideas);
  s.camp.step++; s.camp.base = s.stats.orders; for (const g of goodIds) s.camp.got[g] = 0;
  prepare(s);
  const end = storyDone(s); if (end) s.camp.end = Math.max(1, s.stats.played);
  return { m, money, ideas, chapter: (m.i + 1) % perChapter === 0, end };
}
/** For saves from before the campaign: what is already true passes without pay. */
export function catchUp(s: State): void {
  for (let m = missionOf(s); m && m.aim.k !== 'give' && missionDone(s, m); m = missionOf(s)) { s.camp.step++; s.camp.base = s.stats.orders; }
}
export const chaptersDone = (s: State): number => Math.floor(Math.min(missions.length, s.camp.step) / perChapter);
/** Whether research the mission asks for is open yet; otherwise the how-to says what comes first. */
export const reachable = (s: State, m: Mission): boolean => m.aim.k !== 'tech' || s.tech.includes(m.aim.t) || techOpen(s, m.aim.t);
