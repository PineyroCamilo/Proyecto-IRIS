import { CalcError } from './errors';
import { clean, finite, round } from './number';

/** Plain arithmetic on the figures someone types. No rates are known here. */
export const simpleInterest = (p: number, rate: number, years: number) => {
  const interest = finite(clean((p * rate * years) / 100));
  return { interest, total: finite(clean(p + interest)) };
};

export interface Year { year: number; paidIn: number; interest: number }
export function compoundInterest(p: number, rate: number, perYear: number, years: number, add = 0) {
  const n = clean(perYear * years), i = rate / 100 / perYear;
  if (add > 0 && !Number.isInteger(n)) throw new CalcError('periods', 'years');
  const at = (k: number) => {
    const grow = Math.expm1(k * Math.log1p(i));
    return { paidIn: p + add * k, balance: p * (1 + grow) + (i === 0 ? add * k : (add * grow) / i) };
  };
  const end = at(n), total = finite(clean(end.balance)), paidIn = finite(clean(end.paidIn));
  const series: Year[] = [];
  for (let y = 0; ; y++) {
    const t = Math.min(y, years), s = at(add > 0 ? Math.round(t * perYear) : t * perYear);
    series.push({ year: t, paidIn: s.paidIn, interest: Math.max(0, s.balance - s.paidIn) });
    if (t === years) break;
  }
  return { n, total, paidIn, interest: clean(total - paidIn), effective: clean(100 * Math.expm1(perYear * Math.log1p(i))), series };
}

export interface Payment { n: number; payment: number; interest: number; principal: number; balance: number }
/**
 * Fixed monthly payments at the end of each month (French system). Amounts are
 * rounded to cents as in a real schedule and the last payment settles the rest,
 * so every column adds up.
 */
export function loan(p: number, rate: number, months: number) {
  const i = rate / 1200;
  const exact = finite(i === 0 ? p / months : (p * i) / -Math.expm1(-months * Math.log1p(i)));
  const payment = Math.max(0.01, round(exact, 2));
  const rows: Payment[] = [];
  let balance = round(p, 2), interestSum = 0;
  for (let n = 1; n <= months && balance > 0; n++) {
    const interest = round(balance * i, 2);
    const pay = n === months ? round(balance + interest, 2) : Math.min(payment, round(balance + interest, 2));
    const principal = round(pay - interest, 2);
    balance = round(balance - principal, 2);
    interestSum = round(interestSum + interest, 2);
    rows.push({ n, payment: pay, interest, principal, balance });
  }
  return { exact: clean(exact), payment, rows, interest: interestSum, total: round(round(p, 2) + interestSum, 2) };
}

export const addTax = (net: number, rate: number) => { const tax = finite(clean((net * rate) / 100)); return { net, tax, gross: finite(clean(net + tax)) }; };
export const removeTax = (gross: number, rate: number) => { const net = finite(clean(gross / (1 + rate / 100))); return { net, tax: clean(gross - net), gross }; };
