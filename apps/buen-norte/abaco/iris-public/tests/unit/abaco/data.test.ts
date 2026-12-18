import { describe, expect, test } from 'vitest';
import { separators } from '../../../src/apps/abaco/core/number';
import { box, classes, correlation, fit, quartiles, summary, tally, type Fit, type Model } from '../../../src/apps/abaco/data/stats';
import { column, decimals, guess, pairs, parseCsv, toCsv, toTable } from '../../../src/apps/abaco/data/table';

const en = separators('en'), es = separators('es-UY'), name = (i: number) => `c${i + 1}`;
describe('files', () => {
  test('separators, quotes and line ends', () => {
    expect(parseCsv('a,b\r\n1,"x, ""y"""\r\n\r\n2,"two\nlines"')).toEqual([['a', 'b'], ['1', 'x, "y"'], ['2', 'two\nlines']]);
    expect([guess('a;b\n1,5;2'), guess('a\tb\n1\t2'), guess('a,b\n1,2'), guess('solo\n1\n2')]).toEqual([';', '\t', ',', ',']);
    expect(parseCsv('﻿x;y\n1;\n;2')).toEqual([['x', 'y'], ['1', ''], ['', '2']]);
  });
  test('the file’s decimals become the reader’s', () => {
    expect(decimals([['1.5', '2.25']], es).decimal).toBe('.'); expect(decimals([['1,5']], en).decimal).toBe(',');
    const t = toTable(parseCsv('city;temp\nSalto;21,5\nRocha;-3,25'), en, name, String); expect(t).toEqual({ names: ['city', 'temp'], rows: [['Salto', '21.5'], ['Rocha', '-3.25']] });
    expect(toTable([['1', '2'], ['3', '4']], en, name, String).names).toEqual(['c1', 'c2']);
  });
  test('columns say what they couldn’t read', () => {
    const t = { names: ['a', 'b'], rows: [['1', 'x'], ['2', ''], ['', 'y'], ['1,000', 'x']] };
    expect(column(t, 0, en)).toMatchObject({ values: [1, 2, 1000], empty: 1, numeric: true, odd: 0 }); expect(column(t, 1, en)).toMatchObject({ numeric: false, texts: ['x', 'y', 'x'] });
    expect(pairs({ names: ['a', 'b'], rows: [['1', '2'], ['x', '3'], ['4', '']] }, 0, 1, en)).toEqual([{ x: 1, y: 2 }]);
  });
  test('what goes out comes back, without formulas', () => {
    const t = { names: ['n', 'q;"'], rows: [['1,5', 'a;b'], ['-2', '=1+1']] }, out = toCsv(t, es);
    expect(parseCsv(out)).toEqual([['n', 'q;"'], ['1,5', 'a;b'], ['-2', "'=1+1"]]);
  });
});
describe('one variable', () => {
  test('quartiles both ways', () => { const s = [1, 2, 3, 4, 5, 6, 7, 8, 9]; expect(quartiles(s, 'inclusive')).toEqual([3, 5, 7]); expect(quartiles(s, 'halves')).toEqual([2.5, 5, 7.5]); expect(quartiles([7], 'halves')).toEqual([7, 7, 7]); });
  test('summary of a known sample', () => { const s = summary([2, 4, 4, 4, 5, 5, 7, 9], 'inclusive'); expect([s.mean, s.median, s.population.sd, s.q1, s.q3, s.iqr]).toEqual([5, 4.5, 2, 4, 5.5, 1.5]); expect(s.skew).toBeCloseTo(0.818487553, 8); expect(s.outliers).toEqual([9]); });
  test('whiskers stop at real values', () => expect(box([1, 2, 3, 4, 5, 100], 'inclusive')).toMatchObject({ low: 1, high: 5, outliers: [100] }));
  test('classes have round limits and lose nobody', () => {
    for (const v of [[1, 2, 2, 3, 3, 3, 4, 4, 5], [0.1, 0.2, 0.3, 0.7, 1], Array.from({ length: 500 }, (_, i) => Math.sin(i) * 40 + 100), [-5, -5, 3], [1e6, 1e6 + 1, 1e6 + 5]]) { const c = classes(v); expect(c.reduce((s, q) => s + q.n, 0)).toBe(v.length); expect(c[0]!.from).toBeLessThanOrEqual(Math.min(...v)); expect(c.at(-1)!.to).toBeGreaterThanOrEqual(Math.max(...v)); for (const q of c) expect(v.filter((x) => x >= q.from && (x < q.to || (q === c.at(-1) && x <= q.to))).length).toBe(q.n); }
    expect(classes([3, 3])).toEqual([{ from: 2.5, to: 3.5, n: 2 }]); expect(classes([0, 10], 4)).toHaveLength(4);
  });
  test('tally', () => expect(tally(['b', 'a', 'b', 'c'])).toEqual([{ value: 'b', n: 2 }, { value: 'a', n: 1 }, { value: 'c', n: 1 }]));
});
describe('two variables', () => {
  // Anscombe's first set: r = 0.81642, y = 0.50009x + 3.00009.
  const a = [[10, 8.04], [8, 6.95], [13, 7.58], [9, 8.81], [11, 8.33], [14, 9.96], [6, 7.24], [4, 4.26], [12, 10.84], [7, 4.82], [5, 5.68]].map(([x, y]) => ({ x: x!, y: y! }));
  test('a published example', () => { const f = fit(a, 'linear') as Fit; expect(correlation(a)).toBeCloseTo(0.81642051634484, 12); expect(f.c[0]).toBeCloseTo(0.500090909090909, 12); expect(f.c[1]).toBeCloseTo(3.00009090909091, 11); expect(f.r2).toBeCloseTo(0.666542459508775, 12); expect(f.error).toBeCloseTo(1.23660332273, 10); });
  test.each([['linear', (x: number) => 2 * x - 3, [2, -3]], ['quadratic', (x: number) => 0.5 * x * x - x + 4, [0.5, -1, 4]], ['cubic', (x: number) => x ** 3 - 2 * x + 1, [1, 0, -2, 1]], ['exponential', (x: number) => 3 * Math.exp(0.4 * x), [3, 0.4]], ['logarithmic', (x: number) => 2 + 5 * Math.log(x), [2, 5]], ['power', (x: number) => 1.5 * x ** 2.5, [1.5, 2.5]]] as [Model, (x: number) => number, number[]][])('%s is recovered', (m, g, c) => { const r = fit([1, 2, 3, 5, 8, 13].map((x) => ({ x, y: g(x) })), m) as Fit; c.forEach((k, i) => expect(r.c[i]).toBeCloseTo(k, 8)); expect(r.r2).toBeCloseTo(1, 12); expect(r.f(4)).toBeCloseTo(g(4), 8); });
  test('years don’t cost digits', () => { const r = fit([2019, 2020, 2021, 2022, 2023].map((x) => ({ x, y: 3 * (x - 2021) ** 2 + 7 })), 'quadratic') as Fit; expect(r.f(2021)).toBeCloseTo(7, 9); expect(r.r2).toBeCloseTo(1, 12); });
  test('it says why it can’t', () => { expect([fit([{ x: 1, y: 1 }], 'linear'), fit([{ x: 1, y: 1 }, { x: 1, y: 2 }], 'linear'), fit([{ x: 0, y: 1 }, { x: 1, y: 2 }], 'power'), fit([{ x: 1, y: -1 }, { x: 2, y: 2 }], 'exponential')]).toEqual(['few', 'same', 'positiveX', 'positiveY']); expect(correlation([{ x: 1, y: 2 }, { x: 2, y: 2 }])).toBeNull(); });
});
