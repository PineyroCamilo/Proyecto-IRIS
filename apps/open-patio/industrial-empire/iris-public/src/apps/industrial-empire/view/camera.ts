// Moving around the factory: drag, pinch, wheel and keys.
import { iso, type Pt } from '../art/pen';
import { land } from './world';

export interface Inset { top: number; right: number; bottom: number; left: number }
const corner = [iso(land.x0, land.y0), iso(land.x1, land.y0), iso(land.x1, land.y1), iso(land.x0, land.y1)];
const bounds = { l: Math.min(...corner.map((p) => p[0])), r: Math.max(...corner.map((p) => p[0])), t: corner[0]![1] - 60, b: corner[2]![1] + 60 };

export class Camera {
  x = 0; y = 0; z = 1; w = 1; h = 1;
  inset: Inset = { top: 0, right: 0, bottom: 0, left: 0 };
  min = 0.3; max = 1.8;
  private vx = 0; private vy = 0;
  private goal: { x: number; y: number; z: number } | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private moved = 0; private since = 0; private spread = 0;
  /** True while a hand or inertia moves the view. */
  busy = false;
  touched = 0;

  constructor(el: HTMLElement, private onTap: (w: Pt, s: Pt) => void, private onMove: () => void, private calm: () => boolean) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button > 0) return;
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      this.goal = null; this.vx = this.vy = 0; this.touched = performance.now();
      if (this.pointers.size === 1) { this.moved = 0; this.since = performance.now(); } else { this.moved = 99; this.spread = this.gap(); }
    });
    el.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.offsetX - p.x, dy = e.offsetY - p.y;
      p.x = e.offsetX; p.y = e.offsetY;
      this.touched = performance.now();
      if (this.pointers.size === 1) {
        this.moved += Math.hypot(dx, dy);
        if (this.moved > 7) { this.x -= dx / this.z; this.y -= dy / this.z; this.vx = this.vx * 0.6 - (dx / this.z) * 0.4; this.vy = this.vy * 0.6 - (dy / this.z) * 0.4; this.keep(); }
      } else {
        const g = this.gap(), m = this.middle();
        this.x -= dx / this.z / this.pointers.size; this.y -= dy / this.z / this.pointers.size;
        if (this.spread) this.zoom(g / this.spread, m.x, m.y);
        this.spread = g;
      }
    });
    const up = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      this.pointers.delete(e.pointerId);
      if (e.type === 'pointerup' && this.moved <= 7 && performance.now() - this.since < 600) { this.vx = this.vy = 0; this.onTap(this.toWorld(p.x, p.y), [p.x, p.y]); }
      if (this.pointers.size === 1) { this.moved = 99; this.vx = this.vy = 0; }
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => {
      e.preventDefault(); this.goal = null; this.touched = performance.now();
      // A trackpad moves in two directions; a wheel or a pinch changes the size.
      if (!e.ctrlKey && Math.abs(e.deltaX) > 0.5 && e.deltaMode === 0) { this.x += e.deltaX / this.z; this.y += e.deltaY / this.z; this.keep(); }
      else this.zoom(Math.exp(-Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 24 : 1))) * 0.0026 * (e.ctrlKey ? 3 : 1)), e.offsetX, e.offsetY);
    }, { passive: false });
    el.addEventListener('keydown', (e) => {
      const step = 90 / this.z, go = ({ ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] } as Record<string, Pt>)[e.key];
      if (go) { e.preventDefault(); const at = this.goal ?? this; this.fly(at.x + go[0], at.y + go[1], at.z); }
      else if (e.key === '+' || e.key === '=') { e.preventDefault(); this.step(1.3); } else if (e.key === '-') { e.preventDefault(); this.step(1 / 1.3); }
    });
  }
  private gap(): number { const [a, b] = [...this.pointers.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; }
  private middle(): { x: number; y: number } { const v = [...this.pointers.values()]; return { x: v.reduce((n, p) => n + p.x, 0) / v.length, y: v.reduce((n, p) => n + p.y, 0) / v.length }; }
  get dragging(): boolean { return this.pointers.size > 0 && this.moved > 7; }

  /** Centre of the part of the screen no panel covers. */
  get cx(): number { return (this.w + this.inset.left - this.inset.right) / 2; }
  get cy(): number { return (this.h + this.inset.top - this.inset.bottom) / 2; }
  toWorld(sx: number, sy: number): Pt { return [(sx - this.cx) / this.z + this.x, (sy - this.cy) / this.z + this.y]; }
  toScreen(wx: number, wy: number): Pt { return [(wx - this.x) * this.z + this.cx, (wy - this.y) * this.z + this.cy]; }

  resize(w: number, h: number): void { this.w = w; this.h = h; this.min = Math.max(0.16, Math.min(0.5, Math.min(w / (bounds.r - bounds.l), h / (bounds.b - bounds.t)) * 0.95)); this.keep(); }
  zoom(k: number, sx: number, sy: number): void {
    const [wx, wy] = this.toWorld(sx, sy);
    this.z = Math.max(this.min, Math.min(this.max, this.z * k));
    this.x = wx - (sx - this.cx) / this.z; this.y = wy - (sy - this.cy) / this.z;
    this.keep();
  }
  step(k: number): void { const at = this.goal ?? this; this.fly(at.x, at.y, at.z * k); }
  fly(x: number, y: number, z = this.z): void {
    const g = { x: Math.max(bounds.l, Math.min(bounds.r, x)), y: Math.max(bounds.t, Math.min(bounds.b, y)), z: Math.max(this.min, Math.min(this.max, z)) };
    this.touched = performance.now();
    if (this.calm()) { Object.assign(this, g); this.goal = null; this.onMove(); } else this.goal = g;
  }
  private keep(): void { this.x = Math.max(bounds.l, Math.min(bounds.r, this.x)); this.y = Math.max(bounds.t, Math.min(bounds.b, this.y)); this.onMove(); }
  tick(dt: number): void {
    this.busy = this.pointers.size > 0;
    if (this.goal) {
      const k = 1 - Math.exp(-dt * 7), g = this.goal;
      this.x += (g.x - this.x) * k; this.y += (g.y - this.y) * k; this.z += (g.z - this.z) * k; this.busy = true;
      if (Math.abs(g.x - this.x) < 0.5 && Math.abs(g.y - this.y) < 0.5 && Math.abs(g.z - this.z) < 0.002) { Object.assign(this, g); this.goal = null; }
      this.onMove();
    } else if (!this.pointers.size && Math.abs(this.vx) + Math.abs(this.vy) > 0.15) {
      this.x += this.vx * dt * 60; this.y += this.vy * dt * 60;
      const f = Math.exp(-dt * 5.5); this.vx *= f; this.vy *= f; this.busy = true; this.keep();
    }
  }
}
