import { CalcError } from '../core/errors';
import { breaks, zeros } from '../graph/analyse';
import { compile, type Compiled } from '../graph/compile';
import { letters, parseRelation, usesX, type Condition, type Expr } from '../graph/parse';
import type { StepKey } from '../i18n/cas';
import { head, mentions, real, rough, toExpr, write, type J } from './json';
import type { Step } from './ops';
import { same } from './checks';
import type { Answer, CasContext, Plot } from './types';

/** Anything typed by a person, with the error attached to its field. */
export function relation(c: CasContext, id: string, text = c.text(id)): Condition {
  try { return parseRelation(text, c.sep); } catch (e) { throw e instanceof CalcError ? new CalcError(e.problem, id, e.detail) : e; }
}
export function expression(c: CasContext, id: string, text = c.text(id)): Expr {
  const r = relation(c, id, text);
  if (r.ops.length) throw new CalcError('relation', id);
  return r.terms[0]!;
}
export const lettersOf = (...es: Expr[]): string[] => { const s = new Set<string>(); for (const e of es) { letters(e).params.forEach((n) => s.add(n)); if (usesX(e)) s.add('x'); } return [...s].sort((a, b) => (a === 'x' ? -1 : b === 'x' ? 1 : a < b ? -1 : 1)); };

/** Inside, the unknown is always x. A problem in t changes places with it. */
export function swap(e: Expr, name: string): Expr {
  if (name === 'x') return e;
  const go = (n: Expr): Expr => {
    switch (n.k) {
      case 'x': return { k: 'par', name };
      case 'par': return n.name === name ? { k: 'x' } : n;
      case 'neg': case 'fact': return { ...n, a: go(n.a) };
      case 'bin': return { ...n, a: go(n.a), b: go(n.b) };
      case 'fn': return { ...n, args: n.args.map(go) };
      default: return n;
    }
  };
  return go(e);
}
/** The same swap on the way out, in anything already written. */
export const relabel = (s: string, name: string): string => (name === 'x' ? s : s.replace(/«[^»]*»|"[^"]*"|[a-zA-Z]+/g, (k) => (k === 'x' ? name : k === name ? 'x' : k)));

/** A function of one letter, plus other letters left as they are. */
export function functionOf(c: CasContext, id: string): { e: Expr; name: string; others: string[] } {
  const e = expression(c, id), all = lettersOf(e), name = all.includes('x') || !all.length ? 'x' : all[0]!;
  return { e: swap(e, name), name, others: all.filter((n) => n !== name) };
}
/** A constant such as 2, π/3 or ∞, as the engine and as a figure. */
export function constant(c: CasContext, id: string): { e: Expr | null; n: number; infinite: boolean } {
  const t = c.text(id).replace(/\s/g, '');
  const m = /^([+-−]?)(∞|inf(inity)?|oo)$/i.exec(t);
  if (m) return { e: null, n: m[1] && m[1] !== '+' ? -Infinity : Infinity, infinite: true };
  const e = expression(c, id);
  if (lettersOf(e).length) throw new CalcError('letters', id);
  const n = curve(e).f(0);
  if (Number.isNaN(n)) throw new CalcError('domain', id);
  return { e, n, infinite: false };
}
export const curve = (e: Expr): Compiled => compile(e, { deg: false, param: () => NaN, fn: () => undefined });
export const curveOf = (j: J): Compiled | null => { try { return curve(toExpr(j)); } catch { return null; } };

// ---------------------------------------------------------------- shapes
export const isPolynomial = (e: Expr): boolean => isRational(e) && !delicate(e).length;
export const isRational = (e: Expr): boolean => {
  if (!usesX(e)) return true;
  switch (e.k) {
    case 'x': return true;
    case 'neg': return isRational(e.a);
    case 'bin': return e.op === '^' ? ((e.b.k === 'num' && Number.isInteger(e.b.v)) || (e.b.k === 'neg' && e.b.a.k === 'num' && Number.isInteger(e.b.a.v))) && isRational(e.a) : isRational(e.a) && isRational(e.b);
    default: return false;
  }
};
/** Rational apart from roots and absolute values: squaring it enough times leaves a polynomial. */
export const isAlgebraic = (e: Expr): boolean => isRational(e) || (e.k === 'fn' && ['sqrt', 'abs', 'cbrt'].includes(e.name) ? isAlgebraic(e.args[0]!) : e.k === 'neg' ? isAlgebraic(e.a) : e.k === 'bin' && e.op !== '^' && isAlgebraic(e.a) && isAlgebraic(e.b));
/** x written a single time. */
export const once = (e: Expr): boolean => count(e) === 1;
const count = (e: Expr): number => (e.k === 'x' ? 1 : e.k === 'neg' || e.k === 'fact' ? count(e.a) : e.k === 'bin' ? count(e.a) + count(e.b) : e.k === 'fn' ? (['sin', 'cos', 'tan', 'sec', 'csc', 'cot'].includes(e.name) ? 2 : 1) * e.args.reduce((s, a) => s + count(a), 0) : 0);
/** Parts whose zeros can break the function: denominators, and what sits inside roots and logarithms. */
export function delicate(e: Expr, out: Expr[] = []): Expr[] {
  switch (e.k) {
    case 'neg': case 'fact': delicate(e.a, out); break;
    case 'bin': delicate(e.a, out); delicate(e.b, out); if (e.op === '/' && usesX(e.b)) out.push(e.b); if (e.op === '^' && !(e.b.k === 'num' && e.b.v > 0) && usesX(e.a)) out.push(e.a); break;
    case 'fn': e.args.forEach((a) => delicate(a, out)); if (['sqrt', 'root', 'ln', 'log'].includes(e.name) && usesX(e.args[0]!)) out.push(e.args[0]!); break;
  }
  return out;
}
/** Real zeros in a window, leaving out places where the function isn't defined. */
export function scan(k: Compiled, from: number, to: number): number[] | null {
  const cuts = breaks(k, { from, to });
  return zeros(k.f, { from, to })?.map((z) => z.x).filter((x) => !cuts.some((b) => Math.abs(b.x - x) < 1e-6 * (1 + Math.abs(x)) && (b.at === null || b.kind === 'asymptote'))) ?? null;
}
/** A figure found by search, written exactly when a known exact value is the same. */
export const match = (x: number, known: readonly J[]): J | undefined => known.find((j) => Math.abs(real(j) - x) <= 1e-7 * (1 + Math.abs(x)));
/** kπ/24 and company, for anything built on sines. */
export const round = (x: number): J | undefined => { if (Math.abs(x) < 1e-9) return 0; for (const d of [1, 2, 3, 4, 5, 6, 8, 10, 12, 24]) { const n = Math.round((x / Math.PI) * d); if (n && Math.abs((x / Math.PI) * d - n) < 1e-8 * (1 + Math.abs(n))) return d === 1 ? (n === 1 ? 'Pi' : ['Multiply', n, 'Pi']) : ['Multiply', ['Rational', n, d], 'Pi']; } return undefined; };
export const wavy = (e: Expr): boolean => (e.k === 'fn' ? ['sin', 'cos', 'tan', 'sec', 'csc', 'cot'].includes(e.name) || e.args.some(wavy) : e.k === 'neg' || e.k === 'fact' ? wavy(e.a) : e.k === 'bin' ? wavy(e.a) || wavy(e.b) : false);
/** Where |u| and ⌊u⌋ bend: smooth pieces on each side. */
export function bends(e: Expr, out: Expr[] = []): Expr[] {
  if (e.k === 'neg' || e.k === 'fact') bends(e.a, out); else if (e.k === 'bin') { bends(e.a, out); bends(e.b, out); } else if (e.k === 'fn') { e.args.forEach((a) => bends(a, out)); if (e.name === 'abs' && usesX(e)) out.push(e.args[0]!); }
  return out;
}
export const tidy = (x: number): J => { for (let d = 1; d <= 12; d++) if (Math.abs(x * d - Math.round(x * d)) < 1e-12 * (1 + Math.abs(x * d))) return d === 1 ? Math.round(x) : ['Rational', Math.round(x * d), d]; return Number(x.toPrecision(10)); };

// ---------------------------------------------------------------- answers
export const sign = (exact: boolean) => (exact ? '=' : '~');
export const decimals = (c: CasContext, j: J): string | undefined => { const n = real(j); return Number.isFinite(n) && !Number.isInteger(n) ? c.f.n(n) : undefined; };
export const line = (c: CasContext, j: J, name = 'x') => relabel(write(j, c.f), name);

/** Brackets where what follows would otherwise cut a sum in two. */
export const group = (c: CasContext, j: J, name = 'x') => (['Add', 'Subtract', 'Negate'].includes(head(j) ?? '') ? `( ${line(c, j, name)} )` : line(c, j, name));
/** The shortest of several spellings that are still the same function. */
export async function neat(c: CasContext, j: J): Promise<J> {
  const size = (q: J) => write(q, c.f).length * (q === j ? 0.8 : 1), one = await c.ask('apply', { op: 'Together', e: j }).catch(() => j), all = [j];
  for (const op of ['Factor', 'Simplify']) all.push(await c.ask('apply', { op, e: one }).catch(() => j));
  return all.filter((q) => q === j || (!rough(q) && (same(j, q) ?? 0) > 4)).sort((a, b) => size(a) - size(b))[0]!;
}
/** A window where the curve can be seen: ignores the few heights that shoot up. */
export function frame(curves: Plot['curves'], x: [number, number], include: number[] = []): [number, number] {
  const ys = curves.flatMap(({ e }) => { const { f } = curve(e); return Array.from({ length: 161 }, (_, i) => f(x[0] + ((x[1] - x[0]) * i) / 160)); }).filter(Number.isFinite).sort((a, b) => a - b);
  const at = (q: number) => ys[Math.round(q * (ys.length - 1))] ?? 0;
  let lo = Math.min(0, at(0.08), ...include), hi = Math.max(0, at(0.92), ...include);
  if (hi - lo < 1e-6) { lo -= 1; hi += 1; }
  const pad = (hi - lo) * 0.16;
  return [lo - pad, hi + pad];
}
export const spread = (xs: number[], least = 5): [number, number] => { const f = xs.filter(Number.isFinite), lo = Math.min(...f, 0), hi = Math.max(...f, 0), mid = (lo + hi) / 2, half = Math.max(least, (hi - lo) * 0.9); return [mid - half, mid + half]; };

const stepNames: [RegExp, StepKey][] = [
  [/move-terms/, 'move'], [/linear/, 'linear'], [/quadratic-formula/, 'quadratic'], [/quadratic|substitut/, 'substitute'], [/rational-roots/, 'rationalRoots'], [/polynomial-roots/, 'polynomialRoots'], [/square-both/, 'square'], [/validate|filter/, 'validate'],
  [/absolute-value-positive/, 'absPlus'], [/absolute-value-negative/, 'absMinus'], [/exponential-natural|solve\.exponential|equate-exp/, 'takeLog'], [/logarithm/, 'takeExp'], [/clear-denominators/, 'clear'], [/second-branch|negative-branch/, 'branch'], [/sine|cosine|tangent|arc/, 'inverse'],
  [/factor-zero/, 'zeroProduct'], [/back-substitute/, 'undo'], [/solve\.(expand|harmonize)|^expand/, 'expand'], [/solve\.roots/, 'roots'], [/solve\.(power|radical)/, 'takeRoot'],
  [/product-rule/, 'product'], [/quotient-rule/, 'quotient'], [/general-power/, 'generalPower'], [/power-rule/, 'power'], [/known-derivative/, 'known'], [/exponential-rule/, 'exponential'], [/sum-rule|term-by-term/, 'sum'], [/chain-rule/, 'chain'], [/constant-multiple/, 'constant'], [/cancel/, 'cancel'], [/simplify|rewrite/, 'simplify'], [/cos²|sin²|pythag/, 'pythagoras'],
];
/** The engine's own steps. One it can't name goes without words: never with made-up ones. */
export const steps = (c: CasContext, list: readonly Step[], name = 'x'): NonNullable<Answer['steps']> => list.filter((s) => !mentions(s.value, ['Solve'])).map((s) => ({ key: stepNames.find(([r]) => r.test(s.id))?.[1], math: line(c, s.value, name) })).filter((s, i, all) => !i || s.math !== all[i - 1]!.math);
