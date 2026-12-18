import { describe, expect, test } from 'vitest';
import { approach, area, same, slope } from '../../../src/apps/abaco/cas/checks';
import { evaluate, real, rough, toExpr, toJson, toText, write, type J } from '../../../src/apps/abaco/cas/json';
import * as L from '../../../src/apps/abaco/cas/linear';
import { ops } from '../../../src/apps/abaco/cas/ops';
import { separators } from '../../../src/apps/abaco/core/number';
import { createFormat } from '../../../src/apps/abaco/format';
import { compile, erf } from '../../../src/apps/abaco/graph/compile';
import { parseRelation } from '../../../src/apps/abaco/graph/parse';
import { mathml } from '../../../src/apps/abaco/math';

const en = separators('en'), f = createFormat('en');
const j = (t: string): J => toJson(parseRelation(t, en).terms[0]!);
const inf: J = 'PositiveInfinity';

describe('the second opinion', () => {
  test('agrees with known values', () => {
    for (const [t, x, y] of [['x^2-3x', 2, -2], ['sin(x)/x', 1, 0.8414709848], ['e^(2x)', 0.5, Math.E], ['x^(1/3)', 8, 2], ['cbrt(x)', -8, -2], ['ln(x)', Math.E, 1], ['log(x,2)', 8, 3], ['|x|', -3, 3], ['x!', 5, 120], ['sqrt(x)', 2, Math.SQRT2], ['atan(x)', 1, Math.PI / 4]] as const) expect(real(j(t), { x }), t).toBeCloseTo(y, 9);
    expect(real(j('sqrt(x)'), { x: -1 })).toBeNaN();
    expect(evaluate(['Power', ['Complex', 1, 1], 8])).toEqual({ re: 16, im: 0 });
    expect(erf(0.5)).toBeCloseTo(0.5204998778130465, 13); expect(erf(3)).toBeCloseTo(0.9999779095030014, 13); expect(erf(-1)).toBeCloseTo(-0.8427007929497149, 13);
  });
  test('tells equal from almost equal', () => { expect(same(j('(x+1)^2'), j('x^2+2x+1'))).toBeGreaterThan(10); expect(same(j('(x+1)^2'), j('x^2+2x+1.0001'))).toBeNull(); expect(same(j('(a+b)^2'), j('a^2+2a b+b^2'), ['a', 'b'])).toBeGreaterThan(10); });
  test('slopes', () => expect(slope(Math.sin)(1)).toBeCloseTo(Math.cos(1), 9));
  test('limits settle, run away or never settle', () => {
    const at = (t: string, p: number, s: 1 | -1 = 1) => { const e = compile(parseRelation(t, en).terms[0]!, { deg: false, param: () => NaN, fn: () => undefined }); return approach(e.f, p, s).value; };
    for (const [t, p, y] of [['sin(x)/x', 0, 1], ['(1-cos(x))/x^2', 0, 0.5], ['(e^x-1-x)/x^2', 0, 0.5], ['(x^2-4)/(x-2)', 2, 4], ['(1+1/x)^x', Infinity, Math.E], ['sqrt(x^2+x)-x', Infinity, 0.5], ['ln(x)/x', Infinity, 0], ['x ln(x)', 0, 0], ['|x|/x', 0, 1]] as const) expect(Math.abs(at(t, p) - y), t).toBeLessThan(2e-3);
    expect([at('1/x', 0), at('1/x', 0, -1), at('ln(x)', 0), at('x^2', Infinity), at('ln(x)', Infinity)]).toEqual([Infinity, -Infinity, -Infinity, Infinity, Infinity]);
    expect([at('sin(1/x)', 0), at('sin(x)', Infinity), at('ln(x)', 0, -1)]).toEqual([NaN, NaN, NaN]);
  });
  test('areas, also when they never end', () => {
    expect(area((x) => x * x, 0, 1, []).value).toBeCloseTo(1 / 3, 12);
    expect(area((x) => 1 / Math.sqrt(x), 0, 1, []).value).toBeCloseTo(2, 6);
    expect(area((x) => Math.exp(-x * x), -Infinity, Infinity, []).value).toBeCloseTo(Math.sqrt(Math.PI), 9);
    expect(area((x) => 1 / x ** 2, 1, Infinity, []).value).toBeCloseTo(1, 9);
    expect(area(Math.sin, 0, 20, []).value).toBeCloseTo(1 - Math.cos(20), 10);
    expect(area((x) => x, 1, 0, []).value).toBeCloseTo(-0.5, 12);
    for (const [g, a, b, c] of [[(x: number) => 1 / x, -1, 1, [0]], [(x: number) => 1 / x ** 2, -1, 1, [0]], [(x: number) => 1 / x, 1, Infinity, []], [(x: number) => 1 / x, 0, 1, []], [() => 1, 0, Infinity, []]] as const) expect(area(g, a, b, c).diverges).toBe(true);
  });
});

describe('exact elimination', () => {
  const M = (r: number[][]): L.Matrix => r.map((x) => x.map(L.whole)), show = (m: L.Matrix) => m.map((r) => r.map((v) => (v.d === 1n ? `${v.n}` : `${v.n}/${v.d}`)));
  test('determinant, inverse, rank, product', () => {
    expect(L.reduceRows(M([[2, 1, 3], [0, -1, 4], [1, 2, 5]])).det).toEqual(L.whole(-19));
    expect(show(L.inverse(M([[1, 2], [3, 4]])).value)).toEqual([['-2', '1'], ['3/2', '-1/2']]);
    expect(L.reduceRows(M([[1, 2], [2, 4]]))).toMatchObject({ pivots: [0], det: L.zero });
    expect(show(L.times(M([[1, 2], [3, 4]]), M([[0, 1], [1, 0]])))).toEqual([['2', '1'], ['4', '3']]);
    expect(() => L.inverse(M([[1, 2], [2, 4]]))).toThrow('singular');
    expect(() => L.times(M([[1, 2]]), M([[1, 2]]))).toThrow('shape');
  });
  test('reads linear expressions and fractions', () => {
    const lin = (t: string) => { const m = L.linear(parseRelation(t, en).terms[0]!); return m && Object.fromEntries([...m].map(([k, v]) => [k, L.toN(v)])); };
    expect(lin('2x-3(y+1)/2')).toEqual({ '': -1.5, x: 2, y: -1.5 });
    expect([lin('x y'), lin('x^2'), lin('sin(x)'), lin('√2 x')]).toEqual([null, null, null, null]);
    expect(L.rational(parseRelation('-0.125', en).terms[0]!)).toEqual({ n: -1n, d: 8n });
    expect([L.root({ n: 8n, d: 1n }), L.root({ n: 9n, d: 4n }), L.root({ n: 1n, d: 2n })]).toEqual([['Multiply', 2, ['Sqrt', 2]], ['Rational', 3, 2], ['Multiply', ['Rational', 1, 2], ['Sqrt', 2]]]);
  });
});

describe('the engine, checked against known answers', () => {
  test.each([['x^2-5x+6', [2, 3]], ['x^3-6x^2+11x-6', [1, 2, 3]], ['x^2-2', [Math.SQRT2, -Math.SQRT2]], ['e^x-5', [Math.log(5)]], ['sqrt(x+3)-x+3', [6]], ['|x-2|-5', [-3, 7]], ['(x-1)/(x+2)-3', [-3.5]], ['x^4-5x^2+4', [-2, -1, 1, 2]], ['3x+5-(2x-7)', [-12]], ['ln(x)+ln(x-3)-ln(10)', [5]]])('solves %s', (t, want) => {
    const r = ops.solve({ left: j(t), right: 0 }).roots!.map((q) => real(q)).filter(Number.isFinite).sort((a, b) => a - b);
    expect(r).toHaveLength(want.length);
    [...want].sort((a, b) => a - b).forEach((w, i) => expect(r[i]).toBeCloseTo(w, 9));
  });
  test.each(['x^2', 'x e^x', 'sin(x)^2', 'x ln(x)', '1/(x^2+1)', '1/(x^2-1)', 'sqrt(1-x^2)', 'x^2 sin(x)', 'e^x cos(x)', 'tan(x)', '1/(x^3+1)', 'x cos(x^2)', 'e^(-x^2)', 'ln(x)', '(2x+3)/(x^2+3x+2)', 'cos(3x)', '1/x', 'x/(x^2+1)^2', '(3x-1)^4'])('the integral of %s derives back to it', (t) => {
    const F = ops.integrate({ e: j(t) }), g = slope((x) => real(F, { x }));
    let n = 0;
    for (const x of [-3.3, -1.7, -0.6, 0.3, 0.7, 1.4, 2.2, 3.9]) { const a = g(x), b = real(j(t), { x }); if (Number.isFinite(a) && Number.isFinite(b)) { expect(Math.abs(a - b) / (1 + Math.abs(b)), `${x}`).toBeLessThan(1e-5); n++; } }
    expect(n).toBeGreaterThan(1);
  });
  test.each(['x^3 sin(x)', 'ln(x)/x', 'e^(x^2)', 'x^x', '(3x+1)^5', 'sqrt(1+x^2)', 'atan(2x)', 'tan(x)', '1/(x^2+1)', 'log(x)', 'x^(1/3)', '2^x', 'x|x|'])('the derivative of %s matches its slope', (t) => {
    const d = ops.derive({ e: j(t) }).value, g = slope((x) => real(j(t), { x }));
    for (const x of [0.3, 0.7, 1.4, 2.2]) expect(real(d, { x }), `${x}`).toBeCloseTo(g(x), 4);
  });
  test('rewriting keeps the value', () => { for (const [op, t] of [['Factor', 'x^4-1'], ['Factor', '2x^3+3x^2-8x+3'], ['Expand', '(x+1)^3(x-2)'], ['Together', '1/x+1/(x+1)'], ['PartialFraction', 'x^3/(x^2-1)'], ['Simplify', '(x^2-1)/(x-1)'], ['Simplify', 'sin(x)^2+cos(x)^2']] as const) expect(same(ops.apply({ op, e: j(t) }), j(t)), t).toBeGreaterThan(5); });
  test('limits, series and sums', () => {
    expect(ops.limit({ e: j('sin(x)/x'), at: 0, side: 0 })).toBe(1);
    expect(real(ops.limit({ e: j('(1+1/x)^x'), at: inf, side: 0 }))).toBeCloseTo(Math.E, 12);
    expect(ops.sum({ e: ['Power', 'n', 2], name: 'n', from: 1, to: 10 })).toBe(385);
    expect(real(ops.sum({ e: ['Divide', 1, ['Power', 'n', 2]], name: 'n', from: 1, to: inf }))).toBeCloseTo(Math.PI ** 2 / 6, 12);
  });
});

test('written as by hand, in any region', () => {
  const w = (q: J, t = f) => write(q, t);
  expect(w(['Add', 1, ['Power', 'x', 2], ['Multiply', -3, 'x']])).toBe('{ x }^{ «2» } - «3» x + «1»');
  expect(w(['Multiply', ['Cos', 'x'], ['Power', 'x', 2]])).toBe('{ x }^{ «2» } cos ( x )');
  expect(w(['Multiply', ['Rational', -1, 2], ['Ln', ['Abs', 'x']]])).toBe('- frac{ ln ( | x | ) }{ «2» }');
  expect(w(['Power', 'x', -2])).toBe('frac{ «1» }{ { x }^{ «2» } }');
  expect(w(['Complex', 0, -1])).toBe('- i'); expect(w(['Complex', ['Rational', -1, 2], 3])).toBe('- frac{ «1» }{ «2» } + «3» i');
  expect(w(1.5, createFormat('es'))).toBe('«1,5»');
  expect([rough(1.5), rough(['Rational', 1, 2]), rough(['Add', 1, 0.25])]).toEqual([true, false, true]);
  for (const t of ['x^3 sin(x)/(x+1)', '-(x+1)^2/3', 'e^(-x)', 'sqrt(x)/2-ln|x|', 'x^(1/3)', '2^x*3^x']) { expect(mathml(w(j(t))), t).not.toMatch(/undefined|[«»{]|NaN/); expect(same(toJson(parseRelation(toText(toExpr(j(t))), en).terms[0]!), j(t)), t).toBeGreaterThan(4); }
});
