import { gcd } from '../core/arithmetic';
import { CalcError } from '../core/errors';
import { breaks } from '../graph/analyse';
import { usesX, type Compare, type Expr } from '../graph/parse';
import { guesses, same, solves } from './checks';
import { curve, decimals, delicate, frame, isAlgebraic, isRational, isPolynomial, lettersOf, line, match, once, relabel, relation, round, scan, spread, steps, swap, tidy, wavy } from './common';
import { evaluate, real, rough, toJson, type J } from './json';
import * as L from './linear';
import type { Answer, CasContext, CasTool } from './types';

const reach = 50;
const minus = (a: Expr, b: Expr): Expr => ({ k: 'bin', op: '-', a, b });

/**
 * The exact period when x only appears inside sines, cosines and company, each
 * with a multiple of x plus a constant. Null otherwise.
 */
function period(e: Expr): { n: number; j: J } | null {
  const rates: L.F[] = [];
  const look = (n: Expr): boolean => {
    if (!usesX(n)) return true;
    switch (n.k) {
      case 'neg': return look(n.a);
      case 'bin': return look(n.a) && look(n.b);
      case 'fn': {
        if (!['sin', 'cos', 'tan', 'sec', 'csc', 'cot'].includes(n.name)) return n.args.every(look);
        const a = n.args[0]!, shifted = L.linear(a) ?? (a.k === 'bin' && '+-'.includes(a.op) ? (usesX(a.b) ? null : L.linear(a.a)) : null), k = shifted?.get('x');
        if (!k || L.is0(k)) return false;
        rates.push(k.n < 0n ? { n: -k.n, d: k.d } : k);
        return true;
      }
      default: return false;
    }
  };
  if (!look(e) || !rates.length) return null;
  // 2π over the greatest common rate, then the smallest part that still repeats.
  const g = rates.reduce((a, b) => ({ n: gcd(a.n * b.d, b.n * a.d), d: a.d * b.d })), { f } = curve(e);
  for (const part of [6n, 4n, 3n, 2n, 1n]) {
    const p = L.op({ n: 2n * g.d, d: g.n * part }, L.one, '*'), n = L.toN(p) * Math.PI;
    if ([0.123, 0.77, 1.31, 2.03, 2.9, 4.4, 5.7].every((x) => { const a = f(x), b = f(x + n); return (Number.isNaN(a) && Number.isNaN(b)) || Math.abs(a - b) < 1e-9 * (1 + Math.abs(a)); })) return { n, j: p.n === 1n && p.d === 1n ? 'Pi' : ['Multiply', L.toJ(p), 'Pi'] };
  }
  return null;
}

const substitute = (e: Expr, v: L.F): Expr => { const n: Expr = { k: 'bin', op: '/', a: { k: 'num', v: Number(v.n) }, b: { k: 'num', v: Number(v.d) } }; const go = (q: Expr): Expr => (q.k === 'x' ? n : q.k === 'neg' ? { ...q, a: go(q.a) } : q.k === 'bin' ? { ...q, a: go(q.a), b: go(q.b) } : q); return go(e); };
/** a, b and c, read exactly from the values of the polynomial; null for anything else. */
function quadratic(e: Expr): [L.F, L.F, L.F] | null {
  if (!isRational(e) || delicate(e).length) return null;
  const at = (n: number, d = 1) => L.rational(substitute(e, L.op(L.whole(n), L.whole(d), '/'))), half = L.op(L.one, L.whole(2), '/'), [z, u, m, t, w] = [at(0), at(1), at(-1), at(3), at(5, 7)];
  if (!z || !u || !m || !t || !w) return null;
  const a = L.op(L.op(L.op(u, m, '+'), half, '*'), z, '-'), b = L.op(L.op(u, m, '-'), half, '*'), value = (x: L.F) => L.op(L.op(L.op(L.op(a, x, '*'), b, '+'), x, '*'), z, '+'), far = at(11);
  const same0 = (p: L.F, q: L.F) => L.is0(L.op(p, q, '-'));
  return !L.is0(a) && !L.is0(b) && far && same0(value(L.whole(3)), t) && same0(value(L.op(L.whole(5), L.whole(7), '/')), w) && same0(value(L.whole(11)), far) ? [a, b, z] : null;
}
/** The formula, filled in the way it's taught. */
function formula(c: CasContext, [p, q, r]: [L.F, L.F, L.F], name: string): NonNullable<Answer['steps']> {
  const w = (v: L.F) => line(c, L.toJ(v)), k = (v: L.F) => (v.n < 0n ? `( ${w(v)} )` : w(v)), delta = L.op(L.op(q, q, '*'), L.op(L.op(L.whole(4), p, '*'), r, '*'), '-'), twice = L.op(L.whole(2), p, '*');
  return [
    { key: 'coefficients', math: `a = ${w(p)} "\u2003" b = ${w(q)} "\u2003" c = ${w(r)}` },
    { key: 'discriminant', math: `{ b }^{ «2» } - «4» a c = { ${k(q)} }^{ «2» } - «4» * ${k(p)} * ${k(r)} = ${w(delta)}` },
    { key: 'quadratic', math: `${name} = frac{ - b ± sqrt{ { b }^{ «2» } - «4» a c } }{ «2» a } = frac{ ${w(L.op(q, L.whole(-1), '*'))} ± sqrt{ ${w(delta)} } }{ ${w(twice)} }` },
  ];
}

interface Found { real: J[]; complex: J[]; every: boolean; complete: boolean; period: ReturnType<typeof period>; steps: Answer['steps'] & object; stretch: boolean; full?: { period: ReturnType<typeof period>; real: J[] } }
/** Roots of left = right, each one checked by substitution. */
async function roots(c: CasContext, l: Expr, r: Expr, names: string[]): Promise<Found> {
  const left = toJson(l), right = toJson(r), diff = minus(l, r), none = { real: [], complex: [], every: false, complete: true, period: null, steps: [], stretch: false };
  if ((same(left, right, names) ?? 0) >= 6 && (await c.ask('apply', { op: 'Simplify', e: ['Subtract', left, right] })) === 0) return { ...none, every: true };
  const got = await c.ask('solve', { left, right }), list = got.roots ?? [], seen: { re: number; im: number }[] = [];
  const good = list.filter((j) => {
    const v = evaluate(j, guesses(names, 0));
    if (!Number.isFinite(v.re) || ![0, 1].every((k) => { const env = guesses(names, k); return solves(left, right, { ...env, x: evaluate(j, env) }); })) return false;
    if (seen.some((s) => Math.hypot(s.re - v.re, s.im - v.im) < 1e-9 * (1 + Math.hypot(v.re, v.im)))) return false;
    seen.push(v);
    return true;
  });
  const isReal = (j: J) => Math.abs(evaluate(j, guesses(names, 0)).im) < 1e-9;
  // Nothing can escape when x is undone one operation at a time, or when all the algebra ends in a polynomial.
  const settled = isRational(diff) || isAlgebraic(diff) || once(diff);
  const out: Found = { real: good.filter(isReal), complex: good.filter((j) => !isReal(j)), every: false, complete: !!got.roots && settled, period: null, steps: steps(c, got.steps), stretch: false };
  if (names.length) return { ...out, complete: !!got.roots };

  const k = curve(diff), p = period(diff), trig = wavy(diff), name1 = (x: number): J => (trig ? round(x) : undefined) ?? tidy(x);
  if (p) {
    const here = scan(k, -p.n * 1e-4, p.n * (1 - 1e-4));
    if (here) {
      out.period = p;
      const known = out.real.map((j) => ({ j, at: ((real(j) % p.n) + p.n) % p.n }));
      out.real = here.map((x) => known.find((q) => Math.abs(q.at - x) < 1e-7 || Math.abs(q.at - x - p.n) < 1e-7)?.j ?? name1(x));
      out.complete = true;
      out.full = { period: p, real: out.real };
      // π/4 + 2πk and 5π/4 + 2πk are π/4 + πk.
      for (const m of [6, 5, 4, 3, 2]) {
        const part = p.n / m;
        if (here.length < m || !here.every((x) => here.some((y) => { const d = Math.abs(((x + part) % p.n) - y); return d < 1e-7 || Math.abs(d - p.n) < 1e-7; }))) continue;
        const keep = here.map((x) => x < part - 1e-7);
        out.real = out.real.filter((_, i) => keep[i]);
        out.period = { n: part, j: round(part) ?? tidy(part) };
        break;
      }
    }
    return out;
  }
  // A search of its own, in case the engine missed any.
  const extra = scan(k, -reach, reach);
  // x written once and nothing found: the far ends are looked at too before saying there is nothing.
  if (!got.roots && once(diff) && !extra?.length && !out.stretch) { const far = [-1, 1].flatMap((g) => Array.from({ length: 600 }, (_, i) => k.f(g * 10 ** (i - 300)))).filter((y) => !Number.isNaN(y)); if (far.every((y) => y > 0) || far.every((y) => y < 0)) out.complete = true; }
  if (extra === null) out.stretch = true;
  for (const x of extra ?? []) if (match(x, out.real) === undefined) { const j = name1(x); out.real.push(j); if (!isPolynomial(diff) || out.real.length > 40) out.complete = false; }
  out.real.sort((a, b) => real(a) - real(b));
  return out;
}

async function equation(c: CasContext, l: Expr, r: Expr, name: string, names: string[]): Promise<Answer> {
  const s = await roots(c, l, r, names), w = (j: J) => line(c, j, name), diff = minus(l, r);
  if (s.every) return { label: 'solutions', words: 'everyValue', kind: 'exact', check: { key: 'checkedPoints', n: 16 }, notes: [{ key: 'whereDefined' }] };
  if (s.stretch) return { label: 'solutions', words: 'wholeStretch', kind: 'open', plot: { curves: [{ e: l, color: 0 }, { e: r, color: 1 }], x: [-5, 5], y: frame([{ e: l, color: 0 }, { e: r, color: 1 }], [-5, 5]) } };
  if (s.real.length > 9) { s.real = [...s.real].sort((a, b) => Math.abs(real(a)) - Math.abs(real(b))).slice(0, 9).sort((a, b) => real(a) - real(b)); s.complete = false; }
  const square = names.length ? null : quadratic(diff), shown = square ? formula(c, square, name) : s.steps.map((q) => ({ ...q, math: relabel(q.math, name) }));
  const marks = s.real.map((j) => ({ x: real(j), y: 0, label: `${name} = ${decimals(c, j) ?? c.f.n(real(j))}` })).slice(0, 12), xs = spread(marks.map((m) => m.x), 3.5);
  const plot = (() => { const curves = r.k === 'num' && r.v === 0 ? [{ e: l, color: 0 }] : [{ e: l, color: 0 }, { e: r, color: 1 }], { f } = curve(l); const m = marks.map((q) => ({ ...q, y: f(q.x) })); return { curves, x: xs, y: frame(curves, xs, m.map((q) => q.y)), marks: m }; })();
  const complexRows = s.complex.length ? [{ label: 'complexSolutions' as const, math: s.complex.map(w).join(' " " ') }] : [];
  if (names.length) { const all = [...s.real, ...s.complex]; return all.length ? { label: 'solutions', main: all.map((j) => `${name} = ${w(j)}`), kind: all.some(rough) ? 'near' : 'exact', steps: shown, check: { key: 'checkedSubstitution' }, notes: [{ key: 'whereDefined' }] } : { label: 'solutions', words: 'notFound', kind: 'open' }; }
  const near = s.real.some(rough), base = { label: 'solutions' as const, steps: shown, rows: complexRows, plot };
  if (!s.real.length) return { ...base, words: 'noReal', kind: s.complete ? 'exact' : 'open', notes: s.complete ? [] : [{ key: 'searched' }], ...(s.complex.length ? { check: { key: 'checkedSubstitution' as const } } : {}) };
  const turn = s.period ? ` + ${s.period.j === 'Pi' ? 'pi' : w(s.period.j)} k` : '';
  const main = s.real.map((j) => `${name} ${rough(j) ? '~' : '='} ${real(j) === 0 && turn ? turn.slice(3) : w(j) + turn}`);
  const dec = s.real.map((j) => decimals(c, j)).filter(Boolean);
  return { ...base, main, kind: near ? (s.complete ? 'near' : 'open') : s.complete ? 'exact' : 'open', check: { key: 'checkedSubstitution' }, ...(dec.length && !near && !s.period ? { decimal: s.real.map((j) => decimals(c, j) ?? c.f.n(real(j))).join(c.sep.decimal === ',' ? '; ' : ', ') } : {}), notes: [...(s.period ? [{ key: 'anyInteger' as const }] : []), ...(s.complete ? [] : [{ key: 'searched' as const }])] };
}

const holds = { '<': (a: number, b: number) => a < b, '<=': (a: number, b: number) => a <= b, '>': (a: number, b: number) => a > b, '>=': (a: number, b: number) => a >= b, '=': (a: number, b: number) => a === b };
async function inequality(c: CasContext, l: Expr, r: Expr, o: Compare, name: string): Promise<Answer> {
  const diff = minus(l, r), s = await roots(c, l, r, []);
  if (s.full) Object.assign(s, s.full);
  const k = curve(diff), p = s.period, span = p ? [0, p.n] as const : [-reach, reach] as const;
  if (s.stretch) return { label: 'solutionSet', words: 'notSettled', kind: 'open', plot: { curves: [{ e: diff, color: 0 }], x: [-5, 5], y: frame([{ e: diff, color: 0 }], [-5, 5]) } };
  const known: J[] = [...s.real, ...(p ? [0, p.j] as J[] : [])];
  const places: number[] = [];
  for (const e of delicate(diff)) { const q = await c.ask('solve', { left: toJson(e), right: 0 }).catch(() => null); const found = (q?.roots ?? []).filter((j) => Number.isFinite(real(j))); known.push(...found); places.push(...found.map((j) => real(j))); }
  const cuts = breaks(k, { from: span[0] - 1e-3, to: span[1] + 1e-3 }), raw = s.every ? [] : [...s.real.map((j) => (p ? ((real(j) % p.n) + p.n) % p.n : real(j))), ...cuts.map((b) => b.x), ...(p ? [] : places)];
  const points = [...new Set(raw.sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1]! > 1e-8 * (1 + Math.abs(x))))].filter((x) => !p || (x > 1e-9 && x < p.n - 1e-9));
  const wall = (x: number) => cuts.some((b) => b.kind === 'asymptote' && Math.abs(b.x - x) < 1e-8 * (1 + Math.abs(x)));
  const ok = (x: number) => { const v = k.f(x); return !Number.isNaN(v) && holds[o](v, 0); };
  // At a root the computed height is only nearly zero, so it counts as zero.
  const at = (x: number) => !wall(x) && (s.real.some((j) => Math.abs((p ? ((real(j) % p.n) + p.n) % p.n : real(j)) - x) < 1e-8 * (1 + Math.abs(x))) ? !Number.isNaN(k.f(x)) || Number.isFinite(k.f(x + 1e-9)) || Number.isFinite(k.f(x - 1e-9)) ? o.includes('=') : false : ok(x));
  const far = p ? [0, p.n] : [-Infinity, Infinity], ends = [far[0]!, ...points, far[1]!];
  const parts: { a: number; b: number; ca: boolean; cb: boolean }[] = [];
  for (let i = 0; i + 1 < ends.length; i++) {
    const a = ends[i]!, b = ends[i + 1]!, m = !Number.isFinite(a) ? (Number.isFinite(b) ? b - 1.37 : 0.37) : !Number.isFinite(b) ? a + 1.37 : (a + b) / 2;
    if (i && at(a)) { const last = parts.at(-1); if (last && last.b === a) last.cb = true; else parts.push({ a, b: a, ca: true, cb: true }); }
    if (!ok(m)) continue;
    const last = parts.at(-1);
    if (last && last.b === a && last.cb) last.b = b; else parts.push({ a, b, ca: false, cb: false });
    parts.at(-1)!.cb = false;
  }
  if (p) { const f0 = at(0) || ok(0); if (parts[0]?.a === 0 && f0) parts[0].ca = true; }
  const j = (x: number): J => (x === Infinity ? 'PositiveInfinity' : x === -Infinity ? 'NegativeInfinity' : match(x, known) ?? (p ? round(x) : undefined) ?? tidy(x)), w = (x: number) => line(c, j(x), name);
  const near = parts.some((q) => [q.a, q.b].some((x) => Number.isFinite(x) && rough(j(x)))), complete = s.complete;
  const base = { label: 'solutionSet' as const, kind: complete ? (near ? 'near' as const : 'exact' as const) : 'open' as const, steps: [], notes: [...(p ? [{ key: 'repeats' as const, math: line(c, p.j) }] : []), ...(complete ? [] : [{ key: 'searched' as const }])], check: { key: 'checkedIntervals' as const, n: ends.length - 1 } };
  const xs = p ? [-0.2 * p.n, p.n * 1.2] as [number, number] : spread(points), plot = { curves: [{ e: diff, color: 0 }], x: xs, y: frame([{ e: diff, color: 0 }], xs), marks: points.filter((x) => Number.isFinite(k.f(x)) && Math.abs(k.f(x)) < 1e-6).slice(0, 12).map((x) => ({ x, y: 0 })) };
  if (!parts.length) return { ...base, words: 'noReal', plot };
  if (parts.length === 1 && parts[0]!.a === -Infinity && parts[0]!.b === Infinity) return { ...base, words: 'everyValue', plot };
  return { ...base, main: [`${name} "∈" ${parts.map((q) => (q.a === q.b ? `"{" ${w(q.a)} "}"` : `iv${q.ca ? 'c' : 'o'}${q.cb ? 'c' : 'o'}{ ${w(q.a)} }{ ${w(q.b)} }`)).join(' union ')}`], plot, rows: points.length ? [{ label: 'turningPoints', math: points.map(w).join(' " " ') }] : [], figure: numberLine(parts, c.f.n) };
}
function numberLine(parts: { a: number; b: number; ca: boolean; cb: boolean }[], n: (x: number) => string): string {
  const fin = parts.flatMap((p) => [p.a, p.b]).filter(Number.isFinite), lo = Math.min(...fin), hi = Math.max(...fin), pad = (hi - lo || 2) * 0.35, X = (x: number) => (x === -Infinity ? 0 : x === Infinity ? 400 : 20 + ((x - lo + pad) / (hi - lo + 2 * pad)) * 360), r = (x: number) => Math.round(x * 10) / 10;
  const bars = parts.map((p) => `<path class="run" d="M${r(X(p.a))} 22H${r(X(p.b))}"/>`).join(''), ends = parts.flatMap((p) => [[p.a, p.ca], [p.b, p.cb]] as [number, boolean][]).filter(([x]) => Number.isFinite(x));
  return `<svg viewBox="0 0 400 54" role="img" aria-label="${parts.map((p) => `${p.ca ? '[' : '('}${n(p.a)}; ${n(p.b)}${p.cb ? ']' : ')'}`).join(' ∪ ').replace(/NaN|Infinity/g, '∞')}" direction="ltr"><path class="thin" d="M0 22H400"/>${bars}${ends.map(([x, full]) => `<circle class="${full ? 'full' : 'hollow'}" cx="${r(X(x))}" cy="22" r="5.500"/><text x="${r(X(x))}" y="48" text-anchor="middle">${n(x)}</text>`).join('')}</svg>`;
}

export const equationSolver: CasTool = {
  id: 'equation-solver', category: 'algebra',
  fields: [{ id: 'equation', kind: 'expression', label: 'equation', value: 'x^2-5x+6=0' }, { id: 'unknown', kind: 'expression', label: 'unknown', optional: true }],
  examples: [{ equation: '2x^2+3x-5=0' }, { equation: 'sqrt(x+3)=x-3' }, { equation: '2sin(x)=1' }, { equation: 'e^(2x)=5' }, { equation: '(x-1)/(x+2)>=3' }, { equation: 'x^3-2=0' }, { equation: 'a x^2+b x+c=0', unknown: 'x' }, { equation: 'cos(x)=x' }],
  async compute(c) {
    const r = relation(c, 'equation'), all = lettersOf(...r.terms), wish = c.text('unknown');
    if (r.ops.length > 1) throw new CalcError('relation', 'equation');
    if (wish && !/^[a-zA-Z]$/.test(wish)) throw new CalcError('letters', 'unknown');
    const name = wish || (all.includes('x') || !all.length ? 'x' : all[0]!), others = all.filter((n) => n !== name);
    const l = swap(r.terms[0]!, name), q = r.terms[1] ? swap(r.terms[1], name) : { k: 'num' as const, v: 0 };
    if (!usesX(l) && !usesX(q)) throw new CalcError('letters', wish ? 'unknown' : 'equation');
    const inside = others.map((n) => n);
    if (!r.ops.length || r.ops[0] === '=') return equation(c, l, q, name, inside);
    if (others.length) throw new CalcError('letters', 'equation');
    return inequality(c, l, q, r.ops[0]!, name);
  },
};

// ---------------------------------------------------------------- systems
export const rowStep = (s: L.RowStep, c: CasContext): string => {
  const R = (i: number) => `R_{${i + 1}}`, by = line(c, L.toJ(s.by.n < 0n ? { n: -s.by.n, d: s.by.d } : s.by)), one = s.by.d === 1n && (s.by.n === 1n || s.by.n === -1n);
  return s.kind === 'swap' ? `${R(s.row)} "↔" ${R(s.from)}` : s.kind === 'scale' ? `${s.by.n < 0n ? '- ' : ''}${one ? '' : `${by} `}${R(s.row)} to ${R(s.row)}` : `${R(s.row)} ${s.by.n < 0n ? '-' : '+'} ${one ? '' : `${by} `}${R(s.from)} to ${R(s.row)}`;
};
export const matrix = (m: L.Matrix, c: CasContext, kind: 'mat' | 'aug' | 'duo' = 'mat') => `${kind}{ ${m[0]!.length} }{ ${m.flat().map((v) => `{ ${line(c, L.toJ(v))} }`).join(' ')} }`;

export const systems: CasTool = {
  id: 'systems-of-equations', category: 'algebra',
  fields: [{ id: 'equations', kind: 'lines', label: 'equations', value: 'x+y=5\n2x-y=1' }],
  examples: [{ equations: 'x+y+z=6\nx-y+z=2\n2x+y-z=1' }, { equations: 'x+2y=4\n2x+4y=8' }, { equations: 'x^2+y^2=25\nx-y=1' }, { equations: 'x+y=1\nx+y=3' }],
  async compute(c) {
    const texts = c.text('equations').split('\n').map((t) => t.trim()).filter(Boolean);
    if (!texts.length) throw new CalcError('required', 'equations');
    if (texts.length > 6) throw new CalcError('big', 'equations');
    const rel = texts.map((t) => relation(c, 'equations', t));
    if (rel.some((r) => r.ops.length !== 1 || r.ops[0] !== '=')) throw new CalcError('relation', 'equations');
    const names = lettersOf(...rel.flatMap((r) => r.terms));
    if (!names.length || names.length > 6) throw new CalcError('letters', 'equations');
    const rows = rel.map((r) => L.linear(minus(r.terms[0]!, r.terms[1]!)));
    if (rows.every((r) => r !== null)) {
      const m = rows.map((r) => [...names.map((n) => r!.get(n) ?? L.zero), L.op(r!.get('') ?? L.zero, L.whole(-1), '*')]), { form, pivots, steps: done } = L.reduceRows(m, names.length);
      const shown = [{ key: 'asMatrix' as const, math: matrix(m, c, 'aug') }, ...done.map((s) => ({ math: `${rowStep(s, c)} "  " ${matrix(s.after, c, 'aug')}` }))];
      const base = { label: 'solution' as const, kind: 'exact' as const, steps: shown, ...plane(names, m) };
      if (form.some((r) => r.slice(0, -1).every(L.is0) && !L.is0(r.at(-1)!))) return { ...base, words: 'noSolution', notes: [{ key: 'contradiction' }] };
      const free = names.filter((_, i) => !pivots.includes(i));
      const main = pivots.map((p, i) => `${names[p]} = ${line(c, ['Add', L.toJ(form[i]!.at(-1)!), ...free.map((n): J => ['Multiply', L.toJ(L.op(form[i]![names.indexOf(n)]!, L.whole(-1), '*')), n])].filter((t, k) => k === 0 || !Array.isArray(t) || typeof t === 'string' || (t as J[])[1] !== 0) as J).replace(/^«0» \+ /, '').replace(/^«0» - /, '- ')}`);
      const dec = free.length ? undefined : form.slice(0, pivots.length).some((r) => r.at(-1)!.d !== 1n) ? pivots.map((p, i) => `${names[p]} = ${c.f.n(L.toN(form[i]!.at(-1)!))}`).join('   ') : undefined;
      return { ...base, main, check: { key: 'checkedSubstitution' }, ...(dec ? { decimal: dec } : {}), notes: free.length ? [{ key: 'freeLetters', math: free.join(' , ') }] : [] };
    }
    const eqs = rel.map((r): [J, J] => [toJson(r.terms[0]!), toJson(r.terms[1]!)]), got = await c.ask('system', { equations: eqs, names });
    const good = (got ?? []).filter((s) => { const env = Object.fromEntries(names.map((n) => [n, evaluate(s[n]!)])); return Object.values(env).every((v) => Number.isFinite(v.re)) && eqs.every(([a, b]) => solves(a, b, env)); });
    const real2 = good.filter((s) => names.every((n) => Number.isFinite(real(s[n]!))));
    if (!real2.length) return { label: 'solution', words: 'notFound', kind: 'open' };
    return { label: 'solution', main: real2.map((s) => names.map((n) => `${n} ${rough(s[n]!) ? '~' : '='} ${line(c, s[n]!)}`).join(' " " ')), kind: 'open', check: { key: 'checkedSubstitution' }, notes: [{ key: 'maybeMore' }] };
  },
};
/** Two unknowns: each equation is a line that can be drawn. */
function plane(names: string[], m: L.Matrix): Pick<Answer, 'plot'> {
  if (names.length !== 2 || m.some((r) => L.is0(r[1]!))) return {};
  const num = (v: L.F): Expr => { const n: Expr = { k: 'bin', op: '/', a: { k: 'num', v: Math.abs(Number(v.n)) }, b: { k: 'num', v: Number(v.d) } }; return v.n < 0n ? { k: 'neg', a: n } : n; };
  const curves = m.slice(0, 5).map((r, i) => ({ e: minus(num(L.op(r[2]!, r[1]!, '/')), { k: 'bin', op: '*', a: num(L.op(r[0]!, r[1]!, '/')), b: { k: 'x' } }), color: i }));
  const { form, pivots } = L.reduceRows(m, 2), hit = pivots.length === 2 && form.every((r, i) => i < 2 || L.is0(r[2]!)) ? { x: L.toN(form[0]![2]!), y: L.toN(form[1]![2]!) } : null, x = spread(hit ? [hit.x] : [], 5);
  return { plot: { curves, x, y: frame(curves, x, hit ? [hit.y] : []), marks: hit ? [{ ...hit, label: '', color: 4 }] : [] } };
}
