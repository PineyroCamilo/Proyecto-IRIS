// One step of the factory. Continuous flows, limited by crew, materials, room
// and trucks. The same function runs the live game and the hours away.
import { goodIds, goods, makerIds, makers, rules, type GoodId, type MakerId } from './data';
import { cap, labRate, pileCap, priceOf, storeCap, truckRate, workRate } from './economy';
import { refillOrders } from './orders';
import { earn } from './earn';
import { award } from './feats';
import { rounds } from './rounds';
import { prepare, wanted } from './story';
import type { State } from './state';

export type Status = 'off' | 'idle' | 'run' | 'short' | 'full' | 'pile';
export interface Report {
  made: Partial<Record<GoodId, number>>;
  sold: Partial<Record<GoodId, number>>;
  income: number;
  ideas: number;
  status: Record<MakerId, Status>;
  /** Share of the possible work that was done, 0 to 1. */
  pace: Record<MakerId, number>;
  /** The material a workshop is waiting for. */
  lacks: Partial<Record<MakerId, GoodId>>;
}

/** Who uses a good, with how much. Fixed by the recipes. */
const users = Object.fromEntries(goodIds.map((g) => [g, makerIds.filter((m) => makers[m].needs[g]).map((m) => [m, makers[m].needs[g]!] as const)])) as Record<GoodId, (readonly [MakerId, number])[]>;
const byPrice = [...goodIds].sort((a, b) => goods[b].price - goods[a].price);

export function reserveOf(s: State, good: GoodId): number {
  const policy = s.policy[good];
  if (policy === 'keep') return Infinity;
  if (policy === 'sell') return 0;
  const room = storeCap(s, good);
  const used = users[good].some(([m]) => s.plants[m].level > 0 && s.plants[m].crew > 0) ? room * rules.reserve : 0;
  const ordered = s.orders.reduce((n, o) => n + (o.good === good ? o.qty : 0), 0) + wanted(s, good);
  return Math.min(room, Math.max(used, ordered));
}

export function step(s: State, dt: number): Report {
  const r: Report = { made: {}, sold: {}, income: 0, ideas: 0, status: {} as Report['status'], pace: {} as Report['pace'], lacks: {} };
  if (!(dt > 0)) return r;
  prepare(s);
  const want = {} as Record<MakerId, number>;
  for (const id of makerIds) want[id] = s.plants[id].level ? workRate(s, id) * dt : 0;
  // Each good is shared in proportion to what every workshop asks for.
  const share = {} as Record<GoodId, number>;
  for (const id of makerIds) {
    const m = makers[id], p = s.plants[id];
    if (!p.level) { r.status[id] = 'off'; r.pace[id] = 0; continue; }
    if (!p.crew) { r.status[id] = 'idle'; r.pace[id] = 0; continue; }
    let part = 1;
    for (const g of Object.keys(m.needs) as GoodId[]) {
      share[g] ??= Math.min(1, s.stock[g] / Math.max(1e-12, users[g].reduce((n, [u, q]) => n + want[u] * q, 0)));
      if (share[g]! < part) { part = share[g]!; if (part < 0.98) r.lacks[id] = g; }
    }
    const store = p.belt ? s.stock : s.pile;
    const room = Math.max(0, (p.belt ? storeCap(s, m.good) : pileCap(s, id)) - store[m.good]);
    const made = Math.min(want[id] * part, room);
    for (const [g, q] of Object.entries(m.needs) as [GoodId, number][]) s.stock[g] = Math.max(0, s.stock[g] - made * q);
    store[m.good] = cap(store[m.good] + made);
    s.stats.made[m.good] = cap(s.stats.made[m.good] + made);
    r.made[m.good] = made;
    r.pace[id] = want[id] ? made / want[id] : 0;
    r.status[id] = room <= want[id] * part * 0.5 ? (p.belt ? 'full' : 'pile') : part < 0.5 ? 'short' : 'run';
  }
  // Trucks load the most valuable surplus first.
  let seats = truckRate(s) * dt;
  for (const g of byPrice) {
    if (seats <= 0) break;
    const n = Math.min(seats, s.stock[g] - reserveOf(s, g));
    if (!(n > 0)) continue;
    s.stock[g] -= n;
    seats -= n;
    r.sold[g] = n;
    r.income += n * priceOf(s, g);
  }
  earn(s, r.income);
  r.ideas = labRate(s) * dt;
  s.ideas = cap(s.ideas + r.ideas);
  s.stats.played = cap(s.stats.played + dt);
  refillOrders(s, dt);
  rounds(s, dt, (id) => r.status[id] === 'run');
  award(s);
  return r;
}

export { earn } from './earn';

/** Runs a long stretch in pieces short enough for the stores not to lie. */
export function run(s: State, seconds: number, piece = 10): Report {
  const all: Report = { made: {}, sold: {}, income: 0, ideas: 0, status: {} as Report['status'], pace: {} as Report['pace'], lacks: {} };
  let left = Math.max(0, seconds);
  while (left > 1e-9) {
    const dt = Math.min(piece, left);
    const r = step(s, dt);
    left -= dt;
    for (const g of goodIds) {
      if (r.made[g]) all.made[g] = (all.made[g] ?? 0) + r.made[g];
      if (r.sold[g]) all.sold[g] = (all.sold[g] ?? 0) + r.sold[g];
    }
    all.income += r.income;
    all.ideas += r.ideas;
    all.status = r.status; all.pace = r.pace; all.lacks = r.lacks;
  }
  return all;
}
