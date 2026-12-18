/** Same spelling for "Área", "area" and "AREA"; Arabic letter variants too. */
export const fold = (s: string): string => s.toLowerCase().normalize('NFD').replace(/(?<=[a-z])[̀-ͯ]+/g, '').normalize('NFC').replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').trim();
export const matches = (query: string, haystack: string): boolean => { const h = fold(haystack); return fold(query).split(/\s+/).every((w) => h.includes(w)); };
/** At the start of a word: "iva" means the tax, not "derivada". Only for scripts that separate words. */
export const starts = (query: string, haystack: string): boolean => { const words = fold(haystack).split(/[^\p{L}\p{N}\p{M}]+/u); return fold(query).split(/\s+/).every((w) => words.some((x) => x.startsWith(w))); };
