import { clean, round } from './core/number';

export type Decimals = 'auto' | 0 | 2 | 4 | 6;
export interface Format {
  /** A figure for reading: regional separators, no binary noise. */
  n: (x: number, digits?: number) => string;
  /** True when `n` had to drop digits, so "≈" is the honest sign. */
  cut: (x: number) => boolean;
  money: (x: number) => string;
  integer: (x: bigint | number) => string;
  /** A figure inside a formula; negatives get parentheses. */
  q: (x: number) => string;
  unit: (x: number, unit: string, style?: 'long' | 'short' | 'narrow') => string;
  day: (y: number, m: number, d: number) => string;
  /** Plain, for an input: regional decimal sign and nothing else. */
  plain: (x: number) => string;
}

const superscript = (n: number) => String(n).replace(/./g, (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)] ?? '⁻');

export function createFormat(tag: string, decimals: Decimals = 'auto'): Format {
  const make = (o: Intl.NumberFormatOptions) => new Intl.NumberFormat(tag, { numberingSystem: 'latn', ...o } as Intl.NumberFormatOptions);
  const cache = new Map<string, Intl.NumberFormat>();
  const get = (o: Intl.NumberFormatOptions) => { const k = JSON.stringify(o); let f = cache.get(k); if (!f) cache.set(k, (f = make(o))); return f; };
  const minus = (s: string) => s.replace(/-/g, '−').replace(/[‎‏؜]/g, '');
  const signed = { signDisplay: 'negative' } as unknown as Intl.NumberFormatOptions;
  const shown = (x: number, digits: number): number => (decimals === 'auto' ? Number(x.toPrecision(digits)) : round(x, decimals));
  const far = (x: number) => x !== 0 && (Math.abs(x) >= 1e15 || Math.abs(x) < 1e-6);
  const n = (x: number, digits = 10): string => {
    x = clean(x);
    if (far(x) && (decimals === 'auto' || Math.abs(x) >= 1e15)) {
      const [m, e] = x.toExponential(Math.min(digits, 10) - 1).split('e');
      return `${minus(get({ maximumFractionDigits: 9 }).format(Number(m)))} × 10${superscript(Number(e))}`;
    }
    const v = shown(x, digits);
    return minus(get({ ...signed, ...(decimals === 'auto' ? { maximumFractionDigits: 20 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) }).format(v));
  };
  return {
    n,
    cut: (x) => { const c = clean(x); return c !== 0 && Math.abs(shown(c, 10) / c - 1) > 1e-14; },
    money: (x) => minus(get({ ...signed, minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(round(x, 2))),
    integer: (x) => minus(get({}).format(x)),
    q: (x) => (x < 0 ? `( «${n(x)}» )` : `«${n(x)}»`),
    unit: (x, unit, style = 'long') => minus(get({ style: 'unit', unit, unitDisplay: style, maximumFractionDigits: 2 }).format(x)),
    day: (y, m, d) => { const t = new Date(0); t.setUTCFullYear(y, m - 1, d); return new Intl.DateTimeFormat(tag, { dateStyle: 'full', timeZone: 'UTC', numberingSystem: 'latn', calendar: 'gregory' } as Intl.DateTimeFormatOptions).format(t); },
    plain: (x) => make({ useGrouping: false, maximumSignificantDigits: 15 }).format(x).replace(/[‎‏؜]/g, ''),
  };
}
