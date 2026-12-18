import { CalcError } from './core/errors';
import { parseList, parseNumber, plainDigits, type Separators } from './core/number';
import { createFormat, type Decimals } from './format';
import type { LabelKey } from './i18n/types';
import type { Context, Result, Tool, Values } from './tools/types';

export interface Settings { tag: string; sep: Separators; decimals: Decimals; l: Record<string, string>; u: Record<string, string> }

/** From what someone typed to a result, or a CalcError that names the field. No DOM. */
export function run(tool: Tool, mode: string, raw: Values, s: Settings): Result {
  const text = (id: string) => String(raw[id] ?? '').trim();
  const read = (id: string): number => {
    const f = tool.fields.find((x) => x.id === id);
    try {
      const n = parseNumber(text(id), s.sep);
      if (Math.abs(n) > 1e100) throw new CalcError('big');
      const rule = f?.rule ?? (f ? 'any' : 'nonneg');
      if (rule !== 'any' && n < 0) throw new CalcError('negative');
      if (rule === 'positive' && n === 0) throw new CalcError('positive');
      if (f?.int && !Number.isInteger(n)) throw new CalcError('integer');
      return n;
    } catch (e) { throw e instanceof CalcError ? new CalcError(e.problem, e.field ?? id, e.detail) : e; }
  };
  const context: Context = {
    mode, f: createFormat(s.tag, tool.money || tool.noRounding ? 'auto' : s.decimals),
    num: read, opt: (id) => (text(id) ? read(id) : 0), str: text, on: (id) => raw[id] === true,
    list: (id) => { try { return parseList(text(id), s.sep); } catch (e) { throw e instanceof CalcError ? new CalcError(e.problem, id, e.detail) : e; } },
    big: (id) => {
      const v = plainDigits(text(id)).replace(/[\s  .,]/g, '');
      if (!v) { if (id.endsWith('w')) return 0n; throw new CalcError('required', id); }
      if (/[.,]/.test(text(id)) && !Number.isInteger(parseSafe(text(id), s.sep))) throw new CalcError('integer', id);
      if (!/^[+-]?\d+$/.test(v)) throw new CalcError('integer', id);
      if (v.length > 18) throw new CalcError('big', id);
      const n = BigInt(v.replace('+', ''));
      if (id.endsWith('d') && n === 0n) throw new CalcError('divZero', id);
      return n;
    },
    l: (key: LabelKey) => s.l[key] ?? key, u: (unit) => s.u[unit] ?? unit,
  };
  return tool.compute(context);
}
const parseSafe = (t: string, sep: Separators): number => { try { return parseNumber(t, sep); } catch { return NaN; } };
