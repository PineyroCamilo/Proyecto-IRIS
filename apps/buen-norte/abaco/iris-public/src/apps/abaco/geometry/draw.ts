import { toScreen, type Palette } from '../graph/ui/draw';
import type { Window } from '../graph/analyse';
import { area, type Figure, type Obj, type Placed, type Shape } from './model';

export interface Look { names: boolean; chosen: ReadonlySet<number>; picked: ReadonlySet<number>; ghost: number | null; value: (o: Obj, s: Shape) => string; font: string; free: (o: Obj) => boolean }
const order = { polygon: 0, angle: 1, circle: 2, line: 3, distance: 4, point: 5 } as const;

/** Everything on the board, from areas at the back to points at the front. */
export function paintFigure(c: CanvasRenderingContext2D, w: Window, f: Figure, at: Placed, p: Palette, look: Look): void {
  const S = (q: { x: number; y: number }) => toScreen(w, q.x, q.y), k = w.width / (w.x.to - w.x.from), middle = S({ x: 0, y: 0 });
  c.lineCap = c.lineJoin = 'round';
  const write = (t: string, x: number, y: number, italic: boolean, color = p.ink) => { c.font = `${italic ? 'italic ' : ''}${italic ? 19 : 16}px ${italic ? 'Georgia, serif' : look.font}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 5; c.strokeStyle = p.paper; c.strokeText(t, x, y); c.fillStyle = color; c.fillText(t, x, y); };
  const list = f.filter((o) => !o.off && at.get(o.id)).sort((a, b) => order[at.get(a.id)!.t] - order[at.get(b.id)!.t] || (at.get(b.id)!.t === 'polygon' ? area((at.get(b.id) as Shape & { t: 'polygon' }).p) : 0) - (at.get(a.id)!.t === 'polygon' ? area((at.get(a.id) as Shape & { t: 'polygon' }).p) : 0) || a.id - b.id);
  for (const o of list) {
    const s = at.get(o.id)!, color = p.curves[o.color % p.curves.length]!, strong = look.chosen.has(o.id) || look.picked.has(o.id), ghost = look.ghost === o.id;
    const line = () => { if (strong) { c.globalAlpha = 0.28; c.lineWidth = 10; c.strokeStyle = color; c.stroke(); } c.globalAlpha = ghost ? 0.55 : 1; c.lineWidth = strong ? 3.2 : 2.3; c.strokeStyle = color; c.stroke(); c.globalAlpha = 1; };
    let spot: [number, number] | null = null;
    if (s.t === 'line') {
      // Long enough to leave the board on both sides, whatever the scale.
      const [ax, ay] = S(s.a), far = (Math.hypot(ax - middle[0], ay - middle[1]) + w.width + w.height) * 2 + Math.abs(middle[0]) + Math.abs(middle[1]), from = Math.max(s.from * k, -far), to = Math.min(s.to * k, far), e = (t: number): [number, number] => [ax + s.d.x * t, ay - s.d.y * t];
      const [a, b] = [e(from), e(to)];
      c.beginPath(); c.moveTo(...a); c.lineTo(...b); line();
      spot = tag(a, b, w);
    } else if (s.t === 'circle') {
      const [x, y] = S(s.c), r = s.r * k;
      if (r > 1e6) continue;
      c.beginPath(); c.arc(x, y, r, 0, 7); line();
      for (const t of [0.8, 2.3, -0.8, -2.3]) { const q: [number, number] = [x + (r + 15) * Math.cos(t), y - (r + 15) * Math.sin(t)]; if (q[0] > 14 && q[0] < w.width - 14 && q[1] > 14 && q[1] < w.height - 14) { spot = q; break; } }
    } else if (s.t === 'polygon') {
      if (s.p.length < 2) continue;
      c.beginPath(); s.p.forEach((q, i) => { const [x, y] = S(q); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath();
      c.globalAlpha = ghost ? 0.1 : strong ? 0.3 : 0.19; c.fillStyle = color; c.fill('evenodd'); c.globalAlpha = 1; line();
    } else if (s.t === 'angle') {
      const [x, y] = S(s.o), right = Math.abs(Math.abs(s.sweep) - Math.PI / 2) < 1e-9, r = right ? 17 : 27, a = -s.start, b = -(s.start + s.sweep);
      c.beginPath();
      if (right) { const u = [Math.cos(a) * r, Math.sin(a) * r], v = [Math.cos(b) * r, Math.sin(b) * r]; c.moveTo(x, y); c.lineTo(x + u[0]!, y + u[1]!); c.lineTo(x + u[0]! + v[0]!, y + u[1]! + v[1]!); c.lineTo(x + v[0]!, y + v[1]!); } else { c.moveTo(x, y); c.arc(x, y, r, a, b, s.sweep > 0); }
      c.closePath(); c.globalAlpha = 0.3; c.fillStyle = color; c.fill(); c.globalAlpha = 1; line();
      const m = -(s.start + s.sweep / 2);
      write(look.value(o, s), x + Math.cos(m) * (r + 27), y + Math.sin(m) * (r + 20), false, color);
    } else if (s.t === 'distance') {
      const [a, b] = [S(s.a), S(s.b)], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, side = [(b[1] - a[1]) / n, -(b[0] - a[0]) / n] as const, up = side[1] > 0 ? -1 : 1, off = 17 * up;
      c.setLineDash([2, 7]); c.beginPath(); c.moveTo(...a); c.lineTo(...b); line(); c.setLineDash([]);
      write(look.value(o, s), (a[0] + b[0]) / 2 + side[0] * off, (a[1] + b[1]) / 2 + side[1] * off, false, color);
    } else {
      const [x, y] = S(s), r = look.free(o) ? 6.500 : 5;
      if (strong) { c.globalAlpha = 0.32; c.beginPath(); c.arc(x, y, 15, 0, 7); c.fillStyle = color; c.fill(); }
      // Full for what can be dragged, hollow for what is worked out.
      c.globalAlpha = ghost ? 0.6 : 1; c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = look.free(o) ? color : p.paper; c.fill(); c.lineWidth = 2.300; c.strokeStyle = color; c.stroke(); c.globalAlpha = 1;
      spot = [x + 14, y - 15];
    }
    if (look.names && spot && !ghost) write(o.name, ...spot, true, s.t === 'point' ? p.ink : color);
  }
}
/** A place for the name: near the middle of the part in view, to one side. */
function tag(a: [number, number], b: [number, number], w: Window): [number, number] | null {
  let lo = 0, hi = 1;
  for (const i of [0, 1] as const) {
    const size = i ? w.height : w.width, d = b[i] - a[i];
    if (Math.abs(d) < 1e-9) { if (a[i] < 0 || a[i] > size) return null; continue; }
    const [u, v] = [(18 - a[i]) / d, (size - 18 - a[i]) / d];
    lo = Math.max(lo, Math.min(u, v)); hi = Math.min(hi, Math.max(u, v));
  }
  if (lo >= hi) return null;
  const t = lo + (hi - lo) * 0.62, n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, up = b[0] - a[0] >= 0 ? 1 : -1;
  return [a[0] + (b[0] - a[0]) * t + ((b[1] - a[1]) / n) * 14 * up, a[1] + (b[1] - a[1]) * t - ((b[0] - a[0]) / n) * 14 * up];
}
