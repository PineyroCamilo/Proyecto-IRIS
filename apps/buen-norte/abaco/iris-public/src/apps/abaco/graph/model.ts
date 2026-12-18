import { CalcError, type Problem } from '../core/errors';
import type { Separators } from '../core/number';
import { compile, type Compiled, type Scope } from './compile';
import { definedFunction, letters, parseStatement, type Expr, type Statement } from './parse';

export interface Line {
  statement: Statement | null;
  error: { problem: Problem | 'unknown' | 'twice' | 'circular'; detail?: string } | null;
  /** Letters without a value, to offer as sliders. */
  missing: string[];
  curve?: Compiled;
  /** A parameter or a vertical line. */
  value?: number;
  point?: { x: number; y: number };
}

/** Reads every line together, because each may use what another defines. Order doesn't matter. */
export function build(texts: readonly string[], sep: Separators, deg: boolean): Line[] {
  const functions = new Map<string, number>(), params = new Map<string, number>();
  texts.forEach((t, i) => { const n = definedFunction(t); if (n && !'xyXYe'.includes(n) && !functions.has(n)) functions.set(n, i); });
  const names = new Set(functions.keys());
  const lines = texts.map((text, i): Line => {
    if (!text.trim()) return { statement: null, error: null, missing: [] };
    try {
      const s = parseStatement(text, sep, names);
      if (s.kind === 'function' && s.name && functions.get(s.name) !== i) return { statement: s, error: functions.has(s.name) ? { problem: 'twice', detail: s.name } : { problem: 'syntax', detail: s.name }, missing: [] };
      if (s.kind === 'parameter') { if (params.has(s.name)) return { statement: s, error: { problem: 'twice', detail: s.name }, missing: [] }; params.set(s.name, i); }
      return { statement: s, error: null, missing: [] };
    } catch (e) {
      const known = e instanceof CalcError ? e : new CalcError('syntax');
      return { statement: null, error: { problem: known.problem, ...(known.detail ? { detail: known.detail } : {}) }, missing: [] };
    }
  });

  // Follow what each line needs; coming back to a line on the way is a circle.
  const parts = (s: Statement): Expr[] => (s.kind === 'point' ? [s.x, s.y] : [s.body]);
  const state = new Map<number, 'open' | 'done'>();
  const values = new Map<string, number>(), curves = new Map<string, Compiled>();
  const scope: Scope = { deg, param: (n) => values.get(n) ?? NaN, fn: (n) => curves.get(n) };
  const visit = (i: number): void => {
    const line = lines[i]!, s = line.statement;
    if (state.get(i) === 'done' || !s || line.error) return;
    state.set(i, 'open');
    const need = { params: new Set<string>(), functions: new Set<string>() };
    for (const e of parts(s)) letters(e, need);
    const depend = (j: number | undefined, name: string) => {
      if (j === undefined) { line.missing.push(name); return; }
      if (state.get(j) === 'open') { line.error ??= { problem: 'circular' }; return; }
      visit(j);
      const other = lines[j]!;
      if (other.error) line.error ??= other.error.problem === 'circular' ? { problem: 'circular' } : { problem: 'unknown', detail: name };
      for (const m of other.missing) if (!line.missing.includes(m)) line.missing.push(m);
    };
    for (const n of need.params) depend(params.get(n), n);
    for (const n of need.functions) depend(functions.get(n), n);
    if (line.missing.length) line.error ??= { problem: 'unknown', detail: line.missing[0]! };
    if (!line.error) {
      const number = (e: Expr) => compile(e, scope).f(0);
      if (s.kind === 'function') { line.curve = compile(s.body, scope); if (s.name) curves.set(s.name, line.curve); } else if (s.kind === 'point') line.point = { x: number(s.x), y: number(s.y) };
      else { line.value = number(s.body); if (s.kind === 'parameter') values.set(s.name, line.value); }
    }
    state.set(i, 'done');
  };
  lines.forEach((_, i) => visit(i));
  return lines;
}

// ---------------------------------------------------------------- notation
const ops = { '<': '<', '<=': '≤', '>': '>', '>=': '≥', '=': '=' } as const;
/** An expression in the notation of math.ts, the way it would be written by hand. */
export function notation(node: Expr, number: (n: number) => string): string {
  const rank = (n: Expr): number => (n.k === 'bin' ? { '+': 1, '-': 1, '*': 2, '/': 5, '^': 4 }[n.op] : n.k === 'neg' ? 1 : n.k === 'fact' ? 4 : 5);
  const at = (n: Expr, min: number): string => (rank(n) < min ? `( ${show(n)} )` : show(n));
  const opens = (n: Expr): Expr => (n.k === 'bin' && n.op !== '/' ? opens(n.a) : n.k === 'fact' ? opens(n.a) : n);
  const show = (n: Expr): string => {
    switch (n.k) {
      case 'num': return `«${number(n.v)}»`;
      case 'x': return 'x';
      case 'const': case 'par': return n.name;
      case 'neg': return `- ${at(n.a, 2)}`;
      case 'fact': return `${at(n.a, 5)} !`;
      case 'call': return `${n.name} ( ${show(n.a)} )`;
      case 'cases': return n.pieces.length === 1 && n.pieces[0]!.when.length ? `${show(n.pieces[0]!.value)} " " ${n.pieces[0]!.when.map(when).join(' , ')}` : `cases{ ${n.pieces.map((p) => `{ ${show(p.value)} }{ ${p.when.map(when).join(' , ')} }`).join(' ')} }`;
      case 'fn': {
        const [a, b] = n.args as [Expr, Expr?];
        if (n.name === 'sqrt' || n.name === 'cbrt') return `${n.name}{ ${show(a)} }`;
        if (n.name === 'root') return `root{ ${show(a)} }{ ${show(b!)} }`;
        if (n.name === 'abs') return `| ${show(a)} |`;
        if (n.name === 'exp') return `e^{ ${show(a)} }`;
        if (n.name === 'log' && b) return `log_{ ${show(b)} } ( ${show(a)} )`;
        return `${n.name} ( ${n.args.map(show).join(' ; ')} )`;
      }
      case 'bin': {
        if (n.op === '/') return `frac{ ${show(n.a)} }{ ${show(n.b)} }`;
        if (n.op === '^') return `{ ${n.a.k === 'bin' && n.a.op === '/' ? `( ${show(n.a)} )` : n.a.k === 'fn' && !['abs', 'sqrt', 'cbrt'].includes(n.a.name) ? `( ${show(n.a)} )` : at(n.a, 5)} }^{ ${show(n.b)} }`;
        if (n.op === '*') { const r = opens(n.b), sign = r.k === 'num' || r.k === 'neg' ? ' * ' : ' '; return `${at(n.a, 2)}${rank(n.b) < 2 ? ' ' : sign}${at(n.b, 2)}`; }
        return `${at(n.a, 1)} ${n.op} ${at(n.b, n.op === '+' ? 1.5 : 2)}`;
      }
    }
  };
  const when = (c: { terms: Expr[]; ops: (keyof typeof ops)[] }) => c.terms.map((t, i) => `${show(t)}${c.ops[i] ? ` ${ops[c.ops[i]!]} ` : ''}`).join('');
  return show(node);
}
export function statementNotation(s: Statement, number: (n: number) => string): string {
  const n = (e: Expr) => notation(e, number);
  switch (s.kind) {
    case 'function': return `${s.name ? `${s.name} ( x )` : 'y'} = ${n(s.body)}`;
    case 'parameter': return `${s.name} = ${n(s.body)}`;
    case 'vertical': return `x = ${n(s.body)}`;
    case 'point': return `${s.name ? `${s.name} = ` : ''}( ${n(s.x)} ; ${n(s.y)} )`;
  }
}

// ---------------------------------------------------------------- saving
export interface Saved { lines: { t: string; off?: 1; lo?: number; hi?: number; st?: number }[]; x: [number, number]; y: [number, number]; deg?: 1; pi?: 1 }
/** Neutral spelling, so a graph opens the same in Montevideo and in Boston. */
export const toNeutral = (t: string, sep: Separators): string => (sep.decimal === ',' ? t.replace(/^(\s*\(\s*-?\d+),(-?\d+\s*\)\s*)$/, '$1;$2').replace(/(\d),(\d)/g, '$1.$2').replace(/,/g, ';') : t.replace(/,/g, ';'));
export const fromNeutral = (t: string, sep: Separators): string => (sep.decimal === ',' ? t.replace(/(\d)\.(\d)/g, '$1,$2') : t.replace(/;\s*/g, ', '));
export const encode = (s: Saved): string => `#g=${encodeURIComponent(JSON.stringify(s))}`;
/** The address can be edited by anyone, so nothing in it is trusted. */
export function decode(hash: string): Saved | null {
  try {
    if (!hash.startsWith('#g=') || hash.length > 20_000) return null;
    const raw = JSON.parse(decodeURIComponent(hash.slice(3))) as Partial<Saved>;
    const range = (r: unknown): [number, number] | null => (Array.isArray(r) && r.length === 2 && r.every((n) => typeof n === 'number' && Math.abs(n) <= 1e12) && r[1] - r[0] > 1e-9 ? [r[0] as number, r[1] as number] : null);
    const x = range(raw.x), y = range(raw.y), num = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? n : undefined);
    if (!x || !y || !Array.isArray(raw.lines)) return null;
    const lines = raw.lines.slice(0, 30).filter((l) => l && typeof l.t === 'string' && l.t.length <= 400).map((l) => ({ t: l.t, ...(l.off ? { off: 1 as const } : {}), ...(num(l.lo) === undefined ? {} : { lo: l.lo! }), ...(num(l.hi) === undefined ? {} : { hi: l.hi! }), ...(num(l.st) === undefined || l.st! <= 0 ? {} : { st: l.st! }) }));
    return { lines, x, y, ...(raw.deg ? { deg: 1 as const } : {}), ...(raw.pi ? { pi: 1 as const } : {}) };
  } catch { return null; }
}
