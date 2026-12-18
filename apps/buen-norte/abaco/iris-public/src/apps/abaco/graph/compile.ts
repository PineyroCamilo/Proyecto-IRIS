import type { Condition, Expr } from './parse';

export type Fn = (x: number) => number;
export interface Scope { deg: boolean; param: (name: string) => number; fn: (name: string) => Compiled | undefined }
export interface Compiled {
  f: Fn;
  /**
   * Expressions whose zeros are the only places where the curve can break:
   * denominators, edges of domains, steps and the limits of each piece.
   */
  edges: Fn[];
}

// Lanczos. Lets x! be drawn between whole numbers.
const lanczos = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
function gamma(z: number): number {
  if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
  z -= 1;
  const t = z + 7.5;
  return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * lanczos.reduce((s, c, i) => (i ? s + c / (z + i) : c), 0);
}
function factorial(x: number): number {
  if (Number.isInteger(x)) { if (x < 0 || x > 170) return NaN; let r = 1; for (let i = 2; i <= x; i++) r *= i; return r; }
  return gamma(x + 1);
}
/** Real root of any sign when the index is odd: cbrt(-8) is -2. */
const root = (x: number, n: number): number => (x < 0 ? (Number.isInteger(n) && Math.abs(n) % 2 === 1 ? -((-x) ** (1 / n)) : NaN) : x ** (1 / n));
/** p/q written as a fraction of whole numbers, in lowest terms. */
function ratio(e: Expr): [number, number] | null {
  if (e.k === 'neg') { const r = ratio(e.a); return r && [-r[0], r[1]]; }
  if (e.k !== 'bin' || e.op !== '/' || e.a.k !== 'num' || e.b.k !== 'num' || !Number.isInteger(e.a.v) || !Number.isInteger(e.b.v) || !e.b.v) return null;
  let [a, b] = [e.a.v, e.b.v];
  while (b) [a, b] = [b, a % b];
  return [e.a.v / a, e.b.v / a];
}

/** Series near zero, continued fraction far from it. */
export function erf(x: number): number {
  const a = Math.abs(x);
  if (a > 6) return Math.sign(x);
  if (a < 2.5) { let t = a, s = a; for (let n = 1; n < 80; n++) { t *= (-a * a) / n; s += t / (2 * n + 1); } return (Math.sign(x) * 2 * s) / Math.sqrt(Math.PI); }
  let f = 0;
  for (let n = 60; n > 0; n--) f = (n / 2) / (a + f);
  return Math.sign(x) * (1 - Math.exp(-a * a) / ((a + f) * Math.sqrt(Math.PI)));
}

export function compile(e: Expr, s: Scope): Compiled {
  const edges: Fn[] = [];
  const turn = s.deg ? Math.PI / 180 : 1;
  const holds = (c: Condition): Fn => {
    const t = c.terms.map(go);
    c.ops.forEach((_, i) => edges.push((x) => t[i]!(x) - t[i + 1]!(x)));
    return (x) => (c.ops.every((o, i) => { const a = t[i]!(x), b = t[i + 1]!(x); return o === '<' ? a < b : o === '<=' ? a <= b : o === '>' ? a > b : o === '>=' ? a >= b : Math.abs(a - b) <= 1e-12 * Math.max(1, Math.abs(a)); }) ? 1 : 0);
  };
  const go = (n: Expr): Fn => {
    switch (n.k) {
      case 'num': { const v = n.v; return () => v; }
      case 'x': return (x) => x;
      case 'const': { const v = n.name === 'pi' ? Math.PI : Math.E; return () => v; }
      case 'par': { const { name } = n; return () => s.param(name); }
      case 'neg': { const a = go(n.a); return (x) => -a(x); }
      case 'fact': { const a = go(n.a); edges.push((x) => { const v = a(x); return v < -0.5 ? Math.sin(Math.PI * v) : 1; }); return (x) => factorial(a(x)); }
      case 'call': {
        const a = go(n.a), target = s.fn(n.name);
        if (!target) return () => NaN;
        edges.push(...target.edges.map((g): Fn => (x) => g(a(x))));
        return (x) => { const v = a(x); return Number.isNaN(v) ? NaN : target.f(v); };
      }
      case 'cases': {
        const parts = n.pieces.map((p) => ({ value: go(p.value), when: p.when.map(holds) }));
        return (x) => { for (const p of parts) if (p.when.every((w) => w(x))) return p.value(x); return NaN; };
      }
      case 'bin': {
        const a = go(n.a), b = go(n.b);
        switch (n.op) {
          case '+': return (x) => a(x) + b(x);
          case '-': return (x) => a(x) - b(x);
          case '*': return (x) => a(x) * b(x);
          case '/': edges.push(b); return (x) => { const d = b(x); return d === 0 ? NaN : a(x) / d; };
          case '^': {
            const whole = n.b.k === 'num' && Number.isInteger(n.b.v);
            if (!whole) edges.push(a);
            const r = ratio(n.b);
            if (r && r[1] % 2 !== 0) return (x) => { const v = a(x); return v === 0 && r[0] < 0 ? NaN : root(v, r[1]) ** r[0]; };
            return (x) => { const p = a(x), q = b(x); return p === 0 && q <= 0 ? NaN : p ** q; };
          }
        }
      }
      // eslint-disable-next-line no-fallthrough
      case 'fn': {
        const args = n.args.map(go), a = args[0]!, b = args[1] ?? (() => NaN);
        const unit = (f: (v: number) => number): Fn => (x) => f(a(x));
        const steps = (g: Fn) => edges.push((x) => Math.sin(Math.PI * g(x)));
        switch (n.name) {
          case 'sin': return unit((v) => Math.sin(v * turn));
          case 'cos': return unit((v) => Math.cos(v * turn));
          case 'tan': edges.push((x) => Math.cos(a(x) * turn)); return unit((v) => Math.tan(v * turn));
          case 'sec': edges.push((x) => Math.cos(a(x) * turn)); return unit((v) => 1 / Math.cos(v * turn));
          case 'csc': edges.push((x) => Math.sin(a(x) * turn)); return unit((v) => 1 / Math.sin(v * turn));
          case 'cot': edges.push((x) => Math.sin(a(x) * turn)); return unit((v) => 1 / Math.tan(v * turn));
          case 'asin': case 'acos': { edges.push((x) => Math.abs(a(x)) - 1); const g = n.name === 'asin' ? Math.asin : Math.acos; return unit((v) => g(v) / turn); }
          case 'atan': return unit((v) => Math.atan(v) / turn);
          case 'sinh': return unit(Math.sinh); case 'cosh': return unit(Math.cosh); case 'tanh': return unit(Math.tanh); case 'exp': return unit(Math.exp);
          case 'asinh': return unit(Math.asinh); case 'erf': return unit(erf);
          case 'acosh': edges.push((x) => a(x) - 1); return unit(Math.acosh);
          case 'atanh': edges.push((x) => Math.abs(a(x)) - 1); return unit(Math.atanh);
          case 'ln': edges.push(a); return unit((v) => (v > 0 ? Math.log(v) : NaN));
          case 'log': edges.push(a); if (n.args.length < 2) return unit((v) => (v > 0 ? Math.log10(v) : NaN)); edges.push(b, (x) => b(x) - 1); return (x) => { const v = a(x), w = b(x); return v > 0 && w > 0 && w !== 1 ? Math.log(v) / Math.log(w) : NaN; };
          case 'sqrt': edges.push(a); return unit((v) => (v < 0 ? NaN : Math.sqrt(v)));
          case 'cbrt': return unit(Math.cbrt);
          case 'root': edges.push(a, b); return (x) => root(a(x), b(x));
          case 'abs': return unit(Math.abs);
          case 'sign': edges.push(a); return unit(Math.sign);
          case 'floor': steps(a); return unit(Math.floor);
          case 'ceil': steps(a); return unit(Math.ceil);
          case 'round': steps((x) => a(x) + 0.5); return unit(Math.round);
          case 'min': return (x) => Math.min(...args.map((g) => g(x)));
          case 'max': return (x) => Math.max(...args.map((g) => g(x)));
          case 'mod': steps((x) => a(x) / b(x)); edges.push(b); return (x) => { const p = a(x), q = b(x); return q === 0 ? NaN : p - q * Math.floor(p / q); };
        }
      }
    }
  };
  const f = go(e);
  // Infinity isn't a height: it's the absence of one.
  return { f: (x) => { const y = f(x); return Number.isFinite(y) ? y : NaN; }, edges };
}
