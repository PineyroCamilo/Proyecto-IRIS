import { ops, type Op } from './ops';

const here = self as unknown as { onmessage: (e: MessageEvent<{ id: number; op: Op; arg: never }>) => void; postMessage: (m: unknown) => void };
here.onmessage = ({ data }) => {
  try { here.postMessage({ id: data.id, value: ops[data.op](data.arg) }); } catch { here.postMessage({ id: data.id, failed: true }); }
};
here.postMessage({ ready: true });
