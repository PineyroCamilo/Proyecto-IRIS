import { CalcError } from '../core/errors';
import * as fin from '../core/finance';
import { growth, shareBar } from './figures';
import { cash, row, type Context, type Field, type Tool } from './types';

// Every figure here is typed by the person: these tools know no real rates.
const amount = (label: Field['label'], sym: string): Field => ({ id: 'amount', kind: 'number', label, sym, rule: 'positive' });
const rate = (label: Field['label'], sym: string): Field => ({ id: 'rate', kind: 'number', label, sym, suffix: '%', rule: 'nonneg' });
const readRate = (c: Context) => { const r = c.num('rate'); if (r > 1000) throw new CalcError('big', 'rate'); return r; };
const readAmount = (c: Context) => { const p = c.num('amount'); if (p > 1e12) throw new CalcError('big', 'amount'); return p; };
const years = (c: Context, max: number) => { const t = c.num('years'); if (t > max) throw new CalcError('term', 'years'); return t; };

export const simpleInterest: Tool = {
  id: 'simple-interest', category: 'money', money: true, example: { amount: 1000, rate: 10, years: 2 },
  fields: [
    amount('principal', 'P'), rate('annualRate', 'r'), { id: 'years', kind: 'number', label: 'time', sym: 't', rule: 'positive' },
    { id: 'in', kind: 'select', label: 'timeUnit', value: 'years', options: [{ id: 'years', label: 'years' }, { id: 'months', label: 'months' }, { id: 'days', label: 'days365' }] },
  ],
  formula: { '': ['I = P * frac{r}{100} * t', 'M = P + I'] },
  compute(c) {
    const p = readAmount(c), r = readRate(c), raw = years(c, 36500), per = { years: 1, months: 12, days: 365 }[c.str('in')]!, t = raw / per;
    if (t > 100) throw new CalcError('term', 'years');
    const s = fin.simpleInterest(p, r, t), { q, money: m } = c.f;
    return {
      main: cash(c, 'finalAmount', s.total), rows: [cash(c, 'interest', s.interest), cash(c, 'principal', p)],
      steps: [`I = ${q(p)} * frac{${q(r)}}{100} * ${per === 1 ? q(t) : `frac{${q(raw)}}{${per}}`} = «${m(s.interest)}»`, `M = ${q(p)} + «${m(s.interest)}» = «${m(s.total)}»`],
      figure: shareBar([{ value: p, caption: `${c.l('principal')}: ${m(p)}` }, { value: s.interest, caption: `${c.l('interest')}: ${m(s.interest)}` }], `${c.l('finalAmount')} ${m(s.total)}`),
    };
  },
};

export const compoundInterest: Tool = {
  id: 'compound-interest', category: 'money', money: true, example: { amount: 1000, rate: 10, years: 10, add: 0 },
  fields: [
    { ...amount('principal', 'P'), rule: 'nonneg' }, rate('nominalRate', 'r'), { id: 'years', kind: 'number', label: 'years', sym: 't', rule: 'positive' },
    { id: 'times', kind: 'select', label: 'compounding', sym: 'k', value: '12', options: [{ id: '1', label: 'yearly' }, { id: '2', label: 'halfYearly' }, { id: '4', label: 'quarterly' }, { id: '12', label: 'monthly' }, { id: '365', label: 'daily' }] },
    { id: 'add', kind: 'number', label: 'contribution', sym: 'C', rule: 'nonneg', optional: true },
  ],
  formula: { '': ['M = P * {( 1 + i )}^{n} + C * frac{{( 1 + i )}^{n} - 1}{i}', 'i = frac{r}{100 * k}', 'n = k * t'] },
  compute(c) {
    const p = readAmount(c), r = readRate(c), t = years(c, 100), k = Number(c.str('times')), add = c.opt('add');
    if (add > 1e12) throw new CalcError('big', 'add');
    if (p === 0 && add === 0) throw new CalcError('positive', 'amount');
    const s = fin.compoundInterest(p, r, k, t, add), { q, money: m, n } = c.f, i = r / 100 / k;
    return {
      main: cash(c, 'finalAmount', s.total), rows: [cash(c, 'interest', s.interest), cash(c, 'paidIn', s.paidIn), row(c, 'effectiveRate', s.effective, '%')],
      steps: [
        `i = frac{${q(r)}}{100 * ${k}} ${c.f.cut(i) ? '~' : '='} «${n(i)}»`, `n = ${k} * ${q(t)} = «${n(s.n)}»`,
        `M = ${q(p)} * {( 1 + «${n(i)}» )}^{«${n(s.n)}»}${add ? (i ? ` + ${q(add)} * frac{{( 1 + «${n(i)}» )}^{«${n(s.n)}»} - 1}{«${n(i)}»}` : ` + ${q(add)} * «${n(s.n)}»`) : ''} = «${m(s.total)}»`,
      ],
      figure: growth(s.series, [c.l('paidIn'), c.l('interest')], (y) => n(y), `${c.l('finalAmount')} ${m(s.total)}`),
      table: { caption: 'yearByYear', head: [c.l('year'), c.l('paidIn'), c.l('interest'), c.l('balance')], rows: s.series.map((y) => [n(y.year), m(y.paidIn), m(y.interest), m(y.paidIn + y.interest)]) },
    };
  },
};

export const loanPayment: Tool = {
  id: 'loan-payment', category: 'money', money: true, example: { amount: 10000, rate: 10, years: 3 },
  fields: [
    amount('loanAmount', 'P'), rate('nominalRate', 'r'), { id: 'years', kind: 'number', label: 'loanTerm', rule: 'positive' },
    { id: 'in', kind: 'select', label: 'timeUnit', value: 'years', options: [{ id: 'years', label: 'years' }, { id: 'months', label: 'months' }] },
  ],
  formula: { '': ['C = frac{P * i}{1 - {( 1 + i )}^{- n}}', 'i = frac{r}{100 * 12}'] },
  compute(c) {
    const p = readAmount(c), r = readRate(c), t = years(c, 600), n = Math.round(c.str('in') === 'years' ? t * 12 : t);
    if (n > 600) throw new CalcError('term', 'years');
    if (Math.abs((c.str('in') === 'years' ? t * 12 : t) - n) > 1e-9) throw new CalcError('periods', 'years');
    const s = fin.loan(p, r, n), { q, money: m, n: f } = c.f, i = r / 1200;
    const byYear: fin.Year[] = [];
    for (const x of s.rows) { const y = Math.ceil(x.n / 12), g = (byYear[y - 1] ??= { year: y, paidIn: 0, interest: 0 }); g.paidIn += x.principal; g.interest += x.interest; }
    return {
      main: cash(c, 'monthlyPayment', s.payment), rows: [{ label: 'payments', text: c.f.integer(s.rows.length) }, cash(c, 'totalInterest', s.interest), cash(c, 'totalPaid', s.total), ...(s.rows.at(-1)!.payment === s.payment ? [] : [cash(c, 'lastPayment', s.rows.at(-1)!.payment)])],
      steps: i === 0 ? [`C = frac{${q(p)}}{${n}} = «${m(s.payment)}»`] : [`i = frac{${q(r)}}{100 * 12} ${c.f.cut(i) ? '~' : '='} «${f(i)}»`, `C = frac{${q(p)} * «${f(i)}»}{1 - {( 1 + «${f(i)}» )}^{- ${n}}} = «${m(s.payment)}»`],
      figure: growth(byYear, [c.l('capital'), c.l('interest')], (y) => f(y), `${c.l('totalPaid')} ${m(s.total)}`),
      table: { caption: 'schedule', head: ['n', c.l('payment'), c.l('interest'), c.l('capital'), c.l('balance')], rows: s.rows.map((x) => [c.f.integer(x.n), m(x.payment), m(x.interest), m(x.principal), m(x.balance)]) },
    };
  },
};

export const tax: Tool = {
  id: 'tax', category: 'money', money: true, example: { net: 200, amount: 220, rate: 10 },
  modes: [{ id: 'add', label: 'mAddTax' }, { id: 'remove', label: 'mRemoveTax' }],
  fields: [{ ...amount('net', 'N'), id: 'net', modes: ['add'] }, { ...amount('gross', 'T'), modes: ['remove'] }, rate('taxRate', 'r')],
  formula: { add: ['I = N * frac{r}{100}', 'T = N + I'], remove: ['N = frac{T}{1 + frac{r}{100}}', 'I = T - N'] },
  compute(c) {
    const { q, money: m } = c.f, add = c.mode === 'add', x = c.num(add ? 'net' : 'amount'), r = readRate(c);
    if (x > 1e12) throw new CalcError('big', add ? 'net' : 'amount');
    const s = add ? fin.addTax(x, r) : fin.removeTax(x, r);
    return {
      main: cash(c, add ? 'gross' : 'net', add ? s.gross : s.net), rows: [cash(c, 'taxAmount', s.tax), cash(c, add ? 'net' : 'gross', add ? s.net : s.gross)],
      steps: add ? [`I = ${q(x)} * frac{${q(r)}}{100} = «${m(s.tax)}»`, `T = ${q(x)} + «${m(s.tax)}» = «${m(s.gross)}»`] : [`N = frac{${q(x)}}{1 + frac{${q(r)}}{100}} = «${m(s.net)}»`, `I = ${q(x)} - «${m(s.net)}» = «${m(s.tax)}»`],
      figure: shareBar([{ value: s.net, caption: `${c.l('net')}: ${m(s.net)}` }, { value: s.tax, caption: `${c.l('taxAmount')}: ${m(s.tax)}` }], `${c.l('gross')} ${m(s.gross)}`),
    };
  },
};
