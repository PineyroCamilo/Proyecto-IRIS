import { CalcError } from '../core/errors';
import { parseNumber, separators, type Separators } from '../core/number';

/** Everything stays as typed; figures are read when needed. */
export interface Table { names: string[]; rows: string[][] }
export const most = { rows: 20_000, columns: 30, bytes: 8_000_000 };

/** Commas, semicolons, tabs or bars; quotes as spreadsheets write them. */
export function parseCsv(text: string, by = guess(text)): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = '', inside = false, quoted = false;
  text = text.replace(/^﻿/, '');
  const end = () => { row.push(quoted ? cell : cell.trim()); cell = ''; quoted = false; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (inside) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += '"'; i++; } else inside = false; } else if (c === '"' && !cell.trim()) { inside = quoted = true; cell = ''; } else if (c === by) end();
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; end(); rows.push(row); row = []; } else if (!quoted) cell += c;
  }
  if (cell || quoted || row.length) { end(); rows.push(row); }
  return rows.filter((r) => r.some((c) => c !== ''));
}
/** The separator that splits the first lines into the same number of parts. */
export function guess(text: string): string {
  const lines = text.slice(0, 20_000).replace(/"(?:[^"]|"")*"/g, '').split(/\r\n|\n|\r/).filter((l) => l.trim()).slice(0, 12);
  let best = ',', score = 0;
  for (const c of ['\t', ';', '|', ',']) {
    const n = lines.map((l) => l.split(c).length - 1), same = n.filter((k) => k === n[0]).length / (n.length || 1), s = (n[0] ?? 0) > 0 ? same * 10 + Math.min(n[0]!, 9) / 10 : 0;
    if (s > score + 1e-9) { best = c; score = s; }
  }
  return best;
}
const signs = { dot: { decimal: '.', group: ',' }, comma: { decimal: ',', group: '.' } } as const;
/** A file has its own way of writing decimals, whatever the reader's region. */
export function decimals(rows: readonly (readonly string[])[], sep: Separators): Separators {
  let dot = 0, comma = 0;
  for (const r of rows.slice(0, 400)) for (const c of r) { if (/^[-+]?\d+\.(\d{1,2}|\d{4,})$/.test(c) || /^[-+]?\d{1,3}(,\d{3})+\.\d+$/.test(c)) dot++; else if (/^[-+]?\d+,(\d{1,2}|\d{4,})$/.test(c) || /^[-+]?\d{1,3}(\.\d{3})+,\d+$/.test(c)) comma++; }
  return dot === comma ? sep : dot > comma ? signs.dot : signs.comma;
}
export const number = (text: string, sep: Separators): number | null => { try { return text.trim() ? parseNumber(text, sep) : null; } catch (e) { if (e instanceof CalcError) return null; throw e; } };

/** Rows become a table in the reader's own decimals. The first row gives the names when it has no figures but the rest does. */
export function toTable(rows: string[][], sep: Separators, name: (i: number) => string, plain: (n: number) => string): Table {
  const wide = Math.min(most.columns, Math.max(0, ...rows.map((r) => r.length))), from = decimals(rows, sep), num = (c: string) => number(c, from) !== null;
  const head = rows.length > 1 && rows[0]!.every((c) => !num(c)) && (rows.slice(1).some((r) => r.some(num)) || new Set(rows[0]).size === rows[0]!.length);
  const body = (head ? rows.slice(1) : rows).slice(0, most.rows).map((r) => Array.from({ length: wide }, (_, i) => { const c = r[i] ?? '', n = from.decimal === sep.decimal ? null : number(c, from); return n === null ? c : plain(n); }));
  return { names: Array.from({ length: wide }, (_, i) => (head && rows[0]![i]) || name(i)), rows: body };
}
export interface Column { name: string; values: number[]; texts: string[]; empty: number; numeric: boolean; odd: number }
/** Numeric when four in five of what is written are figures, or all but one; the rest is counted, never guessed. */
export function column(t: Table, i: number, sep: Separators): Column {
  const cells = t.rows.map((r) => r[i] ?? ''), texts = cells.map((c) => c.trim()).filter(Boolean), values = texts.map((c) => number(c, sep)), good = values.filter((v): v is number => v !== null);
  return { name: t.names[i]!, values: good, texts, empty: cells.length - texts.length, numeric: good.length > 0 && (texts.length - good.length <= texts.length * 0.2 || (good.length > 1 && texts.length - good.length === 1)), odd: texts.length - good.length };
}
export function pairs(t: Table, i: number, j: number, sep: Separators): { x: number; y: number }[] {
  return t.rows.flatMap((r) => { const x = number(r[i] ?? '', sep), y = number(r[j] ?? '', sep); return x === null || y === null ? [] : [{ x, y }]; });
}
/** A figure can't smuggle in a formula when a spreadsheet opens the file. */
export function toCsv(t: Table, sep: Separators): string {
  const by = sep.decimal === ',' ? ';' : ',', safe = (c: string) => { const s = /^[=+@\t]/.test(c) || (/^-/.test(c) && number(c, sep) === null) ? `'${c}` : c; return s.includes(by) || /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return `﻿${[t.names, ...t.rows.filter((r) => r.some((c) => c.trim()))].map((r) => r.map(safe).join(by)).join('\r\n')}\r\n`;
}
export { separators };
