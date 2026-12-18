/**
 * Encodes pictures in a worker. On the page's own thread Chromium leaves the
 * work "for when the page is idle", which freezes large photos and can leave a
 * small one waiting for many seconds. The worker is written inline, so the tool
 * stays in one file and needs no request; it inherits the page's CSP.
 */
export type Canvas = HTMLCanvasElement | OffscreenCanvas;
export interface Encoder { encode: (type: string, quality?: number) => Promise<Blob | null>; free: () => void }

const code = `const held = new Map();
onmessage = async ({ data: m }) => {
  try {
    if (m.bitmap) {
      const c = new OffscreenCanvas(m.bitmap.width, m.bitmap.height);
      c.getContext('2d').drawImage(m.bitmap, 0, 0);
      m.bitmap.close();
      held.set(m.key, c);
    } else if (m.free) {
      const c = held.get(m.key);
      if (c) c.width = c.height = 0;
      held.delete(m.key);
    } else postMessage({ id: m.id, blob: await held.get(m.key).convertToBlob({ type: m.type, quality: m.quality }) });
  } catch { if (m.id) postMessage({ id: m.id, blob: null }); }
};
postMessage({ ready: true });`;

const waiting = new Map<number, (b: Blob | null) => void>();
let last = 0;
let started: Promise<Worker | null> | null = null;

const start = (): Promise<Worker | null> => (started ??= new Promise((done) => {
  try {
    if (!new OffscreenCanvas(1, 1).getContext('2d')) throw new Error('no 2d');
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    const worker = new Worker(url);
    const settle = (w: Worker | null) => { clearTimeout(timer); URL.revokeObjectURL(url); if (!w) worker.terminate(); done(w); };
    const timer = setTimeout(() => settle(null), 4000);
    worker.onmessage = ({ data }: MessageEvent<{ ready?: true; id?: number; blob?: Blob | null }>) => {
      if (data.ready) settle(worker);
      else { waiting.get(data.id!)?.(data.blob ?? null); waiting.delete(data.id!); }
    };
    worker.onerror = () => {
      settle(null);
      started = Promise.resolve(null); // from now on, encode on the page
      for (const answer of waiting.values()) answer(null);
      waiting.clear();
    };
  } catch { done(null); }
}));

const release = (c: Canvas): void => { c.width = c.height = 0; };

/** Takes ownership of the canvas: it's emptied here or when `free` is called. */
export async function encoder(canvas: Canvas): Promise<Encoder> {
  const worker = await start();
  if (worker) {
    const key = ++last;
    const bitmap = 'transferToImageBitmap' in canvas ? canvas.transferToImageBitmap() : await createImageBitmap(canvas);
    release(canvas);
    worker.postMessage({ key, bitmap }, [bitmap]);
    return {
      encode: (type, quality) => new Promise((done) => { const id = ++last; waiting.set(id, done); worker.postMessage({ id, key, type, quality }); }),
      free: () => worker.postMessage({ key, free: true }),
    };
  }
  return {
    encode: (type, quality) => ('convertToBlob' in canvas
      ? canvas.convertToBlob({ type, ...(quality === undefined ? {} : { quality }) }).catch(() => null)
      : new Promise((done) => canvas.toBlob(done, type, quality))),
    free: () => release(canvas),
  };
}
