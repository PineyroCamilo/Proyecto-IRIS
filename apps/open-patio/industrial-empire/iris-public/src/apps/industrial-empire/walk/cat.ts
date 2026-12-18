// The factory cat. It goes about its business along the lanes; if someone pets
// it, it shows the way to the nearest plan and waits when it gets too far ahead.
import type { Spot } from '../view/world';

const N: Spot[] = [[15, 30.1], [22, 30.1], [3, 30.1], [34, 30.1], [15, 22], [22, 22], [3, 22], [34, 22], [15, 15], [22, 15], [3, 15], [34, 15], [15, 8.4], [22, 8.4], [3, 8.4], [28, 8.4], [45.6, 30.6], [53.1, 30.6], [60.2, 30.6], [45.6, 14.4], [53.1, 14.4], [60.2, 14.4], [45.6, 1.2], [53.1, 1.2], [60.2, 1.2], [3, 33], [26, 33]];
const E: [number, number][] = [[0, 1], [0, 2], [1, 3], [0, 4], [1, 5], [4, 5], [4, 6], [5, 7], [4, 8], [5, 9], [8, 9], [8, 10], [9, 11], [8, 12], [9, 13], [12, 13], [12, 14], [13, 15], [3, 16], [16, 17], [17, 18], [16, 19], [17, 20], [18, 21], [19, 20], [20, 21], [19, 22], [20, 23], [21, 24], [2, 25], [0, 25], [1, 26], [3, 26]];
const near = (x: number, y: number): number => N.reduce((b, p, i) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(N[b]![0] - x, N[b]![1] - y) ? i : b), 0);
function trail(a: number, b: number): Spot[] {
  const from = new Map<number, number>([[a, a]]), line = [a]; for (const n of line) { if (n === b) break; for (const [p, q] of E) { const o = p === n ? q : q === n ? p : -1; if (o >= 0 && !from.has(o)) { from.set(o, n); line.push(o); } } }
  const out: Spot[] = []; for (let n = b; from.has(n); n = from.get(n)!) { out.unshift(N[n]!); if (n === a) break; } return out;
}
export class Cat {
  x = 15.5; y = 28.1; yaw = 2; step = 0; mode: 'sit' | 'walk' | 'lead' = 'sit'; private left = 14; private path: Spot[] = []; private k = 3;
  goal: Spot | null = null;
  lead(to: Spot | null): void { this.goal = to; if (!to) { this.mode = 'sit'; this.left = 6; return; } this.mode = 'lead'; this.path = [...trail(near(this.x, this.y), near(to[0], to[1])), to]; }
  /** Walks on; `px, py` is where the person is. */
  move(dt: number, px: number, py: number): void {
    const far = Math.hypot(px - this.x, py - this.y);
    if (this.mode === 'sit') { if (far < 4) this.yaw += Math.atan2(Math.sin(Math.atan2(py - this.y, px - this.x) - this.yaw), Math.cos(Math.atan2(py - this.y, px - this.x) - this.yaw)) * Math.min(1, dt * 2); this.left -= dt; if (this.left > 0 || far < 1.6) return; this.k = (this.k * 7 + 5) % 16; this.path = trail(near(this.x, this.y), this.k); this.mode = 'walk'; return; }
    const to = this.path[0]; if (!to) { this.left = this.mode === 'lead' ? 20 : 9; this.mode = 'sit'; return; }
    if (this.mode === 'lead' && far > 4.5) { this.step = 0; return; }
    const dx = to[0] - this.x, dy = to[1] - this.y, d = Math.hypot(dx, dy), v = this.mode === 'lead' ? (far < 2.2 ? 2.4 : 1.5) : 0.7; if (d < 0.12) { this.path.shift(); return; }
    const want = Math.atan2(dy, dx); this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * Math.min(1, dt * 9); const m = Math.min(d, v * dt); this.x += (dx / d) * m; this.y += (dy / d) * m; this.step += m * 11;
  }
  get still(): boolean { return this.mode === 'sit' || this.step === 0; }
}
