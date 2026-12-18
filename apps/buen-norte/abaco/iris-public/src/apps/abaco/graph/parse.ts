import { CalcError } from '../core/errors';
import { plainDigits, type Separators } from '../core/number';

export type Compare = '<' | '<=' | '>' | '>=' | '=';
/** A chain such as 0 < x <= 2. */
export interface Condition { terms: Expr[]; ops: Compare[] }
export type Expr =
  | { k: 'num'; v: number } | { k: 'x' } | { k: 'const'; name: 'pi' | 'e' } | { k: 'par'; name: string }
  | { k: 'neg' | 'fact'; a: Expr } | { k: 'fn'; name: FnName; args: Expr[] } | { k: 'call'; name: string; a: Expr }
  | { k: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Expr; b: Expr }
  /** Pieces are tried in order; a piece without conditions is "otherwise". */
  | { k: 'cases'; pieces: { value: Expr; when: Condition[] }[] };

export type Statement =
  | { kind: 'function'; name: string | null; body: Expr }
  /** `slider` when the value is a plain number someone can drag. */
  | { kind: 'parameter'; name: string; body: Expr; slider: boolean }
  | { kind: 'point'; name: string | null; x: Expr; y: Expr }
  | { kind: 'vertical'; body: Expr };

// Arguments each function takes: [fewest, most].
const arity = {
  sin: [1, 1], cos: [1, 1], tan: [1, 1], sec: [1, 1], csc: [1, 1], cot: [1, 1], asin: [1, 1], acos: [1, 1], atan: [1, 1], sinh: [1, 1], cosh: [1, 1], tanh: [1, 1], asinh: [1, 1], acosh: [1, 1], atanh: [1, 1], erf: [1, 1],
  ln: [1, 1], log: [1, 2], exp: [1, 1], sqrt: [1, 1], cbrt: [1, 1], root: [2, 2], abs: [1, 1], sign: [1, 1], floor: [1, 1], ceil: [1, 1], round: [1, 1], min: [2, 9], max: [2, 9], mod: [2, 2],
} as const;
export type FnName = keyof typeof arity;
const alias: Record<string, FnName> = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', arcsinh: 'asinh', arccosh: 'acosh', arctanh: 'atanh', sen: 'sin', tg: 'tan', int: 'floor' };
const names = [...Object.keys(arity), ...Object.keys(alias)].sort((a, b) => b.length - a.length);
const inverse: Partial<Record<FnName, FnName>> = { sin: 'asin', cos: 'acos', tan: 'atan' };

type Token = { t: 'num'; v: number } | { t: 'op'; v: string } | { t: 'fn'; v: FnName } | { t: 'name'; v: string };

function tokenize(text: string, sep: Separators): Token[] {
  const s = plainDigits(text).replace(/(sin|cos|tan)⁻¹/gi, 'a$1').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\*\*/g, '^')
    .replace(/[×·∙]/g, '*').replace(/÷/g, '/').replace(/√/g, ' sqrt ').replace(/∛/g, ' cbrt ').replace(/π/g, ' pi ').replace(/≤|=</g, '<=').replace(/≥/g, '>=').replace(/،|؛/g, ';').replace(/[[]/g, '(').replace(/\]/g, ')');
  // Where the comma is the decimal sign, 1,5 is a number and "1, 5" two.
  const number = sep.decimal === ',' ? /^(?:\d+(?:[.,]\d+)?|[.]\d+)/ : /^(?:\d+(?:\.\d*)?|\.\d+)/;
  const out: Token[] = [];
  for (let i = 0; i < s.length;) {
    const rest = s.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^\s+/.exec(rest))) { i += m[0].length; continue; }
    if ((m = number.exec(rest))) out.push({ t: 'num', v: Number(m[0].replace(',', '.')) });
    else if ((m = /^[a-zA-Z]+/.exec(rest))) {
      // Letters run together are functions where they spell one, products otherwise: "axsinx".
      const low = m[0].toLowerCase(), fn = names.find((n) => low.startsWith(n));
      const word = fn ?? (low.startsWith('pi') ? 'pi' : m[0][0]!);
      if (fn) out.push({ t: 'fn', v: alias[fn] ?? (fn as FnName) });
      else out.push({ t: 'name', v: word === 'X' ? 'x' : word === 'Y' ? 'y' : word });
      i += word.length;
      continue;
    } else if ((m = /^(?:<=|>=|[-+*/^()!<>=|{}:;,'])/.exec(rest))) out.push({ t: 'op', v: m[0] === ',' ? ';' : m[0] });
    else throw new CalcError('syntax', undefined, [...rest][0]);
    i += m[0].length;
  }
  return out;
}

export const usesX = (e: Expr): boolean => {
  switch (e.k) {
    case 'x': return true;
    case 'num': case 'const': case 'par': return false;
    case 'neg': case 'fact': case 'call': return usesX(e.a);
    case 'fn': return e.args.some(usesX);
    case 'bin': return usesX(e.a) || usesX(e.b);
    case 'cases': return e.pieces.some((p) => usesX(p.value) || p.when.some((c) => c.terms.some(usesX)));
  }
};
/** Letters an expression depends on: parameters and other functions. */
export function letters(e: Expr, out = { params: new Set<string>(), functions: new Set<string>() }) {
  switch (e.k) {
    case 'par': out.params.add(e.name); break;
    case 'call': out.functions.add(e.name); letters(e.a, out); break;
    case 'neg': case 'fact': letters(e.a, out); break;
    case 'fn': e.args.forEach((a) => letters(a, out)); break;
    case 'bin': letters(e.a, out); letters(e.b, out); break;
    case 'cases': e.pieces.forEach((p) => { letters(p.value, out); p.when.forEach((c) => c.terms.forEach((t) => letters(t, out))); });
  }
  return out;
}
/** The name in "f(x) = …", found before parsing so other lines can call it. */
export const definedFunction = (text: string): string | null => /^\s*([a-zA-Z])\s*\(\s*[xX]\s*\)\s*=/.exec(text)?.[1] ?? null;

export function parseStatement(text: string, sep: Separators, functions: ReadonlySet<string> = new Set()): Statement {
  return read(text, sep, functions, false) as Statement;
}
/** An expression, equation or inequality where y and the rest are plain letters. */
export function parseRelation(text: string, sep: Separators): Condition {
  return read(text, sep, new Set(), true) as Condition;
}
function read(text: string, sep: Separators, functions: ReadonlySet<string>, free: boolean): Statement | Condition {
  if (text.length > 400) throw new CalcError('big');
  const tokens = tokenize(text, sep);
  if (!tokens.length) throw new CalcError('required');
  let i = 0, depth = 0, bars = 0;
  const is = (v: string, at = i) => tokens[at]?.t === 'op' && tokens[at]!.v === v;
  const eat = (v: string) => is(v) && (i++, true);
  const named = (at = i) => (tokens[at]?.t === 'name' ? String(tokens[at]!.v) : null);
  const fail = (): never => { throw new CalcError('syntax', undefined, tokens[i] ? String(tokens[i]!.v) : undefined); };

  const sum = (): Expr => {
    if (++depth > 60) throw new CalcError('big');
    let a = product();
    while (is('+') || is('-')) { const op = tokens[i++]!.v as '+' | '-'; a = { k: 'bin', op, a, b: product() }; }
    depth--;
    return a;
  };
  /** True where a product sign may be left out. */
  const joined = (): boolean => {
    const t = tokens[i];
    return !!t && (t.t === 'fn' || t.t === 'name' || is('(') || (is('|') && bars === 0) || (t.t === 'num' && tokens[i - 1]?.t !== 'num'));
  };
  const product = (): Expr => {
    let a = signed();
    for (;;) {
      if (is('*') || is('/')) { const op = tokens[i++]!.v as '*' | '/'; a = { k: 'bin', op, a, b: signed() }; } else if (joined()) a = { k: 'bin', op: '*', a, b: power() };
      else return a;
    }
  };
  const signed = (): Expr => {
    let minus = false;
    while (is('-') || is('+')) if (tokens[i++]!.v === '-') minus = !minus;
    const a = power();
    return minus ? { k: 'neg', a } : a;
  };
  const power = (): Expr => { const a = postfix(); return eat('^') ? { k: 'bin', op: '^', a, b: signed() } : a; };
  const postfix = (): Expr => { let a = primary(); while (eat('!')) a = { k: 'fact', a }; return a; };
  const list = (): Expr[] => { const out = [sum()]; while (eat(';')) out.push(sum()); if (!eat(')') && i < tokens.length) fail(); return out; };

  const call = (name: FnName): Expr => {
    // sin^2(x) is (sin x)^2 and sin^-1(x) is the inverse, as they are written by hand.
    let up: Expr | null = null;
    if (is('^')) {
      i++;
      up = signed();
      if (up.k === 'neg' && up.a.k === 'num' && up.a.v === 1 && inverse[name]) { name = inverse[name]!; up = null; }
    }
    const keep = bars;
    let args: Expr[];
    if (eat('(')) { bars = 0; args = list(); bars = keep; } else {
      // "sin 2x" takes the whole 2x, but stops at another function.
      let a = is('-') || is('+') ? signed() : power();
      while (joined() && tokens[i]!.t !== 'fn' && !is('(') && !is('|')) a = { k: 'bin', op: '*', a, b: power() };
      args = [a];
    }
    const [least, most] = arity[name];
    if (args.length < least || args.length > most) throw new CalcError('syntax', undefined, name);
    const e: Expr = { k: 'fn', name, args };
    return up ? { k: 'bin', op: '^', a: e, b: up } : e;
  };
  const primary = (): Expr => {
    const t = tokens[i];
    if (!t) return fail();
    if (t.t === 'num') { i++; if (!Number.isFinite(t.v)) throw new CalcError('big'); return { k: 'num', v: t.v }; }
    if (t.t === 'fn') { i++; return call(t.v); }
    if (t.t === 'name') {
      i++;
      if (t.v === 'x') return { k: 'x' };
      if (t.v === 'pi' || t.v === 'e') return { k: 'const', name: t.v };
      if (t.v === 'y' && !free) { i--; return fail(); }
      if (functions.has(t.v)) {
        if (!eat('(')) return fail();
        const keep = bars;
        bars = 0;
        const a = list();
        bars = keep;
        return a.length === 1 ? { k: 'call', name: t.v, a: a[0]! } : fail();
      }
      return { k: 'par', name: t.v };
    }
    if (eat('(')) { const keep = bars; bars = 0; const a = sum(); if (!eat(')') && i < tokens.length) fail(); bars = keep; return a; }
    if (eat('|')) { bars++; const a = sum(); bars--; if (!eat('|')) fail(); return { k: 'fn', name: 'abs', args: [a] }; }
    if (eat('{')) return cases();
    return fail();
  };
  const isCompare = () => tokens[i]?.t === 'op' && ['<', '<=', '>', '>=', '='].includes(String(tokens[i]!.v));
  const condition = (first = sum()): Condition => {
    const c: Condition = { terms: [first], ops: [] };
    while (isCompare()) { c.ops.push(tokens[i++]!.v as Compare); c.terms.push(sum()); }
    return c.ops.length ? c : fail();
  };
  const cases = (): Expr => {
    const pieces: { value: Expr; when: Condition[] }[] = [];
    do {
      const first = sum();
      if (isCompare()) { const when = [condition(first)]; if (!eat(':')) fail(); pieces.push({ value: sum(), when }); } else pieces.push({ value: first, when: [] });
    } while (eat(';'));
    if (!eat('}') && i < tokens.length) fail();
    return { k: 'cases', pieces };
  };
  const body = (): Expr => {
    const value = sum();
    if (!is('{')) return value;
    const when: Condition[] = [];
    while (eat('{')) { do when.push(condition()); while (eat(';')); if (!eat('}') && i < tokens.length) fail(); }
    return { k: 'cases', pieces: [{ value, when }] };
  };
  const end = <T>(v: T): T => (i < tokens.length ? fail() : v);

  if (free) {
    const c: Condition = { terms: [sum()], ops: [] };
    while (isCompare()) { c.ops.push(tokens[i++]!.v as Compare); c.terms.push(sum()); }
    return end(c);
  }

  // ---- which kind of line is it?
  const point = (name: string | null): Statement | null => {
    const from = i;
    if (!eat('(')) return null;
    const x = sum();
    if (eat(';')) { const y = sum(); if (!eat(')') && i < tokens.length) fail(); return end({ kind: 'point', name, x, y }); }
    i = from;
    return null;
  };
  const definition = definedFunction(text);
  if (definition) { i = 5; return end({ kind: 'function', name: definition, body: body() }); }
  const first = named();
  if (first && is('=', 1)) {
    i = 2;
    if (first === 'y') return end({ kind: 'function', name: null, body: body() });
    if (first === 'x') { const b = sum(); if (usesX(b)) fail(); return end({ kind: 'vertical', body: b }); }
    if (first === 'e' || first === 'pi' || functions.has(first)) { i = 0; return fail(); }
    const p = point(first);
    if (p) return p;
    const b = sum();
    if (usesX(b)) { i = 0; return fail(); }
    const plain = b.k === 'neg' ? b.a : b;
    return end({ kind: 'parameter', name: first, body: b, slider: plain.k === 'num' });
  }
  // "(1,2)" alone can only be a point, even where 1,2 is a decimal.
  const pair = sep.decimal === ',' ? /^\s*\(\s*(-?\d+),(-?\d+)\s*\)\s*$/.exec(plainDigits(text).replace(/−/g, '-')) : null;
  if (pair) { const num = (s: string): Expr => (s[0] === '-' ? { k: 'neg', a: { k: 'num', v: -Number(s) } } : { k: 'num', v: Number(s) }); return { kind: 'point', name: null, x: num(pair[1]!), y: num(pair[2]!) }; }
  return point(null) ?? end({ kind: 'function', name: null, body: body() });
}
