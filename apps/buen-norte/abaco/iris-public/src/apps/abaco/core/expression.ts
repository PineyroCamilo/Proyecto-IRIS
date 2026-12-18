import { CalcError } from './errors';
import { clean, parseNumber, plainDigits, type Separators } from './number';

export type Angle = 'deg' | 'rad';
type Fn = 'sin' | 'cos' | 'tan' | 'asin' | 'acos' | 'atan' | 'ln' | 'log' | 'exp' | 'sqrt' | 'cbrt' | 'abs';
export type Node =
  | { k: 'num'; v: number } | { k: 'const'; name: 'pi' | 'e' | 'ans'; v: number }
  | { k: 'neg' | 'fact' | 'pct'; a: Node } | { k: 'fn'; name: Fn; a: Node }
  | { k: 'bin'; op: '+' | '-' | '*' | '/' | '^'; a: Node; b: Node };
type Token = { t: 'num'; v: number } | { t: 'op'; v: string } | { t: 'fn'; v: Fn } | { t: 'const'; v: 'pi' | 'e' | 'ans' };

const functions = new Set<string>(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'ln', 'log', 'exp', 'sqrt', 'cbrt', 'abs']);

function tokenize(text: string, sep: Separators): Token[] {
  const s = plainDigits(text).toLowerCase()
    .replace(/(sin|cos|tan)⁻¹/g, 'a$1').replace(/²/g, '^2').replace(/³/g, '^3').replace(/\*\*/g, '^')
    .replace(/[×·∙]/g, '*').replace(/[÷:]/g, '/').replace(/√/g, ' sqrt ').replace(/∛/g, ' cbrt ').replace(/π/g, ' pi ');
  const out: Token[] = [];
  for (let i = 0; i < s.length;) {
    const rest = s.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^\s+/.exec(rest))) { i += m[0].length; continue; }
    if ((m = /^(?:\d[\d.,]*|[.,]\d+)(?:e[+-]?\d+)?/.exec(rest))) {
      try { out.push({ t: 'num', v: parseNumber(m[0], sep) }); } catch (e) { throw e instanceof CalcError && e.problem === 'big' ? e : new CalcError('syntax', undefined, m[0]); }
    } else if ((m = /^[a-z]+/.exec(rest))) {
      const w = m[0];
      if (functions.has(w)) out.push({ t: 'fn', v: w as Fn });
      else if (w === 'pi' || w === 'e' || w === 'ans') out.push({ t: 'const', v: w });
      else throw new CalcError('syntax', undefined, w);
    } else if ((m = /^[-+*/^()!%]/.exec(rest))) out.push({ t: 'op', v: m[0] });
    else throw new CalcError('syntax', undefined, rest[0]);
    i += m[0].length;
  }
  return out;
}

/**
 * Recursive descent, no eval. Powers bind right to left and before the sign
 * (-2^2 = -4). Omitted products share the rank of × and ÷, left to right.
 */
export function parse(text: string, sep: Separators, ans = 0): Node {
  if (text.length > 500) throw new CalcError('big');
  const tokens = tokenize(text, sep);
  if (!tokens.length) throw new CalcError('required');
  let i = 0, depth = 0;
  const is = (v: string) => tokens[i]?.t === 'op' && tokens[i]!.v === v;
  const eat = (v: string) => is(v) && (i++, true);
  const fail = (): never => { throw new CalcError('syntax', undefined, tokens[i] ? String(tokens[i]!.v) : undefined); };

  const sum = (): Node => {
    if (++depth > 100) throw new CalcError('big');
    let a = product();
    while (is('+') || is('-')) { const op = tokens[i++]!.v as '+' | '-'; a = { k: 'bin', op, a, b: product() }; }
    depth--;
    return a;
  };
  const product = (): Node => {
    let a = signed();
    for (;;) {
      if (is('*') || is('/')) { const op = tokens[i++]!.v as '*' | '/'; a = { k: 'bin', op, a, b: signed() }; continue; }
      const next = tokens[i], before = tokens[i - 1];
      if (next && (next.t === 'fn' || next.t === 'const' || is('(') || (next.t === 'num' && before?.t !== 'num'))) { a = { k: 'bin', op: '*', a, b: power() }; continue; }
      return a;
    }
  };
  const signed = (): Node => {
    let minus = false;
    while (is('-') || is('+')) if (tokens[i++]!.v === '-') minus = !minus;
    const a = power();
    return minus ? { k: 'neg', a } : a;
  };
  const power = (): Node => {
    const a = postfix();
    return eat('^') ? { k: 'bin', op: '^', a, b: signed() } : a;
  };
  const postfix = (): Node => {
    let a = primary();
    for (;;) { if (eat('!')) a = { k: 'fact', a }; else if (eat('%')) a = { k: 'pct', a }; else return a; }
  };
  const primary = (): Node => {
    const t = tokens[i];
    if (!t) return fail();
    if (t.t === 'num') { i++; return { k: 'num', v: t.v }; }
    if (t.t === 'const') { i++; return { k: 'const', name: t.v, v: t.v === 'pi' ? Math.PI : t.v === 'e' ? Math.E : ans }; }
    if (t.t === 'fn') { i++; return { k: 'fn', name: t.v, a: is('(') ? primary() : is('-') || is('+') ? signed() : power() }; }
    if (eat('(')) {
      const a = sum();
      if (!eat(')') && i < tokens.length) fail(); // a missing final ")" is understood
      return a;
    }
    return fail();
  };
  const tree = sum();
  if (i < tokens.length) fail();
  return tree;
}

const turn = (d: number) => ((d % 360) + 360) % 360;
const exactSin: Record<number, number> = { 0: 0, 30: 0.5, 90: 1, 150: 0.5, 180: 0, 210: -0.5, 270: -1, 330: -0.5 };
const sinDeg = (d: number): number => exactSin[turn(d)] ?? Math.sin((turn(d) * Math.PI) / 180);
/** π is stored rounded, so sin(π) comes out as 1e-16 instead of 0. */
const near0 = (r: number, x: number) => (Math.abs(x) > 1 && Math.abs(r) < 5e-15 * Math.abs(x) ? 0 : r);

function call(name: Fn, x: number, angle: Angle): number {
  const out = (r: number) => (angle === 'deg' ? (r * 180) / Math.PI : r);
  const sin = angle === 'deg' ? sinDeg(x) : near0(Math.sin(x), x);
  const cos = angle === 'deg' ? sinDeg(x + 90) : near0(Math.cos(x), x);
  switch (name) {
    case 'sin': return sin;
    case 'cos': return cos;
    case 'tan':
      if (cos === 0) throw new CalcError('domain');
      return angle === 'deg' && turn(x) % 90 === 45 ? Math.sign(sin / cos) : sin / cos;
    case 'asin': case 'acos': if (Math.abs(x) > 1) throw new CalcError('domain'); return out(name === 'asin' ? Math.asin(x) : Math.acos(x));
    case 'atan': return out(Math.atan(x));
    case 'ln': case 'log': if (x <= 0) throw new CalcError('domain'); return name === 'ln' ? Math.log(x) : Math.log10(x);
    case 'exp': return Math.exp(x);
    case 'sqrt': if (x < 0) throw new CalcError('domain'); return Math.sqrt(x);
    case 'cbrt': return Math.cbrt(x);
    case 'abs': return Math.abs(x);
  }
}

export function evaluate(node: Node, angle: Angle): number {
  const run = (n: Node): number => {
    const r = step(n);
    if (Number.isNaN(r)) throw new CalcError('domain');
    if (!Number.isFinite(r)) throw new CalcError('big');
    // Sums are where noise shows (0.1 + 0.2 − 0.3); elsewhere digits are kept.
    return n.k === 'bin' && (n.op === '+' || n.op === '-') ? clean(r) : r;
  };
  const step = (n: Node): number => {
    switch (n.k) {
      case 'num': case 'const': return n.v;
      case 'neg': return -run(n.a);
      case 'pct': return run(n.a) / 100;
      case 'fact': {
        const x = run(n.a);
        if (x < 0 || !Number.isInteger(x)) throw new CalcError('domain');
        if (x > 170) throw new CalcError('big');
        let f = 1;
        for (let i = 2; i <= x; i++) f *= i;
        return f;
      }
      case 'fn': return call(n.name, run(n.a), angle);
      case 'bin': {
        const a = run(n.a);
        // 200 + 10% is 220, as on every pocket calculator.
        if ((n.op === '+' || n.op === '-') && n.b.k === 'pct') { const p = a * run(n.b); return n.op === '+' ? a + p : a - p; }
        const b = run(n.b);
        switch (n.op) {
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': if (b === 0) throw new CalcError('divZero'); return a / b;
          case '^':
            if (a === 0 && b < 0) throw new CalcError('divZero');
            if (a === 0 && b === 0) throw new CalcError('domain');
            return a ** b;
        }
      }
    }
  };
  return clean(run(node));
}

/** The expression as it was understood, in the notation of math.ts. */
export function toNotation(node: Node, number: (n: number) => string): string {
  const rank = (n: Node): number => (n.k === 'bin' ? { '+': 1, '-': 1, '*': 2, '/': 5, '^': 4 }[n.op] : n.k === 'neg' ? 1 : n.k === 'num' && n.v < 0 ? 1 : n.k === 'fact' || n.k === 'pct' ? 4 : 5);
  const at = (n: Node, min: number): string => (rank(n) < min ? `( ${show(n)} )` : show(n));
  const show = (n: Node): string => {
    switch (n.k) {
      case 'num': return number(n.v);
      case 'const': return n.name === 'ans' ? number(n.v) : n.name;
      case 'neg': return `- ${at(n.a, 2)}`;
      case 'pct': return `${at(n.a, 5)} %`;
      case 'fact': return `${at(n.a, 5)} !`;
      case 'fn': return n.name === 'sqrt' || n.name === 'cbrt' ? `${n.name}{ ${show(n.a)} }` : n.name === 'abs' ? `| ${show(n.a)} |` : `${n.name} ( ${show(n.a)} )`;
      case 'bin':
        if (n.op === '/') return `frac{ ${show(n.a)} }{ ${show(n.b)} }`;
        if (n.op === '^') return `{ ${n.a.k === 'bin' && n.a.op === '/' ? `( ${show(n.a)} )` : at(n.a, 5)} }^{ ${show(n.b)} }`;
        return `${at(n.a, n.op === '*' ? 2 : 1)} ${n.op} ${at(n.b, n.op === '+' ? 1.5 : 2)}`;
    }
  };
  return show(node);
}
