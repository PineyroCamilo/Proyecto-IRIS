import type { Op, Requests } from './ops';

export class CasError extends Error { constructor(readonly reason: 'slow' | 'failed') { super(reason); } }
export type Ask = <K extends Op>(op: K, arg: Requests[K]['in']) => Promise<Requests[K]['out']>;

const patience = 12_000;
let running: Promise<Worker | null> | null = null, next = 1;
const waiting = new Map<number, { done: (v: never) => void; fail: (e: Error) => void; timer: number }>();

const stop = (w: Worker, reason: 'slow' | 'failed') => { w.terminate(); running = null; for (const q of waiting.values()) { clearTimeout(q.timer); q.fail(new CasError(reason)); } waiting.clear(); };
/** The engine lives in a worker: a hard problem never freezes the page, and can be cut short. */
const start = (): Promise<Worker | null> => (running ??= new Promise((done) => {
  try {
    const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }: MessageEvent<{ ready?: true; id: number; value?: never; failed?: true }>) => {
      if (data.ready) { done(w); return; }
      const q = waiting.get(data.id);
      if (!q) return;
      waiting.delete(data.id);
      clearTimeout(q.timer);
      if (data.failed) q.fail(new CasError('failed')); else q.done(data.value as never);
    };
    w.onerror = () => { done(null); stop(w, 'failed'); running = Promise.resolve(null); };
  } catch { done(null); }
}));
export const warm = (): void => void start();

export const ask: Ask = async (op, arg) => {
  const w = await start();
  // Opened from a folder there are no workers; the same code runs on the page.
  if (!w) { const { ops } = await import('./ops'); try { return ops[op](arg as never) as never; } catch { throw new CasError('failed'); } }
  return new Promise((done, fail) => {
    const id = next++;
    waiting.set(id, { done: done as never, fail, timer: window.setTimeout(() => stop(w, 'slow'), patience) });
    w.postMessage({ id, op, arg });
  });
};
