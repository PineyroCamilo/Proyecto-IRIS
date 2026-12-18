import { CalcError } from './errors';

export interface Separators { decimal: '.' | ','; group: string }

/** Separators people use in a region, always with 0-9 digits. */
export function separators(tag: string): Separators {
  const parts = new Intl.NumberFormat(tag, { numberingSystem: 'latn', useGrouping: 'always' } as unknown as Intl.NumberFormatOptions).formatToParts(12345678.5);
  const decimal = parts.find((p) => p.type === 'decimal')?.value;
  return { decimal: decimal === ',' ? ',' : '.', group: parts.find((p) => p.type === 'group')?.value ?? (decimal === ',' ? '.' : ',') };
}

// Arabic, Persian, Devanagari and full-width digits, plus lookalike signs.
const zeros = [0x0660, 0x06f0, 0x0966, 0xff10];
export function plainDigits(text: string): string {
  return [...text].map((c) => {
    const n = c.codePointAt(0)!;
    for (const z of zeros) if (n >= z && n <= z + 9) return String(n - z);
    return c;
  }).join('').replace(/٫/g, '.').replace(/٬/g, '').replace(/[−–－]/g, '-').replace(/．/g, '.').replace(/，/g, ',');
}

const grouped = (whole: string, s: string): boolean => {
  const g = whole.split(s);
  // 1.234.567 and the Indian 12,34,567.
  return /^\d{1,3}$/.test(g[0]!) && g.at(-1)!.length === 3 && g.slice(1, -1).every((x) => x.length === 3 || x.length === 2);
};

/**
 * Reads a number as written in a region. The regional separators come first; a
 * foreign one is accepted when it can only mean one thing (2.5 in Spanish).
 */
export function parseNumber(input: string, sep: Separators): number {
  let s = plainDigits(input).trim().replace(/[\s  '’_]/g, '').replace(/[‎‏؜]/g, '');
  if (!s) throw new CalcError('required');
  const exp = /^(.*\d)e([+-]?\d{1,3})$/i.exec(s);
  const power = exp ? exp[2]! : '0';
  if (exp) s = exp[1]!;
  const sign = /^[+-]/.exec(s)?.[0] ?? '';
  s = s.slice(sign.length);
  if (!/^[\d.,]*\d[\d.,]*$/.test(s)) throw new CalcError('number');
  const dots = s.split('.').length - 1, commas = s.split(',').length - 1;
  let decimal = '';
  if (dots && commas) {
    decimal = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
    if (s.split(decimal).length > 2) throw new CalcError('number');
    const whole = s.slice(0, s.indexOf(decimal));
    if (!grouped(whole, decimal === '.' ? ',' : '.')) throw new CalcError('number');
  } else if (dots + commas > 1) {
    if (!grouped(s, dots ? '.' : ',')) throw new CalcError('number');
  } else if (dots + commas === 1) {
    const c = dots ? '.' : ',';
    if (c === sep.decimal || !/^[1-9]\d{0,2}[.,]\d{3}$/.test(s)) decimal = c;
  }
  const clean = decimal ? s.slice(0, s.indexOf(decimal)).replace(/[.,]/g, '') + '.' + s.slice(s.indexOf(decimal) + 1) : s.replace(/[.,]/g, '');
  const n = Number(`${sign}${clean || '0'}e${power}`);
  if (!Number.isFinite(n)) throw new CalcError('big');
  return n === 0 ? 0 : n;
}

/** A list: no thousands separators, so "1,234" never becomes a surprise. */
export function parseList(input: string, sep: Separators): number[] {
  const out: number[] = [];
  for (const chunk of plainDigits(input).split(/[\s;  ،、|]+/)) {
    if (!chunk) continue;
    const bare = chunk.replace(/^,+|,+$/g, '');
    const asDecimal = sep.decimal === ',' && bare.split(',').length === 2 && !bare.includes('.');
    for (const item of asDecimal ? [bare.replace(',', '.')] : bare.split(',')) {
      if (!item) continue;
      if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d{1,3})?$/i.test(item)) throw new CalcError('number', undefined, item);
      out.push(Number(item));
    }
  }
  if (!out.length) throw new CalcError('required');
  if (out.length > 10_000 || out.some((n) => !Number.isFinite(n))) throw new CalcError('big');
  return out;
}

/** Removes binary noise: 0.1 + 0.2 is 0.3. */
export const clean = (n: number): number => { const r = Number(n.toPrecision(15)); return r === 0 ? 0 : r; };

/** Half away from zero, immune to 1.005 being stored as 1.00499… */
export function round(n: number, places: number): number {
  const p = clean(Math.abs(n));
  if (!Number.isFinite(p) || p >= 1e21) return n;
  const [m, e = '0'] = String(p).split('e');
  const r = Math.round(Number(`${m}e${Number(e) + places}`));
  const [m2, e2 = '0'] = String(r).split('e');
  const out = Number(`${m2}e${Number(e2) - places}`);
  return n < 0 && out ? -out : out;
}

export const finite = (n: number): number => { if (!Number.isFinite(n)) throw new CalcError('big'); return n; };
