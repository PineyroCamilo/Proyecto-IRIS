import * as a from '../core/arithmetic';
import { describe } from '../core/statistics';
import { CalcError } from '../core/errors';
import { dotPlot, shareBar } from './figures';
import { eq, row, show, type Context, type Tool } from './types';

const op = { add: '+', subtract: '-', multiply: '*', divide: '/' } as const;

export const percentage: Tool = {
  id: 'percentage', category: 'numbers',
  modes: [{ id: 'of', label: 'mOf' }, { id: 'what', label: 'mWhat' }, { id: 'whole', label: 'mWhole' }],
  fields: [
    { id: 'percent', kind: 'number', label: 'percentage', sym: 'p', suffix: '%', value: 15, modes: ['of', 'whole'] },
    { id: 'part', kind: 'number', label: 'part', sym: 'a', value: 36, modes: ['what', 'whole'] },
    { id: 'whole', kind: 'number', label: 'whole', sym: 'b', value: 240, modes: ['of', 'what'] },
  ],
  formula: { of: ['a = frac{p}{100} * b'], what: ['p = frac{a}{b} * 100'], whole: ['b = frac{a * 100}{p}'] },
  compute(c) {
    const { q } = c.f;
    const bar = (p: number) => (p >= 0 && p <= 100 ? shareBar([{ value: p, caption: `${c.f.n(p)} %` }, { value: 100 - p, caption: `${c.f.n(100 - p)} %` }], `${c.f.n(p)} %`) : undefined);
    const done = (main: ReturnType<typeof row>, steps: string[], p: number) => { const figure = bar(p); return { main, steps, ...(figure ? { figure } : {}) }; };
    if (c.mode === 'of') { const p = c.num('percent'), b = c.num('whole'), r = a.percentOf(p, b); return done(row(c, 'part', r), [`a = frac{${q(p)}}{100} * ${q(b)} ${eq(c, r)}`], p); }
    if (c.mode === 'what') { const x = c.num('part'), b = c.num('whole'), r = a.whatPercent(x, b); return done(row(c, 'percentage', r, '%'), [`p = frac{${q(x)}}{${q(b)}} * 100 ${eq(c, r, '%')}`], r); }
    const p = c.num('percent'), x = c.num('part'), r = a.wholeFrom(x, p);
    return done(row(c, 'whole', r), [`b = frac{${q(x)} * 100}{${q(p)}} ${eq(c, r)}`], p);
  },
};

export const percentageChange: Tool = {
  id: 'percentage-change', category: 'numbers',
  modes: [{ id: 'between', label: 'mBetween' }, { id: 'apply', label: 'mApply' }],
  fields: [
    { id: 'from', kind: 'number', label: 'initial', sym: 'a', value: 80 },
    { id: 'to', kind: 'number', label: 'final', sym: 'b', value: 100, modes: ['between'] },
    { id: 'change', kind: 'number', label: 'change', sym: 'p', suffix: '%', value: -15, modes: ['apply'] },
  ],
  formula: { between: ['p = frac{b - a}{| a |} * 100'], apply: ['b = a * ( 1 + frac{p}{100} )'] },
  compute(c) {
    const { q } = c.f, x = c.num('from');
    if (c.mode === 'between') {
      const y = c.num('to'), r = a.percentChange(x, y), shown = show(c, r, '%');
      return { main: { label: r > 0 ? 'increase' : r < 0 ? 'decrease' : 'change', ...shown, text: r > 0 ? `+${shown.text}` : shown.text }, rows: [row(c, 'difference', y - x)], steps: [`${q(y)} - ${q(x)} ${eq(c, y - x)}`, `p = frac{${q(y - x)}}{${q(Math.abs(x))}} * 100 ${eq(c, r, '%')}`] };
    }
    const p = c.num('change'), r = a.applyChange(x, p);
    return { main: row(c, 'final', r), rows: [row(c, 'difference', r - x)], steps: [`b = ${q(x)} * ( 1 + frac{${q(p)}}{100} ) ${eq(c, r)}`] };
  },
};

export const discount: Tool = {
  id: 'discount', category: 'numbers', money: true,
  modes: [{ id: 'final', label: 'mFinalPrice' }, { id: 'rate', label: 'mDiscountRate' }, { id: 'original', label: 'mOriginalPrice' }],
  fields: [
    { id: 'price', kind: 'number', label: 'originalPrice', sym: 'P', rule: 'nonneg', value: 120, modes: ['final', 'rate'] },
    { id: 'last', kind: 'number', label: 'finalPrice', sym: 'F', rule: 'nonneg', value: 90, modes: ['rate', 'original'] },
    { id: 'off', kind: 'number', label: 'discount', sym: 'd', suffix: '%', rule: 'nonneg', value: 25, modes: ['final', 'original'] },
    { id: 'extra', kind: 'number', label: 'extraDiscount', sym: 'e', suffix: '%', rule: 'nonneg', optional: true, modes: ['final'] },
  ],
  formula: { final: ['F = P * ( 1 - frac{d}{100} ) * ( 1 - frac{e}{100} )'], rate: ['d = frac{P - F}{P} * 100'], original: ['P = frac{F}{1 - frac{d}{100}}'] },
  compute(c) {
    const { q, money: m } = c.f;
    const rate = (id: string) => { const d = c.opt(id); if (d > 100) throw new CalcError('discount', id); return d; };
    const finish = (price: number, last: number, off: number, main: 'finalPrice' | 'discount' | 'originalPrice', steps: string[]) => ({
      main: main === 'discount' ? row(c, 'discount', off, '%') : { label: main, text: m(main === 'finalPrice' ? last : price) },
      rows: [{ label: 'saving' as const, text: m(price - last) }, ...(main === 'finalPrice' && c.opt('extra') ? [row(c, 'totalDiscount', off, '%')] : [])],
      steps,
      figure: shareBar([{ value: last, caption: `${c.l('finalPrice')}: ${m(last)}` }, { value: price - last, caption: `${c.l('saving')}: ${m(price - last)}` }], `${c.f.n(off)} %`),
    });
    if (c.mode === 'final') {
      const p = c.num('price'); c.num('off');
      const d = rate('off'), e = rate('extra'), off = a.chain(d, e), last = a.applyChange(p, -off);
      return finish(p, last, off, 'finalPrice', [`F = ${q(p)} * ( 1 - frac{${q(d)}}{100} )${e ? ` * ( 1 - frac{${q(e)}}{100} )` : ''} = «${m(last)}»`]);
    }
    if (c.mode === 'rate') {
      const p = c.num('price'), f = c.num('last');
      if (p === 0) throw new CalcError('divZero', 'price');
      if (f > p) throw new CalcError('percent', 'last');
      const d = a.whatPercent(p - f, p);
      return finish(p, f, d, 'discount', [`d = frac{${q(p)} - ${q(f)}}{${q(p)}} * 100 ${eq(c, d, '%')}`]);
    }
    const f = c.num('last'); c.num('off');
    const d = rate('off');
    if (d === 100) throw new CalcError('divZero', 'off');
    const p = a.applyChange(f / (1 - d / 100), 0);
    return finish(p, f, d, 'originalPrice', [`P = frac{${q(f)}}{1 - frac{${q(d)}}{100}} = «${m(p)}»`]);
  },
};

export const fractions: Tool = {
  id: 'fractions', category: 'numbers',
  modes: [{ id: 'operate', label: 'mOperate' }, { id: 'simplify', label: 'mSimplify' }],
  fields: [
    { id: 'a', kind: 'fraction', label: 'firstFraction', value: '0 1 2' },
    { id: 'op', kind: 'select', label: 'operation', value: 'add', options: [{ id: 'add', label: 'add' }, { id: 'subtract', label: 'subtract' }, { id: 'multiply', label: 'multiply' }, { id: 'divide', label: 'divide' }], modes: ['operate'] },
    { id: 'b', kind: 'fraction', label: 'secondFraction', value: '0 3 4', modes: ['operate'] },
  ],
  formula: { operate: ['frac{a}{b} + frac{c}{d} = frac{a d + c b}{b d}', 'frac{a}{b} * frac{c}{d} = frac{a c}{b d}', 'frac{a}{b} / frac{c}{d} = frac{a d}{b c}'], simplify: ['frac{a}{b} = frac{a / m}{b / m}'] },
  compute(c) {
    const w = (x: bigint) => `«${c.f.integer(x)}»`;
    const tex = (f: a.Fraction) => (f.n < 0n ? `- frac{${w(-f.n)}}{${w(f.d)}}` : `frac{${w(f.n)}}{${w(f.d)}}`);
    const wrap = (f: a.Fraction) => (f.n < 0n ? `( ${tex(f)} )` : tex(f));
    const read = (id: string) => a.improper(c.big(`${id}w`), c.big(`${id}n`), c.big(`${id}d`));
    const finish = (raw: a.Fraction, steps: string[]) => {
      const r = a.reduce(raw), g = a.gcd(raw.n, raw.d), x = a.toNumber(r), abs = r.n < 0n ? -r.n : r.n;
      const plain = r.d === 1n ? c.f.integer(r.n) : `${c.f.integer(r.n)}/${c.f.integer(r.d)}`;
      if (g > 1n) steps.push(`${tex(raw)} = frac{${w(raw.n)} / ${w(g)}}{${w(raw.d)} / ${w(g)}} = ${r.d === 1n ? w(r.n) : tex(r)}`);
      return {
        main: { label: 'result' as const, text: plain },
        rows: [...(r.d > 1n && abs > r.d ? [{ label: 'mixed' as const, text: `${r.n < 0n ? '−' : ''}${c.f.integer(abs / r.d)} ${c.f.integer(abs % r.d)}/${c.f.integer(r.d)}` }] : []), row(c, 'decimal', x), row(c, 'percentage', x * 100, '%')],
        steps,
      };
    };
    const x = read('a');
    if (c.mode === 'simplify') return finish(x, [tex(x)].filter(() => a.gcd(x.n, x.d) <= 1n));
    const y = read('b'), k = op[c.str('op') as keyof typeof op];
    if (k === '/' && y.n === 0n) throw new CalcError('divZero', 'bn');
    const raw = a.operate(x, y, k), steps: string[] = [];
    if (k === '+' || k === '-') {
      steps.push(`${tex(x)} ${k} ${wrap(y)} = frac{${w(x.n * y.d)}}{${w(raw.d)}} ${k} ${wrap({ n: y.n * x.d, d: raw.d })} = ${tex(raw)}`);
    } else if (k === '*') steps.push(`${wrap(x)} * ${wrap(y)} = ${tex(raw)}`);
    else steps.push(`${wrap(x)} / ${wrap(y)} = ${wrap(x)} * ${wrap(y.n < 0n ? { n: -y.d, d: -y.n } : { n: y.d, d: y.n })} = ${tex(raw)}`);
    return finish(raw, steps);
  },
};

export const ruleOfThree: Tool = {
  id: 'rule-of-three', category: 'numbers',
  modes: [{ id: 'direct', label: 'mDirect' }, { id: 'inverse', label: 'mInverse' }],
  fields: [
    { id: 'a', kind: 'number', label: 'ifQuantity', sym: 'a', value: 3 },
    { id: 'b', kind: 'number', label: 'equals', sym: 'b', value: 12 },
    { id: 'c', kind: 'number', label: 'thenQuantity', sym: 'c', value: 5 },
  ],
  formula: { direct: ['frac{a}{b} = frac{c}{x}', 'x = frac{b * c}{a}'], inverse: ['a * b = c * x', 'x = frac{a * b}{c}'] },
  compute(c) {
    const { q } = c.f, [x, y, z] = [c.num('a'), c.num('b'), c.num('c')], inverse = c.mode === 'inverse', r = a.ruleOfThree(x, y, z, inverse);
    const [m, n, d] = inverse ? [x, y, z] : [y, z, x];
    return { main: row(c, 'unknown', r), steps: [`x = frac{${q(m)} * ${q(n)}}{${q(d)}} = frac{${q(m * n)}}{${q(d)}} ${eq(c, r)}`] };
  },
};

export const statistics: Tool = {
  id: 'statistics', category: 'numbers',
  modes: [{ id: 'sample', label: 'mSample' }, { id: 'population', label: 'mPopulation' }],
  fields: [{ id: 'data', kind: 'list', label: 'data', value: '4 8 6 5 3 7 9 8' }],
  formula: {
    sample: ['xbar = frac{sum x_i}{n}', 's = sqrt{frac{sum {( x_i - xbar )}^2}{n - 1}}'],
    population: ['mu = frac{sum x_i}{n}', 'sigma = sqrt{frac{sum {( x_i - mu )}^2}{n}}'],
  },
  compute(c: Context) {
    const xs = c.list('data'), d = describe(xs), pop = c.mode === 'population', { q, n } = c.f;
    if (!pop && !d.sample) throw new CalcError('sample', 'data');
    const s = pop ? d.population : d.sample!, m = pop ? 'mu' : 'xbar', sd = pop ? 'sigma' : 's', div = pop ? d.n : d.n - 1;
    return {
      main: row(c, 'mean', d.mean),
      rows: [row(c, 'median', d.median), row(c, pop ? 'sdPopulation' : 'sdSample', s.sd), row(c, 'variance', s.variance), { label: 'count', text: c.f.integer(d.n) }, row(c, 'sum', d.sum), row(c, 'minimum', d.min), row(c, 'maximum', d.max), row(c, 'range', d.range),
        ...(d.modes.length && d.modes.length <= 5 ? [{ label: 'mostRepeated' as const, text: d.modes.map((x) => n(x)).join(' · ') }] : [])],
      steps: [
        ...(d.n <= 30 ? [`${d.sorted.map((x) => `«${n(x)}»`).join(' " " ')}`] : []),
        `${m} = frac{${q(d.sum)}}{${d.n}} ${eq(c, d.mean)}`,
        `sum {( x_i - ${m} )}^2 ${eq(c, d.squares)}`,
        `${sd} = sqrt{frac{${q(d.squares)}}{${div}}} ${eq(c, s.sd)}`,
      ],
      figure: dotPlot(d.sorted, d.mean, d.median, s.sd, [c.l('mean'), c.l('median'), c.l('oneDeviation')], `${c.l('mean')} ${n(d.mean)}, ${c.l('median')} ${n(d.median)}`),
    };
  },
};
