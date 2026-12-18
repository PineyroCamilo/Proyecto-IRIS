import { real, evaluate, type C, type J } from './json';

// Numerical checks, independent from the algebra engine.
const spots = [-7.31, -4.17, -2.63, -1.41, -0.83, -0.37, 0.19, 0.46, 0.71, 1.27, 1.83, 2.57, 3.39, 4.63, 6.13, 8.29];
export type Fn = (x: number) => number;
export type Env = Record<string, C | number>;
/** Letters other than x get odd values, different on each pass. */
export const guesses = (names: readonly string[], k: number): Env => Object.fromEntries(names.map((n, i) => [n, 0.73 + 0.41 * i + 0.57 * k]));

/** How many places two functions agree at; null if they ever differ. */
export function agree(f: Fn, g: Fn, tolerance = 1e-7): number | null {
  let n = 0;
  for (const x of spots) {
    const a = f(x), b = g(x);
    if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
    if (Math.abs(a - b) > tolerance * (1 + Math.abs(a) + Math.abs(b))) return null;
    n++;
  }
  return n;
}
export function same(a: J, b: J, names: readonly string[] = []): number | null {
  let n = 0;
  for (const k of names.length ? [0, 1] : [0]) { const env = guesses(names, k), r = agree((x) => real(a, { ...env, x }), (x) => real(b, { ...env, x })); if (r === null) return null; n += r; }
  return n;
}
/** Central differences, refined twice. */
export const slope = (f: Fn): Fn => (x) => { const h = 1e-3 * (1 + Math.abs(x)), d = (k: number) => (f(x + k) - f(x - k)) / (2 * k), [a, b, c] = [d(h), d(h / 2), d(h / 4)] as [number, number, number], p = (4 * b - a) / 3, q = (4 * c - b) / 3; return (16 * q - p) / 15; };

/** Puts a value in the equation: both sides must meet. */
export function solves(left: J, right: J, env: Env): boolean {
  const a = evaluate(left, env), b = evaluate(right, env), size = 1 + Math.hypot(a.re, a.im) + Math.hypot(b.re, b.im);
  return Math.hypot(a.re - b.re, a.im - b.im) <= 1e-7 * size;
}

/** One-sided limit: value, ±Infinity, or NaN when it doesn't settle. `slack` is how far to trust it. */
export function approach(f: Fn, at: number, side: 1 | -1): { value: number; slack: number } {
  const g: Fn = Number.isFinite(at) ? (h) => f(at + side * h) : (h) => f(Math.sign(at) / h);
  const start = Number.isFinite(at) ? 0.25 * Math.max(1, Math.abs(at)) * 0.5 : 0.05;
  const hs = Array.from({ length: 24 }, (_, k) => start * 2 ** -k), v = hs.map(g), last = v.findLastIndex(Number.isFinite);
  if (v.filter(Number.isFinite).length < 10 || (last < 20 && Number.isNaN(v[12]!))) return { value: NaN, slack: 0 };
  // Extrapolate on windows of five and keep the calmest one: closer isn't
  // always better, because subtracting nearly equal figures loses digits.
  let best = { value: NaN, slack: Infinity }, before = NaN;
  for (let k = 0; k + 5 <= v.length; k++) {
    const t = v.slice(k, k + 5);
    if (!t.every(Number.isFinite)) continue;
    for (let m = 1; m < 5; m++) for (let i = 0; i < 5 - m; i++) t[i] = t[i + 1]! + (t[i + 1]! - t[i]!) / (2 ** m - 1);
    const d = Math.abs(t[0]! - before) / (1 + Math.abs(t[0]!));
    if (d < best.slack) best = { value: t[0]!, slack: d };
    before = t[0]!;
  }
  const tail = v.slice(8, 22), grows = tail.every((y, i) => !i || (Math.abs(y) > Math.abs(tail[i - 1]!) && y * tail[0]! > 0)), gaps = tail.slice(1).map((y, i) => Math.abs(y - tail[i]!));
  if (grows && gaps.at(-1)! >= 0.95 * gaps[0]!) return { value: Math.sign(tail[0]!) * Infinity, slack: 0 };
  return best.slack < 1e-4 ? { value: Math.abs(best.value) < best.slack ? 0 : best.value, slack: Math.max(best.slack * 20, 1e-6) } : { value: NaN, slack: 0 };
}

/**
 * Too slow or too fast to measure (1/ln x, eˣ/x⁵): does it at least walk
 * steadily towards the value that the algebra gives?
 */
export function heads(f: Fn, at: number, side: 1 | -1, to: number): boolean {
  const xs = Number.isFinite(at) ? Array.from({ length: at === 0 ? 300 : 12 }, (_, k) => at + side * 10 ** -(k + 1)) : Array.from({ length: 1440 }, (_, k) => Math.sign(at) * 5 * 1.6 ** k);
  const v = xs.map(f).filter(Number.isFinite), w = v.slice(Math.floor(v.length / 3));
  if (w.length < 6) return false;
  const gap = w.map((y) => (Number.isFinite(to) ? Math.abs(y - to) : y * Math.sign(to)));
  return Number.isFinite(to) ? gap.every((g, i) => !i || g <= gap[i - 1]!) && gap.at(-1)! <= 0.6 * gap[0]! : gap[0]! > 0 && gap.every((g, i) => !i || g >= gap[i - 1]!) && gap.at(-1)! > gap[0]! + 0.3;
}

// ---------------------------------------------------------------- areas
/** Tanh-sinh: exact at the ends even when the function shoots up there. */
function panel(f: Fn, a: number, b: number): { value: number; error: number } {
  const half = (b - a) / 2, mid = (a + b) / 2;
  let old = NaN, sum = 0;
  for (let level = 0; level < 8; level++) {
    const h = 2 ** -level;
    for (let k = level ? 1 : 0; k * h <= 4; k += level ? 2 : 1) {
      const t = k * h, u = (Math.PI / 2) * Math.sinh(t), w = ((Math.PI / 2) * Math.cosh(t)) / Math.cosh(u) ** 2, gap = half / (Math.exp(u) * Math.cosh(u));
      for (const x of k ? [a + gap, b - gap] : [mid]) if (x > a && x < b) { const y = f(x); if (Number.isFinite(y)) sum += w * y; }
    }
    const now = sum * h * half;
    if (level > 2 && Math.abs(now - old) <= 1e-12 * (1 + Math.abs(now))) return { value: now, error: 1e-12 };
    if (level === 7) return { value: now, error: Math.abs(now - old) };
    old = now;
  }
  return { value: old, error: 1e-6 };
}
/**
 * Does the area next to a point, or towards infinity, grow without end? It
 * compares equal stretches of the logarithm: 1/x keeps its area, anything that
 * adds up loses it. In between (1/(x ln x), or waves) it answers null: unknown.
 */
function endless(f: Fn, from: number, side: 1 | -1, reach: number): boolean | null {
  const piece = (p: number, q: number) => { const g = (t: number) => { const h = Math.exp(t); return Math.abs(f(from + side * h)) * h; }; return panel(g, Math.log(p), Math.log(q)).value; };
  const finite = Number.isFinite(reach), k = finite ? reach : 1, sign = finite ? -1 : 1, at = (n: number) => k * 10 ** (sign * n), part = (n: number) => (finite ? piece(at(n + 2), at(n)) : piece(at(n), at(n + 2)));
  if (!finite) { let up = false, down = false; for (let i = 0; i < 400; i++) { const y = f(from + side * (900 + i * 0.37)); up ||= y > 1e-12; down ||= y < -1e-12; } if (up && down) return null; }
  const deep = !finite || from === 0, [a, b] = deep ? [part(20), part(90)] : [part(2), part(6)];
  if (!(b > 1e-9)) return false;
  return b >= 0.97 * a ? true : b <= (deep ? 1e-3 : 0.6) * a ? false : null;
}
export function area(f: Fn, a: number, b: number, cuts: readonly number[]): { value: number; diverges: boolean; sure: boolean } {
  if (a === b) return { value: 0, diverges: false, sure: true };
  if (a > b) { const r = area(f, b, a, cuts); return { ...r, value: -r.value }; }
  const marks = [a, ...[...cuts].filter((x) => x > a && x < b).sort((p, q) => p - q), b];
  let value = 0, sure = true, grows: boolean | null = false;
  const look = (p: number, side: 1 | -1, reach: number) => { grows = endless(f, p, side, reach); if (grows === null) sure = false; return grows === true; };
  for (let i = 0; i + 1 < marks.length; i++) {
    let [p, q] = [marks[i]!, marks[i + 1]!];
    if (!Number.isFinite(q)) { const s = Number.isFinite(p) ? p + 1 : 0; if (look(s, 1, Infinity)) return { value: NaN, diverges: true, sure: true }; const r = panel((t) => f(s + t / (1 - t)) / (1 - t) ** 2, 0, 1); value += r.value; sure &&= r.error < 1e-7; q = s; }
    if (!Number.isFinite(p)) { const s = Math.min(q, 0) - (q <= 0 ? 1 : 0); if (look(s, -1, Infinity)) return { value: NaN, diverges: true, sure: true }; const r = panel((t) => f(s - t / (1 - t)) / (1 - t) ** 2, 0, 1); value += r.value; sure &&= r.error < 1e-7; p = s; }
    if (p === q) continue;
    if (look(p, 1, (q - p) / 2) || look(q, -1, (q - p) / 2)) return { value: NaN, diverges: true, sure: true };
    const n = Math.max(1, Math.min(40, Math.ceil((q - p) / 4)));
    for (let k = 0; k < n; k++) { const r = panel(f, p + ((q - p) * k) / n, p + ((q - p) * (k + 1)) / n); value += r.value; sure &&= r.error < 1e-7 * (1 + Math.abs(r.value)); }
  }
  return { value, diverges: false, sure };
}
