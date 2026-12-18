// Everything the player can do. Each action checks its own conditions and
// answers whether it happened, so no button can promise what isn't so.
import { links, lines, makerIds, makers, placeCount, rules, techs, type BuildingId, type Family, type GoodId, type LineId, type MakerId, type TechId } from './data';
import { affordable, beds, beltCost, canFound, crewTotal, hireCost, isOffered, levelsCost, lineCost, linkCost, maxLevel, patentsNow, pileCap, priceOf, slotsOf, storeCap, tapUnits, techOpen, truckLoad } from './economy';
import { makeOrder, refillOrders } from './orders';
import { earn } from './earn';
import { reserveOf } from './sim';
import { newState, type Policy, type State } from './state';

const pay = (s: State, n: number): boolean => { if (!(n <= s.money)) return false; s.money -= n; return true; };

/** One batch by hand. Materials are used as always; the product waits outside. */
export function work(s: State, id: MakerId, gain = 1): number {
  const p = s.plants[id], m = makers[id];
  if (!p.level) return 0;
  const store = p.belt ? s.stock : s.pile;
  let n = Math.min(tapUnits(s, id) * gain, (p.belt ? storeCap(s, m.good) : pileCap(s, id)) - store[m.good]);
  for (const [g, q] of Object.entries(m.needs) as [GoodId, number][]) n = Math.min(n, s.stock[g] / q);
  if (!(n > 1e-9)) return 0;
  for (const [g, q] of Object.entries(m.needs) as [GoodId, number][]) s.stock[g] = Math.max(0, s.stock[g] - n * q);
  store[m.good] += n;
  s.stats.made[m.good] += n;
  s.stats.taps++;
  return n;
}
/** Carries what waits outside to the warehouse. */
export function haul(s: State, id: MakerId): number {
  const g = makers[id].good, n = Math.min(s.pile[g], Math.max(0, storeCap(s, g) - s.stock[g]));
  if (!(n > 0)) return 0;
  s.pile[g] -= n;
  s.stock[g] += n;
  return n;
}
export interface Sale { units: number; income: number; goods: Partial<Record<GoodId, number>> }
export const sellable = (s: State, g: GoodId): number => Math.max(0, s.stock[g] - reserveOf(s, g));
/** One truck by hand, most valuable first. */
export function sell(s: State): Sale {
  let room = truckLoad(s);
  const out: Sale = { units: 0, income: 0, goods: {} };
  for (const g of makerIds.map((m) => makers[m].good).sort((a, b) => priceOf(s, b) - priceOf(s, a))) {
    const n = Math.min(room, sellable(s, g));
    if (!(n > 0)) continue;
    s.stock[g] -= n; room -= n;
    out.units += n; out.income += n * priceOf(s, g); out.goods[g] = n;
  }
  earn(s, out.income);
  return out;
}

export function upgrade(s: State, id: BuildingId, count = 1): number {
  if (!isOffered(s, id)) return 0;
  const n = Math.min(count, maxLevel(id) - s.plants[id].level);
  if (n < 1 || affordable(s, id, n) < n || !pay(s, levelsCost(s, id, n))) return 0;
  s.plants[id].level += n;
  refillOrders(s);
  return n;
}
export const canHire = (s: State, id: BuildingId): 'ok' | 'slots' | 'beds' | 'money' =>
  s.plants[id].crew >= slotsOf(id, s.plants[id].level) ? 'slots' : crewTotal(s) >= beds(s) ? 'beds' : s.money < hireCost(s) ? 'money' : 'ok';
export function hire(s: State, id: BuildingId): boolean {
  if (canHire(s, id) !== 'ok' || !pay(s, hireCost(s))) return false;
  s.plants[id].crew++;
  s.stats.hired++;
  return true;
}
/** Moves one person to another building, free of charge. */
export function transfer(s: State, from: BuildingId, to: BuildingId): boolean {
  if (from === to || !s.plants[from].crew || s.plants[to].crew >= slotsOf(to, s.plants[to].level)) return false;
  s.plants[from].crew--;
  s.plants[to].crew++;
  return true;
}
export function buyBelt(s: State, id: MakerId): boolean {
  const p = s.plants[id];
  if (!p.level || p.belt || !pay(s, beltCost(id))) return false;
  p.belt = true;
  haul(s, id);
  return true;
}
export function buyLink(s: State, id: string): boolean {
  const l = links.find((x) => x.id === id);
  if (!l || s.links.includes(id) || !s.plants[l.from].level || !s.plants[l.to].level || !pay(s, linkCost(l))) return false;
  s.links.push(id);
  return true;
}
export function research(s: State, id: TechId): boolean {
  if (!techOpen(s, id) || s.ideas < techs[id].cost) return false;
  s.ideas -= techs[id].cost;
  s.tech.push(id);
  return true;
}
export function deliver(s: State, id: number, extra = 0): boolean {
  const o = s.orders.find((x) => x.id === id);
  if (!o || s.stock[o.good] < o.qty) return false;
  s.stock[o.good] -= o.qty;
  s.orders = s.orders.filter((x) => x !== o);
  earn(s, o.pay * (1 + extra));
  s.ideas += Math.ceil(o.ideas * (1 + extra));
  s.town++;
  if (s.raised.length < placeCount) s.raised.push(s.raised.includes(o.place) ? s.raised.length : o.place);
  s.stats.orders++;
  if (s.orders.length === rules.orders - 1) s.orderWait = rules.orderRest;
  refillOrders(s);
  return true;
}
export function swapOrder(s: State, id: number): boolean {
  const i = s.orders.findIndex((x) => x.id === id);
  if (i < 0) return false;
  const [old] = s.orders.splice(i, 1);
  const o = makeOrder(s);
  // A swap is a choice, not a lottery: it never pays more per unit of work.
  o.pay = Math.min(o.pay, Math.ceil(o.qty * priceOf(s, o.good) * 2));
  s.orders.splice(i, 0, o.good === old!.good ? makeOrder({ ...s, orders: [...s.orders, old!] }) : o);
  return true;
}
export const setPolicy = (s: State, g: GoodId, p: Policy): void => { s.policy[g] = p; };

/** Reinvests patents in a permanent line of the company. */
export function invest(s: State, id: LineId): boolean {
  const n = lineCost(s, id);
  if (s.lines[id] >= lines[id].max || s.patents < n) return false;
  s.patents -= n;
  s.lines[id]++;
  return true;
}

/**
 * Hands the park over to the town and founds another on open ground. What was
 * learnt stays: patents, lines, trades, town and records.
 */
export function found(s: State, vocation: Family, now: number): State | null {
  if (!canFound(s)) return null;
  const n = newState(now, s.seed);
  n.created = s.created; n.seen = s.seen; n.high = s.high; n.peak = s.peak;
  n.total = s.total; n.town = s.town; n.raised = [...s.raised]; n.parks = s.parks + 1;
  n.patents = s.patents + patentsNow(s);
  n.lines = { ...s.lines }; n.mastery = { ...s.mastery }; n.stats = s.stats; n.feats = [...s.feats]; n.tut = { ...s.tut }; n.camp = { ...s.camp, got: { ...s.camp.got }, need: { ...s.camp.need } };
  n.policy = { ...s.policy };
  if (s.vocation) n.mastery[s.vocation]++;
  n.vocation = vocation;
  n.nextOrder = s.nextOrder; n.orderWait = rules.orderRest;
  headstart(n);
  return n;
}
/** The "head start" line: the first workshops are already standing. */
export function headstart(s: State): void {
  const kit: MakerId[] = ['sawmill', 'kiln', 'joinery', 'mine', 'foundry'];
  const n = s.lines.headstart;
  for (const id of kit.slice(0, n)) Object.assign(s.plants[id], { level: 10, crew: 1, belt: true });
  if (n) { s.plants.dock.level = 5 * n; s.plants.warehouse.level = Math.min(n, 4); s.plants.housing.level = n; s.money = 50 * 12 ** (n - 1); }
  if (n >= 3) { s.plants.lab.level = 3; s.plants.lab.crew = 1; }
}
