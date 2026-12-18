import { clamp, mix, smooth } from './motion';
import { gust, makeShape, type Shape, type ShapeName } from './shapes';

export type Rgb = [number, number, number];
export interface Box { x: number; y: number; w: number; h: number }
export interface Scene {
  from: ShapeName;
  to: ShapeName;
  /** 0 is `from`, 1 is `to`. */
  t: number;
  box: Box;
  ink: Rgb;
  accent: Rgb;
  alpha: number;
  /** Blocks of text. Seeds shrink away as they come near and never cover a word. */
  words?: Box[];
}

/** Reads `rgb(…)` and hex, because the CSS minifier rewrites one as the other. */
export const rgb = (value: string): Rgb => {
  const hex = value.trim().match(/^#([\da-f]{3}|[\da-f]{6})$/i)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as Rgb;
  }
  const m = value.match(/[\d.]+/g)?.map(Number) ?? [];
  return [m[0] ?? 255, m[1] ?? 255, m[2] ?? 255];
};
export const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
export const css = (c: Rgb): string => `rgb(${c.map(Math.round).join(' ')})`;

/** Draws the seed cloud on a 2D canvas. One path per colour keeps it cheap. */
export class SeedField {
  readonly count: number;
  private ctx: CanvasRenderingContext2D;
  private shapes = new Map<ShapeName, Shape>();
  private ox: Float32Array;
  private oy: Float32Array;
  private delay: Float32Array;
  private width = 0;
  private height = 0;
  private dpr = 1;
  private pointer: { x: number; y: number } | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!;
    this.count = innerWidth < 700 ? 760 : 1500;
    this.ox = new Float32Array(this.count);
    this.oy = new Float32Array(this.count);
    this.delay = Float32Array.from({ length: this.count }, (_, i) => (Math.sin(i * 12.9898) * 43758.5453) % 1).map((v) => Math.abs(v) * 0.38);
    this.resize();
    new ResizeObserver(() => this.resize()).observe(canvas);
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
      addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        this.pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
      }, { passive: true });
      document.addEventListener('pointerleave', () => { this.pointer = null; });
    }
  }

  private resize(): void {
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.dpr = Math.min(devicePixelRatio || 1, innerWidth < 700 ? 2 : 1.5);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
  }

  private shape(name: ShapeName): Shape {
    let s = this.shapes.get(name);
    if (!s) { s = makeShape(name, this.count); this.shapes.set(name, s); }
    return s;
  }

  /** Builds shapes ahead of time so the first transition doesn't hitch. */
  warm(names: ShapeName[]): void {
    const queue = [...names];
    const next = () => {
      const n = queue.shift();
      if (!n) return;
      this.shape(n);
      setTimeout(next, 30);
    };
    next();
  }

  clear(): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  draw(scene: Scene, now: number): void {
    const { ctx, count, pointer } = this;
    this.clear();
    if (scene.alpha < 0.01) return;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = scene.alpha;
    const A = this.shape(scene.from), B = this.shape(scene.to);
    const { box, words = [] } = scene;
    const cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    const k = box.w / 2;
    // The wind fills its box; marks keep their proportions.
    const kyA = scene.from === 'wind' ? box.h / 1.6 : k, kyB = scene.to === 'wind' ? box.h / 1.6 : k;
    const time = now / 1000;
    const size = clamp(k / 74, 1.6, 4.3);
    const plain = new Path2D(), accent = new Path2D();
    for (let i = 0; i < count; i++) {
      const d = this.delay[i]!;
      const t = smooth(0, 1, clamp((scene.t - d) / 0.62));
      const [ax, ay, aa] = place(A, i, time);
      const [bx, by, ba] = place(B, i, time);
      let x = mix(ax * k, bx * k, t), y = mix(ay * kyA, by * kyB, t);
      // Mid-flight the cloud opens like a breath instead of crossing in straight lines.
      const lift = Math.sin(t * Math.PI);
      if (lift > 0.001) { const g = 1 + lift * (0.08 + d * 0.42); x *= g; y *= g; }
      x += cx; y += cy;
      const sway = 0.25 + lift * 2.5;
      x += Math.sin(time * 0.5 + i * 0.7) * sway;
      y += Math.cos(time * 0.45 + i * 1.3) * sway;
      let tx = 0, ty = 0;
      if (pointer) {
        const dx = x - pointer.x, dy = y - pointer.y, q = dx * dx + dy * dy;
        if (q < 15000) { const r = Math.sqrt(q) || 1, f = (1 - r / 122.5) ** 2 * 20; tx = (dx / r) * f; ty = (dy / r) * f; }
      }
      this.ox[i] = this.ox[i]! + (tx - this.ox[i]!) * 0.09;
      this.oy[i] = this.oy[i]! + (ty - this.oy[i]!) * 0.09;
      x += this.ox[i]!; y += this.oy[i]!;
      const turn = aa + shortest(ba - aa) * t + lift * 0.6 + this.ox[i]! * 0.03;
      let s = size * (0.8 + ((i * 7) % 10) * 0.045);
      for (const w of words) {
        const gx = Math.max(w.x - x, x - w.x - w.w, 0), gy = Math.max(w.y - y, y - w.y - w.h, 0);
        if (gx < 44 && gy < 44) s *= clamp((Math.hypot(gx, gy) - 8) / 36);
      }
      if (s < 0.4) continue;
      const isAccent = t < 0.5 ? A.accent[i] : B.accent[i];
      const p = isAccent ? accent : plain;
      p.moveTo(x + Math.cos(turn) * s, y + Math.sin(turn) * s);
      p.ellipse(x, y, s, s * 0.42, turn, 0, Math.PI * 2);
    }
    ctx.fillStyle = css(scene.ink);
    ctx.fill(plain);
    ctx.fillStyle = css(scene.accent);
    ctx.fill(accent);
    ctx.globalAlpha = 1;
  }
}

function place(s: Shape, i: number, time: number): [number, number, number] {
  const spin = s.spin[i]!;
  if (spin === 0) return [s.x[i]!, s.y[i]!, s.a[i]!];
  const x = ((s.x[i]! + 1.4 + time * spin) % 2.8) - 1.4;
  return [x, gust(x) + s.y[i]!, Math.atan((gust(x + 0.02) - gust(x)) / 0.02) * 0.6];
}

// Seeds are symmetric, so half a turn is the same direction.
const shortest = (d: number): number => {
  const r = d % Math.PI;
  return r > Math.PI / 2 ? r - Math.PI : r < -Math.PI / 2 ? r + Math.PI : r;
};
