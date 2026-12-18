// Quantities with the prefixes of the metric system: the same in the five
// languages, and at home in a factory.
const prefixes = ['', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y', 'R', 'Q'];
let decimal = '.';
export const setDecimal = (tag: string): void => { decimal = new Intl.NumberFormat(`${tag}-u-nu-latn`).format(1.1).charAt(1) || '.'; };

export function short(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  if (n < 0) return `−${short(-n)}`;
  if (n < 10 && n % 1 > 0.049 && n % 1 < 0.951) return n.toFixed(1).replace('.', decimal);
  if (n < 999.5) return String(Math.round(n));
  let e = Math.floor(Math.log10(n) / 3), m = n / 1000 ** e;
  if (m >= 999.5) { e++; m /= 1000; }
  if (e < prefixes.length) return `${(m < 9.995 ? m.toFixed(2) : m < 99.95 ? m.toFixed(1) : m.toFixed(0)).replace('.', decimal)} ${prefixes[e]}`;
  const x = Math.floor(Math.log10(n) + 1e-12);
  return `${(n / 10 ** x).toFixed(2).replace('.', decimal)}·10${[...String(x)].map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+d]).join('')}`;
}
/** "3 h 20 min" with the units given by the dictionary. */
export function span(seconds: number, u: { d: string; h: string; m: string; s: string }): string {
  const t = Math.max(0, Math.round(seconds));
  if (t < 60) return `${t} ${u.s}`;
  if (t < 3600) return `${Math.floor(t / 60)} ${u.m}`;
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
  if (h < 48) return m ? `${h} ${u.h} ${m} ${u.m}` : `${h} ${u.h}`;
  return `${Math.floor(h / 24)} ${u.d} ${h % 24} ${u.h}`;
}
