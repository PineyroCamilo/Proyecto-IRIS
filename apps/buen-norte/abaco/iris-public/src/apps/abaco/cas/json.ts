import type { Format } from '../format';
import { erf } from '../graph/compile';
import type { Expr, FnName } from '../graph/parse';

/** MathJSON, the language of the algebra engine. */
export type J = number | string | { num: string } | { fn: J[] } | { sym: string } | [string, ...J[]];

const out: Partial<Record<FnName, string>> = { sin: 'Sin', cos: 'Cos', tan: 'Tan', sec: 'Sec', csc: 'Csc', cot: 'Cot', asin: 'Arcsin', acos: 'Arccos', atan: 'Arctan', sinh: 'Sinh', cosh: 'Cosh', tanh: 'Tanh', asinh: 'Arsinh', acosh: 'Arcosh', atanh: 'Artanh', ln: 'Ln', sqrt: 'Sqrt', abs: 'Abs', sign: 'Sign', floor: 'Floor', ceil: 'Ceil', round: 'Round', min: 'Min', max: 'Max', mod: 'Mod', erf: 'Erf' };
const back = new Map(Object.entries(out).map(([k, v]) => [v!, k as FnName]));

/** 0.25 typed by a person means 1/4, so it stays exact. */
function exact(v: number): J {
  if (Number.isInteger(v)) return v;
  const [m, e = '0'] = String(v).split('e'), [w, f = ''] = m!.split('.'), p = f.length - Number(e);
  return p > 0 && p < 16 ? ['Rational', Number(w! + f), 10 ** p] : v;
}
export function toJson(e: Expr): J {
  switch (e.k) {
    case 'num': return exact(e.v);
    case 'x': return 'x';
    case 'const': return e.name === 'pi' ? 'Pi' : 'ExponentialE';
    case 'par': return e.name;
    case 'neg': return ['Negate', toJson(e.a)];
    case 'fact': return ['Factorial', toJson(e.a)];
    case 'bin': {
      const a = toJson(e.a), b = toJson(e.b);
      return [{ '+': 'Add', '-': 'Subtract', '*': 'Multiply', '/': 'Divide', '^': 'Power' }[e.op], a, b];
    }
    case 'fn': {
      const a = e.args.map(toJson);
      if (e.name === 'exp') return ['Power', 'ExponentialE', a[0]!];
      if (e.name === 'log') return a.length > 1 ? ['Log', a[0]!, a[1]!] : ['Log', a[0]!, 10];
      if (e.name === 'cbrt') return ['Root', a[0]!, 3];
      if (e.name === 'root') return ['Root', a[0]!, a[1]!];
      return [out[e.name]!, ...a];
    }
    default: throw new Error('unsupported');
  }
}

const list = (j: J): [string, ...J[]] | null => (Array.isArray(j) ? j : typeof j === 'object' && 'fn' in j ? (j.fn as unknown as [string, ...J[]]) : null);
const symbol = (j: J): string | null => (typeof j === 'string' ? j : typeof j === 'object' && 'sym' in j ? j.sym : null);
const figure = (j: J): number | null => (typeof j === 'number' ? j : typeof j === 'object' && 'num' in j ? (/^[+-]?oo|infinity/i.test(j.num) ? (j.num[0] === '-' ? -Infinity : Infinity) : Number(j.num.replace(/[dn]$/, ''))) : null);
export const head = (j: J): string | null => list(j)?.[0] ?? null;
export const args = (j: J): J[] => (list(j)?.slice(1) as J[] | undefined) ?? [];
/** Some part is a decimal, so the whole is an approximation. */
export const rough = (j: J): boolean => { const n = figure(j); return n !== null ? Number.isFinite(n) && !Number.isInteger(n) : args(j).some(rough); };
export const mentions = (j: J, names: readonly string[]): boolean => names.includes(head(j) ?? symbol(j) ?? '') || args(j).some((a) => mentions(a, names));

/** Back to an expression of ours, to draw it or open it in Graph Studio. */
export function toExpr(j: J): Expr {
  const n = figure(j), s = symbol(j), a = args(j);
  if (n !== null) { if (!Number.isFinite(n)) throw new Error('unsupported'); return n < 0 ? { k: 'neg', a: { k: 'num', v: -n } } : { k: 'num', v: n }; }
  if (s) { if (s === 'x') return { k: 'x' }; if (s === 'Pi') return { k: 'const', name: 'pi' }; if (s === 'ExponentialE') return { k: 'const', name: 'e' }; if (/^[a-zA-Z]$/.test(s)) return { k: 'par', name: s }; throw new Error('unsupported'); }
  const bin = (op: '+' | '-' | '*' | '/' | '^', items: Expr[]): Expr => items.reduce((p, q) => ({ k: 'bin', op, a: p, b: q }));
  switch (head(j)) {
    case 'Add': return bin('+', a.map(toExpr));
    case 'Multiply': return bin('*', a.map(toExpr));
    case 'Subtract': return bin('-', a.map(toExpr));
    case 'Divide': case 'Rational': return bin('/', a.map(toExpr));
    case 'Power': return bin('^', a.map(toExpr));
    case 'Square': return bin('^', [toExpr(a[0]!), { k: 'num', v: 2 }]);
    case 'Negate': return { k: 'neg', a: toExpr(a[0]!) };
    case 'Factorial': return { k: 'fact', a: toExpr(a[0]!) };
    case 'Root': return { k: 'fn', name: 'root', args: a.map(toExpr) };
    case 'Log': return { k: 'fn', name: 'log', args: a.map(toExpr) };
    case 'Exp': return { k: 'fn', name: 'exp', args: a.map(toExpr) };
    default: { const name = back.get(head(j) ?? ''); if (!name) throw new Error('unsupported'); return { k: 'fn', name, args: a.map(toExpr) }; }
  }
}
/** Spelled for Graph Studio. */
export function toText(e: Expr): string {
  const t = (n: Expr): string => {
    switch (n.k) {
      case 'num': return String(n.v).includes('e') ? `(${n.v.toFixed(20)})` : String(n.v);
      case 'x': return 'x'; case 'const': return n.name === 'pi' ? 'π' : 'e'; case 'par': return n.name;
      case 'neg': return `(-${t(n.a)})`; case 'fact': return `(${t(n.a)})!`; case 'call': return `${n.name}(${t(n.a)})`;
      case 'fn': return `${n.name}(${n.args.map(t).join(';')})`;
      case 'bin': return n.op === '+' ? `(${t(n.a)}+${t(n.b)})` : n.op === '-' ? `(${t(n.a)}-${t(n.b)})` : `${t(n.a)}${n.op}${n.b.k === 'bin' && '*/'.includes(n.b.op) ? `(${t(n.b)})` : t(n.b)}`;
      case 'cases': throw new Error('unsupported');
    }
  };
  const s = t(e);
  return /^\([^()]*\)$/.test(s) ? s.slice(1, -1) : s;
}

// ---------------------------------------------------------------- a second opinion
export interface C { re: number; im: number }
const c = (re: number, im = 0): C => ({ re, im });
const mul = (a: C, b: C) => c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const div = (a: C, b: C) => { const d = b.re * b.re + b.im * b.im; return d ? c((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d) : c(NaN, NaN); };
const exp = (a: C) => { const m = Math.exp(a.re); return a.im === 0 ? c(m) : c(m * Math.cos(a.im), m * Math.sin(a.im)); };
/** Minus zero would send −4 to the wrong side of the cut. */
const turn = (a: C) => Math.atan2(a.im === 0 ? 0 : a.im, a.re);
const ln = (a: C) => (a.re === 0 && a.im === 0 ? c(NaN, NaN) : c(Math.log(Math.hypot(a.re, a.im)), turn(a)));
const pow = (a: C, b: C): C => {
  if (a.im === 0 && b.im === 0) { if (a.re === 0) return b.re > 0 ? c(0) : c(NaN, NaN); if (a.re > 0 || Number.isInteger(b.re)) return c(a.re ** b.re); }
  if (b.im === 0 && Number.isInteger(b.re) && Math.abs(b.re) <= 64) { let r = c(1); for (let i = 0; i < Math.abs(b.re); i++) r = mul(r, a); return b.re < 0 ? div(c(1), r) : r; }
  return a.re === 0 && a.im === 0 ? c(0) : exp(mul(b, ln(a)));
};
const I = c(0, 1);
/**
 * Works out MathJSON with plain complex arithmetic. It shares nothing with the
 * engine on purpose: it's how every answer is checked before it's shown.
 */
export function evaluate(j: J, env: Record<string, C | number> = {}): C {
  const n = figure(j), s = symbol(j);
  if (n !== null) return c(n);
  if (s) {
    if (s in env) { const v = env[s]!; return typeof v === 'number' ? c(v) : v; }
    return s === 'Pi' ? c(Math.PI) : s === 'ExponentialE' ? c(Math.E) : s === 'ImaginaryUnit' || s === 'i' ? I : s === 'PositiveInfinity' ? c(Infinity) : s === 'NegativeInfinity' ? c(-Infinity) : c(NaN, NaN);
  }
  const a = args(j).map((q) => evaluate(q, env)), [p, q] = a as [C, C], real = (f: (x: number) => number) => (p.im === 0 ? c(f(p.re)) : c(NaN, NaN));
  const add = (x: C, y: C) => c(x.re + y.re, x.im + y.im), neg = (x: C) => c(-x.re, -x.im);
  const sin = (z: C) => c(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im)), cos = (z: C) => c(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
  const inside = (f: (x: number) => number, ok: (x: number) => boolean, g: (z: C) => C) => (p.im === 0 && ok(p.re) ? c(f(p.re)) : g(p));
  switch (head(j)) {
    case 'Add': return a.reduce(add);
    case 'Subtract': return a.length > 1 ? add(p, neg(q)) : neg(p);
    case 'Multiply': return a.reduce(mul);
    case 'Divide': case 'Rational': return div(p, q);
    case 'Negate': return neg(p);
    case 'Complex': return add(p, mul(I, q));
    case 'Power': return pow(p, q);
    case 'Square': return mul(p, p);
    case 'Sqrt': return p.im === 0 && p.re >= 0 ? c(Math.sqrt(p.re)) : pow(p, c(0.5));
    case 'Root': return p.im === 0 && p.re < 0 && q.re % 2 !== 0 ? c(-((-p.re) ** (1 / q.re))) : pow(p, div(c(1), q));
    case 'Exp': return exp(p);
    case 'Ln': return q ? div(ln(p), ln(q)) : ln(p);
    case 'Log': return div(ln(p), q ? ln(q) : c(Math.LN10));
    case 'Sin': return sin(p); case 'Cos': return cos(p); case 'Tan': return div(sin(p), cos(p));
    case 'Sec': return div(c(1), cos(p)); case 'Csc': return div(c(1), sin(p)); case 'Cot': return div(cos(p), sin(p));
    case 'Sinh': return real(Math.sinh); case 'Cosh': return real(Math.cosh); case 'Tanh': return real(Math.tanh);
    case 'Arcsin': return inside(Math.asin, (x) => Math.abs(x) <= 1, (z) => mul(c(0, -1), ln(add(mul(I, z), pow(add(c(1), neg(mul(z, z))), c(0.5))))));
    case 'Arccos': return inside(Math.acos, (x) => Math.abs(x) <= 1, (z) => mul(c(0, -1), ln(add(z, mul(I, pow(add(c(1), neg(mul(z, z))), c(0.5)))))));
    case 'Arctan': return real(Math.atan); case 'Arccot': return real((x) => Math.PI / 2 - Math.atan(x)); case 'Arsinh': return real(Math.asinh); case 'Arcosh': return real(Math.acosh); case 'Artanh': return real(Math.atanh);
    case 'Abs': return c(Math.hypot(p.re, p.im)); case 'Sign': case 'Sgn': return real(Math.sign); case 'Floor': return real(Math.floor); case 'Ceil': return real(Math.ceil); case 'Round': return real(Math.round);
    case 'Min': return c(Math.min(...a.map((x) => x.re))); case 'Max': return c(Math.max(...a.map((x) => x.re))); case 'Mod': return c(p.re - q.re * Math.floor(p.re / q.re));
    case 'Erf': return real(erf);
    case 'Factorial': { if (p.im || p.re < 0 || !Number.isInteger(p.re) || p.re > 170) return c(NaN, NaN); let r = 1; for (let i = 2; i <= p.re; i++) r *= i; return c(r); }
    case 'Conjugate': return c(p.re, -p.im); case 'Argument': case 'Arg': return c(turn(p)); case 'Real': return c(p.re); case 'Imaginary': return c(p.im);
    default: return c(NaN, NaN);
  }
}
/** The real value, or NaN where there is none. */
export const real = (j: J, env: Record<string, C | number> = {}): number => { const v = evaluate(j, env); return Math.abs(v.im) <= 1e-11 * (1 + Math.abs(v.re)) ? v.re : NaN; };

// ---------------------------------------------------------------- writing it down
const word: Record<string, string> = { Sin: 'sin', Cos: 'cos', Tan: 'tan', Sec: 'sec', Csc: 'csc', Cot: 'cot', Arcsin: 'arcsin', Arccos: 'arccos', Arctan: 'arctan', Arccot: 'arccot', Sinh: 'sinh', Cosh: 'cosh', Tanh: 'tanh', Arsinh: 'arsinh', Arcosh: 'arcosh', Artanh: 'artanh', Erf: 'erf', Floor: 'floor', Ceil: 'ceil', Round: 'round', Sign: 'sign', Sgn: 'sign', Min: 'min', Max: 'max', Mod: 'mod', Argument: 'arg' };
const bigStops = new Set(['Add', 'Subtract']);
/** MathJSON in the notation of math.ts, ordered the way people write it. */
export function write(j: J, f: Format): string {
  const num = (n: number): string => (Number.isInteger(n) ? f.plain(n).replace('-', '−') : f.n(n));
  /** Sign apart, so "+ −3" never appears. */
  const sign = (t: J): [boolean, J] => {
    const n = figure(t);
    if (n !== null) return n < 0 ? [true, typeof t === 'number' ? -t : { num: (t as { num: string }).num.replace('-', '') }] : [false, t];
    const a = args(t);
    if (head(t) === 'Negate') { const [s, r] = sign(a[0]!); return [!s, r]; }
    if (head(t) === 'Rational' || head(t) === 'Divide') { const [s, r] = sign(a[0]!); return s ? [true, [head(t)!, r, a[1]!]] : [false, t]; }
    if (head(t) === 'Multiply') { const i = a.findIndex((x) => sign(x)[0] && (figure(x) !== null || head(x) === 'Rational')); if (i >= 0) { const r = [...a]; r[i] = sign(a[i]!)[1]; const kept = r.filter((x) => figure(x) !== 1); return [true, kept.length > 1 ? ['Multiply', ...kept] : kept[0] ?? 1]; } }
    if (head(t) === 'Complex' && figure(a[0]!) === 0) { const [s, r] = sign(a[1]!); return s ? [true, ['Complex', 0, r]] : [false, t]; }
    return [false, t];
  };
  const tight = (t: J): string => { const h = head(t), w = show(t), n = figure(t); return (n !== null && n >= 0) || symbol(t) || (h && (h in word || ['Abs', 'Sqrt', 'Root', 'Ln', 'Log'].includes(h))) ? w : `( ${w} )`; };
  const isOne = (t: J) => figure(t) === 1;
  const degree = (t: J): number | null => { const h = head(t); if (!mentions(t, ['x']) || figure(t) !== null || h === 'Rational' || (symbol(t) && symbol(t) !== 'x')) return 0; if (symbol(t) === 'x') return 1; if (h === 'Power' && symbol(args(t)[0]!) === 'x') return figure(args(t)[1]!); if (h === 'Negate') return degree(args(t)[0]!); if (h === 'Multiply' || h === 'Divide') return args(t).reduce<number | null>((s, q, i) => { const d = degree(q); return s === null || d === null ? null : s + (h === 'Divide' && i ? -d : d); }, 0); return h === 'Sqrt' && degree(args(t)[0]!) === 0 ? 0 : null; };
  const weight = (t: J): number => (figure(t) !== null || head(t) === 'Rational' ? 0 : ['Sqrt', 'Root'].includes(head(t) ?? '') && !mentions(t, ['x']) ? 1 : symbol(t) ? (symbol(t) === 'x' ? 4 : ['Pi', 'ExponentialE'].includes(symbol(t)!) ? 2 : symbol(t) === 'ImaginaryUnit' ? 6 : 3) : head(t) === 'Power' && symbol(args(t)[0]!) ? 4 : head(t) === 'Add' ? 5 : 6);
  // Only plain letters change places among themselves: a²b, but x²eˣ stays.
  const letter = (t: J): string | null => { const s = symbol(head(t) === 'Power' && figure(args(t)[1]!) !== null ? args(t)[0]! : t); return s && s.length === 1 && s !== 'x' ? s : null; };
  const product = (items: J[]): string => {
    const up: J[] = [], down: J[] = [];
    let lead = '';
    const open = (t: J): J[] => (head(t) === 'Multiply' ? args(t).flatMap(open) : head(t) === 'Divide' ? [...open(args(t)[0]!), ['Power', args(t)[1]!, -1]] : [t]);
    items = items.flatMap(open);
    // One fraction bar for everything, unless a derivative is still waiting to be done.
    const pending = items.some((t) => mentions(t, ['D']));
    for (const t of [...items].sort((a, b) => { const p = letter(a), q = letter(b); return p && q ? (p < q ? -1 : 1) : weight(a) - weight(b); })) {
      const e = head(t) === 'Power' ? sign(args(t)[1]!) : null;
      if (head(t) === 'Rational') { const [a, b] = args(t) as [J, J]; if (items.length === 1) return show(t); if (pending) lead = `frac{ ${show(a)} }{ ${show(b)} }`; else { if (!isOne(a)) up.push(a); down.push(b); } } else if (e?.[0] && symbol(args(t)[0]!) !== 'ExponentialE') down.push(isOne(e[1]) ? args(t)[0]! : ['Power', args(t)[0]!, e[1]]);
      else if (head(t) === 'Divide') { const [a, b] = args(t) as [J, J]; if (!isOne(a)) up.push(a); down.push(b); } else if (!isOne(t) || items.length === 1) up.push(t);
    }
    const run = (l: J[]) => l.map((t, i) => { const w = bigStops.has(head(t) ?? '') && (l.length > 1 || lead) ? `( ${show(t)} )` : head(t) === 'Negate' || sign(t)[0] ? `( ${show(t)} )` : show(t); return i && (figure(t) !== null || (head(t) === 'Power' && figure(args(t)[0]!) !== null)) ? `* ${w}` : w; }).join(' ');
    if (!down.length) return [lead, run(up) || (lead ? '' : '«1»')].filter(Boolean).join(' ');
    return [lead, `frac{ ${run(up) || '«1»'} }{ ${run(down)} }`].filter(Boolean).join(' ');
  };
  const show = (t: J): string => {
    const n = figure(t), s = symbol(t), a = args(t), [x, y] = a as [J, J];
    if (n !== null) return !Number.isFinite(n) ? (n > 0 ? 'inf' : '- inf') : n < 0 ? `- «${num(-n)}»` : `«${num(n)}»`;
    if (s) return s === 'Pi' ? 'pi' : s === 'ExponentialE' ? 'e' : s === 'ImaginaryUnit' ? 'i' : s === 'PositiveInfinity' ? 'inf' : s === 'NegativeInfinity' ? '- inf' : /^[a-zA-Z]$/.test(s) ? s : `"${s}"`;
    const [minus, body] = sign(t);
    if (minus) return `- ${bigStops.has(head(body) ?? '') ? `( ${show(body)} )` : show(body)}`;
    switch (head(t)) {
      case 'Add': {
        const flat = (q: J): J[] => (head(q) === 'Add' ? args(q).flatMap(flat) : [q]);
        let terms = a.flatMap(flat).filter((q) => head(q) !== 'BigO');
        const d = terms.map(degree);
        if (d.every((q) => q !== null)) terms = terms.map((q, i) => [q, d[i]!] as const).sort((p, q) => q[1] - p[1]).map(([q]) => q);
        if (sign(terms[0]!)[0]) { const i = terms.findIndex((q) => !sign(q)[0]); if (i > 0 && !d.every((q) => q !== null)) terms.unshift(...terms.splice(i, 1)); }
        if (terms.length > 2 && !mentions(t, ['x'])) {
          // a³ + 3a²b + 3ab² + b³: letters in order, highest powers first.
          const powers = (q: J, out: Record<string, number> = {}): Record<string, number> | null => { const s = symbol(q), h = head(q); if (figure(q) !== null || h === 'Rational') return out; if (s) { if (s.length > 1) return null; out[s] = (out[s] ?? 0) + 1; return out; } if (h === 'Power' && symbol(args(q)[0]!) && figure(args(q)[1]!) !== null) { const k = symbol(args(q)[0]!)!; out[k] = (out[k] ?? 0) + figure(args(q)[1]!)!; return out; } if (h === 'Negate' || h === 'Multiply') return args(q).every((z) => powers(z, out)) ? out : null; return null; };
          const all = terms.map((q) => powers(q));
          if (all.every((q) => q !== null)) { const names = [...new Set(all.flatMap((q) => Object.keys(q)))].sort(), sum = (q: Record<string, number>) => Object.values(q).reduce((m, n) => m + n, 0); terms = terms.map((q, i) => [q, all[i]!] as const).sort(([, p], [, q]) => sum(q) - sum(p) || names.map((n) => (q[n] ?? 0) - (p[n] ?? 0)).find(Boolean) || 0).map(([q]) => q); }
        }
        if (terms.length === 2 && sign(terms[0]!)[0] && !sign(terms[1]!)[0]) terms = [terms[1]!, terms[0]!]; // 7 − x, not −x + 7
        return terms.map((q, i) => { const [m, b] = sign(q), w = bigStops.has(head(b) ?? '') && m ? `( ${show(b)} )` : show(b); return `${i ? (m ? ' - ' : ' + ') : m ? '- ' : ''}${w}`; }).join('');
      }
      case 'Subtract': return `${show(x)} - ${bigStops.has(head(y) ?? '') || sign(y)[0] ? `( ${show(y)} )` : show(y)}`;
      case 'Multiply': return product(a);
      case 'Divide': return product([t]);
      case 'Rational': return `frac{ ${show(x)} }{ ${show(y)} }`;
      case 'Complex': { const [m, b] = sign(y), im = isOne(b) ? 'i' : `${show(b)} i`; return figure(x) === 0 ? `${m ? '- ' : ''}${im}` : `${show(x)} ${m ? '-' : '+'} ${im}`; }
      case 'Power': {
        const [m, e] = sign(y);
        if (m && symbol(x) !== 'ExponentialE') return `frac{ «1» }{ ${isOne(e) ? show(x) : show(['Power', x, e])} }`;
        if (head(y) === 'Rational' && isOne(args(y)[0]!)) return figure(args(y)[1]!) === 2 ? `sqrt{ ${show(x)} }` : `root{ ${show(x)} }{ ${show(args(y)[1]!)} }`;
        return `{ ${tight(x)} }^{ ${show(y)} }`;
      }
      case 'Square': return `{ ${tight(x)} }^{ 2 }`;
      case 'Sqrt': return `sqrt{ ${show(x)} }`;
      case 'Root': return figure(y) === 2 ? `sqrt{ ${show(x)} }` : `root{ ${show(x)} }{ ${show(y)} }`;
      case 'Exp': return `e^{ ${show(x)} }`;
      case 'Abs': return `| ${show(x)} |`;
      case 'Ln': return `ln ( ${show(x)} )`;
      case 'Log': return y && figure(y) !== 10 ? `log_{ ${show(y)} } ( ${show(x)} )` : `log ( ${show(x)} )`;
      case 'Factorial': return `${tight(x)} !`;
      case 'D': return `frac{ d }{ d x } ( ${show(x)} )`;
      case 'Equal': return `${show(x)} = ${show(y)}`;
      case 'List': case 'Set': return a.map(show).join(' " " ');
      case 'Integrate': return `int ${show(x)} " " d x`;
      case 'Function': case 'Block': case 'Hold': case 'Delimiter': return show(x);
      default: return `${word[head(t)!] ?? `"${head(t)}"`} ( ${a.map(show).join(' ; ')} )`;
    }
  };
  return show(j);
}
