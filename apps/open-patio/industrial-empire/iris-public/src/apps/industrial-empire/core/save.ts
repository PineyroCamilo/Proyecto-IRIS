// Saved games: versioned, checked and never trusted. Two copies take turns, so
// a write cut in half leaves the previous one intact.
import { buildingIds, families, goodIds, lineIds, lines, links, makerIds, placeCount, rules, techIds, techs, type TechId } from './data';
import { cap, maxLevel, slotsOf } from './economy';
import { refillOrders } from './orders';
import { featIds } from './feats';
import { lessons } from './tutor';
import { catchUp, missions } from './story';
import { plansOf } from './rounds';
import { newState, SAVE_VERSION, zeroGoods, type Order, type Policy, type State } from './state';

const PREFIX = 'IE';
const KEYS = { a: 'iris:industrial-empire:a', b: 'iris:industrial-empire:b', broken: 'iris:industrial-empire:rescued' } as const;
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** FNV-1a, enough to notice damage. It isn't a seal against editing. */
export function checksum(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

type Loose = Record<string, unknown>;
const isObject = (x: unknown): x is Loose => typeof x === 'object' && x !== null && !Array.isArray(x);

/** Each entry turns the save of one version into the next. Never edit a past one. */
export const migrations: Record<number, (old: Loose) => Loose> = {
  // Version 1 kept a single company-wide belt switch and had no selling rules.
  1: (old) => {
    const plants = isObject(old.plants) ? old.plants : {};
    for (const p of Object.values(plants)) if (isObject(p)) p.belt ??= old.belts === true && Number(p.level) > 0;
    delete old.belts;
    return { ...old, plants, policy: old.policy ?? {}, v: 2 };
  },
  // Version 2 had no walks: no tune-ups and no plans.
  2: (old) => ({ ...old, v: 3 }),
  // Version 3 had no feats and nothing to drive.
  3: (old) => ({ ...old, v: 4 }),
  // Version 4 had no first steps: whoever already plays doesn't need them.
  4: (old) => { const p = isObject(old.plants) ? old.plants : {}, dock = isObject(p.dock) ? Number(p.dock.level) : 0, st = isObject(old.stats) ? old.stats : {}; return { ...old, tut: dock > 0 || Number(st.orders) > 0 || Number(old.parks) > 0 ? { step: lessons.length, n: 0, skipped: true } : { step: 0, n: 0 }, v: 5 }; },
  // Version 5 had no campaign: it starts where the plot already is.
  5: (old) => { const st = isObject(old.stats) ? old.stats : {}; return { ...old, v: 6, camp: { step: 0, base: Number(st.orders) || 0, got: {}, end: 0, old: true } }; },
};

const num = (x: unknown, max: number = rules.maxNumber): number => { const n = typeof x === 'number' ? x : NaN; return Number.isFinite(n) ? Math.min(cap(n), max) : n === Infinity ? max : 0; };
const int = (x: unknown, max = 1e9): number => Math.floor(num(x, max));
const pick = <T extends string>(x: unknown, all: readonly T[]): T | null => (all.includes(x as T) ? (x as T) : null);

/** Rebuilds a state field by field; whatever isn't valid becomes its default. */
export function sanitize(raw: unknown, now: number): State {
  const s = newState(now);
  if (!isObject(raw)) return s;
  s.created = num(raw.created, now) || now;
  // Moments in the future are kept as they are: clock() decides what they mean.
  s.seen = num(raw.seen, 8.64e15) || now;
  s.high = Math.max(s.seen, num(raw.high, 8.64e15));
  s.peak = num(raw.peak, 8.64e15);
  for (const k of ['money', 'ideas', 'earned', 'total'] as const) s[k] = num(raw[k]);
  s.total = Math.max(s.total, s.earned);
  const o = (k: string): Loose => (isObject(raw[k]) ? raw[k] : {});
  for (const id of buildingIds) {
    const p = o('plants')[id];
    if (!isObject(p)) continue;
    const level = int(p.level, maxLevel(id));
    s.plants[id] = { level, crew: int(p.crew, slotsOf(id, level)), belt: p.belt === true && level > 0 };
  }
  s.plants.sawmill.level = Math.max(1, s.plants.sawmill.level);
  for (const g of goodIds) {
    s.stock[g] = num(o('stock')[g]);
    s.pile[g] = num(o('pile')[g]);
    s.policy[g] = pick<Policy>(o('policy')[g], ['auto', 'sell', 'keep']) ?? 'auto';
  }
  s.links = [...new Set(Array.isArray(raw.links) ? raw.links : [])].filter((l): l is string => links.some((x) => x.id === l));
  const known = new Set<TechId>();
  for (const t of Array.isArray(raw.tech) ? raw.tech : []) { const id = pick(t, techIds); if (id) known.add(id); }
  // Keep only research whose path is complete, in order.
  for (const id of techIds) if (known.has(id) && techs[id].needs.every((n) => s.tech.includes(n))) s.tech.push(id);
  for (const id of lineIds) s.lines[id] = int(o('lines')[id], lines[id].max);
  for (const f of families) s.mastery[f] = int(o('mastery')[f], 1e4);
  s.patents = int(raw.patents); s.parks = int(raw.parks, 1e5); s.town = int(raw.town);
  s.raised = (Array.isArray(raw.raised) ? raw.raised : []).filter((x): x is number => Number.isInteger(x) && x >= 0 && x < placeCount).slice(0, placeCount);
  s.vocation = pick(raw.vocation, families);
  s.seed = typeof raw.seed === 'number' && Number.isFinite(raw.seed) ? raw.seed | 0 : s.seed;
  s.orderWait = num(raw.orderWait, rules.orderRest);
  s.nextOrder = Math.max(1, int(raw.nextOrder));
  for (const x of (Array.isArray(raw.orders) ? raw.orders : []).slice(0, rules.orders)) {
    const good = isObject(x) ? pick(x.good, goodIds) : null;
    if (!good || !isObject(x) || !(num(x.qty) >= 1)) continue;
    s.orders.push({ id: s.nextOrder++, good, qty: num(x.qty), place: int(x.place, 23), pay: num(x.pay), ideas: num(x.ideas) } satisfies Order);
  }
  const st = o('stats');
  s.stats = { ...s.stats, taps: int(st.taps), hired: int(st.hired), orders: int(st.orders), played: num(st.played), bestRate: num(st.bestRate), tuned: int(st.tuned), plans: int(st.plans), perfect: int(st.perfect), streak: int(st.streak), drives: int(st.drives), clean: int(st.clean), fast: int(st.fast), rides: int(st.rides), parcels: int(st.parcels), pets: int(st.pets) };
  const tu = o('tut'); s.tut = { step: Math.min(lessons.length, int(tu.step)), n: num(tu.n, 1e3), skipped: tu.skipped === true };
  const cp = o('camp'), got = isObject(cp.got) ? cp.got : {};
  const need = isObject(cp.need) ? cp.need : {};
  s.camp = { step: Math.min(missions.length, int(cp.step)), base: int(cp.base), got: zeroGoods(), need: zeroGoods(), at: int(cp.at, missions.length + 1), end: num(cp.end) };
  for (const g of goodIds) { s.camp.got[g] = num(got[g]); s.camp.need[g] = num(need[g]); }
  s.feats = [...new Set(Array.isArray(raw.feats) ? raw.feats : [])].filter((q): q is string => featIds.includes(q as string));
  for (const id of makerIds) s.tuned[id] = num(o('tuned')[id], rules.tune.seconds);
  s.call = pick(raw.call, makerIds); if (s.call && !s.plants[s.call].level) s.call = null;
  s.callWait = raw.callWait === undefined ? s.callWait : num(raw.callWait, rules.tune.first);
  s.plans = [...new Set(Array.isArray(raw.plans) ? raw.plans : [])].filter((x): x is number => Number.isInteger(x) && plansOf(s).includes(x as number));
  for (const g of goodIds) s.stats.made[g] = num(isObject(st.made) ? st.made[g] : 0);
  refillOrders(s);
  if (cp.old === true) catchUp(s);
  return s;
}

export class SaveError extends Error { constructor(readonly reason: 'empty' | 'format' | 'damaged' | 'newer') { super(reason); } }

const encode = (text: string): string => { let out = ''; for (const b of new TextEncoder().encode(text)) out += String.fromCharCode(b); return btoa(out); };
const decode = (text: string): string => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)));

/** "IE2.<data>.<check>": one line of plain characters, safe to paste anywhere. */
export function serialize(s: State): string {
  const body = encode(JSON.stringify(s));
  return `${PREFIX}${SAVE_VERSION}.${body}.${checksum(body)}`;
}
export function parse(text: string, now: number): State {
  const clean = text.replace(/\s+/g, '');
  if (!clean) throw new SaveError('empty');
  if (clean.length > 2e5) throw new SaveError('format');
  const m = clean.match(/^IE(\d{1,4})\.([A-Za-z0-9+/=]+)\.([0-9a-z]+)$/);
  if (!m) throw new SaveError('format');
  if (checksum(m[2]!) !== m[3]) throw new SaveError('damaged');
  let v = Number(m[1]);
  if (v > SAVE_VERSION) throw new SaveError('newer');
  let raw: unknown;
  try { raw = JSON.parse(decode(m[2]!)); } catch { throw new SaveError('damaged'); }
  if (!isObject(raw)) throw new SaveError('damaged');
  while (v < SAVE_VERSION) { const up = migrations[v]; if (!up) throw new SaveError('format'); raw = up(raw as Loose); v++; }
  return sanitize(raw, now);
}

export interface Loaded { state: State; from: 'new' | 'save' | 'backup' | 'damaged' }
export function load(store: Store, now: number): Loaded {
  const found: { state: State; key: string }[] = [];
  const bad: string[] = [];
  for (const key of [KEYS.a, KEYS.b]) {
    let text: string | null = null;
    try { text = store.getItem(key); } catch { /* storage is blocked */ }
    if (!text) continue;
    try { found.push({ state: parse(text, now), key }); } catch { bad.push(text); }
  }
  found.sort((x, y) => y.state.stats.played - x.state.stats.played);
  // Nothing readable is thrown away: the damaged text can still be exported.
  if (bad.length) try { store.setItem(KEYS.broken, bad[0]!); } catch { /* full */ }
  if (found[0]) return { state: found[0].state, from: bad.length ? 'backup' : 'save' };
  return { state: newState(now), from: bad.length ? 'damaged' : 'new' };
}
let turn = 0;
export function save(store: Store, s: State): boolean {
  try { store.setItem(turn++ % 2 ? KEYS.b : KEYS.a, serialize(s)); return true; } catch { return false; }
}
export function erase(store: Store): void { for (const k of [KEYS.a, KEYS.b]) try { store.removeItem(k); } catch { /* blocked */ } }
export const rescued = (store: Store): string | null => { try { return store.getItem(KEYS.broken); } catch { return null; } };
