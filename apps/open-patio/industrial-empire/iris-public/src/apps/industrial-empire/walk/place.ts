// The park as a place to stand in: land that goes on to the horizon, what is
// built on it, and where a person can and can't walk.
import { drawBuilding, ink, tram } from '../art/buildings';
import { drawGood } from '../art/goods';
import { noise, type P3, tone } from '../art/pen';
import { beltBars, bridge, drawHill, drawTown, drawTree, drawWagon, grass, shore, type Bar } from '../art/scenery';
import { buildingIds, links, makerIds, type BuildingId, type GoodId, type MakerId } from '../core/data';
import { belts as beltWays, dockBelt, land, lots, pylon, townPlots, type Spot } from '../view/world';
import { drawBarge, drawPylon } from '../view/scene';
import { type Block, Geo, mat, type Mat, Mold } from './mold';

const smooth = (a: number, b: number, v: number): number => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const rgb = (c: string): number[] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** Flat where people work; soft hills beyond, open along the road and the river. */
export function height(x: number, y: number): number {
  const d = Math.hypot(Math.max(land.x0 - 3 - x, 0, x - land.x1 - 3), Math.max(land.y0 - 3 - y, 0, y - land.y1 - 3));
  if (!d) return 0;
  const far = smooth(0, 42, d), way = smooth(0, 14, Math.abs(y - 32.8) - 4.6), river = smooth(0, 16, Math.abs(x - 41.8) - 5);
  return far * way * river * (3.2 + 4.4 * Math.sin(x * 0.061 + 1.3) + 3.4 * Math.sin(y * 0.078 + x * 0.027) + 2.2 * Math.sin(x * 0.17 + y * 0.11) + Math.min(9, d * 0.075));
}
export function terrain(): Geo {
  const g = new Geo(), rows: number[] = []; for (let y = -150; y < 190; y += y >= -6 && y < 38 ? 1 : 5) rows.push(y);
  const G = rgb(grass), D = rgb('#94a476'), B = rgb('#cdbb8d'), cols = 30;
  const normal = (x: number, y: number): P3 => { const e = 0.6, a = height(x - e, y) - height(x + e, y), b = height(x, y - e) - height(x, y + e), l = Math.hypot(a, b, 2 * e); return [a / l, b / l, (2 * e) / l]; };
  const tint = (z: number) => { const t = Math.min(1, Math.max(0, z / 9)); return G.map((v, i) => v + (D[i]! - v) * t); };
  for (const side of [0, 1] as const) {
    const s = side ? 1 : -1, id: number[][] = [];
    for (const y of rows) { const start = shore(side, y) + s * 0.75; id.push(Array.from({ length: cols }, (_, i) => { const x = start + s * (i / (cols - 1)) ** 2 * 190, z = height(x, y); return g.vertex(x, y, z, ...normal(x, y), tint(z), mat.grass); })); }
    for (let r = 1; r < rows.length; r++) for (let i = 1; i < cols; i++) { const [a, b, c, d] = [id[r - 1]![i - 1]!, id[r - 1]![i]!, id[r]![i]!, id[r]![i - 1]!]; g.tri(a, b, c); g.tri(a, c, d); }
    let p = -1, q = -1; for (const y of rows) { const x = shore(side, y), a = g.vertex(x + s * 0.78, y, 0.006, -s * 0.3, 0, 0.95, B, mat.dirt), b = g.vertex(x - s * 0.1, y, -0.5, -s * 0.6, 0, 0.8, B, mat.dirt); if (p >= 0) { g.tri(p, a, b); g.tri(p, b, q); } p = a; q = b; }
  }
  const W = rgb('#6ea7a4'); let p = -1, q = -1; for (const y of rows) { const a = g.vertex(shore(0, y) - 0.1, y, -0.3, 0, 0, 1, W, mat.water), b = g.vertex(shore(1, y) + 0.1, y, -0.3, 0, 0, 1, W, mat.water); if (p >= 0) { g.tri(p, a, b); g.tri(p, b, q); } p = a; q = b; }
  return g;
}

const runs = (belts: readonly MakerId[], dock: boolean): Bar[] => { const ways: Spot[][] = belts.map((id) => beltWays[id]); if (dock) ways.push(dockBelt); return beltBars(ways); };
/** Roads, lanes, rails, bridges, belts and streets. */
export function paving(o: { belts: readonly MakerId[]; dock: boolean; rail: boolean; town: number }): { geo: Geo; bars: Bar[] } {
  const p = new Mold();
  let order = 0;
  const quad = (x0: number, y0: number, x1: number, y1: number, c: string, m: Mat, k = ++order) => { const z = 0.004 + k * 0.0016; p.geo.tri(...corner(p.geo, [[x0, y0, z], [x1, y0, z], [x1, y1, z]], c, m, k)); p.geo.tri(...corner(p.geo, [[x0, y0, z], [x1, y1, z], [x0, y1, z]], c, m, k)); };
  const strip = (a: Spot, b: Spot, w: number, c: string, m: Mat, k?: number) => (a[0] === b[0] ? quad(a[0] - w, a[1], a[0] + w, b[1], c, m, k) : quad(a[0], a[1] - w, b[0], a[1] + w, c, m, k));
  const lane = '#cdbd90', tar = '#85857a', kerb = '#c9c1ad';
  for (const y of [15, 22]) strip([1, y], [36.5, y], 0.8, lane, mat.dirt, 1); for (const x of [15, 22]) strip([x, 8], [x, 30], 0.8, lane, mat.dirt, 2); strip([1, 8], [29.5, 8], 0.65, lane, mat.dirt, 1);
  strip([-150, land.road], [200, land.road], 1.5, kerb, mat.stone, 3); strip([-150, land.road], [200, land.road], 1.25, tar, mat.road, 4); strip([18.5, 28.6], [18.5, land.road - 1], 2.6, tar, mat.road, 5);
  for (let x = -60; x < 110; x += 1.7) if (x < 38 || x > 45) quad(x, land.road - 0.035, x + 0.8, land.road + 0.035, '#efe6cb', mat.plain, 7);
  for (const x of [45.6, 53.1, 60.4]) { strip([x, 0.6], [x, land.road], 0.62, kerb, mat.stone, 3); strip([x, 0.6], [x, land.road], 0.42, '#99968a', mat.road, 5); } for (const y of [5.4, 14.4, 23.4]) strip([45.6, y], [60.4, y], 0.42, '#99968a', mat.road, 6);
  for (const [x, y] of townPlots.slice(0, o.town)) quad(x, y, x + 3, y + 3.2, '#bfc48f', mat.grass, 2);
  if (o.rail) { strip([-150, land.rail], [200, land.rail], 0.75, '#b0a388', mat.dirt, 3); for (let x = -40; x < 100; x += 0.5) p.box(x, land.rail - 0.5, 0, 0.16, 1, 0.035, ink.bark, { top: ink.bark }); for (const d of [-0.28, 0.28]) p.line([[-150, land.rail + d, 0.06], [200, land.rail + d, 0.06]], '#7d8b8b', 2.4); }
  bridge(p, land.road, 1.5, tar, ink.tile); if (o.rail) bridge(p, land.rail, 0.8, '#b6a98c', ink.forest, true);
  const bars = runs(o.belts, o.dock), h = 0.17;
  for (const q of bars) {
    const w = 0.32, [x0, y0, x1, y1] = q.v ? [q.c - w, q.a, q.c + w, q.b] : [q.a, q.c - w, q.b, q.c + w], z = h + (q.v ? 0 : 0.002);
    p.wall([[x0, y0, 0], [x0, y1, 0], [x0, y1, h], [x0, y0, h]], ink.forest, mat.plain); p.wall([[x1, y0, 0], [x1, y1, 0], [x1, y1, h], [x1, y0, h]], ink.forest, mat.plain); p.wall([[x0, y0, 0], [x1, y0, 0], [x1, y0, h], [x0, y0, h]], ink.forest, mat.plain); p.wall([[x0, y1, 0], [x1, y1, 0], [x1, y1, h], [x0, y1, h]], ink.forest, mat.plain);
    p.wall([[x0, y0, z - 0.004], [x1, y0, z - 0.004], [x1, y1, z - 0.004], [x0, y1, z - 0.004]], ink.sun, mat.plain); const e = 0.07, lit = q.v ? 0 : 255;
    p.geo.tri(...corner(p.geo, [[x0 + (q.v ? e : 0), y0 + (q.v ? 0 : e), z], [x1 - (q.v ? e : 0), y0 + (q.v ? 0 : e), z], [x1 - (q.v ? e : 0), y1 - (q.v ? 0 : e), z]], '#3a4643', mat.belt, 2, lit)); p.geo.tri(...corner(p.geo, [[x0 + (q.v ? e : 0), y0 + (q.v ? 0 : e), z], [x1 - (q.v ? e : 0), y1 - (q.v ? 0 : e), z], [x0 + (q.v ? e : 0), y1 - (q.v ? 0 : e), z]], '#3a4643', mat.belt, 2, lit));
    for (let t = q.a + 0.4; t < q.b; t += 1.4) for (const s of [-1, 1]) p.box(...(q.v ? [q.c + s * (w + 0.015) - 0.015, t] : [t, q.c + s * (w + 0.015) - 0.015]) as [number, number], 0, q.v ? 0.03 : 0.07, q.v ? 0.07 : 0.03, h - 0.02, tone(ink.forest, -0.3));
  }
  return { geo: p.geo, bars };
}
function corner(g: Geo, pts: P3[], c: string, m: Mat, lift: number, lit = 0): [number, number, number] { return pts.map(([x, y, z]) => g.vertex(x, y, z, 0, 0, 1, rgb(c), m, lit, lift)) as [number, number, number]; }

export interface Model { geo: Geo; blocks: Block[]; lamps: P3[] }
const made = (draw: (p: Mold) => void, rough = false): Model => { const p = new Mold(rough); draw(p); return { geo: p.geo, blocks: p.blocks, lamps: p.lamps }; };
export const building = (id: BuildingId, stage: number): Model => made((p) => drawBuilding(p, id, stage));
export const tree = (k: number, far = false): Model => made((p) => drawTree(p, k), far);
export const hill = (): Model => made((p) => drawHill(p));
export const town = (kind: number, level: number): Model => made((p) => drawTown(p, kind, level));
export const good = (g: GoodId): Model => made((p) => drawGood(p, g));
export const pole = (): Model => made((p) => drawPylon(p));
export const barge = (): Model => made((p) => drawBarge(p));
export const wagon = (first: boolean, c: string): Model => made((p) => { drawWagon(p, first, c); for (const x of [-0.62, 0.62]) for (const y of [-0.28, 0.28]) p.line([[x, y - 0.03, 0.1], [x, y + 0.03, 0.1]], ink.night, 8.4); });
export const truck = (c: string, load: string): Model => made((p) => {
  p.box(-0.85, -0.24, 0.13, 1.68, 0.48, 0.07, ink.night); p.box(-0.83, -0.27, 0.2, 1.16, 0.54, 0.5, load, { skin: 'metal' });
  p.box(0.42, -0.26, 0.14, 0.42, 0.52, 0.26, c); p.box(0.42, -0.25, 0.4, 0.34, 0.5, 0.24, c); p.windows('l', 0.44, 0.25, 0.38, 0.3, 0.26, 1, 1, { fill: 0.86, glass: ink.dusk }); p.windows('r', 0.76, -0.23, 0.38, 0.46, 0.26, 1, 1, { fill: 0.92, glass: ink.dusk });
  for (const y of [-0.19, 0.19]) p.ball(0.845, y, 0.24, 0.035, 0.035, '#fff1cf', mat.lamp); p.box(0.83, -0.24, 0.14, 0.04, 0.48, 0.06, ink.stone);
  for (const x of [-0.6, -0.34, 0.62]) for (const y of [-0.25, 0.25]) { p.line([[x, y - 0.05, 0.11], [x, y + 0.05, 0.11]], ink.night, 9.2); p.line([[x, y - 0.06, 0.11], [x, y + 0.06, 0.11]], ink.stone, 4); }
});
export const ring = (): Model => made((p) => { const o = 0.16, e = 5 + o; for (const [a, b] of [[[-o, -o], [e, -o]], [[e, -o], [e, e]], [[e, e], [-o, e]], [[-o, e], [-o, -o]]] as Spot[][]) { const [x0, y0, x1, y1] = [Math.min(a![0], b![0]) - 0.035, Math.min(a![1], b![1]) - 0.035, Math.max(a![0], b![0]) + 0.035, Math.max(a![1], b![1]) + 0.035]; p.decal([[x0, y0, 0.03], [x1, y0, 0.03], [x1, y1, 0.03], [x0, y1, 0.03]], '#ffd58a', mat.lamp); } });
export const plot = (): Model => made((p) => {
  const o = 0.25, e = 5 - o; p.face([[o, o, 0], [e, o, 0], [e, e, 0], [o, e, 0]], '#d6c592');
  for (let t = o; t < e; t += 0.42) for (const v of [o, e]) { p.decal([[t, v - 0.03, 0.02], [t + 0.22, v - 0.03, 0.02], [t + 0.22, v + 0.03, 0.02], [t, v + 0.03, 0.02]], ink.chalk); p.decal([[v - 0.03, t, 0.02], [v + 0.03, t, 0.02], [v + 0.03, t + 0.22, 0.02], [v - 0.03, t + 0.22, 0.02]], ink.chalk); }
  for (const [a, b] of [[o, o], [e, o], [o, e], [e, e]] as Spot[]) { p.line([[a, b, 0], [a, b, 0.72]], ink.bark, 4); p.face([[a, b, 0.72], [a + 0.3, b, 0.63], [a, b, 0.52]], ink.tile); }
  for (let i = 0; i < 6; i++) p.tube(0.8 + noise(i, 41) * 3.4, 0.8 + noise(i, 97) * 3.4, 0, 0.13, 0.11, ink.bark, { top: '#dcb886' });
});
/** Board with two legs; its text is drawn apart. */
export const board = (): Model => made((p) => { for (const x of [-0.42, 0.42]) p.line([[x, 0, 0], [x, 0, 0.62]], ink.bark, 2.6); p.box(-0.5, -0.02, 0.58, 1, 0.04, 0.31, '#202f29', { top: ink.sun }); p.blocks.push({ x0: -0.46, y0: -0.05, x1: 0.46, y1: 0.05, z: 1 }); });
export const post = (): Model => made((p) => { p.tube(0, 0, 0, 0.055, 0.12, ink.forest); p.line([[0, 0, 0], [0, 0, 1.15], [0.1, 0, 1.24], [0.26, 0, 1.24]], ink.forest, 3); p.cone(0.26, 0, 1.17, 0.11, 0.08, ink.forest); p.lamp(0.26, 0, 1.155, 5); });
export const fence = (): Model => made((p) => { for (const x of [0, 1]) p.box(x - 0.035, -0.035, 0, 0.07, 0.07, 0.42, ink.bark); for (const z of [0.16, 0.31]) p.box(0, -0.02, z, 2, 0.035, 0.06, ink.wood, { skin: 'wood' }); });
export const rotor = (): Model => made((p) => { for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), at = (u: number, v: number, y: number): P3 => [u * c - v * s, y, u * s + v * c]; p.wall([at(-0.06, 0, 0.02), at(-0.13, 0.5, 0.05), at(0, 1.28, 0.02), at(0.07, 0.5, -0.01), at(0.06, 0, -0.02)], ink.chalk, mat.plain); } p.line([[0, -0.12, 0], [0, 0.1, 0]], ink.tile, 8); });
export const wheel = (): Model => made((p) => { const q = (a: number, r = 1): P3 => [Math.cos(a) * r, 0, Math.sin(a) * r]; p.line(Array.from({ length: 21 }, (_, i) => q((i / 20) * Math.PI * 2)), ink.night, 8); for (let i = 0; i < 4; i++) p.line([q((i * Math.PI) / 4), q((i * Math.PI) / 4 + Math.PI)], ink.slate, 3); p.line([[0, -0.14, 0], [0, 0.14, 0]], ink.slate, 9.5); });
export const saw = (): Model => made((p) => { p.wall(Array.from({ length: 40 }, (_, i): P3 => { const a = (i / 40) * Math.PI * 2, r = i % 2 ? 1 : 0.88; return [Math.cos(a) * r, 0, Math.sin(a) * r]; }), '#b9c3c3', mat.metal); p.line([[0, -0.2, 0], [0, 0.2, 0]], ink.night, 10); });
export const trolley = (): Model => made((p) => { p.box(-0.14, -0.14, -0.06, 0.28, 0.28, 0.1, ink.sun); });
export const rope = (): Model => made((p) => { p.line([[0, 0, -1], [0, 0, 0]], ink.night, 1.2); });
export const load = (): Model => made((p) => { p.box(-0.2, -0.16, -0.2, 0.4, 0.32, 0.18, ink.tile); });
export const car = (): Model => made((p) => { p.line([[0, 0, 0], [0, 0, -0.36]], ink.night, 2); p.box(-0.3, -0.18, -0.42, 0.6, 0.36, 0.06, ink.tile); });
export const person = (shirt: string): Model => made((p) => { p.box(-0.035, -0.06, 0.21, 0.075, 0.12, 0.16, shirt); p.box(-0.04, -0.062, 0.21, 0.085, 0.124, 0.03, ink.night); p.ball(0.005, 0, 0.415, 0.045, 0.05, '#c98f6b', mat.cloth); p.ball(0, 0, 0.44, 0.054, 0.038, ink.sun); p.box(-0.05, -0.058, 0.427, 0.13, 0.116, 0.012, ink.sun); });
export const limb = (c: string, l: number): Model => made((p) => { p.box(-0.024, -0.024, -l, 0.048, 0.048, l, c); if (l > 0.18) p.box(-0.026, -0.028, -l, 0.085, 0.056, 0.035, ink.bark); else p.ball(0, 0, -l, 0.026, 0.026, '#c98f6b'); });
export const plan = (): Model => made((p) => { p.line([[-0.2, 0, 0], [0.2, 0, 0]], '#e9f0ef', 8); p.line([[-0.2, 0, 0], [-0.205, 0, 0]], ink.dusk, 8.5); p.line([[-0.03, 0, 0], [0.03, 0, 0]], ink.tile, 8.8); });
export const tuft = (k: number): Model => made((p) => { const g = p.geo, C = [rgb('#9fae6c'), rgb('#adb878'), rgb('#8fa463')]; for (let i = 0; i < 9; i++) { const a = noise(i, k) * 6.28, r = noise(i, k + 3) * 0.16, x = Math.cos(a) * r, y = Math.sin(a) * r, h = 0.07 + noise(i, k + 5) * 0.09, b = noise(i, k + 7) * 3.14, u = Math.cos(b) * 0.011, v = Math.sin(b) * 0.011, l = (noise(i, k + 9) - 0.5) * 0.08; const c = C[i % 3]!; g.tri(g.vertex(x - u, y - v, 0, 0, 0, 1, c, mat.leaf), g.vertex(x + u, y + v, 0, 0, 0, 1, c, mat.leaf), g.vertex(x + l, y + l, h, 0, 0, 1, c.map((q) => Math.min(255, q * 1.16)), mat.leaf)); } if (k > 1) for (let i = 0; i < 3; i++) p.ball((noise(i, k) - 0.5) * 0.2, (noise(i, k + 1) - 0.5) * 0.2, 0.1 + noise(i, k + 2) * 0.05, 0.014, 0.011, ['#f1ebdd', '#e7c77d', '#d98c6a'][(i + k) % 3]!); });
/** The ropes of every cableway in use. */
export function ropes(active: readonly string[]): Geo { const p = new Mold(); for (const l of links) if (active.includes(l.id)) for (const o of [0, -0.1]) p.line(Array.from({ length: 15 }, (_, i): P3 => { const [x, y, z] = onRope(l.from, l.to, i / 14); return [x, y, z + o]; }), ink.night, 1.3); return p.geo; }
export function onRope(from: BuildingId, to: BuildingId, u: number): P3 { const [ax, ay] = pylon(from), [bx, by] = pylon(to), far = Math.hypot(bx - ax, by - ay); return [ax + (bx - ax) * u, ay + (by - ay) * u, 5.35 - (Math.sin(u * Math.PI) * (10 + far * 2.2)) / 36]; }
export const tramCar = (): Model => made((p) => tram(p, -0.58, 0, ink.sun));

export const postSpots: [number, number, number][] = (() => {
  const out: [number, number, number][] = []; for (let x = -2; x < 60; x += 6.2) if (x < 37.5 || x > 46) if (Math.abs(x - 18.5) > 5.2) out.push([x, land.road - 1.72, Math.PI / 2]);
  for (const x of [13.9, 23.1]) for (const y of [9.4, 13.9, 20.9, 27.4]) out.push([x, y, x < 18 ? 0 : Math.PI]); for (const x of [4, 10.6, 26.5, 33.2]) for (const y of [15.95, 22.95]) out.push([x, y - 1.9, Math.PI / 2]);
  for (const y of [3, 10, 19, 27]) out.push([54.1, y, Math.PI]); return out.filter(([x, y]) => !buildingIds.some((id) => x > lots[id].x - 0.15 && x < lots[id].x + 5.15 && y > lots[id].y - 0.15 && y < lots[id].y + 5.15));
})();
/** Where the board of each building stands: beside its front lane. */
export const boardSpot = (id: BuildingId): Spot => { const { x, y } = lots[id]; return id === 'dock' ? [x - 0.85, y + 4.2] : [x + 4.35, y + 5.3]; };
export const allMakers = makerIds;

/** The truck one drives: flat bed with rails, round lights and a crate rack. */
export const pickup = (): Model => made((p) => {
  p.box(-0.84, -0.2, 0.13, 1.6, 0.4, 0.07, ink.night); p.box(-0.86, -0.29, 0.2, 1.2, 0.58, 0.05, ink.wood, { skin: 'wood' });
  for (const y of [-0.29, 0.26]) { p.box(-0.86, y, 0.25, 1.2, 0.03, 0.07, ink.forest); for (const x of [-0.85, -0.45, -0.05, 0.3]) p.box(x, y, 0.25, 0.035, 0.03, 0.16, ink.forest); p.box(-0.86, y, 0.39, 1.2, 0.03, 0.025, ink.forest); }
  p.box(0.36, -0.28, 0.14, 0.5, 0.56, 0.24, ink.sun); p.box(0.36, -0.26, 0.38, 0.36, 0.52, 0.25, ink.sun); p.box(0.33, -0.29, 0.63, 0.44, 0.58, 0.035, ink.chalk); p.windows('l', 0.38, 0.26, 0.37, 0.32, 0.28, 1, 1, { fill: 0.86, glass: ink.dusk }); p.windows('r', 0.72, -0.25, 0.37, 0.5, 0.28, 1, 1, { fill: 0.92, glass: ink.dusk });
  for (const y of [-0.2, 0.2]) { p.ball(0.865, y, 0.27, 0.045, 0.045, '#fff1cf', mat.lamp, 0, 255); p.ball(-0.865, y, 0.2, 0.025, 0.025, '#d2553a', mat.lamp, 0, 120); } p.box(0.85, -0.3, 0.13, 0.05, 0.6, 0.06, ink.chalk); p.badge('r', 0.862, 0, 0.27, 0.07, ink.chalk, ink.forest);
  p.line([[0.3, -0.33, 0.2], [0.3, -0.33, 0.74]], ink.slate, 3.4);
});
export const tyre = (): Model => made((p) => { p.line([[0, -0.05, 0], [0, 0.05, 0]], ink.night, 9.4); p.line([[0, -0.056, 0], [0, 0.056, 0]], ink.chalk, 4.4); p.line([[-0.05, -0.058, 0], [0.05, -0.058, 0]], ink.slate, 1.6); p.line([[-0.05, 0.058, 0], [0.05, 0.058, 0]], ink.slate, 1.6); });
const fur = '#d9934a', pale = '#f6ead2';
export const catBody = (sits: boolean): Model => made((p) => {
  const z = sits ? 0.075 : 0.095, hx = sits ? 0.045 : 0.1, hz = sits ? 0.19 : 0.14;
  if (sits) { p.ball(-0.01, 0, 0.07, 0.055, 0.075, fur, mat.cloth); p.ball(0.025, 0, 0.1, 0.037, 0.055, pale, mat.cloth); for (const y of [-0.022, 0.022]) { p.ball(0.05, y, 0.015, 0.02, 0.014, pale, mat.cloth); p.line([[0.045, y, 0.1], [0.05, y, 0.02]], pale, 1.8); } p.line([[-0.05, 0, 0.02], [-0.07, 0.05, 0.016], [-0.02, 0.08, 0.016], [0.03, 0.075, 0.016]], fur, 2.2); }
  else { for (const [x, r] of [[-0.06, 0.04], [-0.02, 0.043], [0.025, 0.042], [0.06, 0.036]] as const) p.ball(x, 0, z, r, r * 0.95, fur, mat.cloth); p.ball(0.06, 0, z - 0.012, 0.03, 0.03, pale, mat.cloth); p.line([[-0.095, 0, z + 0.01], [-0.14, 0, z + 0.05], [-0.15, 0, z + 0.11], [-0.13, 0, z + 0.15]], fur, 2); }
  p.ball(hx, 0, hz, 0.037, 0.034, fur, mat.cloth); p.ball(hx + 0.028, 0, hz - 0.009, 0.017, 0.013, pale, mat.cloth); p.ball(hx + 0.044, 0, hz - 0.004, 0.005, 0.004, '#b0605a'); for (const y of [-0.02, 0.02]) { p.wall([[hx - 0.005, y - 0.016, hz + 0.02], [hx - 0.005, y + 0.016, hz + 0.02], [hx - 0.008, y * 1.25, hz + 0.053]], fur, mat.plain); p.ball(hx + 0.03, y * 0.75, hz + 0.008, 0.0055, 0.007, '#26312d'); }
  for (const x of sits ? [-0.03] : [-0.05, -0.015, 0.02]) p.line([[x, -0.034, z + 0.028], [x, 0, z + 0.047], [x, 0.034, z + 0.028]], '#b56f2f', 1.3);
});
export const paw = (): Model => made((p) => { p.line([[0, 0, 0], [0, 0, -0.075]], fur, 1.7); p.ball(0.004, 0, -0.077, 0.013, 0.009, pale, mat.cloth); });
export const balloon = (): Model => made((p) => {
  const n = 16, rows = 12, C = [ink.tile, ink.chalk, ink.sun, ink.chalk], H = 2.3, R = 1; const at = (i: number, j: number): P3 => { const t = j / rows, r = R * Math.sin(Math.min(1, 0.08 + t * 0.98) * Math.PI) ** 0.72 * (t < 0.3 ? 0.55 + t * 1.5 : 1), a = (i / n) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, 0.85 + t * H]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) p.wall([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], C[i % 4]!, mat.cloth);
  p.box(-0.22, -0.22, 0, 0.44, 0.44, 0.3, ink.wood, { skin: 'wood', rim: ink.bark }); for (const x of [-0.2, 0.2]) for (const y of [-0.2, 0.2]) p.line([[x, y, 0.3], [x * 1.5, y * 1.5, 0.92]], ink.night, 1.2);
});
export const parcel = (): Model => made((p) => { p.box(-0.17, -0.17, 0, 0.34, 0.34, 0.3, '#d8b27c'); p.box(-0.175, -0.035, 0, 0.35, 0.07, 0.305, ink.tile); p.box(-0.035, -0.175, 0, 0.07, 0.35, 0.305, ink.tile); for (const s of [-1, 1]) p.ball(s * 0.06, 0, 0.335, 0.06, 0.035, ink.tile); });
export const chute = (): Model => made((p) => { for (let i = 0; i < 10; i++) for (let j = 0; j < 4; j++) { const at = (a: number, b: number): P3 => { const u = (a / 10) * 6.2832, v = (b / 4) * 1.45; return [Math.cos(u) * Math.cos(v) * 0.62, Math.sin(u) * Math.cos(v) * 0.62, 0.95 + Math.sin(v) * 0.36]; }; p.wall([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], i % 2 ? ink.chalk : ink.tile, mat.cloth); } for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.2832; p.line([[0, 0, 0.33], [Math.cos(a) * 0.62, Math.sin(a) * 0.62, 0.95]], ink.night, 0.8); } });
/** The car one rides: a floor with rails hanging from the rope. */
export const gondola = (): Model => made((p) => { p.box(-0.4, -0.27, -1, 0.8, 0.54, 0.05, ink.wood, { skin: 'wood' }); for (const y of [-0.26, 0.26]) { p.line([[-0.39, y, -0.72], [0.39, y, -0.72]], ink.tile, 2); for (const x of [-0.38, 0, 0.38]) p.line([[x, y, -0.95], [x, y, -0.72]], ink.tile, 1.5); p.line([[-0.38, y, -0.72], [-0.1, 0, -0.04]], ink.night, 1); p.line([[0.38, y, -0.72], [0.1, 0, -0.04]], ink.night, 1); } for (const x of [-0.39, 0.39]) p.line([[x, -0.26, -0.72], [x, 0.26, -0.72]], ink.tile, 2); p.line([[-0.14, 0, 0.02], [0.14, 0, 0.02]], ink.slate, 7); });
