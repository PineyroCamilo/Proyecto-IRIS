// Land, river, roads, trees, town, vehicles and people.
import { belts as beltWays, dockBelt, land, lots, townPlots, type Spot } from '../view/world';
import { buildingIds, type MakerId } from '../core/data';
import { ink } from './buildings';
import { iso, noise, type P3, Pen, penOf, type Pt, type Sheet, tone } from './pen';

export const grass = '#b4bd84', bank = '#cdbb8d', water = '#7fb0ad', earth = ['#8f7a58', '#a88a62', '#7d6a50', '#5f5646'];
export const shore = (side: number, y: number): number => land.river[side]! + Math.sin(y * 0.33 + side) * 0.55 + Math.sin(y * 0.11 + 2) * 0.7;

/** The whole model: a slab of land cut as if it stood on a table. */
export function drawLand(g: CanvasRenderingContext2D, o: { built: ReadonlySet<string>; belts: readonly MakerId[]; rail: boolean; town: number }): void {
  const p = new Pen(g), { x0, y0, x1, y1 } = land;
  // Cut faces with layers of soil.
  const depth = [0, 0.4, 1, 1.6, 2.3];
  for (let i = 0; i < 4; i++) {
    const a = depth[i]!, b = depth[i + 1]!, wob = (t: number, k: number) => (k === 0 ? 0 : Math.sin(t * 0.7 + k * 2) * 0.08);
    const L: P3[] = [], L2: P3[] = [], R: P3[] = [], R2: P3[] = [];
    for (let x = x0; x <= x1; x += 2) { L.push([x, y1, -a - wob(x, i)]); L2.unshift([x, y1, -b - (i < 3 ? wob(x, i + 1) : 0)]); }
    for (let y = y0; y <= y1; y += 2) { R.push([x1, y, -a - wob(y, i)]); R2.unshift([x1, y, -b - (i < 3 ? wob(y, i + 1) : 0)]); }
    p.face([...L, ...L2], tone(earth[i]!, 0.08)); p.face([...R, ...R2], tone(earth[i]!, -0.16));
  }
  for (let i = 0; i < 46; i++) { const x = x0 + noise(i, 1) * (x1 - x0), z = -0.6 - noise(i, 2) * 1.5; p.line([[x, y1, z], [x + 0.1 + noise(i, 3) * 0.3, y1, z]], tone(earth[i % 4]!, i % 2 ? 0.3 : -0.3), 2.4); }
  p.face([[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]], grass);
  p.line([[x0, y1, 0], [x1, y1, 0], [x1, y0, 0]], tone(grass, 0.4), 2.4);
  // Meadow patches, each a little different.
  const blot = (x: number, y: number, r: number, c: string) => { const [a, b] = iso(x, y); g.beginPath(); g.ellipse(a, b, r * 45, r * 22, 0, 0, 7); g.fillStyle = c; g.fill(); };
  g.save(); g.beginPath(); ([[x0, y0], [x1, y0], [x1, y1], [x0, y1]] as Spot[]).forEach(([x, y], i) => { const q = iso(x, y); if (i) g.lineTo(...q); else g.moveTo(...q); }); g.clip();
  for (let i = 0; i < 70; i++) blot(x0 + noise(i, 4) * 66, y0 + noise(i, 5) * 42, 0.8 + noise(i, 6) * 2.6, i % 3 ? 'rgb(160 174 112 / .34)' : 'rgb(205 206 150 / .36)');
  // River with its banks.
  const river = (grow: number): Pt[] => { const a: Pt[] = [], b: Pt[] = []; for (let y = y0; y <= y1 + 0.01; y += 1) { a.push(iso(shore(0, y) - grow, y)); b.unshift(iso(shore(1, y) + grow, y)); } return [...a, ...b]; };
  p.poly(river(0.7), bank); p.poly(river(0.28), tone(bank, -0.12)); p.poly(river(0), water);
  for (let i = 0; i < 60; i++) { const y = y0 + noise(i, 8) * 42, t = 0.1 + noise(i, 9) * 0.8, x = shore(0, y) + (shore(1, y) - shore(0, y)) * t; p.line([[x, y, 0], [x, y + 0.5 + noise(i, 2), 0]], i % 2 ? 'rgb(225 240 232 / .4)' : 'rgb(80 130 130 / .3)', 1.4); }
  g.restore();
  p.face([[shore(0, y1), y1, 0], [shore(1, y1), y1, 0], [shore(1, y1) - 0.5, y1, -0.7], [shore(0, y1) + 0.5, y1, -0.7]], tone(water, -0.2));
  for (let i = 0; i < 260; i++) { const x = x0 + 0.5 + noise(i, 11) * 65, y = y0 + 0.5 + noise(i, 12) * 41; if (x > land.river[0] - 2 && x < land.river[1] + 2) continue; const c = i % 9 === 0 ? '#e7c77d' : i % 11 === 0 ? '#d98c6a' : tone(grass, i % 2 ? -0.16 : 0.22); p.line([[x, y, 0], [x + 0.02, y, 0.1]], c, i % 9 && i % 11 ? 1.3 : 2.6); }

  // Lanes between the lots, the road, the rails and the streets of the town.
  const strip = (a: Spot, b: Spot, w: number, c: string, edge = tone(c, -0.14)) => { const v = a[0] === b[0]; const q: P3[] = v ? [[a[0] - w, a[1], 0], [a[0] + w, a[1], 0], [a[0] + w, b[1], 0], [a[0] - w, b[1], 0]] : [[a[0], a[1] - w, 0], [b[0], a[1] - w, 0], [b[0], a[1] + w, 0], [a[0], a[1] + w, 0]]; p.face(q, c, edge, 1); };
  const lane = '#d3c59b';
  for (const y of [15, 22]) strip([1, y], [36.5, y], 0.75, lane); for (const x of [15, 22]) strip([x, 8], [x, 30], 0.75, lane); strip([1, 8], [29.5, 8], 0.6, lane);
  const tar = '#8c8c80', kerb = '#cfc7b2';
  strip([x0, land.road], [x1, land.road], 1.5, kerb); strip([x0, land.road], [x1, land.road], 1.25, tar);
  for (let x = x0 + 0.6; x < x1; x += 1.7) p.line([[x, land.road, 0], [x + 0.8, land.road, 0]], '#e9dfc2', 1.8);
  strip([18.5, 28.6], [18.5, land.road], 2.6, tar, tar);
  for (const x of [45.6, 53.1, 60.4]) { strip([x, 0.6], [x, land.road], 0.55, kerb); strip([x, 0.6], [x, land.road], 0.4, '#a09d8e'); } for (const y of [5.4, 14.4, 23.4]) { strip([45.6, y], [60.4, y], 0.42, '#a09d8e'); }
  if (o.town) for (const [x, y] of townPlots.slice(0, o.town)) p.face([[x, y, 0], [x + 3, y, 0], [x + 3, y + 3.2, 0], [x, y + 3.2, 0]], '#c3c795', '#a9b07d', 1);
  if (o.rail) { strip([x0, land.rail], [x1, land.rail], 0.75, '#b6a98c'); for (let x = x0 + 0.2; x < x1; x += 0.5) p.line([[x, land.rail - 0.5, 0], [x, land.rail + 0.5, 0]], ink.bark, 2.4); for (const d of [-0.28, 0.28]) p.line([[x0, land.rail + d, 0.03], [x1, land.rail + d, 0.03]], '#6c7a7a', 1.8); }
  bridge(p, land.road, 1.5, tar, ink.tile); if (o.rail) bridge(p, land.rail, 0.8, '#b6a98c', ink.forest, true);

  // Belts: shared stretches become one, so joints never show.
  const ways = o.belts.map((id) => beltWays[id]); if (o.built.has('dock') || o.built.has('warehouse')) ways.push(dockBelt);
  const bars = beltBars(ways);
  const w = 0.32, h = 0.17, rect = (q: (typeof bars)[number], m: number): [number, number, number, number] => (q.v ? [q.c - m, q.a, m * 2, q.b - q.a] : [q.a, q.c - m, q.b - q.a, m * 2]);
  for (const q of bars) { const [x, y, ww, dd] = rect(q, w); p.shadow(x, y, ww, dd, 0.3); }
  for (const q of bars) { const [x, y, ww, dd] = rect(q, w); p.face([[x, y + dd, 0], [x + ww, y + dd, 0], [x + ww, y + dd, h], [x, y + dd, h]], tone(ink.forest, 0.06)); p.face([[x + ww, y, 0], [x + ww, y + dd, 0], [x + ww, y + dd, h], [x + ww, y, h]], tone(ink.forest, -0.2)); }
  for (const q of bars) { const [x, y, ww, dd] = rect(q, w); p.face([[x, y, h], [x + ww, y, h], [x + ww, y + dd, h], [x, y + dd, h]], ink.sun, tone(ink.sun, -0.2), 0.8); }
  for (const q of bars) { const [x, y, ww, dd] = rect(q, w - 0.07); p.face([[x, y, h], [x + ww, y, h], [x + ww, y + dd, h], [x, y + dd, h]], '#3a4643'); }
  for (const q of bars) for (let t = q.a + 0.5; t < q.b - 0.3; t += 0.5) p.line(q.v ? [[q.c - w + 0.1, t, h], [q.c + w - 0.1, t, h]] : [[t, q.c - w + 0.1, h], [t, q.c + w - 0.1, h]], '#4f5d59', 1.2);
}

export interface Bar { v: boolean; c: number; a: number; b: number }
/** Stretches of belt, with the shared ones joined. */
export function beltBars(ways: readonly Spot[][]): Bar[] {
  const runs = new Map<string, [number, number][]>();
  for (const way of ways) for (let i = 1; i < way.length; i++) { const [a, b] = [way[i - 1]!, way[i]!], v = a[0] === b[0], key = `${v ? 'v' : 'h'}${v ? a[0] : a[1]}`, u = v ? 1 : 0; (runs.get(key) ?? runs.set(key, []).get(key)!).push([Math.min(a[u], b[u]) - 0.3, Math.max(a[u], b[u]) + 0.3]); }
  const bars: Bar[] = [];
  for (const [key, list] of runs) { list.sort((x, y) => x[0] - y[0]); const out: [number, number][] = []; for (const [a, b] of list) { const l = out[out.length - 1]; if (l && a <= l[1] + 0.01) l[1] = Math.max(l[1], b); else out.push([a, b]); } for (const [a, b] of out) bars.push({ v: key[0] === 'v', c: Number(key.slice(1)), a, b }); }
  return bars;
}

export function bridge(p: Pen, y: number, w: number, c: string, trim: string, rail = false): void {
  const a = land.river[0] - 0.6, b = land.river[1] + 1.1;
  p.face([[a, y + w, 0], [b, y + w, 0], [b, y + w, -0.22], [a, y + w, -0.22]], tone(ink.concrete, -0.1)); for (const x of [a + 1.6, a + 3.6, a + 5.4]) p.box(x, y - w, -0.45, 0.34, w * 2, 0.4, ink.concrete);
  p.face([[a, y - w, 0.03], [b, y - w, 0.03], [b, y + w, 0.03], [a, y + w, 0.03]], c, ink.concrete, 2); if (rail) { for (let x = a; x < b; x += 0.5) p.line([[x, y - 0.5, 0.03], [x, y + 0.5, 0.03]], ink.bark, 2.4); for (const d of [-0.28, 0.28]) p.line([[a, y + d, 0.06], [b, y + d, 0.06]], '#6c7a7a', 1.8); }
  for (const s of [-w, w]) { const pts: P3[] = Array.from({ length: 13 }, (_, i) => [a + ((b - a) * i) / 12, y + s, 0.05 + Math.sin((i / 12) * Math.PI) * 1.1]); p.line(pts, trim, 3.2); for (let i = 1; i < 12; i++) p.line([[pts[i]![0], y + s, 0.05], pts[i]!], trim, 1.2); }
}

export const treeKinds = 6;
/** Six trees: three round, two tall and a young one. Drawn around (0,0). */
export function drawTree(g: Sheet, kind: number): void {
  const p = penOf(g); const [h, r, c] = ([[1.5, 0.55, '#6f8a55'], [1.2, 0.46, '#83985c'], [1.8, 0.62, '#5d7c52'], [2.3, 0.36, '#4d6f52'], [1.9, 0.3, '#5d7c52'], [0.7, 0.26, '#97a463']] as const)[kind % 6]!;
  p.shadow(-r * 0.5, -r * 0.5, r, r, h * 0.8); p.line([[0, 0, 0], [0, 0, h * 0.5]], ink.bark, 3.4);
  if (kind === 3 || kind === 4) { for (let i = 0; i < 3; i++) p.cone(0, 0, h * (0.22 + i * 0.24), r * (1.15 - i * 0.26), h * 0.42, tone(c, i * 0.06)); }
  else { p.dome(-r * 0.28, r * 0.24, h * 0.36, r * 0.72, tone(c, 0.06), 1.4); p.dome(r * 0.3, -r * 0.1, h * 0.4, r * 0.7, tone(c, -0.1), 1.4); p.dome(0, 0, h * 0.5, r * 0.86, c, 1.5); }
}
/** Trees of the lots nobody has built on yet, and around the model. */
export function treesOf(id: string): { x: number; y: number; k: number }[] {
  const l = lots[id as keyof typeof lots], seed = buildingIds.indexOf(id as never) * 31 + 7;
  return Array.from({ length: 13 }, (_, i) => ({ x: l.x + 0.4 + ((i % 4) + noise(seed + i, 1) * 0.8) * 1.18, y: l.y + 0.4 + (Math.floor(i / 4) + noise(seed + i, 2) * 0.8) * 1.18, k: Math.floor(noise(seed + i, 3) * treeKinds) }));
}
export const wildTrees: { x: number; y: number; k: number }[] = (() => {
  const out: { x: number; y: number; k: number }[] = [];
  const free = (x: number, y: number) => (x < 1 || y < 1 || y > 33.2 && y > 36 || (x > 36.6 && x < 37.6)) && Math.abs(y - land.road) > 2 && Math.abs(y - land.rail) > 1.1 && (x < land.river[0] - 1 || x > land.river[1] + 1.4) && !(x > 27 && x < 39 && y < 7);
  for (let i = 0; i < 420; i++) { const x = land.x0 + 0.6 + noise(i, 21) * 64.6, y = land.y0 + 0.6 + noise(i, 22) * 41; if (free(x, y)) out.push({ x, y, k: Math.floor(noise(i, 23) * treeKinds) }); }
  // The wood that stays, on the lot with no building.
  for (let i = 0; i < 20; i++) out.push({ x: 9.2 + noise(i, 31) * 4.8, y: 2.2 + noise(i, 32) * 4.6, k: Math.floor(noise(i, 33) * treeKinds) });
  return out;
})();
/** The stepped hill behind the mine. */
export function drawHill(g: Sheet): void {
  const p = penOf(g);
  for (const [x, y, w, d, h] of [[0, -4, 9, 5, 2], [1.5, -3.6, 6, 3.6, 3.4], [2.6, -3.2, 3.2, 2.2, 4.6], [-2.5, -2.5, 3, 4, 1.1], [0.4, 1, 6.6, 3.4, 1.2], [1.4, 1.2, 4, 2, 2]] as const) { p.box(x, y, 0, w, d, h, '#a1937d', { shadow: true, top: h > 4 ? '#a9ae83' : '#93a06a' }); for (let i = 0; i < w; i++) p.line([[x + i + 0.4, y + d, h * 0.1], [x + i + 0.5, y + d, h * 0.55], [x + i + 0.3, y + d, h * 0.92]], '#8a7c67', 1.2); }
}

/** A building of the town on a plot of 3 x 3; it grows in three steps. */
export function drawTown(g: Sheet, kind: number, level: number, lights = false): void {
  const p = penOf(g, lights); const walls = [ink.cream, '#d9b59a', '#cfd3bd', '#d8c39a', '#c9a48a', ink.chalk], roofs = [ink.tile, ink.forest, ink.slate, ink.ochre]; const c = walls[kind % 6]!, r = roofs[(kind * 7) % 4]!, k = kind % 8, h = 0.8 + level * 0.62;
  if (k === 0 || k === 4) { p.box(0.3, 0.4, 0, 2.3, 1.5, h, c, { shadow: true }); p.windows('l', 0.35, 1.9, 0, 2.2, h, 4, level + 1, { frame: ink.chalk }); p.windows('r', 2.6, 0.5, 0, 1.3, h, 2, level + 1, { frame: ink.chalk }); p.gable(0.3, 0.4, h, 2.3, 1.5, { color: r, skin: 'tiles', h: 0.7 }, 'x', c); }
  else if (k === 1) { p.box(0.3, 0.3, 0, 2.4, 1.7, h, c, { shadow: true, rim: r }); p.windows('l', 0.4, 2, 0.15, 2.2, h - 0.3, 5, level, { arch: true, frame: ink.chalk }); p.windows('r', 2.7, 0.4, 0.15, 1.5, h - 0.3, 3, level, { arch: true, frame: ink.chalk }); p.deck(0.3, 0.3, h, 2.4, 1.7, c); p.box(1.1, 0.8, h, 0.8, 0.7, 0.8, c); p.gable(1.1, 0.8, h + 0.8, 0.8, 0.7, { color: r, h: 0.6 }, 'x', c); p.line([[1.5, 1.1, h + 1.4], [1.5, 1.1, h + 2]], ink.night, 1.6); p.face([[1.5, 1.1, h + 2], [1.95, 1.1, h + 1.9], [1.5, 1.1, h + 1.75]], ink.tile); }
  else if (k === 2) { p.box(0.4, 0.4, 0, 1.9, 1.5, 0.8, c, { shadow: true }); p.windows('l', 0.5, 1.9, 0.08, 1.7, 0.64, 2, 1, { fill: 0.84, frame: r }); p.face([[0.3, 1.9, 0.82], [2.4, 1.9, 0.82], [2.4, 2.3, 0.62], [0.3, 2.3, 0.62]], r, ink.chalk); for (let x = 0.5; x < 2.3; x += 0.42) p.face([[x, 1.9, 0.822], [x + 0.2, 1.9, 0.822], [x + 0.2, 2.3, 0.622], [x, 2.3, 0.622]], ink.chalk); p.box(0.4, 0.4, 0.8, 1.9, 1.5, h - 0.7, c); p.windows('l', 0.5, 1.9, 0.9, 1.7, h - 0.8, 3, level); p.gable(0.4, 0.4, h + 0.1, 1.9, 1.5, { color: r, skin: 'tiles', h: 0.6 }, 'x', c); }
  else if (k === 3) { p.tube(1.4, 1.3, 0, 0.95, 0.5 + level * 0.3, ink.chalk, { shadow: true }); for (let i = 0; i < 5; i++) { const a = 0.1 + i * 0.34; p.line([[1.4 + Math.cos(a) * 0.96, 1.3 + Math.sin(a) * 0.96, 0], [1.4 + Math.cos(a) * 0.96, 1.3 + Math.sin(a) * 0.96, 0.5 + level * 0.3]], tone(ink.chalk, -0.16), 2.4); } p.dome(1.4, 1.3, 0.5 + level * 0.3, 0.95, ink.patina, 0.8); p.lamp(1.9, 2, 0.4, 5); }
  else if (k === 5) { const t = 1.2 + level * 1.1; p.box(0.6, 0.6, 0, 1.3, 1.2, t, c, { shadow: true, rim: ink.chalk }); p.windows('l', 0.65, 1.8, 0, 1.2, t, 3, Math.round(t / 0.6)); p.windows('r', 1.9, 0.65, 0, 1.1, t, 2, Math.round(t / 0.6)); p.deck(0.6, 0.6, t, 1.3, 1.2, c); p.dome(1, 0.9, t, 0.2, '#83985c', 1.2); p.dome(1.4, 1.2, t, 0.16, '#83985c', 1.2); }
  else if (k === 6) { p.face([[0.3, 0.3, 0.01], [2.7, 0.3, 0.01], [2.7, 2.7, 0.01], [0.3, 2.7, 0.01]], '#a3b273', '#e3d6b6', 3); p.tube(1.5, 1.5, 0, 0.5, 0.14, ink.stone, { top: '#8fbcb6' }); p.tube(1.5, 1.5, 0.1, 0.12, 0.3 + level * 0.2, ink.chalk); for (let i = 0; i < 4 + level; i++) { const a = i * 1.1; p.dome(1.5 + Math.cos(a), 1.5 + Math.sin(a), 0, 0.22, i % 2 ? '#83985c' : '#6f8a55', 1.8); } p.lamp(0.5, 2.5, 0.6, 4); }
  else { p.barrel(0.3, 0.4, 0, 2.2, 1.5, 0.8 + level * 0.25, r, c); p.windows('r', 2.52, 0.7, 0.05, 0.9, 0.7, 3, 1, { arch: true }); p.box(0.3, 2, 0, 2.2, 0.5, 0.12, ink.concrete); for (const x of [0.5, 1.4, 2.3]) p.line([[x, 2.4, 0.1], [x, 2.4, 0.7]], ink.forest, 2); p.box(0.3, 2, 0.7, 2.2, 0.5, 0.06, ink.forest); }
}

export type Heading = 'e' | 'w' | 'n' | 's';
/** Truck with its load, centred on (0,0) and pointing along the road. */
export function drawTruck(g: CanvasRenderingContext2D, dir: Heading, c: string, load: string): void {
  const p = new Pen(g), x = dir === 'e' || dir === 'w', f = dir === 'e' || dir === 's' ? 1 : -1;
  const part = (a: number, len: number, w: number, z: number, h: number, col: string, o = {}) => { const s = f > 0 ? a : -a - len; if (x) p.box(s, -w / 2, z, len, w, h, col, o); else p.box(-w / 2, s, z, w, len, h, col, o); };
  if (x) p.shadow(-0.85, -0.28, 1.75, 0.56, 0.6); else p.shadow(-0.28, -0.85, 0.56, 1.75, 0.6);
  const cab = () => { part(0.42, 0.42, 0.52, 0.12, 0.5, c); const s = f > 0 ? 0.42 : -0.84; if (x) { p.windows('l', s + 0.04, 0.26, 0.34, 0.34, 0.28, 1, 1, { fill: 0.9, glass: ink.dusk }); if (f > 0) p.windows('r', 0.84, -0.24, 0.32, 0.48, 0.3, 1, 1, { fill: 0.9, glass: ink.dusk }); } else { p.windows('r', 0.26, s + 0.04, 0.34, 0.34, 0.28, 1, 1, { fill: 0.9, glass: ink.dusk }); if (f > 0) p.windows('l', -0.24, 0.84, 0.32, 0.48, 0.3, 1, 1, { fill: 0.9, glass: ink.dusk }); } };
  const box = () => { part(-0.85, 1.2, 0.56, 0.12, 0.08, ink.night); part(-0.83, 1.16, 0.54, 0.2, 0.5, load, { skin: 'metal' }); };
  if (f > 0) { box(); cab(); } else { cab(); box(); }
  for (const a of [-0.6, -0.3, 0.62]) { const [u, v] = x ? iso(a * f, 0.29, 0.1) : iso(0.29, a * f, 0.1); g.beginPath(); g.ellipse(u, v, 4.4, 4.8, 0, 0, 7); g.fillStyle = ink.night; g.fill(); g.beginPath(); g.ellipse(u, v, 1.8, 2, 0, 0, 7); g.fillStyle = ink.stone; g.fill(); }
}
export function drawWagon(g: Sheet, engine: boolean, c: string): void {
  const p = penOf(g); p.shadow(-1, -0.3, 2, 0.6, 0.7); p.box(-0.95, -0.28, 0.1, 1.9, 0.56, 0.1, ink.night);
  if (engine) { p.box(-0.92, -0.28, 0.2, 1.84, 0.56, 0.34, ink.forest); p.box(-0.7, -0.26, 0.54, 1.35, 0.52, 0.34, ink.cream); p.windows('l', -0.66, 0.26, 0.54, 1.27, 0.32, 4, 1, { fill: 0.8, glass: ink.dusk }); p.windows('r', 0.65, -0.22, 0.54, 0.44, 0.32, 1, 1, { fill: 0.9, glass: ink.dusk }); p.box(-0.72, -0.24, 0.88, 1.4, 0.48, 0.07, ink.tile); }
  else p.box(-0.9, -0.28, 0.2, 1.8, 0.56, 0.5, c, { skin: 'metal' });
}
export function drawPerson(g: CanvasRenderingContext2D, step: number, shirt: string, carry: string | null): void {
  const sw = Math.sin(step) * 2; g.fillStyle = 'rgb(30 46 40 / .2)'; g.beginPath(); g.ellipse(2, 0, 5, 2.2, 0, 0, 7); g.fill();
  g.strokeStyle = ink.night; g.lineWidth = 2.2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-1, -6); g.lineTo(-1 - sw, 0); g.moveTo(1, -6); g.lineTo(1 + sw, 0); g.stroke();
  g.fillStyle = shirt; g.beginPath(); g.roundRect(-3, -13, 6, 8, 2); g.fill(); g.fillStyle = '#c98f6b'; g.beginPath(); g.arc(0, -15.4, 2.5, 0, 7); g.fill();
  g.fillStyle = ink.sun; g.beginPath(); g.arc(0, -16, 2.8, Math.PI, 0); g.fill(); g.fillRect(-3.6, -16.3, 7.2, 1.1);
  if (carry) { g.fillStyle = carry; g.fillRect(2, -11.5, 5, 4.4); }
}
