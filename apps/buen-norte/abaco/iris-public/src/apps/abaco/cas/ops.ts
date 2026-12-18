import { ComputeEngine } from '@cortex-js/compute-engine';
import type { J } from './json';

/**
 * The only file that talks to the algebra engine (Compute Engine, MIT). Runs in
 * a worker. Whatever comes out is checked by checks.ts before anyone sees it.
 */
export interface Step { id: string; value: J }
export interface Requests {
  solve: { in: { left: J; right: J }; out: { roots: J[] | null; steps: Step[] } };
  system: { in: { equations: [J, J][]; names: string[] }; out: Record<string, J>[] | null };
  /** Simplify, Expand, Factor, Together, PartialFraction, N… on one expression. */
  apply: { in: { op: string; e: J }; out: J };
  simplify: { in: { e: J }; out: { value: J; steps: Step[] } };
  derive: { in: { e: J }; out: { value: J; steps: Step[] } };
  integrate: { in: { e: J; from?: J; to?: J }; out: J };
  limit: { in: { e: J; at: J; side: -1 | 0 | 1 }; out: J };
  series: { in: { e: J; at: J; order: number }; out: J };
  sum: { in: { e: J; name: string; from: J; to: J }; out: J };
  eigen: { in: { m: J[][] }; out: J[] };
}
export type Op = keyof Requests;

let ce: ComputeEngine | null = null;
const engine = () => (ce ??= new ComputeEngine());
type Boxed = ReturnType<ComputeEngine['expr']>;
const box = (j: J): Boxed => engine().expr(j as Parameters<ComputeEngine['expr']>[0]);
const json = (b: unknown): J => (b as { json: J }).json;
const explained = (b: Boxed, op: 'solve' | 'D' | 'simplify'): { result: J; steps: Step[] } | null => {
  try {
    const r = b.explain(op, { variable: 'x' } as never) as unknown as { result: unknown; steps: { id: string; value: unknown }[] };
    return { result: json(r.result), steps: r.steps.map((s) => ({ id: s.id, value: json(s.value) })) };
  } catch { return null; }
};

export const ops: { [K in Op]: (a: Requests[K]['in']) => Requests[K]['out'] } = {
  solve({ left, right }) {
    const e = box(['Equal', left, right]), found = e.solve('x') as unknown;
    return { roots: Array.isArray(found) ? found.map(json) : null, steps: explained(e, 'solve')?.steps ?? [] };
  },
  system({ equations, names }) {
    const r = box(['List', ...equations.map(([a, b]): J => ['Equal', a, b])]).solve(names) as unknown;
    if (!r) return null;
    return (Array.isArray(r) ? r : [r]).map((o: Record<string, unknown>) => Object.fromEntries(names.map((n) => [n, json(o[n])])));
  },
  apply: ({ op, e }) => json(op === 'Simplify' ? box(e).simplify() : box(op === 'PartialFraction' ? [op, e, 'x'] : [op, e]).evaluate()),
  simplify({ e }) { const b = box(e); return { value: json(b.simplify()), steps: explained(b, 'simplify')?.steps ?? [] }; },
  derive({ e }) { const r = explained(box(e), 'D'); return { value: r?.result ?? json(box(['D', e, 'x']).evaluate().simplify()), steps: r?.steps ?? [] }; },
  integrate: ({ e, from, to }) => json(box(['Integrate', e, from === undefined ? 'x' : (['Limits', 'x', from, to!] as J)]).evaluate()),
  limit: ({ e, at, side }) => json(box(['Limit', ['Function', e, 'x'], at, ...(side ? [side] : [])]).evaluate()),
  series: ({ e, at, order }) => json(box(['Series', e, 'x', at, order]).evaluate()),
  sum: ({ e, name, from, to }) => json(box(['Sum', e, ['Limits', name, from, to]]).evaluate()),
  eigen({ m }) { const r = json(box(['Eigenvalues', ['List', ...m.map((r): J => ['List', ...r])]]).evaluate()); return Array.isArray(r) ? (r.slice(1) as J[]) : []; },
};
