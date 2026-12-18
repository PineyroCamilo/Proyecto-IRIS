// Crop geometry in source pixels. No DOM here, so every rule is unit-tested.
export interface Rect { x: number; y: number; w: number; h: number }
export interface Size { w: number; h: number }
export type Handle = 'n' | 's' | 'e' | 'w' | 'nw' | 'ne' | 'sw' | 'se';

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), Math.max(lo, hi));

export const fullRect = (img: Size): Rect => ({ x: 0, y: 0, w: img.w, h: img.h });

/** Largest centred rectangle with the given ratio (width / height). */
export function fitRatio(img: Size, ratio: number | null): Rect {
  if (!ratio) return fullRect(img);
  const w = Math.min(img.w, img.h * ratio), h = w / ratio;
  return { x: (img.w - w) / 2, y: (img.h - h) / 2, w, h };
}

export const moveRect = (r: Rect, dx: number, dy: number, img: Size): Rect => ({
  ...r, x: clamp(r.x + dx, 0, img.w - r.w), y: clamp(r.y + dy, 0, img.h - r.h),
});

export const minSide = (img: Size): number => Math.min(16, img.w, img.h);

/** Drags one handle; the opposite side or corner stays where it is. */
export function resizeRect(r: Rect, handle: Handle, dx: number, dy: number, img: Size, ratio: number | null): Rect {
  const min = minSide(img);
  const east = handle.includes('e'), west = handle.includes('w'), north = handle.includes('n'), south = handle.includes('s');
  const right = r.x + r.w, bottom = r.y + r.h;

  if (!ratio) {
    let { x, y, w, h } = r;
    if (east) w = clamp(r.w + dx, min, img.w - r.x);
    if (west) { x = clamp(r.x + dx, 0, right - min); w = right - x; }
    if (south) h = clamp(r.h + dy, min, img.h - r.y);
    if (north) { y = clamp(r.y + dy, 0, bottom - min); h = bottom - y; }
    return { x, y, w, h };
  }

  const minW = Math.max(min, min * ratio);
  if ((east || west) && (north || south)) {
    // Corner: follow whichever axis moved further, in proportion.
    const byX = r.w + (east ? dx : -dx), byY = (r.h + (south ? dy : -dy)) * ratio;
    const want = Math.abs(byX - r.w) > Math.abs(byY - r.w) ? byX : byY;
    const room = Math.min(east ? img.w - r.x : right, (south ? img.h - r.y : bottom) * ratio);
    const w = clamp(want, Math.min(minW, room), room), h = w / ratio;
    return { x: east ? r.x : right - w, y: south ? r.y : bottom - h, w, h };
  }
  if (east || west) {
    const cy = r.y + r.h / 2;
    const room = Math.min(east ? img.w - r.x : right, img.h * ratio);
    const w = clamp(r.w + (east ? dx : -dx), Math.min(minW, room), room), h = w / ratio;
    return { x: east ? r.x : right - w, y: clamp(cy - h / 2, 0, img.h - h), w, h };
  }
  const cx = r.x + r.w / 2;
  const room = Math.min((south ? img.h - r.y : bottom) * ratio, img.w);
  const w = clamp((r.h + (south ? dy : -dy)) * ratio, Math.min(minW, room), room), h = w / ratio;
  return { x: clamp(cx - w / 2, 0, img.w - w), y: south ? r.y : bottom - h, w, h };
}

/** Whole pixels, always inside the image and never empty. */
export function roundRect(r: Rect, img: Size): Rect {
  const x = clamp(Math.round(r.x), 0, img.w - 1), y = clamp(Math.round(r.y), 0, img.h - 1);
  return { x, y, w: clamp(Math.round(r.w), 1, img.w - x), h: clamp(Math.round(r.h), 1, img.h - y) };
}

export const isFull = (r: Rect, img: Size): boolean => r.x < 0.5 && r.y < 0.5 && r.w > img.w - 0.5 && r.h > img.h - 0.5;
