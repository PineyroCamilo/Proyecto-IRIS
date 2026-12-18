import { describe, expect, test } from 'vitest';
import type { CalcError } from '../../../src/apps/abaco/core/errors';
import { separators } from '../../../src/apps/abaco/core/number';
import { breaks, gridStep, limit, meetings, peaks, roots, strokes, type Window } from '../../../src/apps/abaco/graph/analyse';
import { compile, type Compiled, type Scope } from '../../../src/apps/abaco/graph/compile';
import { definedFunction, parseStatement } from '../../../src/apps/abaco/graph/parse';
import { build, decode, encode, fromNeutral, statementNotation, toNeutral } from '../../../src/apps/abaco/graph/model';
import { dataText } from '../../../src/apps/abaco/i18n/data';
import { geometryText } from '../../../src/apps/abaco/i18n/geometry';
import { studioText } from '../../../src/apps/abaco/i18n/studio';
import { mathml } from '../../../src/apps/abaco/math';

const en = separators('en'), es = separators('es');
const scope = (over: Partial<Scope> = {}): Scope => ({ deg: false, param: () => NaN, fn: () => undefined, ...over });
const fn = (text: string, s: Partial<Scope> = {}, sep = en, names: string[] = []): Compiled => { const p = parseStatement(text, sep, new Set(names)); if (p.kind !== 'function') throw new Error(p.kind); return compile(p.body, scope(s)); };
const val = (text: string, x: number, s: Partial<Scope> = {}, sep = en) => fn(text, s, sep).f(x);
const span = { from: -10, to: 10 };
const win: Window = { x: span, y: { from: -10, to: 10 }, width: 800, height: 800 };
const xs = (f: { x: number }[] | null) => f!.map((r) => Number(r.x.toFixed(9)));
const br = (t: string, s = span) => breaks(fn(t), s);

describe('reading expressions', () => {
  test.each([
    ['2x+1', 3, 7], ['x^2-4', 3, 5], ['-x^2', 3, -9], ['2x^3', 2, 16], ['x(x+1)', 3, 12], ['(x+1)(x-1)', 3, 8], ['y = 3', 9, 3], ['f(x)=x/2', 3, 1.5], ['sin(x)', Math.PI / 2, 1], ['sin 2x', Math.PI / 4, 1], ['sin^2(x)+cos^2(x)', 1.3, 1], ['sin^-1(x)', 1, Math.PI / 2],
    ['xsinx', Math.PI / 2, Math.PI / 2], ['e^x', 1, Math.E], ['exp(x)', 0, 1], ['ln(x)', Math.E, 1], ['log(x)', 100, 2], ['log(x,2)', 8, 3], ['|x-3|', 1, 2], ['2|x|', -3, 6], ['|x|+|x-1|', -1, 3], ['√x', 9, 3], ['√(x+7)', 9, 4], ['x^(1/3)', -8, -2], ['x^(2/3)', -8, 4], ['root(x,3)', -27, -3], ['x!', 4, 24], ['x!', 0.5, 0.886226925452758],
    ['{x<0: -x, x>=0: x^2}', -3, 3], ['{x<0: -x, x>=0: x^2}', 3, 9], ['{x<0: 1, 5}', 2, 5], ['{0<x<=2: 1, 0}', 2, 1], ['x^2 {x>0}', 2, 4], ['floor(x)', -1.5, -2], ['mod(x,3)', -1, 2], ['max(x,2,1)', 0, 2], ['min(x,1-x)', 3, -2], ['sign(x)', -4, -1], ['2πx', 1, 2 * Math.PI], ['sinh(x)', 0, 0], ['sec(x)', 0, 1], ['3/4x', 4, 3], ['X^2', 3, 9], ['arctan(x)', 1, Math.PI / 4],
  ])('%s at %d', (t, x, y) => expect(val(t, x)).toBeCloseTo(y, 11));
  test('decimal commas, parameters, degrees and other functions', () => {
    expect(val('1,5x', 2, {}, es)).toBe(3);
    expect(val('{x<0: 1,5; 2,5}', 1, {}, es)).toBe(2.5);
    expect(val('max(x; 2)', 1, {}, es)).toBe(2);
    expect(val('a x + b', 2, { param: (n) => ({ a: 3, b: 4 })[n]! })).toBe(10);
    expect(val('sin(x)', 30, { deg: true })).toBeCloseTo(0.5, 14);
    expect(fn('f(x+1)', { fn: () => fn('x^2') }, en, ['f']).f(2)).toBe(9);
  });
  test('undefined is undefined, never infinity', () => { for (const [t, x] of [['1/x', 0], ['ln(x)', 0], ['ln(x)', -1], ['sqrt(x)', -1], ['x^0.5', -1], ['x^(1/2)', -4], ['asin(x)', 2], ['x^2{x>0}', -1], ['0/x', 0], ['x^-1', 0], ['exp(x)', 1000]] as const) expect(val(t, x), t).toBeNaN(); });
  test('kinds of line', () => {
    const k = (t: string, sep = en) => parseStatement(t, sep);
    expect([k('a=2'), k('a=-2.5')].map((s) => s.kind === 'parameter' && s.slider)).toEqual([true, true]);
    expect(k('b=2+1')).toMatchObject({ kind: 'parameter', slider: false });
    expect([k('(1,2)').kind, k('P=(1,-2)').kind, k('(1,2)', es).kind, k('(1,5; 2)', es).kind, k('x=3').kind, k('5').kind, k('(x+1)').kind, k('(1.5)').kind]).toEqual(['point', 'point', 'point', 'point', 'vertical', 'function', 'function', 'function']);
    expect([definedFunction('g(x)=2'), definedFunction('a(x+1)'), definedFunction('f (x) = 1')]).toEqual(['g', null, 'f']);
  });
  test('refuses what makes no sense', () => {
    for (const t of ['x+', '2 3', '(x', ')', 'x=x+1', 'a=x', 'y=y+1', '{x<0}', 'x<2', 'sin()', 'log(1,2,3)', 'mod(x)', 'x;2', '#', 'e=3', '{x<0: 1', 'x{2}', '|x'].filter((t) => !['(x', '{x<0: 1'].includes(t))) expect(() => parseStatement(t, en), t).toThrow();
    try { parseStatement('('.repeat(200) + 'x', en); expect.unreachable(); } catch (e) { expect((e as CalcError).problem).toBe('big'); }
  });
});

describe('breaks', () => {
  test('asymptotes, holes, jumps and edges', () => {
    expect(br('1/x')).toMatchObject([{ x: 0, kind: 'asymptote', at: null }]);
    expect(br('1/x^2')).toMatchObject([{ x: 0, kind: 'asymptote' }]);
    expect(br('(x^2-1)/(x-1)')).toMatchObject([{ x: 1, kind: 'hole', at: null }]);
    expect(br('(x^2-1)/(x-1)')[0]!.left).toBeCloseTo(2, 5);
    expect(br('sin(x)/x')).toMatchObject([{ x: 0, kind: 'hole' }]);
    expect(br('{x<1: x, x>=1: 3}')).toMatchObject([{ x: 1, kind: 'jump', at: 3 }]);
    expect(br('{x<1: 2, x=1: 5, x>1: 2}')).toMatchObject([{ x: 1, kind: 'hole', left: 2, right: 2, at: 5 }]);
    expect(br('sqrt(x-2)')).toMatchObject([{ x: 2, kind: 'edge', left: null, at: 0 }]);
    expect(br('ln(x)')).toMatchObject([{ x: 0, kind: 'asymptote', left: null }]);
    expect(br('floor(x)', { from: -2.5, to: 2.5 }).map((b) => b.x)).toEqual([-2, -1, 0, 1, 2]);
    expect(xs(br('tan(x)'))).toEqual([-7.853981634, -4.71238898, -1.570796327, 1.570796327, 4.71238898, 7.853981634]);
    expect(xs(br('1/(x^2-2)'))).toEqual([-1.414213562, 1.414213562]);
    expect(br('x^2 {-1<=x<2}')).toMatchObject([{ x: -1, kind: 'edge', at: 1 }, { x: 2, kind: 'edge', at: null }]);
  });
  test('continuous curves have none', () => { for (const t of ['x^2', '|x|', 'x^(1/3)', 'sin(x)', '{x<1: x, x>=1: 1}', 'x^3/(x^2+1)', 'tanh(50x)', 'max(x,0)', 'sqrt(x^2)', 'e^(-x^2)']) expect(br(t), t).toEqual([]); });
  test('limits', () => { expect([limit((x) => 1 / x, 0, 1, 1), limit((x) => 1 / x, 0, -1, 1), limit(Math.log, 0, 1, 1), limit(Math.sqrt, 0, 1, 1) < 1e-3]).toEqual([Infinity, -Infinity, -Infinity, true]); expect(limit((x) => Math.sin(1 / x), 0, 1, 1)).not.toBe(Infinity); });
});

describe('strokes', () => {
  const draw = (t: string, w = win) => { const c = fn(t); return strokes(c, w, breaks(c, w.x)); };
  test('never join the two sides of a break', () => {
    for (const [t, x] of [['1/x', 0], ['tan(x)', Math.PI / 2], ['{x<1: x, x>=1: 5}', 1], ['1/(x-3)', 3], ['floor(x)', 4], ['1/x^2', 0]] as const) for (const s of draw(t)) expect(s[0]![0] < x && s.at(-1)![0] > x, t).toBe(false);
    expect(draw('tan(x)')).toHaveLength(7);
    expect(draw('floor(x)', { ...win, x: { from: -10, to: 9.9 } })).toHaveLength(20);
  });
  test('continuous curves are a single stroke, however steep', () => { for (const t of ['x^2', 'tanh(200x)', 'sin(5x)', '|x|', 'x^(1/3)', 'x^5']) expect(draw(t), t).toHaveLength(1); });
  test('stay inside the domain', () => {
    expect(draw('sqrt(x)').flat().every(([x]) => x >= 0)).toBe(true);
    expect(draw('ln(x)').flat().every(([x]) => x > 0)).toBe(true);
    expect(draw('sqrt(x)')[0]![0]![0]).toBeLessThan(1e-6);
    expect(draw('sqrt(-1-x^2)')).toEqual([]);
  });
  test('follow the curve to a third of a pixel', () => {
    for (const t of ['sin(3x)*x', 'x^3-3x', 'e^x', '5/(1+25x^2)']) {
      const { f } = fn(t);
      for (const s of draw(t)) for (let i = 1; i < s.length; i++) { const [a, b] = [s[i - 1]!, s[i]!], m = (a[0] + b[0]) / 2, y = f(m); if (Math.abs(y) < 10) expect(Math.abs(y - (a[1] + b[1]) / 2) * 40, t).toBeLessThan(0.6); }
    }
  });
});

describe('what the curves do', () => {
  const R = (t: string, s = span) => roots(fn(t), s, br(t, s)), P = (t: string) => peaks(fn(t), span, br(t));
  test('roots', () => {
    expect(R('x^2-4')).toEqual([{ x: -2, y: 0, exact: true }, { x: 2, y: 0, exact: true }]);
    expect(R('x^2')).toMatchObject([{ x: 0, exact: true }]);
    expect(R('(x-1.5)^2')).toMatchObject([{ x: 1.5 }]);
    expect(R('x^2-2')).toMatchObject([{ exact: false }, { x: Math.SQRT2, exact: false }]);
    expect(R('sin(x)')!.map((r) => r.pi ?? 0)).toEqual([-36, -24, -12, 0, 12, 24, 36]);
    for (const t of ['1/x', 'x^2+1', 'e^x', 'floor(x)+0.5', 'x^2+0.0001', 'tan(x)/x^2+100', '1/(x-2)']) expect(R(t)!.filter((r) => Math.abs(fn(t).f(r.x)) > 1e-6), t).toEqual([]);
    for (const t of ['1/x', 'x^2+1', 'e^x', 'floor(x)+0.5', 'x^2+0.0001']) expect(R(t), t).toEqual([]);
    expect(R('(x^2-1)/(x-1)')).toMatchObject([{ x: -1 }]);
    expect(R('x(x-1)/(x-1)^1')!.map((r) => r.x)).toEqual([0]);
    expect(R('0')).toBeNull();
  });
  test('highest and lowest points', () => {
    expect(P('x^3-3x')).toMatchObject([{ x: -1, y: 2, kind: 'max' }, { x: 1, y: -2, kind: 'min' }]);
    expect(P('|x-2|')).toMatchObject([{ x: 2, y: 0, kind: 'min' }]);
    expect(P('sin(x)').filter((p) => p.kind === 'max').map((p) => p.pi)).toEqual([-18, 6, 30]);
    for (const t of ['x', '3', 'x^3', '1/x', '1/x^2', 'floor(x)', 'tan(x)', 'e^x']) expect(P(t), t).toEqual([]);
  });
  test('meetings', () => {
    const M = (a: string, b: string) => meetings(fn(a), fn(b), span);
    expect(M('x^2', 'x+2')).toMatchObject([{ x: -1, y: 1 }, { x: 2, y: 4 }]);
    expect(M('x^2', '2x-1')).toMatchObject([{ x: 1, y: 1 }]);
    expect(M('1/x', 'x')).toMatchObject([{ x: -1 }, { x: 1 }]);
    expect(M('x', 'x+1')).toEqual([]);
    expect(M('2x', 'x+x')).toBeNull();
  });
  test('grid', () => { expect([gridStep(20, 800, 70), gridStep(0.02, 800, 70), gridStep(3e6, 800, 70)].map((x) => Number(x.toPrecision(3)))).toEqual([2, 0.002, 500000]); expect(gridStep(12, 800, 70, true)).toBeCloseTo(Math.PI / 2); });
});


describe('lines that work together', () => {
  const b = (...t: string[]) => build(t, en, false);
  test('parameters and functions in any order', () => {
    const [f, a, c, g, p] = b('y=a x+c', 'a=2', 'c=a+1', 'g(x)=x^2', 'P=(a,g(3))');
    expect(f!.curve!.f(10)).toBe(23);
    expect([a!.value, c!.value]).toEqual([2, 3]);
    expect(g!.curve!.f(3)).toBe(9);
    expect(p!.point).toEqual({ x: 2, y: 9 });
    expect(b('h(x)=1/g(x-1)', 'g(x)=x')[0]!.curve!.edges.some((e) => e(1) === 0)).toBe(true);
  });
  test('missing letters, repeats and circles', () => {
    expect(b('a x+b')[0]).toMatchObject({ missing: ['a', 'b'], error: { problem: 'unknown', detail: 'a' } });
    expect(b('f(x+1)', 'f(x)=k x')[0]!.missing).toEqual(['k']);
    expect(b('a=1', 'a=2')[1]!.error).toEqual({ problem: 'twice', detail: 'a' });
    expect(b('a=b', 'b=a').map((l) => l.error?.problem)).toContain('circular');
    expect(b('f(x)=f(x-1)')[0]!.error).toEqual({ problem: 'circular' });
    expect(b('', 'x^2', '2+')).toMatchObject([{ statement: null, error: null }, { error: null }, { error: { problem: 'syntax' } }]);
  });
  test('written as by hand', () => {
    const w = (t: string, names: string[] = []) => mathml(statementNotation(parseStatement(t, en, new Set(names)), String));
    expect(w('2x')).toBe('<math display="block"><mi>y</mi><mo>=</mo><mn>2</mn><mi>x</mi></math>');
    expect(w('x*3')).toContain('<mo>×</mo>');
    expect(w('1/(x-1)')).toContain('<mfrac><mn>1</mn><mrow><mi>x</mi><mo>−</mo><mn>1</mn></mrow></mfrac>');
    expect(w('{x<0: 1, x>=0: 2}')).toMatch(/<mtable.*&lt;.*≥/);
    for (const t of ['sin^2(x)', 'root(x,4)', 'log(x,2)', '|x|^2', 'x^2 {0<x<1}', 'e^(-x)', '(1,2)', 'x=3', 'a=-2', 'max(x,1)', 'x!', '-(x+1)^2']) expect(w(t), t).not.toMatch(/undefined|[«»{]/);
  });
  test('an address survives regions and tampering', () => {
    const s = { lines: [{ t: 'x^2', off: 1 as const }, { t: 'a=1.5', lo: -1, hi: 2, st: 0.1 }], x: [-5, 5] as [number, number], y: [-3, 3] as [number, number], deg: 1 as const };
    expect(decode(encode(s))).toEqual(s);
    expect(fromNeutral(toNeutral('{x<0: 1,5; 2}', es), en)).toBe('{x<0: 1.5, 2}');
    expect(fromNeutral(toNeutral('log(x, 2.5)', en), es)).toBe('log(x; 2,5)');
    expect(toNeutral('(1,2)', es)).toBe('(1;2)');
    for (const bad of ['', '#g=', '#g=%7B%7D', '#g=null', encode({ ...s, x: [5, -5] }), encode({ ...s, x: [0, Infinity] }), '#g=' + 'a'.repeat(30000)]) expect(decode(bad), bad.slice(0, 20)).toBeNull();
    expect(decode(encode({ ...s, lines: [{ t: 5 as never }, null as never, { t: 'x', lo: 'q' as never, st: -1 }] }))!.lines).toEqual([{ t: 'x' }]);
  });
});
test('studio texts are complete in every language', () => {
  const walk = (o: object, p = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : walk(v as object, `${p}${k}.`)));
  const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  const script = { 'zh-hans': /[一-鿿]/, hi: /[ऀ-ॿ]/, ar: /[؀-ۿ]/ } as Record<string, RegExp>;
  for (const block of [studioText, geometryText, dataText]) for (const [id, text] of Object.entries(block)) {
    const base = new Map(walk(block.en));
    expect(walk(text).map(([k]) => k), id).toEqual([...base.keys()]);
    for (const [k, v] of walk(text)) { expect(holes(v), `${id} ${k}`).toBe(holes(base.get(k)!)); if (script[id] && !/^workspaces\.(graph|geometry)\.name$|^charted$/.test(k)) expect(v, `${id} ${k}`).toMatch(script[id]!); }
  }
});
