import { describe as group, expect, test } from 'vitest';
import * as ar from '../../../src/apps/abaco/core/arithmetic';
import { CalcError } from '../../../src/apps/abaco/core/errors';
import { evaluate, parse, type Angle } from '../../../src/apps/abaco/core/expression';
import * as fin from '../../../src/apps/abaco/core/finance';
import { areas, hypotenuse, leg, volumes } from '../../../src/apps/abaco/core/geometry';
import { clean, parseList, parseNumber, round, separators } from '../../../src/apps/abaco/core/number';
import { describe, sum } from '../../../src/apps/abaco/core/statistics';
import * as time from '../../../src/apps/abaco/core/time';
import { convert, units, type Magnitude } from '../../../src/apps/abaco/core/units';

const en = separators('en'), es = separators('es'), hi = separators('hi'), fr = separators('fr');
const fails = (f: () => unknown, problem: string) => { try { f(); } catch (e) { expect((e as CalcError).problem).toBe(problem); return; } throw new Error(`expected ${problem}`); };

group('numbers', () => {
  test.each([
    ['1,234.56', en, 1234.56], ['1,234', en, 1234], ['1,5', en, 1.5], ['0,123', en, 0.123], ['12,34,567.8', hi, 1234567.8], ['-3', en, -3], ['−3.5', en, -3.5], ['.5', en, 0.5], ['5.', en, 5], ['2e3', en, 2000],
    ['1.234,56', es, 1234.56], ['1.234', es, 1234], ['2.5', es, 2.5], ['2,5', es, 2.5], ['1.234.567', es, 1234567], ['1,234.5', es, 1234.5], ['1 234,5', fr, 1234.5], ["1'234.5", en, 1234.5],
    ['٣٫٥', en, 3.5], ['१२३.५', hi, 123.5], ['１２．５', en, 12.5], ['-0', en, 0],
  ])('%s', (text, sep, n) => expect(parseNumber(text, sep)).toBe(n));
  test('refuses what is not a number', () => {
    for (const bad of ['abc', '1.2.3', '12,34.5,6', '--2', '1,23,4', '5%', '.', '1..2']) fails(() => parseNumber(bad, en), 'number');
    fails(() => parseNumber('  ', en), 'required');
    fails(() => parseNumber('1e999', en), 'big');
  });
  test('lists never use thousands separators', () => {
    expect(parseList('1,234, 5;6\n7', en)).toEqual([1, 234, 5, 6, 7]);
    expect(parseList('1,5; 2,5 3.5', es)).toEqual([1.5, 2.5, 3.5]);
    expect(parseList('1, 2, 3', es)).toEqual([1, 2, 3]);
    expect(parseList('1,2,3', es)).toEqual([1, 2, 3]);
    fails(() => parseList('1; x', en), 'number');
  });
  test('rounds half away from zero without binary surprises', () => {
    expect([round(1.005, 2), round(2.675, 2), round(-1.005, 2), round(1e-9, 2), round(1.45, 1), round(1e20, 2), round(0.5, 0)]).toEqual([1.01, 2.68, -1.01, 0, 1.5, 1e20, 1]);
    expect(clean(0.1 + 0.2)).toBe(0.3);
  });
});

group('expressions', () => {
  const calc = (s: string, angle: Angle = 'deg', sep = en) => evaluate(parse(s, sep, 7), angle);
  test.each([
    ['0.1+0.2', 0.3], ['2+3×4', 14], ['(2+3)×4', 20], ['2^3^2', 512], ['-2^2', -4], ['(-2)^2', 4], ['2^-2', 0.25], ['10÷4÷5', 0.5], ['2-3-4', -5], ['--3', 3], ['5!', 120], ['3!^2', 36], ['0!', 1], ['170!', 7.25741561530799e306],
    ['200+10%', 220], ['200-10%', 180], ['200×10%', 20], ['50%', 0.5], ['2π', clean(2 * Math.PI)], ['2(3+4)', 14], ['(2)(3)', 6], ['(1+1)3', 6], ['1÷2(4)', 2], ['√16+9', 13], ['√(16+9)', 5], ['∛-27', -3], ['2√9', 6],
    ['sin(30)', 0.5], ['cos(60)', 0.5], ['cos(90)', 0], ['tan(45)', 1], ['tan(135)', -1], ['sin(180)', 0], ['sin(-30)', -0.5], ['sin 90 + 1', 2], ['asin(1)', 90], ['sin⁻¹(0.5)', 30], ['atan(1)', 45], ['cos(720)', 1],
    ['ln(e)', 1], ['log(1000)', 3], ['exp(0)', 1], ['abs(-4)', 4], ['ans+1', 8], ['((3', 3], ['3²+4²', 25], ['1e3+1', 1001], ['2e', clean(2 * Math.E)], ['0.1+0.2-0.3', 0], ['(1÷3)×3', 1], ['√2×√2', 2],
  ])('%s', (s, r) => expect(calc(s)).toBeCloseTo(r, r > 1e300 ? -295 : 12));
  test('radians', () => {
    expect([calc('sin(π)', 'rad'), calc('cos(π÷2)', 'rad'), calc('cos(π)', 'rad')]).toEqual([0, 0, -1]);
    expect(calc('sin(1)', 'rad')).toBeCloseTo(0.8414709848078965, 14);
    fails(() => calc('tan(π÷2)', 'rad'), 'domain');
  });
  test('regional decimals', () => { expect(calc('1,5×2', 'deg', es)).toBe(3); expect(calc('1.234,5+1', 'deg', es)).toBe(1235.5); });
  test('explains impossible or broken input', () => {
    for (const s of ['1÷0', '1÷(2-2)', '0^-1', '5÷sin(0)']) fails(() => calc(s), 'divZero');
    for (const s of ['√-1', 'ln(0)', 'log(-5)', 'asin(2)', 'tan(90)', '(-8)^0.5', '2.5!', '(-3)!', '0^0']) fails(() => calc(s), 'domain');
    for (const s of ['171!', '9^999', 'exp(1000)']) fails(() => calc(s), 'big');
    for (const s of ['2+', '×3', '2 3', ')', '()', 'foo(2)', 'alert(1)', 'constructor', '2;3', '1.2.3']) fails(() => calc(s), 'syntax');
    fails(() => calc(''), 'required');
    fails(() => calc('('.repeat(300)), 'big');
  });
});

group('arithmetic', () => {
  test('percentages', () => {
    expect([ar.percentOf(15, 240), ar.whatPercent(36, 240), ar.wholeFrom(36, 15), ar.percentChange(80, 100), ar.percentChange(100, 80), ar.percentChange(-50, -25), ar.applyChange(80, -25)]).toEqual([36, 15, 240, 25, -20, 50, 60]);
    expect([ar.chain(20, 10), ar.chain(100, 5), ar.chain(0)]).toEqual([28, 100, 0]);
    fails(() => ar.whatPercent(1, 0), 'divZero');
    fails(() => ar.percentChange(0, 5), 'divZero');
  });
  test('rule of three', () => { expect([ar.ruleOfThree(3, 12, 5, false), ar.ruleOfThree(4, 6, 8, true)]).toEqual([20, 3]); fails(() => ar.ruleOfThree(0, 1, 2, false), 'divZero'); fails(() => ar.ruleOfThree(1, 1, 0, true), 'divZero'); });
  test('fractions are exact', () => {
    const f = (n: number, d: number) => ({ n: BigInt(n), d: BigInt(d) });
    const op = (a: ar.Fraction, b: ar.Fraction, o: ar.FractionOp) => ar.reduce(ar.operate(a, b, o));
    expect([op(f(1, 2), f(1, 3), '+'), op(f(1, 2), f(1, 3), '-'), op(f(2, 3), f(3, 4), '*'), op(f(1, 2), f(-3, 4), '/'), op(f(1, 2), f(1, 2), '-')]).toEqual([f(5, 6), f(1, 6), f(1, 2), f(-2, 3), f(0, 1)]);
    expect([ar.improper(2n, 1n, 3n), ar.improper(-2n, 1n, 3n), ar.improper(0n, 1n, -3n)]).toEqual([f(7, 3), f(-7, 3), f(-1, 3)]);
    expect(ar.toNumber(f(1, 3))).toBeCloseTo(1 / 3, 15);
    expect(ar.toNumber(f(-7, 4))).toBe(-1.75);
    const big = 10n ** 15n + 1n;
    expect(op({ n: big, d: 3n }, { n: 1n, d: 3n }, '-')).toEqual({ n: 10n ** 15n, d: 3n });
    fails(() => ar.improper(0n, 1n, 0n), 'divZero');
    fails(() => ar.operate(f(1, 2), f(0, 5), '/'), 'divZero');
  });
});

group('geometry', () => {
  test('areas', () => {
    expect(areas.circle({ r: 1 }).area).toBeCloseTo(Math.PI, 14);
    expect(areas.triangle3({ a: 3, b: 4, c: 5 })).toEqual({ area: 6, perimeter: 12 });
    expect(areas.polygon({ n: 4, a: 3 })).toEqual({ area: 9, perimeter: 12 });
    expect(areas.polygon({ n: 6, a: 2 }).area).toBeCloseTo(6 * Math.sqrt(3), 12);
    expect(areas.rhombus({ D: 8, d: 6 })).toEqual({ area: 24, perimeter: 20 });
    expect(areas.sector({ r: 2, angle: 360 })).toEqual(areas.circle({ r: 2 }));
    expect([areas.trapezoid({ a: 6, b: 4, h: 3 }).area, areas.triangle({ b: 6, h: 3 }).area, areas.parallelogram({ b: 6, h: 3 }).area, areas.square({ a: 0.1 }).area]).toEqual([15, 9, 18, 0.01]);
    expect(areas.ellipse({ a: 3, b: 2 }).area).toBeCloseTo(6 * Math.PI, 12);
    fails(() => areas.triangle3({ a: 1, b: 2, c: 3 }), 'triangle');
    fails(() => areas.square({ a: 1e200 }), 'big');
  });
  test('volumes', () => {
    expect(volumes.sphere({ r: 3 }).volume).toBeCloseTo(36 * Math.PI, 10);
    expect(volumes.cone({ r: 3, h: 4 }).surface).toBeCloseTo(24 * Math.PI, 10);
    expect(volumes.cylinder({ r: 1, h: 1 }).surface).toBeCloseTo(4 * Math.PI, 12);
    expect([volumes.cube({ a: 2 }), volumes.box({ a: 2, b: 3, h: 4 }), volumes.pyramid({ a: 6, h: 4 }), volumes.prism({ b: 3, t: 4, l: 10 })]).toEqual([{ volume: 8, surface: 24 }, { volume: 24, surface: 52 }, { volume: 48, surface: 96 }, { volume: 60 }]);
  });
  test('right triangles', () => {
    expect(hypotenuse(3, 4)).toMatchObject({ c: 5, area: 6, perimeter: 12 });
    expect(leg(13, 5)).toMatchObject({ a: 5, b: 12, c: 13 });
    expect(hypotenuse(1, 1).alpha).toBe(45);
    fails(() => hypotenuse(1e200, 1e200), 'big');
    fails(() => leg(5, 5), 'hypotenuse');
  });
});

group('finance', () => {
  test('interest', () => {
    expect(fin.simpleInterest(1000, 10, 2)).toEqual({ interest: 200, total: 1200 });
    expect(fin.compoundInterest(1000, 10, 1, 2).total).toBe(1210);
    const m = fin.compoundInterest(1000, 12, 12, 1);
    expect(m.total).toBeCloseTo(1126.8250301319697, 9);
    expect(m.effective).toBeCloseTo(12.682503013196972, 11);
    expect(fin.compoundInterest(0, 12, 12, 1, 100).total).toBeCloseTo(1268.2503013196972, 9);
    expect(fin.compoundInterest(1000, 0, 12, 2, 10)).toMatchObject({ total: 1240, interest: 0, paidIn: 1240 });
    expect(fin.compoundInterest(1000, 5, 1, 2.5).series.map((s) => s.year)).toEqual([0, 1, 2, 2.5]);
    fails(() => fin.compoundInterest(1, 5, 1, 2.5, 10), 'periods');
  });
  test('loan schedule adds up to the cent', () => {
    const l = fin.loan(100000, 6, 360);
    expect(l.payment).toBe(599.55);
    for (const [p, r, n] of [[100000, 6, 360], [1234.56, 17.3, 7], [500, 0, 3], [10000, 99, 600], [0.05, 10, 12], [1e9, 4.5, 120]] as const) {
      const x = fin.loan(p, r, n), by = (k: 'payment' | 'interest' | 'principal') => round(sum(x.rows.map((q) => q[k])), 2);
      expect(x.rows.at(-1)!.balance).toBe(0);
      expect(by('principal')).toBe(p);
      expect(by('payment')).toBe(x.total);
      expect(by('interest')).toBe(x.interest);
      expect(x.rows.every((q) => q.payment > 0 && q.balance >= 0)).toBe(true);
    }
    expect(fin.loan(500, 0, 3).rows.map((r) => r.payment)).toEqual([166.67, 166.67, 166.66]);
  });
  test('tax in and out', () => { expect(fin.addTax(200, 15)).toEqual({ net: 200, tax: 30, gross: 230 }); expect(fin.removeTax(230, 15)).toEqual({ net: 200, tax: 30, gross: 230 }); });
});

group('units', () => {
  test.each<[Magnitude, number, string, string, number]>([
    ['length', 1, 'mi', 'km', 1.609344], ['length', 1, 'ft', 'in', 12], ['length', 100, 'cm', 'in', 39.3700787401575], ['mass', 1, 'lb', 'g', 453.59237], ['mass', 1, 'st', 'lb', 14], ['mass', 1, 'lb', 'oz', 16],
    ['temperature', 100, 'C', 'F', 212], ['temperature', -40, 'F', 'C', -40], ['temperature', 0, 'K', 'C', -273.15], ['temperature', 98.6, 'F', 'C', 37], ['temperature', 0, 'C', 'R', 491.67], ['temperature', -459.67, 'F', 'K', 0],
    ['surface', 1, 'ac', 'm2', 4046.8564224], ['surface', 1, 'mi2', 'ac', 640], ['surface', 1, 'ha', 'm2', 10000], ['capacity', 1, 'gal', 'l', 3.785411784], ['capacity', 1, 'ukgal', 'l', 4.54609], ['capacity', 1, 'gal', 'cup', 16], ['capacity', 1, 'ft3', 'in3', 1728], ['capacity', 1, 'm3', 'l', 1000],
    ['pressure', 1, 'atm', 'mmHg', 759.999891725611], ['pressure', 1, 'bar', 'psi', 14.5037737730209], ['pressure', 1, 'mbar', 'hPa', 1], ['energy', 1, 'kWh', 'MJ', 3.6], ['energy', 1, 'kcal', 'kJ', 4.184], ['energy', 1, 'BTU', 'J', 1055.05585262],
    ['speed', 100, 'kmh', 'mph', 62.1371192237334], ['speed', 1, 'kn', 'kmh', 1.852], ['speed', 1, 'mps', 'kmh', 3.6],
  ])('%s: %d %s in %s', (kind, x, a, b, r) => expect(convert(kind, x, a, b)).toBeCloseTo(r, 11));
  test('every pair comes back to where it started', () => {
    for (const kind of Object.keys(units) as Magnitude[]) for (const a of Object.keys(units[kind])) for (const b of Object.keys(units[kind])) {
      const x = 300.5;
      expect(Math.abs(convert(kind, convert(kind, x, a, b), b, a) / x - 1), `${a} ${b}`).toBeLessThan(1e-12);
    }
  });
  test('nothing is colder than absolute zero', () => { fails(() => convert('temperature', -274, 'C', 'F'), 'absolute'); fails(() => convert('temperature', -1, 'K', 'C'), 'absolute'); fails(() => convert('length', -1, 'm', 'km'), 'negative'); });
});

group('time', () => {
  const day = (s: string) => time.parseDay(s);
  const diff = (a: string, b: string, inc = false) => { const { years, months, rest, days, weekdays } = time.between(day(a), day(b), inc); return [years, months, rest, days, weekdays]; };
  test('differences', () => {
    expect(diff('2024-02-28', '2024-03-01')).toEqual([0, 0, 2, 2, 2]);
    expect(diff('2023-02-28', '2023-03-01')).toEqual([0, 0, 1, 1, 1]);
    expect(diff('2024-01-31', '2024-02-29')).toEqual([0, 1, 0, 29, 21]);
    expect(diff('2000-02-29', '2001-02-28')).toEqual([1, 0, 0, 365, 261]);
    expect(diff('2026-01-01', '2026-12-31', true)).toEqual([1, 0, 0, 365, 261]);
    expect(diff('2026-12-16', '2026-12-16')).toEqual([0, 0, 0, 0, 0]);
    expect(diff('2026-12-19', '2026-12-21')).toEqual([0, 0, 2, 2, 0]); // weekend
    expect(diff('1899-12-31', '1900-01-01')).toEqual([0, 0, 1, 1, 0]);
    expect(time.between(day('2026-02-01'), day('2026-01-01'), false)).toMatchObject({ reversed: true, days: 31 });
  });
  test('weekdays match a day by day count', () => {
    for (let a = 20000; a < 20009; a++) for (let b = a; b < a + 30; b++) {
      let n = 0;
      for (let k = a; k < b; k++) { const w = new Date(k * 864e5).getUTCDay(); if (w && w < 6) n++; }
      expect(time.between(time.fromSerial(a), time.fromSerial(b), false).weekdays).toBe(n);
    }
  });
  test('adding', () => {
    const add = (s: string, y: number, m: number, d: number) => time.iso(time.shift(day(s), y, m, d));
    expect([add('2024-01-31', 0, 1, 0), add('2024-02-29', 1, 0, 0), add('2024-03-31', 0, -1, 0), add('2026-12-16', 0, 0, 30), add('2026-01-01', 0, 0, -1)]).toEqual(['2024-02-29', '2025-02-28', '2024-02-29', '2027-01-15', '2025-12-31']);
    for (const bad of ['2023-02-29', '2023-13-01', '1200-01-01', 'x']) fails(() => day(bad), 'date');
    fails(() => add('9999-12-31', 0, 0, 1), 'date');
  });
  test('durations and shifts', () => {
    expect(time.split(time.seconds(0, 25, 61, 61))).toEqual({ negative: false, d: 1, h: 2, m: 2, s: 1 });
    expect(time.split(-90)).toMatchObject({ negative: true, m: 1, s: 30 });
    const w = (a: string, b: string, p = 0) => time.worked({ start: time.parseTime(a), end: time.parseTime(b), pause: p });
    expect([w('09:00', '17:30', 30), w('22:00', '06:00', 45)]).toEqual([480, 435]);
    fails(() => w('09:00', '09:00'), 'time');
    fails(() => w('09:00', '10:00', 60), 'breakLong');
  });
});

group('statistics', () => {
  test('population and sample differ', () => {
    const d = describe([2, 4, 4, 4, 5, 5, 7, 9]);
    expect(d).toMatchObject({ n: 8, mean: 5, median: 4.5, modes: [4], population: { sd: 2, variance: 4 }, range: 7 });
    expect(d.sample!.sd).toBeCloseTo(2.138089935299395, 14);
  });
  test('hard cases', () => {
    expect(describe([5])).toMatchObject({ mean: 5, median: 5, sample: null, population: { sd: 0 }, modes: [] });
    expect(describe([1e9 + 4, 1e9 + 7, 1e9 + 13, 1e9 + 16]).sample!.variance).toBe(30);
    expect(sum([1, 1e100, 1, -1e100])).toBe(2);
    expect(describe([0.1, 0.2, 0.3]).mean).toBe(0.2);
    expect(describe([3, 3, 3]).modes).toEqual([]);
    expect(describe([1, 1, 2, 2, 3]).modes).toEqual([1, 2]);
  });
});
