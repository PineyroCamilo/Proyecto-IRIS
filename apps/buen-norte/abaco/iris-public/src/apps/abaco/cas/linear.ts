import { gcd, operate, reduce, type Fraction, type FractionOp } from '../core/arithmetic';
import { CalcError } from '../core/errors';
import type { Expr } from '../graph/parse';
import type { J } from './json';

// Exact arithmetic for matrices, vectors and linear systems: schoolbook
// elimination on whole-number fractions, so every step shown is the one done.
export type F = Fraction;
export type Matrix = F[][];
export const whole = (n: number | bigint): F => ({ n: BigInt(n), d: 1n });
export const zero = whole(0), one = whole(1);
export const op = (a: F, b: F, o: FractionOp): F => reduce(operate(a, b, o));
export const is0 = (a: F) => a.n === 0n;
export const toJ = (a: F): J => { const w = (n: bigint): J => (n > 9007199254740991n || n < -9007199254740991n ? { num: String(n) } : Number(n)); return a.d === 1n ? w(a.n) : ['Rational', w(a.n), w(a.d)]; };
export const toN = (a: F) => Number(a.n) / Number(a.d);

/** 3, -1/2 or 0.25 as a fraction; null when there's a root, π or a letter. */
export function rational(e: Expr): F | null {
  switch (e.k) {
    case 'num': { const [m, x = '0'] = String(e.v).split('e'), [w, f = ''] = m!.split('.'), p = f.length - Number(x); return reduce(p > 0 ? { n: BigInt(w! + f), d: 10n ** BigInt(p) } : { n: BigInt(w! + f) * 10n ** BigInt(-p), d: 1n }); }
    case 'neg': { const a = rational(e.a); return a && { n: -a.n, d: a.d }; }
    case 'bin': {
      const a = rational(e.a), b = rational(e.b);
      if (!a || !b) return null;
      if (e.op !== '^') { if (e.op === '/' && is0(b)) throw new CalcError('divZero'); return op(a, b, e.op); }
      if (b.d !== 1n || b.n > 64n || b.n < -64n) return null;
      let r = one;
      for (let i = 0n; i < (b.n < 0n ? -b.n : b.n); i++) r = op(r, a, '*');
      return b.n < 0n ? op(one, r, '/') : r;
    }
    default: return null;
  }
}
/** a·x + b·y + … + c, or null when it isn't that. The constant is under "". */
export function linear(e: Expr): Map<string, F> | null {
  const c = rational(e);
  if (c) return new Map([['', c]]);
  const scale = (m: Map<string, F>, k: F) => new Map([...m].map(([n, v]) => [n, op(v, k, '*')]));
  switch (e.k) {
    case 'x': return new Map([['x', one]]);
    case 'par': return new Map([[e.name, one]]);
    case 'neg': { const a = linear(e.a); return a && scale(a, whole(-1)); }
    case 'bin': {
      const a = linear(e.a), b = linear(e.b);
      if (!a || !b) return null;
      if (e.op === '+' || e.op === '-') { const r = new Map(a); for (const [n, v] of b) r.set(n, op(r.get(n) ?? zero, v, e.op)); return r; }
      const ka = rational(e.a), kb = rational(e.b);
      if (e.op === '*') return ka ? scale(b, ka) : kb ? scale(a, kb) : null;
      return e.op === '/' && kb && !is0(kb) ? scale(a, op(one, kb, '/')) : null;
    }
    default: return null;
  }
}

export interface RowStep { kind: 'swap' | 'scale' | 'add'; row: number; from: number; by: F; after: Matrix }
/** Reduced row echelon form, keeping each operation. `stop` leaves the last columns out of the pivots. */
export function reduceRows(m: Matrix, stop = m[0]!.length): { form: Matrix; pivots: number[]; steps: RowStep[]; det: F } {
  const a = m.map((r) => [...r]), steps: RowStep[] = [], pivots: number[] = [], copy = () => a.map((r) => [...r]);
  let det = one;
  for (let col = 0, row = 0; col < stop && row < a.length; col++) {
    // A 1 as pivot keeps the figures small, as one would choose by hand.
    let p = -1;
    for (let r = row; r < a.length; r++) if (!is0(a[r]![col]!) && (p < 0 || (a[r]![col]!.n === 1n && a[r]![col]!.d === 1n && !(a[p]![col]!.n === 1n && a[p]![col]!.d === 1n)))) p = r;
    if (p < 0) { det = zero; continue; }
    if (p !== row) { [a[p], a[row]] = [a[row]!, a[p]!]; det = op(det, whole(-1), '*'); steps.push({ kind: 'swap', row, from: p, by: one, after: copy() }); }
    const k = a[row]![col]!;
    det = op(det, k, '*');
    if (!(k.n === 1n && k.d === 1n)) { const by = op(one, k, '/'); a[row] = a[row]!.map((v) => op(v, by, '*')); steps.push({ kind: 'scale', row, from: row, by, after: copy() }); }
    for (let r = 0; r < a.length; r++) {
      const q = a[r]![col]!;
      if (r === row || is0(q)) continue;
      const by = op(q, whole(-1), '*');
      a[r] = a[r]!.map((v, j) => op(v, op(by, a[row]![j]!, '*'), '+'));
      steps.push({ kind: 'add', row: r, from: row, by, after: copy() });
    }
    pivots.push(col);
    row++;
  }
  return { form: a, pivots, steps, det: pivots.length === m.length ? det : zero };
}
export const times = (a: Matrix, b: Matrix): Matrix => { if (a[0]!.length !== b.length) throw new CalcError('shape'); return a.map((r) => b[0]!.map((_, j) => r.reduce((s, v, k) => op(s, op(v, b[k]![j]!, '*'), '+'), zero))); };
export const plus = (a: Matrix, b: Matrix, o: '+' | '-'): Matrix => { if (a.length !== b.length || a[0]!.length !== b[0]!.length) throw new CalcError('shape'); return a.map((r, i) => r.map((v, j) => op(v, b[i]![j]!, o))); };
export const transpose = (a: Matrix): Matrix => a[0]!.map((_, j) => a.map((r) => r[j]!));
export function inverse(a: Matrix): { value: Matrix; steps: RowStep[] } {
  if (a.length !== a[0]!.length) throw new CalcError('square');
  const n = a.length, r = reduceRows(a.map((row, i) => [...row, ...row.map((_, j) => (i === j ? one : zero))]), n);
  if (r.pivots.length < n) throw new CalcError('singular');
  return { value: r.form.map((row) => row.slice(n)), steps: r.steps };
}
/** √(p/q) as a√b/c, exactly. */
export function root(v: F): J {
  const square = (n: bigint): [bigint, bigint] => { let out = 1n, rest = n; for (let p = 2n; p * p <= rest && p < 20000n; p++) while (rest % (p * p) === 0n) { rest /= p * p; out *= p; } const s = BigInt(Math.round(Math.sqrt(Number(rest)))); return s * s === rest ? [out * s, 1n] : [out, rest]; };
  const [a, b] = square(v.n * v.d), k = reduce({ n: a, d: v.d });
  if (v.n === 0n) return 0;
  const r: J = ['Sqrt', toJ(whole(b))];
  return b === 1n ? toJ(k) : k.n === 1n && k.d === 1n ? r : ['Multiply', toJ(k), r];
}
export { gcd };
