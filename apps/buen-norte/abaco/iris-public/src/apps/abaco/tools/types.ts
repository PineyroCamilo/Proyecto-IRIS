import type { Format } from '../format';
import type { LabelKey } from '../i18n/types';

export type Category = 'algebra' | 'calculus' | 'numbers' | 'geometry' | 'money' | 'convert' | 'time';
export type Values = Record<string, string | boolean>;

export interface Field {
  id: string;
  kind: 'number' | 'select' | 'date' | 'check' | 'fraction' | 'list' | 'shifts';
  label: LabelKey;
  /** Letter used in the formula and the drawing. */
  sym?: string;
  /** Shown only in these modes. */
  modes?: readonly string[];
  value?: number | string | boolean;
  suffix?: string;
  /** Takes the unit chosen in the field "unit". */
  length?: boolean;
  rule?: 'any' | 'nonneg' | 'positive';
  int?: boolean;
  optional?: boolean;
  options?: readonly { id: string; label?: LabelKey; text?: string; unit?: string }[];
}
export interface Shown { text: string; unit?: string; approx?: boolean; /** Words rather than figures: follows the reading direction. */ words?: boolean }
export interface Row extends Shown { label: LabelKey }
export interface Result {
  main: Row;
  rows?: Row[];
  /** In the notation of math.ts. */
  steps?: string[];
  figure?: string;
  note?: LabelKey;
  table?: { caption: LabelKey; head: string[]; rows: string[][] };
}
export interface Context {
  mode: string;
  f: Format;
  num: (id: string) => number;
  opt: (id: string) => number;
  str: (id: string) => string;
  on: (id: string) => boolean;
  /** Raw text of a list, in the reader's region. */
  list: (id: string) => number[];
  big: (id: string) => bigint;
  l: (key: LabelKey) => string;
  u: (unit: string) => string;
}
export interface Tool {
  id: string;
  category: Category;
  modes?: readonly { id: string; label: LabelKey }[];
  /** Long lists of modes read better as a menu. */
  modesAs?: 'menu';
  modesLabel?: LabelKey;
  fields: readonly Field[];
  /** Formula for each mode, or one for all. */
  formula?: Record<string, string[]>;
  /** Amounts with two decimals: the rounding control doesn't apply. */
  money?: boolean;
  noRounding?: boolean;
  /** Round example figures to fill in, for tools that start empty. */
  example?: Record<string, number>;
  compute: (c: Context) => Result;
}

export const show = (c: Context, x: number, unit?: string): Shown => ({ text: c.f.n(x), approx: c.f.cut(x), ...(unit ? { unit } : {}) });
export const row = (c: Context, label: LabelKey, x: number, unit?: string): Row => ({ label, ...show(c, x, unit) });
export const cash = (c: Context, label: LabelKey, x: number): Row => ({ label, text: c.f.money(x) });
/** "=" or "≈", whichever is true for the figure as written. */
export const eq = (c: Context, x: number, unit?: string): string => `${c.f.cut(x) ? '~' : '='} «${c.f.n(x)}»${unit ? ` " ${unit}"` : ''}`;
