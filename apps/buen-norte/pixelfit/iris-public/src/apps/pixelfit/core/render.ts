import { LIMITS } from '../config';
import type { Rect, Size } from './crop';
import { isLossy, OUTPUTS, type OutputType } from './format';
import { inspect, type FileFacts } from './inspect';
import { encoder, type Canvas, type Encoder } from './encoder';

export type Problem = 'unsupported' | 'heic' | 'damaged' | 'tooHeavy' | 'tooLarge' | 'outputTooLarge' | 'memory';
export class ImageProblem extends Error {
  constructor(readonly problem: Problem) { super(problem); }
}

export const isIOS = (): boolean => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const maxArea = (): number => (isIOS() ? LIMITS.areaIOS : LIMITS.area);

const offscreen = (() => { try { return !!new OffscreenCanvas(1, 1).getContext('2d'); } catch { return false; } })();

function canvasOf(w: number, h: number): { canvas: Canvas; ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D } {
  const canvas: Canvas = offscreen ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
  if (!ctx) throw new ImageProblem('memory');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  return { canvas, ctx };
}
/** Gives the pixel memory back at once instead of waiting for the collector. */
const free = (c: Canvas): void => { c.width = c.height = 0; };

/** Asks the browser to encode a pixel: some claim WebP and return PNG. */
export async function supportedOutputs(): Promise<Set<OutputType>> {
  const pixel = await encoder(canvasOf(1, 1).canvas);
  const found = new Set<OutputType>();
  for (const type of OUTPUTS) if ((await pixel.encode(type, 0.8))?.type === type) found.add(type);
  pixel.free();
  return found;
}

export async function readFacts(file: Blob): Promise<FileFacts> {
  if (file.size > LIMITS.bytes) throw new ImageProblem('tooHeavy');
  // Camera files can carry large previews before the size marker.
  const facts = inspect(new Uint8Array(await file.slice(0, 512 * 1024).arrayBuffer()));
  if (!facts || facts.type === 'image/tiff') throw new ImageProblem('unsupported');
  if (facts.w * facts.h > LIMITS.pixels) throw new ImageProblem('tooLarge');
  return facts;
}

/** Decodes with the camera's rotation already applied. */
export async function decode(file: Blob, type: string): Promise<ImageBitmap> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ImageProblem(type === 'image/heic' ? 'heic' : type === 'image/avif' ? 'unsupported' : 'damaged');
  }
  if (bitmap.width * bitmap.height > LIMITS.pixels) { bitmap.close(); throw new ImageProblem('tooLarge'); }
  return bitmap;
}

export interface Job { crop: Rect; out: Size; type: OutputType; quality: number; maxBytes: number | null; background: string }
export interface Output { blob: Blob; w: number; h: number; type: OutputType; /** Quality really used, 1 to 100. */ quality: number; /** false when the weight limit was out of reach. */ fits: boolean }

export async function render(source: ImageBitmap, job: Job): Promise<Output> {
  const { crop, out, type } = job;
  if (out.w > LIMITS.side || out.h > LIMITS.side || out.w * out.h > maxArea()) throw new ImageProblem('outputTooLarge');

  // Halving first keeps fine detail clean when the reduction is large.
  let from: CanvasImageSource = source, box: Rect = crop, step: Canvas | null = null;
  while (box.w / 2 >= out.w && box.h / 2 >= out.h && box.w > 2 && box.h > 2) {
    const w = Math.ceil(box.w / 2), h = Math.ceil(box.h / 2);
    if (w * h > maxArea()) break;
    const next = canvasOf(w, h);
    next.ctx.drawImage(from, box.x, box.y, box.w, box.h, 0, 0, w, h);
    if (step) free(step);
    from = step = next.canvas;
    box = { x: 0, y: 0, w, h };
  }
  const { canvas, ctx } = canvasOf(out.w, out.h);
  let file: Encoder | null = null;
  try {
    if (type === 'image/jpeg') { ctx.fillStyle = job.background; ctx.fillRect(0, 0, out.w, out.h); }
    ctx.drawImage(from, box.x, box.y, box.w, box.h, 0, 0, out.w, out.h);
    if (step) free(step);

    const ready = (file = await encoder(canvas));
    const at = async (q: number): Promise<Blob> => {
      const blob = await ready.encode(type, q / 100);
      if (!blob || blob.type !== type) throw new ImageProblem('memory');
      return blob;
    };
    let quality = job.quality, blob = await at(quality), fits = true;
    if (job.maxBytes && blob.size > job.maxBytes) {
      fits = false;
      if (isLossy(type)) {
        let lo = 5, hi = quality - 1, best: Blob | null = null, bestQ = lo;
        while (lo <= hi) {
          const mid = (lo + hi) >> 1, b = await at(mid);
          if (b.size <= job.maxBytes) { best = b; bestQ = mid; lo = mid + 1; } else { hi = mid - 1; blob = b; quality = mid; }
        }
        if (best) { blob = best; quality = bestQ; fits = true; }
      }
    }
    return { blob, w: out.w, h: out.h, type, quality, fits };
  } finally { if (file) file.free(); else free(canvas); }
}

export async function thumbnail(source: ImageBitmap, side = 160): Promise<Blob> {
  const k = Math.min(1, side / Math.min(source.width, source.height));
  const { canvas, ctx } = canvasOf(Math.max(1, Math.round(source.width * k)), Math.max(1, Math.round(source.height * k)));
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const file = await encoder(canvas);
  const blob = await file.encode('image/png');
  file.free();
  if (!blob) throw new ImageProblem('memory');
  return blob;
}
