import { describe, expect, it } from 'vitest';
import * as A from '../../../src/apps/industrial-empire/core/actions';
import { buildingIds, goodIds, lineIds, links, makerIds, makers, milestones, rules, techIds, techs } from '../../../src/apps/industrial-empire/core/data';
import * as E from '../../../src/apps/industrial-empire/core/economy';
import { nextGoal } from '../../../src/apps/industrial-empire/core/guide';
import { setDecimal, short, span } from '../../../src/apps/industrial-empire/core/num';
import { makeOrder, refillOrders } from '../../../src/apps/industrial-empire/core/orders';
import { run, step } from '../../../src/apps/industrial-empire/core/sim';
import { newState, type State } from '../../../src/apps/industrial-empire/core/state';
import { broken } from './bot';

const T = 1.7e12;
const rich = (n = 1e9): State => { const s = newState(T, 5); s.money = n; return s; };
/** A park with everything standing, staffed and joined by belts. */
export const full = (level = 30): State => {
  const s = newState(T, 5);
  for (const id of buildingIds) { const p = s.plants[id]; p.level = Math.min(level, E.maxLevel(id)); p.crew = E.slotsOf(id, p.level); }
  for (const id of makerIds) s.plants[id].belt = true;
  s.plants.housing.level = 24;
  return s;
};

describe('the table of data holds together', () => {
  it('every recipe uses goods made earlier in the flow', () => {
    const seen = new Set<string>();
    for (const id of makerIds) { for (const g of Object.keys(makers[id].needs)) expect(seen, `${id} needs ${g}`).toContain(g); seen.add(makers[id].good); }
    expect(seen.size).toBe(goodIds.length);
  });
  it('every transformation is worth more than what it uses', () => {
    const price = Object.fromEntries(goodIds.map((g) => [g, E.priceOf(newState(T), g)]));
    for (const id of makerIds) { const used = Object.entries(makers[id].needs).reduce((n, [g, q]) => n + price[g]! * q, 0); expect(price[makers[id].good]! / Math.max(used, 1e-9), id).toBeGreaterThan(1.5); }
  });
  it('every building and every piece of research can be reached', () => {
    const s = newState(T), done = new Set<string>(['sawmill']); let grew = true;
    while (grew) { grew = false; for (const t of techIds) if (E.techOpen(s, t)) { s.tech.push(t); grew = true; } for (const id of buildingIds) if (!s.plants[id].level && E.isOffered(s, id)) { s.plants[id].level = 1; done.add(id); grew = true; } }
    expect(done.size).toBe(buildingIds.length); expect(s.tech.length).toBe(techIds.length);
    for (const t of techIds) for (const n of techs[t].needs) expect(techIds.indexOf(n)).toBeLessThan(techIds.indexOf(t));
  });
  it('links are exactly the needs of the recipes', () => { expect(links.length).toBe(makerIds.reduce((n, id) => n + Object.keys(makers[id].needs).length, 0)); expect(new Set(links.map((l) => l.id)).size).toBe(links.length); });
});

describe('formulas', () => {
  it('costs always rise and buying many costs the same as one by one', () => {
    for (const id of buildingIds) { const s = rich(); const from = s.plants[id].level; let sum = 0, last = 0; for (let l = from; l < from + 20; l++) { const c = E.levelCost(s, id, l); expect(c).toBeGreaterThan(last); last = c; sum += c; } expect(E.levelsCost(s, id, 20)).toBeCloseTo(sum, 4); }
  });
  it('affordable never overspends', () => { for (const m of [0, 5, 6, 60, 1e4, 1e8]) { const s = rich(m), n = E.affordable(s, 'sawmill', 1000); expect(E.levelsCost(s, 'sawmill', n)).toBeLessThanOrEqual(m); expect(E.levelsCost(s, 'sawmill', n + 1)).toBeGreaterThan(m); } });
  it('output doubles at each milestone, on top of the new level', () => { const s = newState(T); for (const m of milestones.slice(0, 6)) expect(E.nominalRate(s, 'sawmill', m) / E.nominalRate(s, 'sawmill', m - 1)).toBeCloseTo((2 * m) / (m - 1), 6); });
  it('nobody works alone, and each person adds', () => { const s = full(60); s.plants.mine.crew = 0; expect(E.workRate(s, 'mine')).toBe(0); let last = 0; for (let c = 1; c <= 4; c++) { s.plants.mine.crew = c; const r = E.workRate(s, 'mine'); expect(r).toBeGreaterThan(last); last = r; } });
  it('electricity only helps', () => { const s = full(40), before = E.workRate(s, 'foundry'); s.plants.power.level = 0; s.tech = ['blades', 'metallurgy', 'grid']; const dark = E.workRate(s, 'foundry'); s.plants.power.level = 900; expect(E.workRate(s, 'foundry') / dark).toBeCloseTo(1.5, 2); expect(dark).toBeGreaterThanOrEqual(before * 0.5); });
  it('a cableway adds a quarter to its workshop only', () => { const s = full(), a = E.nominalRate(s, 'joinery'), b = E.nominalRate(s, 'foundry'); s.links.push('sawmill-joinery'); expect(E.nominalRate(s, 'joinery') / a).toBeCloseTo(1.25); expect(E.nominalRate(s, 'foundry')).toBe(b); });
  it('every research and every line changes something, as they say', () => {
    const score = (s: State) => JSON.stringify([makerIds.map((m) => [E.nominalRate(s, m), E.workRate(s, m), E.tapUnits(s, m)]), goodIds.map((g) => E.priceOf(s, g)), E.truckRate(s), E.labRate(s), E.offlineHours(s), E.storeSeconds(s), E.wattsMade(s), buildingIds.map((b) => E.isOffered(s, b))]);
    for (const t of techIds) { const s = full(); s.tech = techIds.filter((x) => x !== t && techIds.indexOf(x) < techIds.indexOf(t)); const a = score(s); s.tech.push(t); expect(score(s), t).not.toBe(a); }
    for (const l of lineIds.filter((x) => x !== 'headstart')) { const s = full(), a = score(s); s.lines[l]++; expect(score(s), l).not.toBe(a); }
  });
});

describe('production', () => {
  it('materials are neither created nor lost', () => {
    const s = full(20); for (const g of goodIds) { s.policy[g] = 'keep'; s.stock[g] = 500; } s.orders = [];
    const before = structuredClone(s.stock), r = step(s, 5);
    for (const g of goodIds) { const used = makerIds.reduce((n, m) => n + (r.made[makers[m].good] ?? 0) * (makers[m].needs[g] ?? 0), 0); expect(s.stock[g], g).toBeCloseTo(before[g] + (r.made[g] ?? 0) - used, 4); }
  });
  it('a chain stops for lack of material and says which one', () => { const s = full(20); s.plants.sawmill.crew = 0; const r = run(s, 5); expect(r.status.joinery).toBe('short'); expect(r.lacks.joinery).toBe('planks'); expect(r.made.furniture ?? 0).toBeLessThan(0.01); });
  it('what is scarce is shared between workshops, not taken by the first', () => { const s = full(20); for (const id of ['foundry', 'joinery'] as const) s.plants[id].level = 100; s.stock.ore = 1e9; s.stock.planks = 5; const r = step(s, 1); expect(r.made.furniture!).toBeGreaterThan(0); expect(r.made.steel!).toBeGreaterThan(0); });
  it('without a belt the yard fills and the work stops there', () => { const s = newState(T); s.plants.sawmill.crew = 1; const r = run(s, 600); expect(s.stock.planks).toBe(0); expect(s.pile.planks).toBeCloseTo(E.pileCap(s, 'sawmill')); expect(r.status.sawmill).toBe('pile'); expect(A.haul(s, 'sawmill')).toBeGreaterThan(0); });
  it('the store never exceeds its room', () => { const s = full(25); s.plants.dock.level = 0; run(s, 5000); for (const g of goodIds) expect(s.stock[g], g).toBeLessThanOrEqual(E.storeCap(s, g) * 1.0001); });
  it('automatic selling leaves what workshops and orders need', () => { const s = full(30); s.plants.sawmill.level = 150; s.orders = [{ id: 1, good: 'furniture', qty: 100, place: 0, pay: 1, ideas: 1 }]; run(s, 2000); expect(s.stock.planks).toBeGreaterThan(E.storeCap(s, 'planks') * 0.2); expect(s.stock.furniture).toBeGreaterThanOrEqual(100); });
  it('selling rules are obeyed', () => { const s = full(30); s.policy.bricks = 'keep'; s.policy.planks = 'sell'; const r = run(s, 50); expect(r.sold.bricks).toBeUndefined(); expect(r.sold.planks ?? 0).toBeGreaterThan(0); });
  it('the size of the step doesn’t change the result', () => { const a = full(35), b = full(35), ra = run(a, 3600, 1), rb = run(b, 3600, 15); expect(rb.income / ra.income).toBeGreaterThan(0.93); expect(rb.income / ra.income).toBeLessThan(1.07); });
});

describe('actions refuse what can’t be done', () => {
  it('buying without money, people without beds, belts twice', () => {
    const s = rich(0); expect(A.upgrade(s, 'sawmill')).toBe(0); expect(A.hire(s, 'sawmill')).toBe(false); expect(A.buyBelt(s, 'sawmill')).toBe(false); expect(s.money).toBe(0);
    s.money = 1e9; expect(A.upgrade(s, 'robotics')).toBe(0); expect(A.buyBelt(s, 'sawmill')).toBe(true); expect(A.buyBelt(s, 'sawmill')).toBe(false); expect(A.buyLink(s, 'sawmill-joinery')).toBe(false); expect(A.buyLink(s, 'nothing')).toBe(false);
    expect(A.hire(s, 'sawmill')).toBe(true); expect(A.canHire(s, 'sawmill')).toBe('slots'); s.plants.sawmill.level = 100; A.hire(s, 'sawmill'); A.hire(s, 'sawmill'); expect(A.canHire(s, 'sawmill')).toBe('beds');
  });
  it('work by hand uses materials and never goes below zero', () => { const s = rich(); s.plants.joinery.level = 5; expect(A.work(s, 'joinery')).toBe(0); s.stock.planks = 2; expect(A.work(s, 'joinery')).toBeGreaterThan(0); expect(s.stock.planks).toBeGreaterThanOrEqual(0); });
  it('a delivery pays once and raises a building', () => { const s = full(30); s.orders = []; s.stats.orders = 0; refillOrders(s); const o = s.orders[0]!; s.stock[o.good] = 0; expect(A.deliver(s, o.id)).toBe(false); s.stock[o.good] = o.qty; const m = s.money; expect(A.deliver(s, o.id)).toBe(true); expect(s.money).toBe(m + o.pay); expect(s.town).toBe(1); expect(s.raised).toEqual([o.place]); expect(A.deliver(s, o.id)).toBe(false); expect(s.orders.length).toBe(rules.orders - 1); });
  it('orders always fit in the store', () => { for (let l = 1; l < 120; l += 7) { const s = full(l); s.plants.warehouse.level = 0; for (let i = 0; i < 20; i++) { s.orders = []; const o = makeOrder(s); expect(o.qty).toBeLessThanOrEqual(E.storeCap(s, o.good)); expect(o.qty).toBeGreaterThanOrEqual(1); } } });
  it('every place appears once before any repeats', () => { const s = full(20); for (let i = 0; i < 24; i++) { s.orders = [makeOrder(s)]; const o = s.orders[0]!; s.stock[o.good] = 1e12; A.deliver(s, o.id); } expect(new Set(s.raised).size).toBe(24); });
});

describe('handing the park over', () => {
  it('needs earnings and an electronics plant, and keeps what is learnt', () => {
    const s = full(40); expect(A.found(s, 'metal', T)).toBeNull(); s.earned = 1e13; s.total = 2e13; s.town = 9; s.raised = [1, 2]; s.tech = ['blades']; s.lines.headstart = 2; s.vocation = 'wood';
    const p = E.patentsNow(s), n = A.found(s, 'metal', T)!; expect(p).toBeGreaterThan(5); expect(n.patents).toBe(p); expect(n.parks).toBe(1); expect(n.town).toBe(9); expect(n.mastery.wood).toBe(1); expect(n.vocation).toBe('metal'); expect(n.tech).toEqual([]); expect(n.earned).toBe(0); expect(n.total).toBe(2e13); expect(n.plants.kiln.level).toBe(10); expect(n.plants.kiln.belt).toBe(true); expect(n.plants.joinery.level).toBe(0);
  });
  it('more work gives more patents, with diminishing returns', () => { const at = (e: number) => { const s = newState(T); s.earned = e; return E.patentsNow(s); }; expect(at(rules.found.from * 0.99)).toBe(0); expect(at(1e13)).toBeGreaterThan(at(1e12)); expect(at(1e14) / at(1e13)).toBeLessThan(2.2); });
});

describe('extreme numbers', () => {
  it('nothing becomes infinite or NaN', () => {
    const s = full(1000); s.tech = [...techIds]; for (const l of lineIds) s.lines[l] = 50; s.money = 1e300; s.earned = 1e300; s.patents = 1e9; run(s, 1e5, 100);
    expect(broken(s)).toEqual([]); expect(s.money).toBeLessThanOrEqual(1e300); for (const id of buildingIds) expect(Number.isFinite(E.levelCost(s, id, 1000))).toBe(true);
  });
  it('steps of zero, negative or absurd length do no harm', () => { const s = full(10), a = JSON.stringify(s); step(s, 0); step(s, -50); step(s, NaN); expect(JSON.stringify(s)).toBe(a); step(s, 1e9); expect(broken(s)).toEqual([]); });
  it('figures read well at any size', () => {
    setDecimal('en'); expect([0, 4, 9.5, 999, 1000, 1234, 999_999, 1.5e6, 2e12].map(short)).toEqual(['0', '4', '9.5', '999', '1.00 k', '1.23 k', '1.00 M', '1.50 M', '2.00 T']); expect(short(3.2e35)).toBe('3.20·10³⁵'); expect(short(Infinity)).toBe('∞'); expect(short(-1500)).toBe('−1.50 k'); setDecimal('es'); expect(short(1234)).toBe('1,23 k'); setDecimal('ar'); expect(short(1234)).toBe('1.23 k'); setDecimal('en');
    const u = { d: 'd', h: 'h', m: 'min', s: 's' }; expect([5, 90, 3600, 12_000, 200_000].map((n) => span(n, u))).toEqual(['5 s', '1 min', '1 h', '3 h 20 min', '2 d 7 h']);
  });
});

it('the guide always points to something that can be done', () => {
  const s = newState(T, 9), seen: string[] = [];
  for (let i = 0; i < 4000; i++) {
    step(s, 1); const g = nextGoal(s); if (!g) continue; if (seen.at(-1) !== g.k) seen.push(g.k);
    const ok = g.k === 'tap' ? A.haul(s, 'sawmill') + A.work(s, 'sawmill') > 0 : g.k === 'sell' ? (A.haul(s, 'sawmill'), A.sell(s).units > 0) : g.k === 'hire' || g.k === 'crew' ? A.hire(s, g.b) : g.k === 'belt' || g.k === 'beltFor' ? A.buyBelt(s, g.b as never) : g.k === 'dock' || g.k === 'build' ? A.upgrade(s, g.b) > 0 : g.k === 'order' ? A.deliver(s, g.id) : g.k === 'tech' ? A.research(s, g.t) : g.k === 'link' ? A.buyLink(s, g.link.id) : g.k === 'milestone' ? s.money < g.cost || A.upgrade(s, g.b, g.n) > 0 : true;
    expect(ok, JSON.stringify(g)).toBe(true);
  }
  expect(seen.slice(0, 2)).toEqual(['tap', 'sell']); expect(seen.slice(0, 12)).toContain('hire'); expect(seen).toEqual(expect.arrayContaining(['dock', 'build', 'order', 'tech', 'link']));
  expect(buildingIds.filter((id) => s.plants[id].level > 0).length).toBeGreaterThan(9);
});
