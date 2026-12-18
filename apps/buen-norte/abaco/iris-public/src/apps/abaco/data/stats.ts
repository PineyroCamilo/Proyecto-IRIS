import { describe, sum } from '../core/statistics';
import { clean } from '../core/number';

export type Method = 'inclusive' | 'halves';
/** `inclusive` is what spreadsheets call QUARTILE.INC; `halves` is the one by hand, leaving the middle value out. */
export function quartiles(sorted: readonly number[], method: Method): [number, number, number] {
  const at = (s: readonly number[], q: number) => { const k = (s.length - 1) * q, i = Math.floor(k), f = k - i; return f ? s[i]! + (s[i + 1]! - s[i]!) * f : s[i]!; };
  if (method === 'inclusive' || sorted.length < 2) return [at(sorted, 0.25), at(sorted, 0.5), at(sorted, 0.75)].map(clean) as [number, number, number];
  const half = Math.floor(sorted.length / 2);
  return [at(sorted.slice(0, half), 0.5), at(sorted, 0.5), at(sorted.slice(-half), 0.5)].map(clean) as [number, number, number];
}
export interface Box { q1: number; median: number; q3: number; low: number; high: number; outliers: number[] }
/** Whiskers reach the last value within one and a half boxes. */
export function box(values: readonly number[], method: Method): Box {
  const s = [...values].sort((a, b) => a - b), [q1, median, q3] = quartiles(s, method), r = 1.5 * (q3 - q1), slack = 1e-9 * (Math.abs(q1) + Math.abs(q3)), inside = s.filter((x) => x >= q1 - r - slack && x <= q3 + r + slack);
  return { q1, median, q3, low: Math.min(inside[0]!, q1), high: Math.max(inside.at(-1)!, q3), outliers: s.filter((x) => x < q1 - r - slack || x > q3 + r + slack) };
}
export function summary(values: readonly number[], method: Method) {
  const d = describe(values), b = box(values, method), sd = d.sample?.sd;
  // Third moment, adjusted as spreadsheets do.
  const m3 = d.n > 2 && sd ? (d.n / ((d.n - 1) * (d.n - 2))) * sum(values.map((x) => ((x - d.mean) / sd) ** 3)) : null;
  return { ...d, ...b, iqr: clean(b.q3 - b.q1), skew: m3 };
}

const nice = (raw: number) => { const p = 10 ** Math.floor(Math.log10(raw)), m = raw / p; return (m < 1.5 ? 1 : m < 3 ? 2 : m < 7 ? 5 : 10) * p; };
export interface Class { from: number; to: number; n: number }
/** Round limits; each class takes its lower end, and the last one both. Whole figures with few values get a bar each. */
export function classes(values: readonly number[], wanted?: number): Class[] {
  const s = [...values].sort((a, b) => a - b), lo = s[0]!, hi = s.at(-1)!;
  if (lo === hi) return [{ from: lo - 0.5, to: lo + 0.5, n: s.length }];
  const [q1, , q3] = quartiles(s, 'inclusive'), fd = q3 > q1 ? (2 * (q3 - q1)) / Math.cbrt(s.length) : 0, sturges = (hi - lo) / (Math.log2(s.length) + 1);
  const step = wanted ? (hi - lo) / wanted : nice(Math.max(Math.min(fd || Infinity, sturges), (hi - lo) / 40)), start = wanted ? lo : Math.floor(lo / step + 1e-9) * step;
  const count = wanted ?? Math.max(1, Math.ceil((hi - start) / step - 1e-9));
  const round = (x: number) => Number(x.toPrecision(12)), out = Array.from({ length: count }, (_, i) => ({ from: round(start + i * step), to: round(start + (i + 1) * step), n: 0 }));
  for (const x of s) out[Math.min(count - 1, Math.max(0, Math.floor((x - start) / step + 1e-9)))]!.n++;
  return out;
}
export function tally(texts: readonly string[]): { value: string; n: number }[] {
  const m = new Map<string, number>();
  for (const t of texts) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m].map(([value, n]) => ({ value, n })).sort((a, b) => b.n - a.n || a.value.localeCompare(b.value, undefined, { numeric: true }));
}

// ---------------------------------------------------------------- two variables
export interface Pair { x: number; y: number }
export function correlation(p: readonly Pair[]): number | null {
  const x = describe(p.map((q) => q.x)), y = describe(p.map((q) => q.y));
  if (p.length < 2 || !(x.squares > 0) || !(y.squares > 0)) return null;
  return Math.max(-1, Math.min(1, sum(p.map((q) => (q.x - x.mean) * (q.y - y.mean))) / Math.sqrt(x.squares) / Math.sqrt(y.squares)));
}
export const models = ['linear', 'quadratic', 'cubic', 'exponential', 'logarithmic', 'power'] as const;
export type Model = (typeof models)[number];
/** `c` in the order a, b, c… of the formula as written: highest power first. */
export interface Fit { model: Model; c: number[]; f: (x: number) => number; r2: number | null; error: number | null; n: number }
export type Refusal = 'few' | 'same' | 'positiveX' | 'positiveY';

/** Polynomial by least squares, centred and scaled so large years or tiny units don't cost digits. */
function polynomial(p: readonly Pair[], degree: number): { c: number[]; f: (x: number) => number } | null {
  const m = sum(p.map((q) => q.x)) / p.length, s = Math.max(...p.map((q) => Math.abs(q.x - m))) || 1, n = degree + 1;
  // Columns made perpendicular one by one (twice, which is enough for full precision).
  const cols: number[][] = [], back: number[][] = [];
  for (let j = 0; j < n; j++) {
    let v = p.map((q) => ((q.x - m) / s) ** j);
    const c = Array.from({ length: n }, (_, i) => (i === j ? 1 : 0)), size0 = Math.sqrt(sum(v.map((z) => z * z)));
    for (let again = 0; again < 2; again++) for (let i = 0; i < cols.length; i++) { const k = sum(v.map((z, r) => z * cols[i]![r]!)); v = v.map((z, r) => z - k * cols[i]![r]!); for (let r = 0; r < n; r++) c[r]! -= k * back[i]![r]!; }
    const size = Math.sqrt(sum(v.map((z) => z * z)));
    if (size < 1e-10 * size0) return null;
    cols.push(v.map((z) => z / size)); back.push(c.map((z) => z / size));
  }
  const u = Array<number>(n).fill(0);
  for (let j = 0; j < n; j++) { const k = sum(p.map((q, r) => q.y * cols[j]![r]!)); for (let i = 0; i < n; i++) u[i]! += k * back[j]![i]!; }
  const f = (x: number) => { const t = (x - m) / s; return u.reduceRight((a, k) => a * t + k, 0); };
  // Back to powers of x, for the formula people read.
  let out = [0];
  for (let j = degree; j >= 0; j--) { const next = Array<number>(out.length + 1).fill(0); out.forEach((k, i) => { next[i]! -= (k * m) / s; next[i + 1]! += k / s; }); next[0]! += u[j]!; out = next; }
  return { c: out.slice(0, n).reverse(), f };
}
export function fit(p: readonly Pair[], model: Model): Fit | Refusal {
  const need = { linear: 2, quadratic: 3, cubic: 4, exponential: 2, logarithmic: 2, power: 2 }[model];
  if (p.length < need) return 'few';
  if (new Set(p.map((q) => q.x)).size < need) return 'same';
  if ((model === 'logarithmic' || model === 'power') && p.some((q) => q.x <= 0)) return 'positiveX';
  if ((model === 'exponential' || model === 'power') && p.some((q) => q.y <= 0)) return 'positiveY';
  const log = Math.log, seen = p.map((q) => ({ x: model === 'logarithmic' || model === 'power' ? log(q.x) : q.x, y: model === 'exponential' || model === 'power' ? log(q.y) : q.y }));
  const base = polynomial(seen, model === 'quadratic' ? 2 : model === 'cubic' ? 3 : 1);
  if (!base) return 'same';
  const [b, a] = base.c as [number, number];
  const r: { c: number[]; f: (x: number) => number } = model === 'exponential' ? { c: [Math.exp(a), b], f: (x) => Math.exp(base.f(x)) } : model === 'power' ? { c: [Math.exp(a), b], f: (x) => Math.exp(base.f(log(x))) } : model === 'logarithmic' ? { c: [a, b], f: (x) => base.f(log(x)) } : base;
  const y = describe(p.map((q) => q.y)), left = sum(p.map((q) => (q.y - r.f(q.x)) ** 2)), free = p.length - need;
  return { model, ...r, r2: y.squares > 0 ? 1 - left / y.squares : null, error: free > 0 ? Math.sqrt(left / free) : null, n: p.length };
}
