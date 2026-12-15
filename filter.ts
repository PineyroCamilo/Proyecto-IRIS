// Pure filter logic, shared by the catalogue page and the tests.
export const keys = ['brand', 'type', 'status'] as const;

/** Lowercase and strip accents so "financiacion" finds "Financiación". */
export const normalize = (s: string): string => s.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').normalize('NFC').trim();

export interface Filters { q: string; brand: string; type: string; status: string }
export interface Entry { search: string; brand: string; type: string; status: string }

export const matches = (e: Entry, f: Filters): boolean =>
  keys.every((k) => !f[k] || e[k] === f[k]) && normalize(f.q).split(/\s+/).every((word) => e.search.includes(word));
