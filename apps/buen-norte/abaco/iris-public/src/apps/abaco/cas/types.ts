import type { Format } from '../format';
import type { Separators } from '../core/number';
import type { Expr } from '../graph/parse';
import type { CasKey, StepKey } from '../i18n/cas';
import type { Ask } from './client';

export interface Plot {
  curves: { e: Expr; color: number }[];
  x: [number, number]; y?: [number, number];
  area?: { from: number; to: number };
  marks?: { x: number; y: number; label?: string; color?: number }[];
}
export interface Answer {
  label: CasKey;
  /** Lines in the notation of math.ts. */
  main?: string[];
  /** An answer in words: no solution, every x… */
  words?: CasKey;
  /**
   * exact: worked out symbolically and checked. near: decimal figures.
   * open: correct as far as it goes, but there may be more.
   */
  kind: 'exact' | 'near' | 'open';
  /** The main figure in decimals. */
  decimal?: string;
  rows?: { label: CasKey; math?: string; text?: string }[];
  steps?: { key?: StepKey | undefined; math: string }[];
  check?: { key: CasKey; n?: number };
  notes?: { key: CasKey; math?: string }[];
  plot?: Plot;
  figure?: string;
}
export interface CasField {
  id: string;
  kind: 'expression' | 'select' | 'lines' | 'matrix' | 'vector';
  label: CasKey;
  value?: string;
  modes?: readonly string[];
  optional?: boolean;
  options?: readonly { id: string; label?: CasKey; text?: string }[];
}
export interface CasContext { mode: string; sep: Separators; f: Format; ask: Ask; text: (id: string) => string; l: (k: CasKey) => string }
export interface CasTool {
  id: string;
  category: 'algebra' | 'calculus';
  modes?: readonly { id: string; label: CasKey }[];
  fields: readonly CasField[];
  /** Neutral spelling (dot and semicolon); changed to the region on the page. */
  examples: readonly Record<string, string>[];
  compute: (c: CasContext) => Promise<Answer>;
}
