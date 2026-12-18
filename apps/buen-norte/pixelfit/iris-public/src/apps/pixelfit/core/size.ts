import type { Size } from './crop';

export type Resize =
  | { mode: 'original' }
  | { mode: 'percent'; percent: number }
  /** Locked: only the side that was typed last is used; the other one follows each image. */
  | { mode: 'pixels'; w: number | null; h: number | null; lock: boolean; lead: 'w' | 'h' };

const whole = (n: number): number => Math.max(1, Math.round(n));

export function outputSize(crop: Size, resize: Resize): Size {
  if (resize.mode === 'percent') return { w: whole((crop.w * resize.percent) / 100), h: whole((crop.h * resize.percent) / 100) };
  if (resize.mode === 'pixels') {
    const { w, h, lock, lead } = resize;
    if (!lock) return { w: w ?? whole(crop.w), h: h ?? whole(crop.h) };
    if (lead === 'w' && w) return { w, h: whole((w * crop.h) / crop.w) };
    if (lead === 'h' && h) return { w: whole((h * crop.w) / crop.h), h };
  }
  return { w: whole(crop.w), h: whole(crop.h) };
}

export const enlarges = (crop: Size, out: Size): boolean => out.w > crop.w + 1 || out.h > crop.h + 1;

/** Percentage change in weight, rounded; negative means lighter. */
export const change = (before: number, after: number): number => (before > 0 ? Math.round((after / before - 1) * 100) : 0);
