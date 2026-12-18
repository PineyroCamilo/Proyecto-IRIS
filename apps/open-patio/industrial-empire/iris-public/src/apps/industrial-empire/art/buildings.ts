// The eighteen buildings. Each is drawn on a lot of 5 x 5 tiles, from the back
// to the front, and grows with its stage (1 to 5). No image is loaded: this
// file is the artwork.
import type { BuildingId } from '../core/data';
import { noise, type P3, type Pen, penOf, type Sheet, tone } from './pen';

export const ink = {
  cream: '#ece2cd', chalk: '#f1ebdd', brick: '#b9694a', burnt: '#98523c', clay: '#c98560', forest: '#2f5a48', tin: '#5c8a77', patina: '#74a998',
  wood: '#bf925e', bark: '#7d5b3e', stone: '#bdb6a3', concrete: '#cdc6b4', slate: '#56686c', steel: '#7d9092', ochre: '#cf9645', tile: '#c2683f',
  dusk: '#3d5a66', sun: '#e0a952', sand: '#dcc08a', ore: '#8a6a5a', night: '#2b3f3d', sky: '#9cc3bd', copper: '#c47b4b', leaf: '#6f8a55',
} as const;

/** What moves on a building while it works. Places in lot coordinates. */
export interface Extras { smoke?: [number, number, number, number][]; spin?: [number, number, number, number][]; wheel?: [number, number, number, number][]; hot?: [number, number, number, number][]; hook?: [P3, P3, number][]; blink?: P3[]; top: number }
type Draw = (p: Pen, s: number) => void;

const pad = (p: Pen, c: string, edge = 0.1): void => {
  p.face([[edge, edge, 0], [5 - edge, edge, 0], [5 - edge, 5 - edge, 0], [edge, 5 - edge, 0]], c, tone(c, -0.18), 1.2);
  p.line([[edge, 5 - edge, 0], [5 - edge, 5 - edge, 0], [5 - edge, edge, 0]], tone(c, -0.3), 2.2);
};
const logs = (p: Pen, x: number, y: number, n: number): void => {
  if (p.lights) return;
  p.shadow(x, y, 1.5, 0.28 * n, 0.4);
  for (let l = 0; l < 3 && n - l > 0; l++) for (let i = 0; i < n - l; i++) {
    const yy = y + i * 0.27 + l * 0.135, z = 0.12 + l * 0.2;
    p.line([[x, yy, z], [x + 1.5, yy, z]], tone(ink.bark, -0.1), 9); p.line([[x, yy, z + 0.05], [x + 1.48, yy, z + 0.05]], tone(ink.bark, 0.22), 4);
    const [a, b] = [(x + 1.5 - yy) * 32, (x + 1.5 + yy) * 16 - z * 36]; p.g.beginPath(); p.g.ellipse(a, b, 3.4, 4.4, 0, 0, 7); p.g.fillStyle = '#e3c08c'; p.g.fill(); p.g.beginPath(); p.g.ellipse(a, b, 1.5, 2.1, 0, 0, 7); p.g.strokeStyle = ink.bark; p.g.lineWidth = 0.7; p.g.stroke();
  }
};
const stack = (p: Pen, x: number, y: number, w: number, d: number, h: number, c: string): void => {
  p.shadow(x, y, w, d, h);
  for (let z = 0; z < h - 0.01; z += 0.16) p.box(x + (Math.round(z * 10) % 2 ? 0.02 : 0), y, z, w, d, 0.13, c, p.solid ? { skin: c === ink.brick || c === ink.burnt || c === tone(ink.brick, 0.1) ? 'brick' : 'wood', top: c } : {});
};
const heap = (p: Pen, x: number, y: number, r: number, h: number, c: string): void => { p.shadow(x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4, h * 0.7); p.cone(x, y, 0, r, h, c); if (!p.lights) for (let i = 0; i < 7; i++) p.line([[x + (noise(i, r) - 0.3) * r, y + (noise(i, 3) - 0.2) * r, h * 0.2 * noise(i, 9)], [x + (noise(i, r) - 0.3) * r + 0.04, y + (noise(i, 3) - 0.2) * r, h * 0.2 * noise(i, 9)]], tone(c, i % 2 ? 0.35 : -0.3), 2.2); };
const chimney = (p: Pen, x: number, y: number, z: number, h: number, c: string = ink.brick, r = 0.2): void => { p.tube(x, y, z, r * 1.35, h * 0.12, tone(c, -0.12), { shadow: !z }); p.tube(x, y, z, r, h, c, { r2: r * 0.74, open: true, bands: ink.chalk }); };
const silo = (p: Pen, x: number, y: number, r: number, h: number, c: string = ink.steel, z = 0.35): void => {
  p.shadow(x - r, y - r, r * 2, r * 2, h);
  for (const [a, b] of [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) p.line([[x + a! * r, y + b! * r, 0], [x + a! * r, y + b! * r, z + 0.1]], tone(c, -0.4), 2.4);
  p.tube(x, y, z, r, h, c); p.cone(x, y, z + h, r * 1.02, r * 0.7, tone(c, 0.06));
  if (!p.lights) p.line([[x + r * 0.72, y + r * 0.72, 0], [x + r * 0.72, y + r * 0.72, z + h]], tone(c, 0.4), 1);
};
const bush = (p: Pen, x: number, y: number, r = 0.22, c: string = ink.leaf): void => { p.dome(x, y, 0, r, c, 1.1); };
const tree = (p: Pen, x: number, y: number, h = 1, c: string = ink.leaf): void => { p.shadow(x - 0.15, y - 0.15, 0.3, 0.3, h); p.line([[x, y, 0], [x, y, h * 0.5]], ink.bark, 3); p.dome(x, y, h * 0.36, 0.3 * h, c, 1.5); };
const crates = (p: Pen, x: number, y: number, n: number, c: string = ink.wood): void => { for (let i = 0; i < n; i++) p.box(x + (i % 2) * 0.42, y + Math.floor(i / 2) * 0.42, 0, 0.36, 0.36, 0.34, tone(c, (i % 3) * 0.08), { shadow: true }); };
const incline = (p: Pen, a: P3, b: P3, c: string = ink.forest): void => {
  for (const t of [0.35, 0.7]) { const q: P3 = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; p.line([[q[0], q[1], 0], q], tone(c, -0.3), 2.2); }
  p.pipe([a, b], c, 11); p.line([[a[0], a[1], a[2] + 0.08], [b[0], b[1], b[2] + 0.08]], ink.night, 4);
};

const drawings: Record<BuildingId, Draw> = {
  sawmill(p, s) {
    pad(p, '#d9c8a3');
    if (s >= 5) { p.barrel(0.5, 0.3, 0, 2.6, 1.3, 1.1, ink.tin, ink.cream); chimney(p, 3.7, 0.7, 0, 3.4); }
    if (s >= 4) { p.box(0.4, 1.2, 0, 3.3, 1.2, 1.9, ink.wood, { skin: 'wood', shadow: true }); p.saw(0.4, 1.2, 1.9, 3.3, 1.2, 4, 0.5, ink.forest); p.windows('r', 3.7, 1.3, 0.9, 1, 0.8, 2, 1); }
    if (s >= 3) { p.tube(4.25, 1.5, 1.1, 0.34, 0.9, ink.steel); p.line([[4.05, 1.3, 0], [4.05, 1.3, 1.2]], ink.slate, 2); p.line([[4.5, 1.7, 0], [4.5, 1.7, 1.2]], ink.slate, 2); p.cone(4.25, 1.5, 2, 0.35, 0.3, tone(ink.steel, 0.1)); p.pipe([[3.6, 1.6, 1.4], [4.1, 1.6, 1.7]], ink.steel, 6); }
    if (s === 1) {
      p.shadow(1, 1, 2.8, 1.8, 1);
      for (const [x, y] of [[1, 1], [3.8, 1]]) p.line([[x!, y!, 0], [x!, y!, 1]], tone(ink.bark, -0.1), 4);
      p.box(1.3, 1.5, 0, 2.2, 0.7, 0.34, ink.wood, { skin: 'wood' });
      for (const [x, y] of [[1, 2.8], [2.4, 2.8], [3.8, 2.8]]) p.line([[x!, y!, 0], [x!, y!, 1]], ink.bark, 4);
      p.gable(0.9, 0.9, 1, 3, 2, { color: ink.forest, h: 0.75 }, 'x', ink.wood); p.lamp(2.4, 2.9, 0.95, 4);
    } else {
      const w = s >= 3 ? 3.5 : 3, y = s >= 4 ? 2.2 : 1.2;
      p.box(0.5, y, 0, w, 1.3, 1.15, ink.wood, { skin: 'wood', shadow: true }); p.door('l', 0.9, y + 1.3, 0, 0.9, 0.8, ink.forest); p.windows('l', 2, y + 1.3, 0.3, w - 1.7, 0.75, s >= 3 ? 3 : 2, 1);
      p.gable(0.5, y, 1.15, w, 1.3, { color: ink.forest, h: 0.7 }, 'x', ink.wood); p.badge('r', 0.5 + w, y + 0.65, 1.35, 0.17, ink.cream, ink.forest); p.lamp(1.35, y + 1.36, 1.02, 4);
    }
    logs(p, 0.4, 3.75, s >= 3 ? 4 : 3); stack(p, 3, 3.9, 1.3, 0.55, 0.32 + Math.min(s, 3) * 0.16, '#e0bd86'); if (s >= 2) stack(p, 2.2, 4, 0.6, 0.7, 0.48, '#d6ae74');
    if (s >= 4) { p.lattice([0.25, 3.5, 0], [0.25, 3.5, 2], 0.2, ink.ochre, 7); p.lattice([4.6, 3.5, 0], [4.6, 3.5, 2], 0.2, ink.ochre, 7); p.lattice([0.1, 3.5, 2], [4.8, 3.5, 2], 0.22, ink.ochre, 16); }
  },
  kiln(p, s) {
    pad(p, '#d3a987');
    const dome = (x: number, y: number, r: number) => { p.tube(x, y, 0, r, 0.6, ink.brick, { shadow: true, top: ink.burnt }); p.dome(x, y, 0.6, r, ink.brick, 0.9); for (let i = 1; i < 4; i++) p.hoop(x, y, i * 0.15, r, tone(ink.burnt, -0.1)); for (let i = 1; i < 4; i++) p.hoop(x, y, 0.6 + i * r * 0.2, r * Math.cos(i * 0.22), tone(ink.burnt, 0.06)); const q: P3[] = [[x - 0.2 + r * 0.55, y + r * 0.98, 0], [x + 0.14 + r * 0.55, y + r * 0.86, 0], [x + 0.14 + r * 0.55, y + r * 0.86, 0.42], [x - 0.2 + r * 0.55, y + r * 0.98, 0.42]]; p.face(q, '#3a241c', ink.clay, 1.6); p.glow(q, 0.95); };
    if (s >= 5) { p.box(0.4, 0.3, 0, 4.2, 1.3, 1.5, ink.brick, { skin: 'brick', shadow: true }); p.saw(0.4, 0.3, 1.5, 4.2, 1.3, 5, 0.5, ink.tile); p.windows('r', 4.6, 0.45, 0.5, 1, 0.8, 2, 1, { arch: true }); }
    if (s >= 2) chimney(p, s >= 5 ? 0.9 : 0.8, s >= 5 ? 1.9 : 0.8, 0, s >= 3 ? 3.6 : 2.4, ink.brick, 0.26);
    if (s >= 4) chimney(p, s >= 5 ? 1.7 : 1.8, s >= 5 ? 1.95 : 0.75, 0, 4.1, ink.brick, 0.26);
    if (s <= 2) { dome(2.5, 1.9, 1); if (s === 2) dome(3.6, 3.1, 0.75); }
    else {
      const y = s >= 5 ? 2.2 : 1.3;
      p.box(0.6, y, 0, 3.9, 1.35, 0.85, ink.brick, { skin: 'brick', shadow: true });
      p.windows('l', 0.7, y + 1.35, 0, 3.7, 0.95, 6, 1, { arch: true, glass: '#4a2d22', frame: ink.clay, fill: 0.56 });
      p.gable(0.6, y, 0.85, 3.9, 1.35, { color: ink.tile, skin: 'tiles', h: 0.65 }, 'x', ink.brick);
      if (s === 4) dome(4, 0.8, 0.55);
    }
    heap(p, 0.85, 3.9, 0.55, 0.6, ink.clay); stack(p, 1.9, 4, 1.1, 0.55, 0.48, ink.brick); if (s >= 2) stack(p, 3.3, 4.05, 1, 0.5, 0.64, tone(ink.brick, 0.1)); if (s >= 4) stack(p, 1.5, 4.0, 0.3, 0.5, 0.8, ink.burnt);
  },
  joinery(p, s) {
    pad(p, '#d8d0b4');
    if (s >= 4) { p.box(0.5, 0.4, 0, 3.6, 1.5, 2.2, ink.cream, { shadow: true }); p.windows('r', 4.1, 0.5, 0.2, 1.3, 1.9, 2, 2); p.saw(0.5, 0.4, 2.2, 3.6, 1.5, 4, 0.5, ink.tile); }
    if (s >= 5) { p.box(4, 1.1, 0, 0.85, 0.85, 3, ink.cream, { shadow: true, rim: ink.tile }); p.windows('l', 4.08, 1.95, 0.5, 0.7, 1.6, 1, 2, { arch: true }); clock(p, 4.42, 1.95, 2.6); p.gable(4, 1.1, 3, 0.85, 0.85, { color: ink.tile, skin: 'tiles', h: 0.75, over: 0.1 }, 'x', ink.cream); }
    const y = s >= 4 ? 1.9 : 1.1, w = s === 1 ? 2.4 : 3.5, h = s >= 3 ? 1.5 : 1.15, d = 1.7;
    p.box(0.6, y, 0, w, d, h, ink.cream, { shadow: true }); p.box(0.58, y + d, 0, w, 0.03, 0.24, ink.stone);
    p.windows('l', 0.75, y + d + 0.03, 0.24, w - (s === 1 ? 1.1 : 1), h - 0.3, s === 1 ? 1 : s === 2 ? 2 : 3, 1, { arch: true, frame: ink.tile, fill: 0.74 });
    p.door('l', 0.6 + w - 0.82, y + d + 0.03, 0, 0.6, 0.82, ink.forest, 0.1); p.windows('r', 0.6 + w, y + 0.15, 0.2, d - 0.3, h - 0.2, 2, 1, { arch: true, frame: ink.tile });
    if (s >= 3) p.saw(0.6, y, h, w, d, 4, 0.55, ink.tile); else p.gable(0.6, y, h, w, d, { color: ink.tile, skin: 'tiles', h: 0.85 }, 'x', ink.cream);
    if (s <= 2) chimney(p, 1.1, y + 0.4, h + 0.4, 0.75, ink.brick, 0.13);
    // A table and chairs in the yard say what is made here.
    const set = (x: number, yy: number) => { p.shadow(x, yy, 0.6, 0.45, 0.4); for (const [a, b] of [[0.05, 0.05], [0.55, 0.05], [0.05, 0.4], [0.55, 0.4]]) p.line([[x + a!, yy + b!, 0], [x + a!, yy + b!, 0.3]], ink.bark, 1.8); p.box(x, yy, 0.3, 0.6, 0.45, 0.06, '#d9a767'); };
    set(1, 4); p.box(1.9, 4.1, 0, 0.3, 0.3, 0.22, '#d9a767'); p.box(1.9, 4.1, 0.22, 0.06, 0.3, 0.3, '#c8935a'); if (s >= 2) { p.box(3.2, 3.95, 0, 0.7, 0.4, 0.95, '#d9a767', { shadow: true, skin: 'wood' }); } if (s >= 3) set(2.4, 4.15); bush(p, 4.5, 4.4); bush(p, 4.5, 3.7, 0.18);
  },
  mine(p, s) {
    pad(p, '#b9a68c');
    const rock: [number, number, number, number, number][] = [[0.2, 0.2, 2.2, 1.5, 1.2], [1.6, 0.2, 2.4, 1.1, 1.8], [0.2, 1.3, 1.1, 1.2, 0.7], [3.5, 0.3, 1.3, 1.3, 0.9]];
    for (const [x, y, w, d, h] of rock) { p.box(x, y, 0, w, d, h, '#a1937d', { shadow: true, top: '#8fa06c' }); p.line([[x + w * 0.3, y + d, 0], [x + w * 0.42, y + d, h * 0.5], [x + w * 0.34, y + d, h]], '#837563', 1); }
    const mouth: P3[] = [[1.75, 1.32, 0], [2.65, 1.32, 0], [2.65, 1.32, 0.7], [2.45, 1.32, 0.95], [1.95, 1.32, 0.95], [1.75, 1.32, 0.7]];
    p.face(mouth, '#221d1a', ink.bark, 4); p.glow([[2.05, 1.32, 0.1], [2.35, 1.32, 0.1], [2.35, 1.32, 0.6], [2.05, 1.32, 0.6]], 0.7);
    for (const o of [0, 0.34]) p.line([[2.03 + o, 1.35, 0.02], [2.03 + o, 4.7, 0.02]], ink.slate, 1.6); for (let y = 1.5; y < 4.7; y += 0.28) p.line([[1.95, y, 0.01], [2.45, y, 0.01]], ink.bark, 1.8);
    if (s >= 2) {
      const tower = (x: number, y: number, h: number, c: string) => { p.shadow(x, y, 0.9, 0.9, h); for (const [a, b] of [[0, 0], [0.9, 0], [0, 0.9], [0.9, 0.9]]) p.lattice([x + a!, y + b!, 0], [x + 0.45 + (a! - 0.45) * 0.34, y + 0.45 + (b! - 0.45) * 0.34, h], 0.07, c, 9, 1.8); for (const z of [0.36, 0.68]) { const k = 0.45 * (1 - z * 0.66); p.line([[x + 0.45 - k, y + 0.45 + k, h * z], [x + 0.45 + k, y + 0.45 + k, h * z], [x + 0.45 + k, y + 0.45 - k, h * z]], c, 1.6); } p.box(x + 0.22, y + 0.22, h, 0.46, 0.46, 0.1, c); };
      tower(3.1, 1.9, s >= 3 ? 3 : 2.1, s >= 4 ? ink.tile : ink.bark); if (s >= 5) tower(0.5, 2.3, 3.4, ink.tile);
      if (s >= 3) { p.box(3.8, 3.1, 0, 1, 1.1, 0.95, ink.brick, { skin: 'brick', shadow: true }); p.gable(3.8, 3.1, 0.95, 1, 1.1, { color: ink.slate, h: 0.45 }, 'y', ink.brick); p.windows('r', 4.8, 3.2, 0.2, 0.9, 0.7, 2, 1); p.line([[4.2, 3.2, 1.2], [3.55, 2.35, 3]], ink.night, 1); }
    } else { p.box(3.2, 2, 0, 1.2, 1, 0.8, ink.wood, { skin: 'wood', shadow: true }); p.gable(3.2, 2, 0.8, 1.2, 1, { color: ink.slate, h: 0.5 }, 'x', ink.wood); p.windows('l', 3.4, 3, 0.2, 0.8, 0.5, 2, 1); }
    if (s >= 4) { silo(p, 0.9, 3.9, 0.45, 1.3, ink.slate, 0.5); incline(p, [2.6, 4.4, 0.2], [1.1, 4.0, 1.9]); }
    heap(p, 3.1, 4.2, 0.55, 0.6, ink.ore); if (s >= 2) heap(p, s >= 4 ? 4.2 : 0.9, s >= 4 ? 4.6 : 4.1, 0.42, 0.44, tone(ink.ore, 0.1));
    p.box(2, 3.2, 0.1, 0.42, 0.6, 0.3, ink.slate, { top: ink.ore });
  },
  foundry(p, s) {
    pad(p, '#b8b2a2');
    const furnace = (x: number, y: number, h: number) => { p.tube(x, y, 0, 0.62, h * 0.4, ink.burnt, { shadow: true }); p.tube(x, y, h * 0.4, 0.5, h * 0.42, ink.dusk, { r2: 0.36 }); p.tube(x, y, h * 0.82, 0.4, 0.14, ink.ochre); p.tube(x, y, h * 0.9, 0.2, 0.4, ink.slate, { open: true }); p.rail([[x - 0.1, y + 0.58, h * 0.4], [x + 0.6, y + 0.1, h * 0.4]]); const m: P3[] = [[x + 0.1, y + 0.62, 0], [x + 0.45, y + 0.46, 0], [x + 0.45, y + 0.46, 0.34], [x + 0.1, y + 0.62, 0.34]]; p.face(m, '#ffb04d', ink.night, 1.6); p.glow(m, 1); };
    if (s >= 3) { chimney(p, 0.7, 0.6, 0, 3.8, ink.brick, 0.28); } if (s >= 5) { chimney(p, 1.6, 0.6, 0, 4.4, ink.brick, 0.28); chimney(p, 2.5, 0.6, 0, 3.9, ink.brick, 0.28); }
    if (s >= 2) furnace(s >= 4 ? 3.7 : 3.9, 1, s >= 4 ? 3.1 : 2.2); if (s >= 4) { p.pipe([[3.7, 1, 2.7], [2.9, 1.3, 2.4], [2.9, 2, 1.8]], ink.steel, 9); }
    const y = s >= 3 ? 1.6 : 1.3, w = s === 1 ? 2.6 : s >= 4 ? 4 : 3.4, h = s >= 4 ? 1.7 : 1.3;
    p.box(0.5, y, 0, w, 1.8, h, ink.dusk, { skin: 'metal', shadow: true }); p.box(0.48, y + 1.8, 0, w, 0.03, 0.4, ink.brick, { skin: 'brick' });
    p.windows('l', 1.6, y + 1.83, 0.5, w - 1.3, h - 0.55, s >= 4 ? 5 : 3, 1, { glass: '#d99a52', frame: ink.night }); p.door('l', 0.7, y + 1.83, 0, 0.8, 1, ink.ochre, 0.55);
    p.gable(0.5, y, h, w, 1.8, { color: ink.slate, h: 0.6 }, 'x', ink.dusk);
    p.box(0.9, y + 0.6, h + 0.34, w - 0.8, 0.6, 0.42, ink.dusk); p.windows('l', 0.95, y + 1.2, h + 0.38, w - 0.9, 0.4, s >= 4 ? 8 : 6, 1, { glass: '#e0a25c', fill: 0.8 }); p.gable(0.9, y + 0.6, h + 0.76, w - 0.8, 0.6, { color: ink.slate, h: 0.2, over: 0.08 }, 'x', ink.dusk);
    if (s === 1) chimney(p, 3.7, 1.5, 0, 2.3, ink.brick, 0.24);
    const bars = (x: number, yy: number, n: number) => { p.shadow(x, yy, 1.2, 0.5, 0.25); for (let i = 0; i < n; i++) p.box(x + (i % 3) * 0.03, yy + (i % 3) * 0.17, Math.floor(i / 3) * 0.13, 1.2, 0.13, 0.1, ink.steel); };
    bars(1, 4.1, 6); bars(3, 4.1, s >= 3 ? 9 : 4);
    if (s >= 4) { p.lattice([0.5, 3.8, 0], [0.5, 3.8, 1.8], 0.16, ink.sun, 7); p.lattice([4.7, 3.8, 0], [4.7, 3.8, 1.8], 0.16, ink.sun, 7); p.lattice([0.3, 3.8, 1.8], [4.9, 3.8, 1.8], 0.2, ink.sun, 16); }
  },
  quarry(p, s) {
    pad(p, '#d2bd90');
    const n = 2 + Math.min(s, 4);
    for (let i = 0; i < n; i++) { const a = 0.35 + i * 0.26, w = 2.9 - i * 0.5, z = -i * 0.16; if (w < 0.4) break; const c = tone(ink.sand, -0.05 - i * 0.07); p.face([[a, a, z], [a + w, a, z], [a + w, a + w, z], [a, a + w, z]], c); p.face([[a, a, z], [a + w, a, z], [a + w, a, z - 0.18], [a, a, z - 0.18]], tone(ink.sand, 0.22)); p.face([[a, a, z], [a, a + w, z], [a, a + w, z - 0.18], [a, a, z - 0.18]], tone(ink.sand, -0.2)); p.line([[a, a + w, z], [a, a, z], [a + w, a, z]], tone(ink.sand, 0.5), 1.4); }
    digger(p, 2.1, 2.3, ink.sun);
    if (s >= 2) { p.box(3.5, 0.5, 0, 1.1, 1, 1.5, ink.ochre, { skin: 'metal', shadow: true }); p.windows('r', 4.6, 0.6, 0.9, 0.8, 0.5, 2, 1); p.box(3.6, 0.6, 1.5, 0.8, 0.7, 0.3, ink.slate); incline(p, [2.7, 1.9, 0.1], [3.7, 1.1, 1.6]); incline(p, [4.2, 1.5, 1.1], [4, 3.1, 1.2], ink.dusk); }
    if (s >= 4) { silo(p, 0.7, 4, 0.42, 1.5, ink.chalk); silo(p, 1.6, 4.1, 0.42, 1.5, ink.chalk); }
    heap(p, 4, 3.6, 0.62, 0.75 + s * 0.07, ink.sand); if (s >= 3) heap(p, 3, 4.2, 0.5, 0.6, tone(ink.sand, 0.14)); if (s >= 5) { digger(p, 1.2, 1.5, ink.tile); heap(p, 2.5, 3.6, 0.4, 0.5, tone(ink.sand, -0.1)); }
  },
  glassworks(p, s) {
    pad(p, '#cfd2bd');
    const kilnCone = (x: number, y: number, h: number, r: number) => { p.shadow(x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4, h); p.tube(x, y, 0, r, 0.34, ink.burnt); p.tube(x, y, 0.34, r * 0.97, h * 0.62, ink.brick, { r2: r * 0.5 }); p.tube(x, y, 0.34 + h * 0.62, r * 0.5, h * 0.36, ink.brick, { r2: r * 0.27, open: true }); for (let i = 1; i < 14; i++) { const t = i / 14; p.hoop(x, y, 0.34 + h * 0.98 * t, r * (t < 0.63 ? 0.97 - 0.75 * t : 0.5 - 0.62 * (t - 0.63)), tone(ink.burnt, -0.06), 0.7); } const m: P3[] = [[x + r * 0.28, y + r * 0.95, 0], [x + r * 0.64, y + r * 0.76, 0], [x + r * 0.64, y + r * 0.76, 0.5], [x + r * 0.28, y + r * 0.95, 0.5]]; p.face(m, '#ffc063', ink.burnt, 1.6); p.glow(m, 1); };
    kilnCone(1.6, 1.5, s >= 3 ? 3.3 : 2.4, s >= 3 ? 1.1 : 0.9); if (s >= 4) kilnCone(3.7, 1.1, 2.7, 0.85);
    const house = (x: number, y: number, w: number, d: number, h: number) => { p.box(x, y, 0, w, d, h, '#a9cdc4', { skin: 'panel', shadow: true }); p.windows('l', x, y + d, 0, w, h, Math.round(w / 0.45), 2, { fill: 0.9, glass: '#b5d8cf', frame: ink.chalk }); p.windows('r', x + w, y, 0, d, h, Math.round(d / 0.45), 2, { fill: 0.9, glass: '#9cc3bd', frame: ink.chalk }); p.gable(x, y, h, w, d, { color: '#bfe0d6', h: 0.5, over: 0.04 }, 'x', '#a9cdc4'); };
    if (s === 1) { p.box(3, 1.7, 0, 1.4, 1.3, 0.9, ink.cream, { shadow: true }); p.gable(3, 1.7, 0.9, 1.4, 1.3, { color: ink.tin, h: 0.5 }, 'x', ink.cream); p.windows('l', 3.1, 3, 0.2, 1.2, 0.6, 2, 1); }
    else house(s >= 3 ? 0.8 : 2.7, s >= 3 ? 2.8 : 1.8, s >= 3 ? 3.5 : 1.8, 1.1, 0.95);
    if (s >= 5) { p.tube(4.3, 2.4, 0, 0.36, 2.2, ink.chalk, { shadow: true, top: ink.sky }); p.windows('l', 4.1, 2.75, 0.4, 0.4, 1.6, 1, 3); }
    for (let i = 0; i < (s >= 3 ? 5 : 3); i++) { const x = 0.7 + i * 0.5; p.line([[x, 4.6, 0], [x + 0.06, 4.2, 0.8]], ink.bark, 2); p.face([[x, 4.6, 0.05], [x + 0.42, 4.6, 0.05], [x + 0.46, 4.25, 0.72], [x + 0.04, 4.25, 0.72]], 'rgb(160 208 200 / .72)', ink.chalk, 1); } heap(p, 4.2, 4.2, 0.38, 0.36, ink.sand);
  },
  machineshop(p, s) {
    pad(p, '#c3c8b6');
    if (s >= 4) { p.box(0.4, 0.4, 0, 3.8, 1.5, 2.2, ink.tin, { skin: 'metal', shadow: true }); p.windows('r', 4.2, 0.5, 0.4, 1.3, 1.5, 2, 2); p.saw(0.4, 0.4, 2.2, 3.8, 1.5, 5, 0.5, ink.forest); }
    const y = s >= 4 ? 1.9 : 1, w = s === 1 ? 2.8 : 3.8, h = 1.35, d = 1.9;
    p.box(0.5, y, 0, w, d, h, ink.tin, { skin: 'metal', shadow: true }); p.box(0.48, y + d, 0, w, 0.03, 0.3, ink.stone);
    p.windows('l', 1.7, y + d + 0.03, 0.4, w - 1.4, 0.8, s >= 2 ? 4 : 2, 1); p.door('l', 0.7, y + d + 0.03, 0, 0.85, 1, ink.cream, 0.4); p.windows('r', 0.5 + w, y + 0.2, 0.4, d - 0.4, 0.8, 3, 1);
    p.saw(0.5, y, h, w, d, s === 1 ? 3 : 5, 0.6, ink.forest);
    gear(p, 4.35, s >= 4 ? 4.2 : 3.6, 0.42, ink.ochre, s >= 3); if (s >= 2) { p.box(4.5, 0.6, 0, 0.35, 0.35, 1.6, ink.steel, { shadow: true }); p.tube(4.67, 0.78, 1.6, 0.14, 0.4, ink.slate, { open: true }); }
    crates(p, 0.8, 4, s >= 3 ? 4 : 2, ink.steel); if (s >= 3) { p.tube(2.2, 4.3, 0, 0.26, 0.3, ink.steel, { shadow: true, open: true }); p.tube(2.8, 4.3, 0, 0.26, 0.46, ink.steel, { shadow: true, open: true }); }
    if (s >= 5) { p.box(2.6, 0.7, 2.75, 1, 0.8, 0.5, ink.cream); p.badge('l', 3.1, 1.5, 3, 0.2, ink.cream, ink.forest); }
  },
  cableworks(p, s) {
    pad(p, '#cdbfa5');
    if (s >= 4) { p.box(0.4, 0.4, 0, 1, 1, 3.6, ink.cream, { skin: 'panel', shadow: true, rim: ink.copper }); p.windows('l', 0.5, 1.4, 0.8, 0.8, 2.6, 1, 4); p.deck(0.4, 0.4, 3.6, 1, 1, ink.copper); }
    p.barrel(s >= 4 ? 1.4 : 0.5, 0.9, 0, s === 1 ? 2.6 : s >= 4 ? 3.2 : 3.8, 1.6, 1.3, ink.copper, ink.cream); if (s >= 3) p.barrel(0.5, 2.3, 0, 4, 1.4, 1.15, tone(ink.copper, 0.12), ink.cream);
    const fx = s === 1 ? 3.1 : s >= 4 ? 4.6 : 4.3; p.windows('r', fx, 1.2, 0.1, 1, 0.8, 2, 1); if (s >= 3) p.door('r', 4.5, 2.6, 0, 0.8, 0.75, ink.forest, 0.3);
    const drum = (x: number, y: number, r: number, c: string) => { p.shadow(x, y - r * 0.4, 0.4, r, r * 1.6); const f = (xx: number, col: string) => { if (p.lights) return; const pts: P3[] = Array.from({ length: 18 }, (_, i) => [xx, y + Math.cos(i / 9 * Math.PI) * r * 0.7, r + Math.sin(i / 9 * Math.PI) * r]); p.face(pts, col, tone(ink.bark, -0.1), 1.4); }; f(x, tone(ink.wood, -0.2)); for (let k = 0; k < 7; k++) { if (p.lights) break; const pts: P3[] = Array.from({ length: 18 }, (_, i) => [x + 0.05 + k * 0.05, y + Math.cos(i / 9 * Math.PI) * r * 0.48, r + Math.sin(i / 9 * Math.PI) * r * 0.72]); p.face(pts, tone(c, k % 2 ? 0.1 : -0.1)); } f(x + 0.42, ink.wood); const hub: P3[] = Array.from({ length: 10 }, (_, i) => [x + 0.43, y + Math.cos(i / 5 * Math.PI) * r * 0.16, r + Math.sin(i / 5 * Math.PI) * r * 0.22]); p.face(hub, ink.bark); };
    drum(0.7, 4.2, 0.42, ink.copper); drum(1.6, 4.2, 0.42, ink.forest); if (s >= 2) drum(2.6, 4.15, 0.5, ink.copper); if (s >= 3) drum(3.7, 4.2, 0.42, ink.dusk);
  },
  electronics(p, s) {
    pad(p, '#c9d1ba');
    const h = [1, 1.2, 1.7, 2.1, 2.6][s - 1]!, w = s === 1 ? 2.8 : 3.6;
    p.box(0.6, 0.8, 0, w, 2.3, h, ink.chalk, { skin: 'panel', shadow: true }); p.deck(0.6, 0.8, h, w, 2.3, ink.chalk, 0.16);
    const rows = s >= 5 ? 3 : s >= 3 ? 2 : 1; for (let i = 0; i < rows; i++) { const z = 0.35 + i * 0.78; p.windows('l', 0.7, 3.1, z, w - 0.2, 0.55, s === 1 ? 4 : 7, 1, { fill: 0.94, glass: '#5f9a95', frame: '#dfe6da' }); p.windows('r', 0.6 + w, 0.9, z, 2.1, 0.55, 4, 1, { fill: 0.94, glass: '#5f9a95', frame: '#dfe6da' }); }
    for (let i = 0; i < Math.min(s + 1, 5); i++) { const x = 0.9 + (i % 3) * 0.95, y = 1.1 + Math.floor(i / 3) * 0.9; p.box(x, y, h, 0.6, 0.5, 0.3, ink.steel); p.tube(x + 0.3, y + 0.25, h + 0.3, 0.17, 0.05, ink.slate, { open: true }); }
    if (s >= 3) { p.tube(4.35, 2.6, 0, 0.5, h + 0.5, ink.chalk, { shadow: true, top: ink.forest }); p.line([[4.35, 2.6, h + 0.5], [4.35, 2.6, h + 1.6]], ink.tile, 2); for (let z = 0.4; z < h + 0.2; z += 0.5) p.hoop(4.35, 2.6, z, 0.5, '#5f9a95', 5); }
    p.box(1.4, 3.1, 0, 1.1, 0.5, 0.06, ink.stone); p.door('l', 1.6, 3.12, 0, 0.7, 0.7, ink.forest, 0.1); p.box(1.4, 3.1, 0.8, 1.1, 0.5, 0.07, ink.forest);
    for (const [x, y] of [[0.6, 4.3], [1.3, 4.5], [3.2, 4.3], [4.4, 4.2]]) tree(p, x!, y!, 0.75); if (s >= 2) p.box(2, 4.1, 0, 1, 0.5, 0.05, '#8fbcb6'); if (s >= 4) for (let i = 0; i < 4; i++) bush(p, 2.2 + i * 0.5, 3.7, 0.16);
  },
  motorworks(p, s) {
    pad(p, '#c4bda7');
    if (s >= 3) { p.tube(0.9, 0.9, 0, 0.6, s >= 5 ? 3.4 : 2.6, ink.ochre, { shadow: true, bands: ink.chalk }); p.dome(0.9, 0.9, s >= 5 ? 3.4 : 2.6, 0.6, ink.ochre, 0.6); }
    if (s >= 4) { p.box(1.7, 0.4, 0, 2.9, 1.2, 2.4, ink.brick, { skin: 'brick', shadow: true }); p.windows('r', 4.6, 0.5, 0.3, 1, 1.9, 2, 3); p.deck(1.7, 0.4, 2.4, 2.9, 1.2, ink.ochre); p.box(2.2, 0.6, 2.4, 1.4, 0.6, 0.4, ink.steel); }
    const y = s >= 3 ? 1.7 : 1, w = s === 1 ? 3 : 4;
    p.box(0.5, y, 0, w, 1.7, 1.4, ink.brick, { skin: 'brick', shadow: true }); p.windows('l', 0.6, y + 1.7, 0.1, w - 1.1, 1.3, s === 1 ? 3 : 5, 1, { frame: ink.ochre, fill: 0.78 }); p.door('l', 0.5 + w - 1, y + 1.7, 0, 0.8, 1, ink.ochre, 0.4); p.windows('r', 0.5 + w, y + 0.1, 0.1, 1.5, 1.3, 3, 1, { frame: ink.ochre, fill: 0.78 });
    p.barrel(0.5, y, 1.4, w, 1.7, 0.5, ink.slate, ink.brick); p.box(1.2, y + 0.65, 1.86, w - 1.5, 0.45, 0.12, ink.sky);
    const rotor = (x: number, yy: number) => { p.box(x - 0.3, yy - 0.2, 0, 0.6, 0.4, 0.12, ink.slate, { shadow: true }); p.tube(x, yy, 0.12, 0.26, 0.44, ink.copper, { bands: ink.night }); p.tube(x, yy, 0.56, 0.09, 0.22, ink.steel); };
    rotor(0.9, 4.2); rotor(1.8, 4.2); if (s >= 2) rotor(2.7, 4.2); if (s >= 4) { rotor(3.6, 4.2); rotor(4.4, 4.2); }
  },
  assembly(p, s) {
    pad(p, '#c2c5b4');
    if (s >= 3) { p.box(0.3, 0.3, 0, 4.4, 1, 1.6, ink.cream, { shadow: true, rim: ink.tile }); p.windows('r', 4.7, 0.4, 0.3, 0.8, 1.1, 2, 2); p.deck(0.3, 0.3, 1.6, 4.4, 1, ink.cream); if (s >= 5) { p.box(0.5, 0.45, 1.6, 1.2, 0.7, 1.2, ink.forest, { skin: 'panel' }); p.windows('l', 0.55, 1.15, 1.75, 1.1, 0.9, 3, 1); p.badge('r', 1.7, 0.8, 2.3, 0.24, ink.cream, ink.tile); } }
    const n = s >= 4 ? 2 : 1, d = n === 2 ? 1.5 : s === 1 ? 1.8 : 2.3, y0 = s >= 3 ? 1.3 : 0.9;
    for (let i = 0; i < n; i++) { const y = y0 + i * d; p.shadow(0.3, y, 3.4, d, 1.5); p.barrel(0.3, y, 0, 3.4, d, s >= 4 ? 1.35 : 1.6, i ? ink.tin : ink.forest, ink.cream); const m = y + d / 2, r = d * 0.36; const gate: P3[] = [[3.72, m - r, 0], [3.72, m + r, 0], [3.72, m + r, 0.75], [3.72, m + r * 0.6, 1], [3.72, m - r * 0.6, 1], [3.72, m - r, 0.75]]; p.face(gate, '#27332f', ink.tile, 2.4); p.glow(gate, 0.55); for (const o of [-0.16, 0.16]) p.line([[3.4, m + o, 0.02], [4.9, m + o, 0.02]], ink.slate, 1.8); tram(p, 3.5, m, i ? ink.tile : ink.sun); }
    if (s >= 2) { silo(p, 0.6, 4.5, 0.26, 0.8, ink.tile, 0.2); } crates(p, 1.4, 4.35, s >= 3 ? 2 : 1, ink.dusk); bush(p, 4.6, 4.6);
  },
  robotics(p, s) {
    pad(p, '#c6d0bf');
    const globe = (x: number, y: number, r: number, k = 1) => { p.shadow(x - r * 0.7, y - r * 0.7, r * 1.4, r * 1.4, r); p.tube(x, y, 0, r, 0.26, ink.chalk); p.dome(x, y, 0.26, r * 0.96, '#92c4bb', k); p.ribs(x, y, 0.26, r * 0.96, k, 'rgb(241 235 221 / .75)'); p.lamp(x, y, 0.5, r * 5); };
    if (s >= 2) { p.box(0.4, 0.4, 0, 2, 1.4, s >= 4 ? 2.8 : 1.8, ink.chalk, { skin: 'panel', shadow: true, rim: ink.copper }); p.windows('l', 0.5, 1.8, 0.4, 1.8, s >= 4 ? 2.2 : 1.2, 4, s >= 4 ? 3 : 2, { fill: 0.86, glass: '#5f9a95' }); p.windows('r', 2.4, 0.5, 0.4, 1.2, s >= 4 ? 2.2 : 1.2, 3, s >= 4 ? 3 : 2, { fill: 0.86, glass: '#5f9a95' }); p.deck(0.4, 0.4, s >= 4 ? 2.8 : 1.8, 2, 1.4, ink.chalk); }
    if (s >= 5) { p.tube(1.4, 1.1, 2.8, 0.5, 1.2, ink.chalk); p.dome(1.4, 1.1, 4, 0.5, ink.copper, 0.9); p.line([[1.4, 1.1, 4.5], [1.4, 1.1, 5.6]], ink.tile, 2); }
    globe(3.5, 1.4, s >= 3 ? 1.15 : 0.85, 1); if (s >= 3) globe(1.4, 3.1, 0.95); if (s >= 4) globe(3.9, 3.5, 0.8);
    if (s === 1) { p.box(0.8, 1.6, 0, 1.6, 1.2, 0.9, ink.chalk, { skin: 'panel', shadow: true }); p.windows('l', 0.9, 2.8, 0.25, 1.4, 0.5, 3, 1); }
    arm(p, 2.6, 4.1, 1, ink.copper); if (s >= 3) arm(p, 4.6, 4.5, 0.8, ink.sun); bush(p, 0.6, 4.5, 0.2); bush(p, 1, 4.6, 0.16);
  },
  dock(p, s) {
    pad(p, '#c9c2b0');
    p.box(0.4, 0.4, 0, 4.2, 1.5, 1.05, ink.cream, { skin: s >= 3 ? 'panel' : 'wood', shadow: true, rim: ink.forest });
    const bays = s >= 3 ? 4 : s === 2 ? 3 : 2; for (let i = 0; i < bays; i++) { const x = 0.6 + i * (3.9 / bays), w = 3.9 / bays - 0.2; p.door('l', x, 1.9, 0.16, w, 0.74, i % 2 ? ink.tile : ink.forest, i % 2 ? 0.2 : 0.75); }
    p.face([[0.3, 1.9, 1.06], [4.7, 1.9, 1.06], [4.7, 2.45, 0.92], [0.3, 2.45, 0.92]], ink.tile, tone(ink.tile, 0.3), 1.4); for (let x = 0.65; x < 4.6; x += 0.7) p.face([[x, 1.9, 1.062], [x + 0.35, 1.9, 1.062], [x + 0.35, 2.45, 0.922], [x, 2.45, 0.922]], ink.cream); for (const x of [0.4, 2.5, 4.6]) p.lamp(x, 2.4, 0.9, 3.4);
    if (s >= 2) p.saw(0.4, 0.4, 1.05, 4.2, 1.5, 4, 0.42, ink.forest); else p.gable(0.4, 0.4, 1.05, 4.2, 1.5, { color: ink.forest, h: 0.5 }, 'x', ink.cream);
    if (s >= 4) { for (const [x, y, z, c] of [[0.4, 3.2, 0, ink.tile], [0.4, 3.75, 0, ink.dusk], [0.4, 3.2, 0.45, ink.ochre], [1.8, 3.75, 0, ink.tin], [0.4, 3.75, 0.45, ink.forest]] as const) p.box(x, y, z, 1.25, 0.48, 0.43, c, { skin: 'metal', shadow: !z }); }
    for (let x = 0.6; x < 4.8; x += 0.85) p.line([[x, 2.7, 0.01], [x, 3.1, 0.01]], ink.chalk, 1.4);
    if (s >= 5) { for (const x of [0.2, 3.4]) { p.lattice([x, 2.9, 0], [x, 2.9, 2.6], 0.18, ink.sun, 9); p.lattice([x, 4.6, 0], [x, 4.6, 2.6], 0.18, ink.sun, 9); p.lattice([x, 2.7, 2.6], [x, 4.8, 2.6], 0.2, ink.sun, 8); } p.lattice([0, 3.7, 2.8], [3.7, 3.7, 2.8], 0.24, ink.sun, 12); p.box(1.6, 3.45, 2.8, 0.5, 0.5, 0.35, ink.cream); }
  },
  warehouse(p, s) {
    pad(p, '#cbbfa6');
    const c = s >= 2 ? ink.brick : ink.wood, skin = s >= 2 ? 'brick' as const : 'wood' as const;
    if (s >= 4) { p.box(0.5, 0.4, 0, 4, 1.4, s >= 5 ? 3.6 : 2.7, ink.forest, { skin: 'panel', shadow: true, rim: ink.cream }); p.deck(0.5, 0.4, s >= 5 ? 3.6 : 2.7, 4, 1.4, ink.forest); p.badge('r', 4.5, 1.1, s >= 5 ? 2.5 : 1.8, 0.42, ink.cream, ink.tile); if (s >= 5) for (let i = 0; i < 4; i++) p.box(0.8 + i * 0.9, 0.7, 3.6, 0.55, 0.6, 0.26, ink.steel); }
    const n = s === 1 ? 1 : s === 2 ? 2 : 3, w = 4.2 / n, y = s >= 4 ? 1.8 : 0.9, d = s >= 4 ? 1.9 : 2.5, h = s === 1 ? 1.2 : 1.35;
    p.shadow(0.4, y, 4.2, d, h + 0.6);
    for (let i = 0; i < n; i++) { const x = 0.4 + i * w; p.box(x, y, 0, w, d, h, tone(c, i % 2 ? 0.05 : 0), { skin }); p.gable(x, y, h, w, d, { color: s >= 2 ? ink.slate : ink.forest, h: n === 1 ? 1.1 : 0.75, over: 0.08 }, 'y', c); p.door('l', x + w * 0.26, y + d, 0, w * 0.48, h * 0.72, ink.forest, i === (n > 1 ? 1 : 0) ? 0.6 : 0.1); p.windows('l', x + w * 0.34, y + d, h * 0.82, w * 0.32, 0.5, 1, 1, { arch: true }); p.lamp(x + w / 2, y + d + 0.04, h * 0.8, 3.4); }
    p.windows('r', 4.6, y + 0.2, 0.5, d - 0.4, 0.7, 4, 1);
    crates(p, 0.6, 4.1, Math.min(2 + s, 5)); if (s >= 2) crates(p, 3.6, 4.1, 3, ink.ochre);
  },
  housing(p, s) {
    pad(p, '#b9c290');
    const home = (x: number, y: number, c: string, roof: string, h = 0.8) => { p.box(x, y, 0, 1.05, 1.05, h, c, { shadow: true }); p.door('l', x + 0.12, y + 1.05, 0, 0.26, 0.5, roof, 0); p.windows('l', x + 0.42, y + 1.05, 0.12, 0.56, h - 0.16, 1, Math.max(1, Math.round(h / 0.75)), { fill: 0.74, frame: ink.chalk }); p.windows('r', x + 1.05, y + 0.1, 0.12, 0.85, h - 0.16, 2, Math.max(1, Math.round(h / 0.75)), { frame: ink.chalk }); p.gable(x, y, h, 1.05, 1.05, { color: roof, skin: 'tiles', h: 0.6, over: 0.1 }, 'x', c); chimney(p, x + 0.25, y + 0.3, h + 0.3, 0.5, ink.brick, 0.08); };
    const block = (x: number, y: number, w: number, f: number, c: string) => { const h = f * 0.68; p.box(x, y, 0, w, 1.2, h, c, { shadow: true, rim: ink.chalk }); p.windows('l', x + 0.05, y + 1.2, 0, w - 0.1, h, Math.round(w / 0.45), f, { frame: ink.chalk }); p.windows('r', x + w, y + 0.05, 0, 1.1, h, 2, f, { frame: ink.chalk }); for (let i = 1; i < f; i++) p.rail([[x + 0.1, y + 1.28, i * 0.68 + 0.02], [x + w * 0.45, y + 1.28, i * 0.68 + 0.02]], ink.chalk, 0.18); p.deck(x, y, h, w, 1.2, c); p.box(x + 0.3, y + 0.3, h, 0.6, 0.4, 0.3, ink.tile); };
    if (s >= 4) block(0.5, 0.4, 3.8, s >= 5 ? 5 : 3, ink.cream); else if (s >= 2) { home(0.6, 0.6, ink.cream, ink.tile); home(2.1, 0.6, '#d8c39a', ink.forest); if (s >= 3) home(3.6, 0.6, '#d9b59a', ink.slate, 1.3); }
    if (s >= 5) block(0.5, 2.2, 1.9, 3, '#d9b59a'); else home(0.8, 2.3, s >= 3 ? '#cfd3bd' : ink.cream, s >= 3 ? ink.slate : ink.tile, s >= 3 ? 1.3 : 0.8);
    if (s >= 3) home(2.4, 2.3, ink.cream, ink.tile, 1.3); if (s >= 4) home(3.7, 2.3, '#d8c39a', ink.forest, 1.3);
    p.line([[0.3, 4.6, 0.02], [4.7, 4.6, 0.02]], '#e3d6b6', 5); p.rail([[0.4, 4.1, 0], [2, 4.1, 0]], ink.chalk, 0.2); tree(p, 4.3, 4, 1.1); tree(p, 2.7, 4.1, 0.8, '#8a9a5a'); if (s === 1) { tree(p, 3.2, 1.4, 1.2); tree(p, 4.2, 2.2, 1); tree(p, 1, 1, 1.1); }
    for (let i = 0; i < 6; i++) bush(p, 0.5 + i * 0.28, 3.8, 0.1, i % 2 ? '#d98c6a' : '#8a9a5a');
  },
  lab(p, s) {
    pad(p, '#c2c79f');
    const w = s === 1 ? 2.2 : 3.2, h = s >= 4 ? 2 : s >= 2 ? 1.4 : 1;
    p.box(0.6, 0.9, 0, w, 1.8, h, ink.cream, { shadow: true, rim: ink.forest }); const f = s >= 4 ? 2 : 1; p.windows('l', 0.75, 2.7, 0.1, w - 0.3, h - 0.1, s === 1 ? 2 : 4, f, { arch: true, frame: ink.forest }); p.windows('r', 0.6 + w, 1, 0.1, 1.6, h - 0.1, 3, f, { arch: true, frame: ink.forest });
    if (s >= 2) { p.deck(0.6, 0.9, h, w, 1.8, ink.cream); p.saw(0.8, 1.1, h, w - 0.9, 1.3, 3, 0.45, ink.patina); } else p.gable(0.6, 0.9, h, w, 1.8, { color: ink.patina, h: 0.6 }, 'x', ink.cream);
    const tx = 0.6 + w, ty = 2.2, th = [1.5, 1.9, 2.4, 2.9, 3.4][s - 1]!; p.tube(tx, ty, 0, 0.62, th, ink.cream, { shadow: true }); p.hoop(tx, ty, th - 0.06, 0.62, ink.forest, 4); for (let z = 0.5; z < th - 0.4; z += 0.7) p.windows('l', tx - 0.1, ty + 0.66, z, 0.3, 0.5, 1, 1, { arch: true, frame: ink.forest });
    p.dome(tx, ty, th, 0.6, ink.patina, 1.05); if (s >= 2 && !p.lights) { p.line([[tx + 0.08, ty + 0.35, th + 0.22], [tx + 0.04, ty, th + 0.72]], ink.night, 6); p.line([[tx + 0.2, ty + 0.4, th + 0.4], [tx + 0.75, ty + 0.75, th + 0.95]], ink.steel, 6); }
    if (s >= 3) { p.lattice([1, 1.2, h], [1, 1.2, h + 1.5], 0.12, ink.tile, 7); p.dome(1, 1.2, h + 1.5, 0.16, ink.chalk); } if (s >= 5) { p.box(0.5, 3.1, 0, 1.7, 1, 0.9, '#a9cdc4', { skin: 'panel', shadow: true }); p.windows('l', 0.5, 4.1, 0, 1.7, 0.9, 4, 2, { fill: 0.9, glass: '#b5d8cf', frame: ink.chalk }); p.gable(0.5, 3.1, 0.9, 1.7, 1, { color: '#bfe0d6', h: 0.4, over: 0.03 }, 'x', '#a9cdc4'); }
    if (s < 5) p.line([[1.4, 2.8, 0.01], [1.4, 4.8, 0.01]], '#e3d6b6', 8); if (s < 5) tree(p, 0.7, 4, 1.1); tree(p, 2.5, 4.2, 0.9, '#8a9a5a'); tree(p, 4.4, 4.2, 1.2); for (let i = 0; i < 4; i++) bush(p, 2 + i * 0.3, 3.3, 0.11, i % 2 ? '#d98c6a' : ink.leaf);
  },
  power(p, s) {
    pad(p, '#b4bd8c');
    const mast = (x: number, y: number, h: number) => { p.tube(x, y, 0, 0.22, 0.1, ink.concrete); p.tube(x, y, 0.1, 0.11, h, ink.chalk, { r2: 0.055, shadow: true }); p.box(x - 0.13, y - 0.16, h, 0.24, 0.36, 0.17, ink.chalk); };
    mast(1.1, 1.1, 3.4); if (s >= 2) mast(3.8, 0.9, 3); if (s >= 5) mast(2.5, 0.6, 4.1);
    const sun = (x: number, y: number, w: number) => { p.shadow(x, y, w, 0.5, 0.4); p.line([[x + 0.1, y + 0.2, 0], [x + 0.1, y + 0.2, 0.3]], ink.slate, 2); p.line([[x + w - 0.1, y + 0.2, 0], [x + w - 0.1, y + 0.2, 0.3]], ink.slate, 2); p.face([[x, y + 0.6, 0.1], [x + w, y + 0.6, 0.1], [x + w, y, 0.5], [x, y, 0.5]], '#35566a', ink.chalk, 1.4); for (let u = 0.3; u < w; u += 0.3) p.line([[x + u, y + 0.6, 0.1], [x + u, y, 0.5]], '#86aab4', 0.7); p.line([[x, y + 0.3, 0.3], [x + w, y + 0.3, 0.3]], '#86aab4', 0.7); };
    if (s >= 3) { sun(0.4, 2, 1.9); sun(0.4, 2.75, 1.9); sun(0.4, 3.5, 1.9); }
    p.box(2.9, 2.2, 0, 1.5, 1.1, 0.95, ink.brick, { skin: 'brick', shadow: true, rim: ink.cream }); p.windows('l', 3, 3.3, 0.2, 0.8, 0.6, 2, 1, { arch: true }); p.door('l', 3.85, 3.3, 0, 0.45, 0.65, ink.ochre, 0); p.deck(2.9, 2.2, 0.95, 1.5, 1.1, ink.brick);
    for (let i = 0; i < 3; i++) { p.tube(3.15 + i * 0.5, 2.7, 0.95, 0.07, 0.42, ink.copper, { bands: ink.chalk }); } p.line([[3.15, 2.7, 1.4], [3.65, 2.7, 1.36], [4.15, 2.7, 1.4]], ink.night, 1.2);
    if (s >= 4) { for (const [x, y] of [[2.9, 4.2], [4.1, 4.2]]) { for (const a of [-0.28, 0.28]) p.line([[x! + a, y! + 0.2, 0], [x! + a, y! + 0.2, 0.4]], ink.slate, 2.2); p.tube(x!, y!, 0.12, 0.44, 0.3, ink.chalk, { shadow: true }); p.dome(x!, y!, 0.42, 0.44, ink.chalk, 1); } } else { bush(p, 3.3, 4.2); bush(p, 3.8, 4.4, 0.16); }
    if (s < 3) { tree(p, 0.8, 3.6, 1); tree(p, 1.8, 4.1, 0.8, '#8a9a5a'); }
  },
};

function clock(p: Pen, x: number, y: number, z: number): void { if (p.lights) { p.lamp(x, y, z, 4); return; } if (p.solid) { p.badge('l', x, y, z, 0.2, ink.chalk, ink.forest); p.badge('l', x, y, z, 0.17, ink.chalk, ink.chalk); p.line([[x, y + 0.02, z], [x, y + 0.02, z + 0.12]], ink.forest, 1.6); p.line([[x, y + 0.02, z], [x + 0.08, y + 0.02, z - 0.03]], ink.forest, 1.6); return; } const { g } = p, a = (x - y) * 32, b = (x + y) * 16 - z * 36; g.save(); g.transform(0.89, 0.445, 0, 1, a, b); g.beginPath(); g.arc(0, 0, 9, 0, 7); g.fillStyle = ink.chalk; g.fill(); g.strokeStyle = ink.forest; g.lineWidth = 1.8; g.stroke(); g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 0); g.lineTo(4, 2); g.stroke(); g.restore(); }
function gear(p: Pen, x: number, y: number, r: number, c: string, big: boolean): void {
  if (p.lights) return;
  const R = big ? r * 1.35 : r; p.shadow(x - 0.1, y - R * 0.6, 0.2, R * 1.2, R * 1.4);
  const disc = (xx: number, k: number, col: string, teeth = 0): void => { const n = teeth ? teeth * 4 : 20; p.face(Array.from({ length: n }, (_, i): P3 => { const a = (i / n) * Math.PI * 2, q = R * k * (teeth && i % 4 < 2 ? 1 : teeth ? 0.82 : 1); return [xx, y + Math.cos(a) * q * 0.8, R + Math.sin(a) * q]; }), col); };
  disc(x - 0.08, 1, tone(c, -0.34), 10); disc(x, 1, c, 10); disc(x + 0.01, 0.5, tone(c, -0.24)); disc(x + 0.02, 0.24, ink.night);
}
function digger(p: Pen, x: number, y: number, c: string): void { p.box(x, y, 0, 0.7, 0.2, 0.14, ink.night, { shadow: true }); p.box(x, y + 0.4, 0, 0.7, 0.2, 0.14, ink.night); p.box(x + 0.04, y + 0.04, 0.16, 0.6, 0.5, 0.2, c); p.box(x + 0.3, y + 0.08, 0.36, 0.3, 0.36, 0.28, tone(c, 0.2)); p.windows('l', x + 0.3, y + 0.44, 0.36, 0.3, 0.3, 1, 1); p.line([[x + 0.1, y + 0.3, 0.4], [x - 0.35, y + 0.1, 0.95], [x - 0.75, y - 0.05, 0.4]], tone(c, -0.12), 5); p.line([[x - 0.75, y - 0.05, 0.42], [x - 0.62, y, 0.18]], ink.slate, 7); }
function arm(p: Pen, x: number, y: number, k: number, c: string): void { p.tube(x, y, 0, 0.2 * k, 0.16, ink.slate, { shadow: true }); p.line([[x, y, 0.16], [x - 0.3 * k, y + 0.1, 0.8 * k]], tone(c, -0.1), 7 * k); p.line([[x - 0.3 * k, y + 0.1, 0.8 * k], [x + 0.5 * k, y + 0.1, 1 * k]], c, 6 * k); p.line([[x + 0.5 * k, y + 0.1, 1 * k], [x + 0.56 * k, y + 0.12, 0.62 * k]], ink.slate, 3.4 * k); for (const [a, b] of [[x - 0.3 * k, 0.8 * k], [x + 0.5 * k, 1 * k]]) p.lamp(a!, y + 0.1, b!, 4 * k); }
export function tram(p: Pen, x: number, y: number, c: string): void { p.box(x, y - 0.24, 0.1, 1.15, 0.48, 0.2, c, { shadow: true }); p.box(x, y - 0.24, 0.3, 1.15, 0.48, 0.28, ink.cream); p.windows('l', x + 0.04, y + 0.24, 0.3, 1.07, 0.28, 5, 1, { fill: 0.84, glass: ink.dusk }); p.windows('r', x + 1.15, y - 0.2, 0.28, 0.4, 0.3, 1, 1, { fill: 0.84, glass: ink.dusk }); p.box(x + 0.04, y - 0.2, 0.58, 1.07, 0.4, 0.06, c); p.line([[x + 0.6, y, 0.64], [x + 0.45, y, 0.86], [x + 0.72, y, 0.98]], ink.night, 1.4); }

export const drawBuilding = (g: Sheet, id: BuildingId, stage: number, lights = false): void => drawings[id](penOf(g, lights), Math.max(1, Math.min(5, stage)));

/** Where each building smokes, turns and glows, per stage. */
export function extrasOf(id: BuildingId, s: number): Extras {
  switch (id) {
    case 'sawmill': return { top: [2, 2.3, 2.6, 3, 4][s - 1]!, smoke: s >= 5 ? [[3.7, 0.7, 3.5, 0.8]] : [], wheel: s === 1 ? [[2.4, 1.85, 0.42, 0.34]] : [], hook: s >= 4 ? [[[0.6, 3.5, 2], [4.2, 3.5, 2], 1.2]] : [] };
    case 'kiln': return { top: [2.4, 3, 4, 4.5, 4.5][s - 1]!, smoke: s === 1 ? [[2.5, 1.9, 1.9, 0.7]] : s === 2 ? [[0.8, 0.8, 2.5, 0.9]] : s === 3 ? [[0.8, 0.8, 3.7, 1]] : s === 4 ? [[0.8, 0.8, 3.7, 1], [1.8, 0.75, 4.2, 1]] : [[0.9, 1.9, 3.7, 1], [1.7, 1.95, 4.2, 1]] };
    case 'joinery': return { top: [2.4, 2.4, 2.6, 3.2, 4.2][s - 1]!, smoke: s <= 2 ? [[1.1, 1.5, 2.2, 0.5]] : [] };
    case 'mine': return { top: [2.2, 2.8, 3.6, 3.6, 4][s - 1]!, wheel: s === 1 ? [] : s >= 5 ? [[3.55, 2.35, 3.2, 0.4], [0.95, 2.75, 3.6, 0.42]] : [[3.55, 2.35, s >= 3 ? 3.2 : 2.3, 0.38]] };
    case 'foundry': return { top: [3, 3.2, 4.3, 4.3, 4.8][s - 1]!, smoke: s === 1 ? [[3.7, 1.5, 2.4, 0.9]] : [...(s >= 2 ? [[s >= 4 ? 3.7 : 3.9, 1, s >= 4 ? 3.3 : 2.5, 0.7] as [number, number, number, number]] : []), ...(s >= 3 ? [[0.7, 0.6, 3.9, 1.1] as [number, number, number, number]] : []), ...(s >= 5 ? [[1.6, 0.6, 4.5, 1.1], [2.5, 0.6, 4, 1.1]] as [number, number, number, number][] : [])], hot: s >= 2 ? [[s >= 4 ? 4 : 4.2, 1.5, 0.2, 0.5]] : [] };
    case 'quarry': return { top: [1.2, 2.2, 2.2, 2.6, 2.6][s - 1]! };
    case 'glassworks': return { top: s >= 3 ? 4.2 : 3.2, smoke: [[1.6, 1.5, s >= 3 ? 3.8 : 2.9, 0.8], ...(s >= 4 ? [[3.7, 1.1, 3.2, 0.7] as [number, number, number, number]] : [])], hot: [[2.1, 2.35, 0.2, 0.45]] };
    case 'machineshop': return { top: [2.3, 2.5, 2.5, 3.1, 3.6][s - 1]!, smoke: s >= 2 ? [[4.67, 0.78, 2.1, 0.5]] : [] };
    case 'cableworks': return { top: [1.9, 1.9, 1.9, 4, 4][s - 1]! };
    case 'electronics': return { top: [1.7, 1.9, 3.4, 3.8, 4.3][s - 1]!, blink: s >= 3 ? [[4.35, 2.6, [1, 1.2, 1.7, 2.1, 2.6][s - 1]! + 1.65]] : [], smoke: [] };
    case 'motorworks': return { top: [2.4, 2.4, 3.4, 3.4, 4.2][s - 1]! };
    case 'assembly': return { top: [2, 2, 2.2, 2.2, 3.2][s - 1]! };
    case 'robotics': return { top: [1.8, 2.4, 2.4, 3.3, 5.8][s - 1]!, blink: s >= 5 ? [[1.4, 1.1, 5.7]] : [] };
    case 'dock': return { top: [1.8, 1.8, 1.8, 1.8, 3.4][s - 1]!, hook: s >= 5 ? [[[0.4, 3.7, 2.7], [3.2, 3.7, 2.7], 1.5]] : [] };
    case 'warehouse': return { top: [2.6, 2.4, 2.4, 3.2, 4.2][s - 1]! };
    case 'housing': return { top: [1.9, 1.9, 2.3, 2.6, 3.9][s - 1]!, smoke: s <= 3 ? [[1.05, 2.6, s >= 3 ? 2.2 : 1.7, 0.35]] : [] };
    case 'lab': return { top: [2.6, 3, 3.6, 4.1, 4.6][s - 1]!, blink: s >= 3 ? [[1, 1.2, (s >= 4 ? 2 : 1.4) + 1.7]] : [] };
    case 'power': return { top: s >= 5 ? 4.6 : 4, spin: [[1.1, 1.32, 3.5, 1.25], ...(s >= 2 ? [[3.8, 1.12, 3.1, 1.1] as [number, number, number, number]] : []), ...(s >= 5 ? [[2.5, 0.82, 4.2, 1.4] as [number, number, number, number]] : [])] };
  }
}
