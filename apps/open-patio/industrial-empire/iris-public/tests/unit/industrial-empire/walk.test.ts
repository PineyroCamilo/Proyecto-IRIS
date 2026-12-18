import { describe, expect, it } from 'vitest';
import { buildingIds, goodIds, makerIds, rules } from '../../../src/apps/industrial-empire/core/data';
import { workRate, slotsOf } from '../../../src/apps/industrial-empire/core/economy';
import { award, featIds, featKinds, feats, nextTier, suggest } from '../../../src/apps/industrial-empire/core/feats';
import { openParcel, pickPlan, planCount, planSpots, plansOf, strikeGain, tripStars, tuneUp } from '../../../src/apps/industrial-empire/core/rounds';
import { checksum, parse, serialize } from '../../../src/apps/industrial-empire/core/save';
import { run, step } from '../../../src/apps/industrial-empire/core/sim';
import { deliver, found, work } from '../../../src/apps/industrial-empire/core/actions';
import { newState, SAVE_VERSION, type State } from '../../../src/apps/industrial-empire/core/state';
import { hitLot, land, lots } from '../../../src/apps/industrial-empire/view/world';
import { Cat } from '../../../src/apps/industrial-empire/walk/cat';
import { arrived, doorOf, HOME, paved, type Pedals, Rig, route } from '../../../src/apps/industrial-empire/walk/rig';
import { type Block, type Geo, STRIDE } from '../../../src/apps/industrial-empire/walk/mold';
import * as P from '../../../src/apps/industrial-empire/walk/place';
import { daylight } from '../../../src/apps/industrial-empire/walk/stage';

const T = 1.7e12;
const busy = (): State => { const s = newState(T, 5); for (const id of ['sawmill', 'kiln', 'joinery'] as const) s.plants[id] = { level: 20, crew: slotsOf(id, 20), belt: true }; s.plants.dock.level = 20; s.feats = [...featIds]; return s; };

describe('tune-ups', () => {
  it('one workshop calls, waits as long as it takes and pays half as much again', () => {
    const s = busy(); run(s, rules.tune.first - 2, 1); expect(s.call).toBeNull(); run(s, 5, 1); const id = s.call!; expect(['sawmill', 'kiln', 'joinery']).toContain(id);
    run(s, 5000); expect(s.call).toBe(id); const before = workRate(s, id); expect(tuneUp(s, id)).toBe(true); expect(workRate(s, id) / before).toBeCloseTo(rules.tune.gain); expect(tuneUp(s, id)).toBe(false);
    run(s, rules.tune.seconds + 1, 1); expect(workRate(s, id)).toBeCloseTo(before); expect(s.call).not.toBeNull();
  });
  it('nobody calls where nobody works, and one can’t be forced', () => { const s = newState(T); run(s, 1e4); expect(s.call).toBeNull(); expect(tuneUp(s, 'sawmill')).toBe(false); });
  it('is worth a walk, without deciding the game', () => { const a = busy(), b = busy(); let x = 0, y = 0; for (let i = 0; i < 3600; i++) { x += step(a, 1).income; y += step(b, 1).income; if (b.call) tuneUp(b, b.call); } expect(y / x).toBeGreaterThan(1.1); expect(y / x).toBeLessThan(1.55); });
});
describe('plans', () => {
  it('each park hides six, reachable and always the same', () => {
    const s = newState(T, 9), six = plansOf(s); expect(new Set(six).size).toBe(planCount); run(s, 500); expect(plansOf(s)).toEqual(six);
    for (const [x, y] of planSpots) { expect(hitLot(x, y), `${x},${y}`).toBeNull(); expect(x > land.x0 + 0.7 && x < land.x1 - 0.7 && y > land.y0 + 0.7 && y < land.y1 - 0.7).toBe(true); expect(P.hill().blocks.some((b) => x > b.x0 + 30 - 0.5 && x < b.x1 + 30.5 && y > b.y0 + 0.5 && y < b.y1 + 1.5), `${x},${y} in the hill`).toBe(false); }
  });
  it('pay once, and a new park hides others', () => { const s = newState(T, 9), [a] = plansOf(s); const n = pickPlan(s, a!); expect(n).toBeGreaterThanOrEqual(10); expect(s.ideas).toBe(n); expect(pickPlan(s, a!)).toBe(0); expect(pickPlan(s, planSpots.findIndex((_, i) => !plansOf(s).includes(i)))).toBe(0); for (const id of buildingIds) s.plants[id].level = 40; s.earned = 1e13; const f = found(s, 'wood', T)!; expect(f.plans).toEqual([]); expect(plansOf(f)).not.toEqual(plansOf(s)); expect(f.stats.plans).toBe(1); });
});
it('games from before the walks open with everything in place', () => {
  const s = busy(); s.money = 321; const old = JSON.parse(JSON.stringify(s)) as Record<string, unknown>; for (const k of ['call', 'callWait', 'tuned', 'plans']) delete old[k]; const b = Buffer.from(JSON.stringify({ ...old, v: 2 })).toString('base64'), n = parse(`IE2.${b}.${checksum(b)}`, T);
  expect(n.v).toBe(SAVE_VERSION); expect(n.money).toBe(321); expect(n.call).toBeNull(); expect(n.callWait).toBe(rules.tune.first); expect(Object.values(n.tuned).every((v) => v === 0)).toBe(true); expect(parse(serialize(n), T).money).toBe(321);
});

/** Every corner is a number, every triangle points to corners that exist, and the light has a side to fall on. */
function sound(g: Geo, name: string, reach = 400): void {
  const b = g.bytes(), f = new Float32Array(b.buffer.slice(0, g.n * STRIDE)), k = new Int8Array(b.buffer.slice(0, g.n * STRIDE)); expect(g.n, name).toBeGreaterThan(3); expect(g.index.length % 3).toBe(0); expect(g.index.every((i) => i < g.n), name).toBe(true); let bad = 0;
  for (let i = 0; i < g.n; i++) { const p = [f[i * 6]!, f[i * 6 + 1]!, f[i * 6 + 2]!], n = Math.hypot(k[i * STRIDE + 12]!, k[i * STRIDE + 13]!, k[i * STRIDE + 14]!); if (p.some((v) => !Number.isFinite(v) || Math.abs(v) > reach) || n < 100 || n > 130) bad++; } expect(bad, name).toBe(0);
}
describe('the park in volume', () => {
  it('every building at every stage is whole, fits its lot and stops whoever walks', () => {
    for (const id of buildingIds) for (let stage = 1; stage <= 5; stage++) { const m = P.building(id, stage); sound(m.geo, `${id} ${stage}`, 8); expect(m.geo.index.length / 3, `${id} ${stage}`).toBeLessThan(16_000); expect(m.blocks.length, `${id} ${stage}`).toBeGreaterThan(0); for (const b of m.blocks) expect(b.x0 > -0.6 && b.y0 > -0.6 && b.x1 < 5.6 && b.y1 < 5.6, `${id} ${stage} ${JSON.stringify(b)}`).toBe(true); }
  });
  it('so are the goods, the trees, the town and what moves', () => { for (const g of goodIds) sound(P.good(g).geo, g, 3); for (let k = 0; k < 6; k++) { sound(P.tree(k).geo, 'tree', 4); expect(P.tree(k, true).geo.index.length).toBeLessThan(P.tree(k).geo.index.length * 0.6); } for (let k = 0; k < 8; k++) for (const l of [1, 2, 3]) sound(P.town(k, l).geo, `town ${k}`, 8); for (const m of [P.truck('#c2683f', '#ece2cd'), P.wagon(true, '#c2683f'), P.barge(), P.pole(), P.person('#3d5a66'), P.rotor(), P.board(), P.plot(), P.plan(), P.hill()]) sound(m.geo, 'thing', 16); });
  it('the land is flat where people work and the road goes through the hills', () => { for (let x = land.x0; x <= land.x1; x += 3) for (let y = land.y0; y <= land.y1; y += 3) expect(P.height(x, y)).toBe(0); for (let x = -140; x < 190; x += 7) expect(Math.abs(P.height(x, land.road))).toBeLessThan(0.01); expect(P.height(-70, -40)).not.toBe(0); sound(P.terrain(), 'land'); sound(P.paving({ belts: makerIds, dock: true, rail: true, town: 24 }).geo, 'paving'); });
  it('boards stand outside the buildings and off the belts', () => { const { bars } = P.paving({ belts: makerIds, dock: true, rail: true, town: 0 }); for (const id of buildingIds) { const [x, y] = P.boardSpot(id), l = lots[id]; expect(x < l.x || y > l.y + 5).toBe(true); for (const b of bars) expect(b.v ? Math.abs(x - b.c) < 0.85 && y > b.a && y < b.b && id !== 'dock' : Math.abs(y - b.c) < 0.36 && x + 0.5 > b.a && x - 0.5 < b.b, `${id} ${JSON.stringify(b)}`).toBe(false); } });
  it('day and night follow each other without jumps in the light', () => { let last = daylight(0); for (let t = 1; t <= 960; t++) { const d = daylight(t); expect(d.dir[1]).toBeGreaterThan(0.05); for (const k of ['sky', 'fog', 'sun', 'ground'] as const) for (let i = 0; i < 3; i++) expect(Math.abs(d[k][i]! - last[k][i]!)).toBeLessThan(0.06); last = d; } });
});

describe('feats', () => {
  it('each one counts once, stays for good and adds the same', () => {
    const s = newState(T), before = workRate({ ...s, plants: { ...s.plants, sawmill: { level: 5, crew: 2, belt: false } } } as State, 'sawmill'); s.stats.perfect = 12; s.stats.pets = 1; expect(award(s).sort()).toEqual(['perfect-10', 'pets-1']); expect(award(s)).toEqual([]);
    expect(workRate({ ...s, plants: { ...s.plants, sawmill: { level: 5, crew: 2, belt: false } } } as State, 'sawmill') / before).toBeCloseTo(1.04); expect(nextTier(s, 'perfect')).toEqual({ k: 'perfect', n: 100, at: 12 });
    for (const id of buildingIds) s.plants[id].level = 40; s.earned = 1e13; expect(found(s, 'wood', T)!.feats).toEqual(s.feats);
  });
  it('all can be reached and none is lost when saving', () => { const s = newState(T); for (const k of Object.keys(s.stats) as (keyof typeof s.stats)[]) if (typeof s.stats[k] === 'number') (s.stats as unknown as Record<string, number>)[k] = 1e6; s.stats.made.planks = 1e13; s.town = 99; s.parks = 10; s.tut.step = 99; s.camp.step = 60; for (const id of buildingIds) s.plants[id].level = 500; award(s); expect(s.feats.length).toBe(featIds.length); expect(parse(serialize(s), T).feats).toEqual(s.feats); for (const k of featKinds) expect([...feats[k].tiers]).toEqual([...feats[k].tiers].sort((a, b) => a - b)); });
  it('the suggestion is always something possible', () => { const s = newState(T); expect(suggest(s)!.k).toBe('perfect'); for (const k of ['rides', 'drives'] as const) expect(suggest(s)!.k).not.toBe(k); s.feats = [...featIds]; expect(suggest(s)).toBeNull(); });
});
describe('working to the beat', () => {
  it('pays better than holding, more in a row, and up to a limit', () => { expect(strikeGain(1)).toBeGreaterThan(5); expect(strikeGain(20)).toBe(10); expect(strikeGain(500)).toBe(10); const s = newState(T); s.plants.sawmill.level = 60; const one = work(s, 'sawmill'); s.pile.planks = 0; expect(work(s, 'sawmill', strikeGain(1)) / one).toBeCloseTo(5.25, 1); });
  it('never makes goods out of nothing', () => { const s = newState(T); s.plants.joinery.level = 60; s.stock.planks = 3; const n = work(s, 'joinery', 10); expect(n).toBeGreaterThan(0); expect(s.stock.planks).toBeCloseTo(0, 6); expect(work(s, 'joinery', 10)).toBe(0); });
});
describe('parcels and trips', () => {
  it('a parcel is worth a minute and a half, and the third one ideas', () => { const s = newState(T); expect(openParcel(s, 0).money).toBe(25); expect(openParcel(s, 10).money).toBe(900); s.plants.lab.level = 5; const g = openParcel(s, 10); expect(g.money).toBe(0); expect(g.ideas).toBeGreaterThan(7); expect(s.ideas).toBe(g.ideas); });
  it('arriving always pays; hurry and care pay more', () => { expect(tripStars({ seconds: 99, par: 20, crates: 2 })).toBe(1); expect(tripStars({ seconds: 19, par: 20, crates: 2 })).toBe(2); expect(tripStars({ seconds: 99, par: 20, crates: 5 })).toBe(2); expect(tripStars({ seconds: 19, par: 20, crates: 5 })).toBe(3); const s = newState(T); s.orders = [{ id: 1, good: 'planks', qty: 5, place: 2, pay: 100, ideas: 4 }]; s.stock.planks = 5; expect(deliver(s, 1, 1)).toBe(true); expect(s.money).toBe(200); expect(s.ideas).toBe(8); });
});
describe('the truck', () => {
  const go = (r: Rig, n: number, p: Partial<Pedals>, b: Block[] = []) => { let hit = 0; for (let i = 0; i < n; i++) hit = Math.max(hit, r.step(1 / 60, { gas: 0, turn: 0, brake: false, ...p }, b)); return hit; };
  it('speeds up, turns, brakes and stops', () => { const r = new Rig(); r.park(0, 31.1, 0); go(r, 120, { gas: 1 }); const v = r.speed; expect(v).toBeGreaterThan(2.5); go(r, 1200, { gas: 1 }); expect(r.speed).toBeLessThan(5.6); r.park(10, 31.1, 0); go(r, 90, { gas: 1 }); go(r, 30, { gas: 1, turn: 1 }); expect(r.yaw).toBeGreaterThan(0.2); go(r, 60, { gas: -1 }); expect(r.speed).toBeLessThan(0.3); go(r, 400, {}); expect(Math.abs(r.speed)).toBeLessThan(0.01); });
  it('bumps into walls without crossing them, and the river has one way over', () => {
    const wall: Block = { x0: 14, y0: 29, x1: 14.5, y1: 33, z: 2 }, r = new Rig(); r.park(5, 31.1, 0); expect(go(r, 300, { gas: 1 }, [wall])).toBeGreaterThan(2); expect(r.x).toBeLessThan(13.4);
    r.park(34, 20, 0); go(r, 600, { gas: 1 }); expect(r.x).toBeLessThan(39); r.park(34, land.road, 0); go(r, 400, { gas: 1 }); expect(r.x).toBeGreaterThan(46);
  });
  it('the marked way follows the streets to every place', () => { for (let p = 0; p < 24; p++) for (const [x, y] of [[HOME.x, HOME.y], [50, 31], [53.1, 10]] as const) { const way = route(x, y, p), last = way.at(-1)!; expect(last).toEqual(doorOf(p)); expect(arrived(last[0], last[1], p)).toBe(true); for (let i = 2; i < way.length - 1; i++) for (let u = 0; u <= 1; u += 0.1) { const a = way[i - 1]!, b = way[i]!, qx = a[0] + (b[0] - a[0]) * u, qy = a[1] + (b[1] - a[1]) * u; expect(paved(qx, qy), `${p}: ${qx.toFixed(1)},${qy.toFixed(1)}`).toBe(true); } } });
});
it('the cat finds every plan and comes to a rest', () => { for (const to of planSpots) { const c = new Cat(); c.lead([to[0], to[1]]); for (let i = 0; i < 60 * 200 && c.mode === 'lead'; i++) c.move(1 / 60, c.x, c.y); expect(c.mode).toBe('sit'); expect(Math.hypot(c.x - to[0], c.y - to[1])).toBeLessThan(0.3); } const c = new Cat(); for (let i = 0; i < 60 * 600; i++) { c.move(1 / 60, 999, 999); expect(Number.isFinite(c.x + c.y)).toBe(true); } expect(c.x > -3 && c.x < 62).toBe(true); });
