// The yellow truck: how it drives, what it bumps into and the way to each place.
// No screen here, so that everything can be tested.
import { shore } from '../art/scenery';
import { land, townPlots, type Spot } from '../view/world';
import type { Block } from './mold';

const STREETS = [45.6, 53.1, 60.4], CROSS = [5.4, 14.4, 23.4], R = 0.36;
export const HOME = { x: 22.9, y: 29.8, yaw: 0.35 } as const;

/** Moves a circle out of whatever it overlaps. */
export function pushOut(x: number, y: number, r: number, blocks: readonly Block[], floor = 0.3): Spot {
  for (let pass = 0; pass < 2; pass++) for (const b of blocks) {
    if (x < b.x0 - r || x > b.x1 + r || y < b.y0 - r || y > b.y1 + r || b.z <= floor) continue;
    const px = Math.max(b.x0, Math.min(b.x1, x)), py = Math.max(b.y0, Math.min(b.y1, y)), dx = x - px, dy = y - py, d = Math.hypot(dx, dy); if (d > r) continue;
    if (d > 1e-5) { x = px + (dx / d) * r; y = py + (dy / d) * r; } else { const o = [x - b.x0, b.x1 - x, y - b.y0, b.y1 - y], i = o.indexOf(Math.min(...o)); if (i === 0) x = b.x0 - r; else if (i === 1) x = b.x1 + r; else if (i === 2) y = b.y0 - r; else y = b.y1 + r; }
  }
  return [x, y];
}
export function paved(x: number, y: number): boolean {
  if (Math.abs(y - land.road) < 1.5) return true; if (Math.abs(x - 18.5) < 2.6 && y > 28.4 && y < 31) return true;
  if (x < 37 && x > 0.8) return [15, 22].some((c) => Math.abs(y - c) < 0.85) || (y > 8 && y < 30.5 && [15, 22].some((c) => Math.abs(x - c) < 0.85));
  return y > 0.4 && y < land.road && (STREETS.some((c) => Math.abs(x - c) < 0.7) || (x > 45 && x < 61 && CROSS.some((c) => Math.abs(y - c) < 0.55)));
}

export interface Pedals { gas: number; turn: number; brake: boolean }
export class Rig {
  x: number = HOME.x; y: number = HOME.y; yaw: number = HOME.yaw; vx = 0; vy = 0; steer = 0; spin = 0;
  get speed(): number { return this.vx * Math.cos(this.yaw) + this.vy * Math.sin(this.yaw); }
  /** How much it slides sideways: dust and squeal. */
  get slide(): number { return Math.abs(this.vy * Math.cos(this.yaw) - this.vx * Math.sin(this.yaw)); }
  park(x: number, y: number, yaw: number): void { this.x = x; this.y = y; this.yaw = yaw; this.vx = this.vy = this.steer = 0; }
  /** Returns the force of the bump, if there was one. */
  step(dt: number, p: Pedals, blocks: readonly Block[], others: readonly { x: number; y: number }[] = []): number {
    const road = paved(this.x, this.y), top = road ? 5.4 : 3, c = Math.cos(this.yaw), q = Math.sin(this.yaw); let v = this.speed, side = this.vy * c - this.vx * q;
    const gas = Math.max(-1, Math.min(1, p.gas)); if (gas > 0) v += (v < 0 ? 8 : 3.6 * Math.max(0, 1 - v / top)) * gas * dt; else if (gas < 0) v += (v > 0.1 ? 7.5 : 2.6 * Math.max(0, 1 + v / 1.8)) * gas * dt; else v -= Math.sign(v) * Math.min(Math.abs(v), 1.1 * dt);
    if (v > top) v -= (v - top) * Math.min(1, dt * 2.5); if (p.brake) v -= Math.sign(v) * Math.min(Math.abs(v), 2.4 * dt);
    this.steer += (Math.max(-1, Math.min(1, p.turn)) - this.steer) * Math.min(1, dt * 7);
    const bite = Math.min(1, Math.abs(v) / 0.8) * (1 - Math.min(0.42, Math.abs(v) * 0.075)), turn = this.steer * 2.9 * bite * Math.sign(v) * (p.brake ? 1.45 : 1) * dt;
    side *= Math.exp(-dt * (p.brake ? 1.7 : road ? 7.5 : 4.5));
    this.vx = c * v - q * side; this.vy = q * v + c * side; this.yaw += turn; this.spin += v * dt * 9; this.x += this.vx * dt; this.y += this.vy * dt;
    // Two circles, one at each end: a bump on the nose also turns it.
    const C = Math.cos(this.yaw), Q = Math.sin(this.yaw); let hx = 0, hy = 0, twist = 0;
    for (const e of [0.45, -0.45]) {
      const ox = this.x + C * e, oy = this.y + Q * e; let [nx, ny] = pushOut(ox, oy, R, blocks);
      for (const o of others) { const dx = nx - o.x, dy = ny - o.y, d = Math.hypot(dx, dy); if (d < 0.85 && d > 1e-4) { nx = o.x + (dx / d) * 0.85; ny = o.y + (dy / d) * 0.85; } }
      [nx, ny] = keepIn(nx, ny, this.x); const dx = nx - ox, dy = ny - oy; hx += dx; hy += dy; twist += (dy * C - dx * Q) * Math.sign(e);
    }
    const l = Math.hypot(hx, hy); if (l < 1e-5) return 0;
    this.x += hx; this.y += hy; this.yaw += twist * 0.7; const ux = hx / l, uy = hy / l, into = -(this.vx * ux + this.vy * uy); if (into <= 0) return 0;
    this.vx += ux * into * 1.25; this.vy += uy * into * 1.25; return into;
  }
}
/** The edges of the park and the river, which is only crossed by the bridge. */
function keepIn(x: number, y: number, from: number): Spot {
  const a = shore(0, y) - 0.75, b = shore(1, y) + 0.75;
  if (x > a && x < b) { if (Math.abs(y - land.road) < 1.75) y = Math.max(land.road - 1, Math.min(land.road + 1, y)); else x = from <= (a + b) / 2 ? a : b; }
  return [Math.max(land.x0 + 0.9, Math.min(land.x1 - 0.9, x)), Math.max(land.y0 + 0.9, Math.min(land.y1 - 0.9, y))];
}

export const doorOf = (place: number): Spot => { const p = townPlots[place % townPlots.length]!; return [p[0] + 1.5, p[1] + 1.6]; };
/** The way by road from any point to a plot of the town. */
export function route(x: number, y: number, place: number): Spot[] {
  const [dx, dy] = doorOf(place), sx = STREETS.reduce((a, b) => (Math.abs(b - dx) < Math.abs(a - dx) ? b : a)), lane = land.road + 0.5, out: Spot[] = [[x, y]];
  if (x < 44.5) { if (Math.abs(y - land.road) > 1.4) out.push([x + Math.min(3, Math.abs(y - lane)), lane]); out.push([sx, lane]); }
  else if (Math.abs(x - sx) > 1) { const back = y > 27 ? lane : CROSS.reduce((a, b) => (Math.abs(b - y) < Math.abs(a - y) ? b : a)); out.push([x, back], [sx, back]); }
  else if (y > dy + 2) out.push([sx, y - 0.5]);
  out.push([sx, dy], [dx, dy]); return out;
}
export const pathLength = (p: readonly Spot[]): number => p.reduce((n, a, i) => (i ? n + Math.hypot(a[0] - p[i - 1]![0], a[1] - p[i - 1]![1]) : 0), 0);
/** Seconds for an unhurried driver who doesn't get lost. */
export const parOf = (x: number, y: number, place: number): number => Math.round(6 + pathLength(route(x, y, place)) / 3.3);
export const arrived = (x: number, y: number, place: number): boolean => { const p = townPlots[place % townPlots.length]!, ox = Math.max(p[0] - x, 0, x - p[0] - 3), oy = Math.max(p[1] - y, 0, y - p[1] - 3.2); return Math.hypot(ox, oy) < 0.95; };
