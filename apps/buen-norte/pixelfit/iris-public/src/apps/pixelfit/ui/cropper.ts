import { moveRect, resizeRect, type Handle, type Rect, type Size } from '../core/crop';

interface Options {
  host: HTMLElement;
  box: HTMLElement;
  veil: HTMLElement;
  state: () => { size: Size; crop: Rect; ratio: number | null } | null;
  change: (crop: Rect, final: boolean) => void;
}

/** Moves and resizes the crop area with mouse, finger, pen or keyboard. */
export function createCropper({ host, box, veil, state, change }: Options): { paint: () => void } {
  const paint = () => {
    const s = state();
    if (!s) return;
    const pct = (n: number, of: number) => `${(n / of) * 100}%`;
    for (const el of [box, veil]) {
      // Physical sides on purpose: a photo doesn't mirror in right-to-left languages.
      el.style.left = pct(s.crop.x, s.size.w);
      el.style.top = pct(s.crop.y, s.size.h);
      el.style.width = pct(s.crop.w, s.size.w);
      el.style.height = pct(s.crop.h, s.size.h);
    }
  };

  let drag: { id: number; handle: Handle | null; x: number; y: number; crop: Rect; scale: number } | null = null;
  box.addEventListener('pointerdown', (e) => {
    const s = state();
    if (!s || drag || e.button !== 0) return;
    const handle = ((e.target as HTMLElement).dataset.handle ?? null) as Handle | null;
    drag = { id: e.pointerId, handle, x: e.clientX, y: e.clientY, crop: s.crop, scale: s.size.w / host.clientWidth };
    box.setPointerCapture(e.pointerId);
    box.toggleAttribute('data-dragging', true);
  });
  box.addEventListener('pointermove', (e) => {
    const s = state();
    if (!drag || !s || e.pointerId !== drag.id) return;
    const dx = (e.clientX - drag.x) * drag.scale, dy = (e.clientY - drag.y) * drag.scale;
    change(drag.handle ? resizeRect(drag.crop, drag.handle, dx, dy, s.size, s.ratio) : moveRect(drag.crop, dx, dy, s.size), false);
    paint();
  });
  const end = (e: PointerEvent) => {
    const s = state();
    if (!drag || e.pointerId !== drag.id) return;
    drag = null;
    box.removeAttribute('data-dragging');
    if (s) change(s.crop, true);
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);

  box.addEventListener('keydown', (e) => {
    const s = state();
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!s || !way) return;
    e.preventDefault();
    const step = Math.max(1, Math.round(Math.max(s.size.w, s.size.h) / 100));
    const [dx, dy] = [way[0]! * step, way[1]! * step];
    const handle: Handle = dx ? 'e' : 's';
    change(e.shiftKey ? resizeRect(s.crop, handle, dx, dy, s.size, s.ratio) : moveRect(s.crop, dx, dy, s.size), true);
    paint();
  });
  return { paint };
}
