// Orders from the town. They never expire and never punish; each one delivered
// raises a building on the other side of the river.
import { goodIds, makerFor, makers, placeCount, rules, type GoodId } from './data';
import { labRate, nominalRate, priceOf, storeCap } from './economy';
import type { Order, State } from './state';

/** Small deterministic generator (mulberry32), so a save always tells the same story. */
export function random(s: State): number {
  s.seed = (s.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export const ordersOpen = (s: State): boolean => s.plants.kiln.level > 0;

export function makeOrder(s: State): Order {
  const made = goodIds.filter((g) => s.plants[makerFor[g]].level > 0);
  const taken = new Set(s.orders.map((o) => o.good));
  const free = made.filter((g) => !taken.has(g));
  const from = (free.length ? free : made).slice(-6);
  const good: GoodId = from[Math.floor(random(s) * from.length)]!;
  const rate = nominalRate(s, makerFor[good]);
  const raw = Math.max(8, rate * (50 + random(s) * 90));
  const qty = Math.max(1, Math.min(tidy(raw), Math.floor(storeCap(s, good) * 0.9)));
  // Every place appears once before any asks again.
  const waiting = new Set([...s.raised, ...s.orders.map((o) => o.place)]), places = Array.from({ length: placeCount }, (_, i) => i), fresh = places.filter((i) => !waiting.has(i));
  const place = (fresh.length ? fresh : places)[Math.floor(random(s) * (fresh.length || placeCount))]!;
  return { id: s.nextOrder++, good, qty, place, pay: Math.ceil(qty * priceOf(s, good) * (2 + random(s))), ideas: Math.ceil(3 + makers[makerFor[good]].cost ** 0.22 + labRate(s) * 45) };
}
/** Two significant figures: "320 bricks", not "317". */
function tidy(n: number): number {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
  return Math.ceil(n / p) * p;
}
export function refillOrders(s: State, dt = 0): void {
  if (!ordersOpen(s)) return;
  // The first board comes full; afterwards the town takes its time.
  if (s.stats.orders === 0 && !s.orderWait) { while (s.orders.length < rules.orders) s.orders.push(makeOrder(s)); return; }
  if (s.orders.length >= rules.orders) { s.orderWait = rules.orderRest; return; }
  s.orderWait -= dt;
  while (s.orderWait <= 0 && s.orders.length < rules.orders) { s.orders.push(makeOrder(s)); s.orderWait += rules.orderRest; }
}
