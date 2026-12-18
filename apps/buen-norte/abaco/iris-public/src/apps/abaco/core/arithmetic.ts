import { CalcError } from './errors';
import { clean, finite } from './number';

const over = (a: number, b: number, field: string): number => { if (b === 0) throw new CalcError('divZero', field); return finite(clean(a / b)); };

export const percentOf = (p: number, whole: number) => finite(clean((p * whole) / 100));
export const whatPercent = (part: number, whole: number) => over(part * 100, whole, 'whole');
export const wholeFrom = (part: number, p: number) => over(part * 100, p, 'percent');
export const percentChange = (from: number, to: number) => over((to - from) * 100, Math.abs(from), 'from');
export const applyChange = (from: number, p: number) => finite(clean(from * (1 + p / 100)));
/** Discounts in a row multiply: 20% and then 10% is 28%, not 30%. */
export const chain = (...ps: number[]) => clean(100 - 100 * ps.reduce((k, p) => k * (1 - p / 100), 1));
export const ruleOfThree = (a: number, b: number, c: number, inverse: boolean) => (inverse ? over(a * b, c, 'c') : over(b * c, a, 'a'));

// ---------------------------------------------------------------- fractions
export interface Fraction { n: bigint; d: bigint }
const abs = (x: bigint) => (x < 0n ? -x : x);
export const gcd = (a: bigint, b: bigint): bigint => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; };

export function reduce({ n, d }: Fraction): Fraction {
  if (d === 0n) throw new CalcError('divZero');
  const g = gcd(n, d) || 1n, s = d < 0n ? -1n : 1n;
  return { n: (s * n) / g, d: (s * d) / g };
}
/** 2 1/3 is 7/3 and -2 1/3 is -7/3. Not simplified, to show the working. */
export function improper(whole: bigint, n: bigint, d: bigint): Fraction {
  if (d === 0n) throw new CalcError('divZero');
  if (d < 0n) { n = -n; d = -d; }
  return { n: whole < 0n ? whole * d - n : whole * d + n, d };
}
export type FractionOp = '+' | '-' | '*' | '/';
export function operate(a: Fraction, b: Fraction, op: FractionOp): Fraction {
  switch (op) {
    case '+': return { n: a.n * b.d + b.n * a.d, d: a.d * b.d };
    case '-': return { n: a.n * b.d - b.n * a.d, d: a.d * b.d };
    case '*': return { n: a.n * b.n, d: a.d * b.d };
    case '/': if (b.n === 0n) throw new CalcError('divZero'); return b.n < 0n ? { n: -a.n * b.d, d: -a.d * b.n } : { n: a.n * b.d, d: a.d * b.n };
  }
}
export function toNumber({ n, d }: Fraction): number {
  // Whole part first, so long numerators keep their digits.
  const w = n / d, r = n % d;
  const scale = 10n ** 20n;
  return Number(w) + Number((r * scale) / d) / 1e20;
}
