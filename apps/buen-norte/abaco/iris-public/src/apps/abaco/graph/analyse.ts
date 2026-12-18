import type { Compiled, Fn } from './compile';

export interface Span { from: number; to: number }
/** A place where the curve breaks, with what happens on each side. */
export interface Break {
  x: number;
  kind: 'hole' | 'jump' | 'asymptote' | 'edge';
  /** Height the curve tends to on each side; null where there is none. */
  left: number | null; right: number | null;
  /** Height at the place itself; null when it isn't defined there. */
  at: number | null;
}
export interface Found { x: number; y: number; /** The value checks out to the last digit. */ exact: boolean; /** Multiple of π, in twelfths, when it matches one. */ pi?: number }

const tidy = (x: number) => (x === 0 ? 0 : x);

/** Prefers π/2 or 1.5 to 1.4999999999 when the function agrees it's as good. */
function snap(x: number, reach: number, better: (c: number) => boolean): { x: number; pi?: number; short: boolean } {
  const twelfth = Math.PI / 12, k = Math.round(x / twelfth), c = k * twelfth;
  if (k !== 0 && Math.abs(k) < 1200 && Math.abs(c - x) < reach && better(c)) return { x: c, pi: k, short: false };
  for (let d = 0; d <= 8; d++) {
    const r = tidy(Math.round(x * 10 ** d) / 10 ** d);
    if (Math.abs(r - x) < reach && better(r)) return { x: r, short: true };
  }
  return { x, short: false };
}

function bisect(g: Fn, a: number, b: number): number {
  let ga = g(a);
  for (let i = 0; i < 80; i++) {
    const m = a + (b - a) / 2;
    if (m === a || m === b) break;
    const gm = g(m);
    if (gm === 0) return m;
    if (gm < 0 === ga < 0) { a = m; ga = gm; } else b = m;
  }
  return Math.abs(g(a)) < Math.abs(g(b)) ? a : b;
}
const golden = (g: Fn, a: number, b: number): number => {
  const r = (Math.sqrt(5) - 1) / 2;
  let c = b - r * (b - a), d = a + r * (b - a), gc = g(c), gd = g(d);
  for (let i = 0; i < 70; i++) {
    if (gc < gd) { b = d; d = c; gd = gc; c = b - r * (b - a); gc = g(c); } else { a = c; c = d; gc = gd; d = a + r * (b - a); gd = g(d); }
  }
  return (a + b) / 2;
};

/** Zeros of g in a span, crossing or just touching. `null` when it is zero all along. */
export function zeros(g: Fn, { from, to }: Span, steps = 1200, limit = 400): Found[] | null {
  // An odd number of steps and a slight offset keep samples off the round values.
  const w = to - from, n = steps | 1, at = (i: number) => from + (w * i) / n;
  const out: Found[] = [];
  let flat = 0;
  const add = (x: number, scale: number) => {
    const tiny = 4e-16 * (1 + scale), here = Math.abs(g(x));
    const s = snap(x, w * 1e-6, (c) => { const v = Math.abs(g(c)); return v <= here || v <= tiny; });
    const value = g(s.x);
    if (!(Math.abs(value) <= 1e-9 * (1 + scale))) return;
    if (out.length && Math.abs(out.at(-1)!.x - s.x) < w * 1e-7) return;
    out.push({ x: s.x, y: 0, exact: s.short && value === 0, ...(s.pi === undefined ? {} : { pi: s.pi }) });
  };
  let a = at(0), ga = g(a), gb4 = NaN, b4 = a;
  for (let i = 1; i <= n && out.length < limit; i++) {
    const b = at(i), gb = g(b);
    if (ga === 0) { flat++; if (gb !== 0 && gb4 !== 0) add(a, Math.max(Math.abs(gb) || 0, Math.abs(gb4) || 0)); } else if (ga * gb < 0) add(bisect(g, a, b), Math.max(Math.abs(ga), Math.abs(gb)));
    else if (Math.abs(ga) <= Math.abs(gb4) && Math.abs(ga) < Math.abs(gb) && gb4 * ga > 0) {
      const size = (x: number) => Math.abs(g(x)), m = golden(size, b4, b), scale = Math.max(Math.abs(gb4), Math.abs(gb));
      const s = snap(m, w * 1e-6, (c) => size(c) <= size(m));
      if (size(s.x) <= 1e-12 * scale) add(s.x, scale);
    }
    b4 = a; gb4 = ga; a = b; ga = gb;
  }
  if (ga === 0) add(a, Math.abs(gb4) || 0);
  return flat > n * 0.2 ? null : out;
}

/** The height a function tends to next to a point: a number, ±Infinity, or NaN when there is none. */
export function limit(f: Fn, x: number, side: 1 | -1, reach: number): number {
  const [a, b, c] = [1e-3, 1e-5, 1e-7].map((h) => f(x + side * Math.max(h * reach, Math.abs(x) * 1e-13))) as [number, number, number];
  if (Number.isNaN(c) || Number.isNaN(b)) return NaN;
  const d1 = Number.isNaN(a) ? Infinity : Math.abs(b - a), d2 = Math.abs(c - b);
  if (d2 <= 1e-9 * (1 + Math.abs(c)) || d2 < 0.9 * d1) return c;
  return Math.abs(c) > Math.abs(b) ? Math.sign(c) * Infinity : NaN;
}

/** Every break in a span, in order. Beyond `most`, gives up: too dense to tell apart. */
export function breaks({ f, edges }: Compiled, span: Span, most = 300): Break[] {
  const places: number[] = [];
  for (const g of edges) for (const z of zeros(g, span, 900, most) ?? []) places.push(z.x);
  places.sort((p, q) => p - q);
  const w = span.to - span.from, xs = places.filter((x, i) => !i || x - places[i - 1]! > w * 1e-9);
  if (xs.length > most) return [];
  const out: Break[] = [];
  xs.forEach((x, i) => {
    const reach = Math.min(w, (x - (xs[i - 1] ?? -Infinity)) / 2, ((xs[i + 1] ?? Infinity) - x) / 2);
    const l = limit(f, x, -1, reach), r = limit(f, x, 1, reach), v = f(x);
    // Two heights meet if their gap is nothing or keeps closing as we approach:
    // the cube root is vertical at zero, yet it doesn't break there.
    const meet = (gap: (h: number) => number) => { const far = gap(1e-7), close = gap(1e-10); return close <= 1e-9 * (1 + Math.abs(l)) || close < 0.8 * far; };
    const step = (h: number) => Math.max(h * reach, Math.abs(x) * 1e-13);
    const fin = (n: number) => (Number.isFinite(n) ? n : null);
    const here = { x, left: fin(l), right: fin(r), at: fin(v) };
    if (Math.abs(l) === Infinity || Math.abs(r) === Infinity) out.push({ ...here, kind: 'asymptote' });
    else if (here.left === null && here.right === null) { if (here.at !== null) out.push({ ...here, kind: 'hole' }); } else if (here.left === null || here.right === null) out.push({ ...here, kind: 'edge' });
    else if (!meet((h) => Math.abs(f(x + step(h)) - f(x - step(h))))) out.push({ ...here, kind: 'jump' });
    else if (here.at === null || !meet((h) => Math.abs(f(x - step(h)) - v))) out.push({ ...here, kind: 'hole' });
  });
  return out;
}

export interface Window { x: Span; y: Span; width: number; height: number }
/**
 * The curve as separate strokes. A stroke never crosses a break, and between
 * samples it is refined until it can't be told from the real one.
 */
export function strokes({ f }: Compiled, w: Window, cuts: readonly Break[]): [number, number][][] {
  const sx = w.width / (w.x.to - w.x.from), sy = w.height / (w.y.to - w.y.from), tiny = (w.x.to - w.x.from) * 1e-9;
  // Far outside the window the exact height doesn't matter.
  const lo = w.y.from - 2 * (w.y.to - w.y.from), hi = w.y.to + 2 * (w.y.to - w.y.from);
  const h = (x: number) => { const y = f(x); return y > hi ? hi : y < lo ? lo : y; };
  const out: [number, number][][] = [];
  let pen: [number, number][] = [];
  const lift = () => { if (pen.length > 1) out.push(pen); pen = []; };
  const jumps = (a: number, ya: number, b: number, yb: number): boolean => {
    const gap = Math.abs(yb - ya);
    for (let i = 0; i < 40; i++) { const m = (a + b) / 2, ym = h(m); if (m === a || m === b || Number.isNaN(ym)) break; if (Math.abs(ym - ya) > Math.abs(yb - ym)) { b = m; yb = ym; } else { a = m; ya = ym; } }
    return Math.abs(yb - ya) > gap / 2;
  };
  const draw = (a: number, ya: number, b: number, yb: number, depth: number): void => {
    const m = (a + b) / 2, ym = h(m), na = Number.isNaN(ya), nb = Number.isNaN(yb), nm = Number.isNaN(ym);
    if (na || nb || nm) {
      if ((na && nb && nm) || depth > 22) { lift(); if (!nb) pen.push([b, yb]); return; }
      draw(a, ya, m, ym, depth + 1);
      draw(m, ym, b, yb, depth + 1);
      return;
    }
    const off = (ya === hi && ym === hi && yb === hi) || (ya === lo && ym === lo && yb === lo);
    if (!off && depth < 11 && Math.abs(ym - (ya + yb) / 2) * sy > 0.3) { draw(a, ya, m, ym, depth + 1); draw(m, ym, b, yb, depth + 1); return; }
    if (depth >= 11 && Math.abs(yb - ya) * sy > 4 && jumps(a, ya, b, yb)) lift();
    if (!pen.length) pen.push([a, ya]);
    pen.push([b, yb]);
  };
  const inside = cuts.filter((c) => c.x > w.x.from && c.x < w.x.to), marks = [w.x.from, ...inside.map((c) => c.x), w.x.to];
  for (let s = 0; s + 1 < marks.length; s++) {
    const a = marks[s]! + (s ? tiny : 0), b = marks[s + 1]! - (s + 2 < marks.length ? tiny : 0);
    if (b <= a) continue;
    const n = Math.max(6, Math.min(3000, Math.ceil(((b - a) * sx) / 2.5)));
    let p = a, yp = h(a);
    if (!Number.isNaN(yp)) pen.push([p, yp]);
    for (let i = 1; i <= n; i++) { const q = a + ((b - a) * i) / n, yq = h(q); draw(p, yp, q, yq, 0); p = q; yp = yq; }
    lift();
  }
  return out;
}

const within = (span: Span, cuts: readonly Break[]): Span[] => {
  const marks = [span.from, ...cuts.map((c) => c.x).filter((x) => x > span.from && x < span.to), span.to], e = (span.to - span.from) * 1e-9;
  return marks.slice(1).map((to, i) => ({ from: marks[i]! + (i ? e : 0), to: to - (i + 2 < marks.length ? e : 0) })).filter((s) => s.to > s.from);
};

/** Where the curve meets the horizontal axis. */
export function roots(c: Compiled, span: Span, cuts: readonly Break[]): Found[] | null {
  const all = zeros(c.f, span);
  // An isolated or closed end at height zero counts; a hole doesn't.
  return all && all.filter((z) => !cuts.some((b) => b.x === z.x && b.at === null));
}

export interface Peak extends Found { kind: 'max' | 'min' }
/** Highest and lowest points next to their surroundings, inside each continuous stretch. */
export function peaks({ f }: Compiled, span: Span, cuts: readonly Break[], most = 200): Peak[] {
  const out: Peak[] = [], w = span.to - span.from;
  for (const s of within(span, cuts)) {
    const n = Math.max(40, Math.round((1200 * (s.to - s.from)) / w)) | 1, at = (i: number) => s.from + ((s.to - s.from) * i) / n;
    let y0 = f(at(0)), y1 = f(at(1));
    for (let i = 2; i <= n && out.length < most; i++) {
      const y2 = f(at(i));
      const up = y1 > y0 && y1 >= y2, down = y1 < y0 && y1 <= y2;
      if (up || down) {
        const g: Fn = up ? (x) => -f(x) : f, a = at(i - 2), b = at(i), m = golden(g, a, b), depth = Math.min(g(a), g(b)) - g(m);
        if (depth > 1e-11 * (1 + Math.abs(g(m)))) {
          const r = snap(m, w * 1e-6, (c) => c > a && c < b && g(c) <= g(m) + 4e-16 * (1 + Math.abs(g(m))));
          out.push({ x: r.x, y: f(r.x), kind: up ? 'max' : 'min', exact: r.short, ...(r.pi === undefined ? {} : { pi: r.pi }) });
        }
      }
      y0 = y1; y1 = y2;
    }
  }
  return out;
}

/** Where two curves meet. `null` when they are the same along the span. */
export function meetings(a: Compiled, b: Compiled, span: Span): Found[] | null {
  const all = zeros((x) => a.f(x) - b.f(x), span);
  return all && all.map((z) => ({ ...z, y: a.f(z.x) })).filter((z) => Number.isFinite(z.y));
}

/** Round distances between grid lines: 1, 2 or 5 times a power of ten, or fractions of π. */
export function gridStep(span: number, pixels: number, gap: number, pi = false): number {
  const raw = (span * gap) / pixels;
  if (pi) { const k = [1 / 12, 1 / 6, 1 / 4, 1 / 2, 1].find((q) => q * Math.PI >= raw); if (k) return k * Math.PI; return Math.PI * gridStep(span / Math.PI, pixels, gap); }
  const p = 10 ** Math.floor(Math.log10(raw)), m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}
