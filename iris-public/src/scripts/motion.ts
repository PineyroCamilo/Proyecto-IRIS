/** Single source of truth for "may we move?": user choice, then system setting. */
const root = document.documentElement;
const key = 'iris:motion';
const listeners = new Set<(on: boolean) => void>();

export const motionOn = (): boolean => root.dataset.motion === 'on';

export function onMotionChange(fn: (on: boolean) => void): void {
  listeners.add(fn);
}

function apply(on: boolean): void {
  root.dataset.motion = on ? 'on' : 'off';
  listeners.forEach((fn) => fn(on));
}

export function initMotionToggle(): void {
  const button = document.querySelector<HTMLButtonElement>('[data-motion-toggle]');
  const label = button?.querySelector<HTMLElement>('[data-motion-state]');
  const paint = () => {
    if (!button || !label) return;
    button.setAttribute('aria-pressed', String(motionOn()));
    label.textContent = (motionOn() ? button.dataset.on : button.dataset.off) ?? '';
  };
  paint();
  listeners.add(paint);
  button?.addEventListener('click', () => {
    const next = !motionOn();
    try { localStorage.setItem(key, next ? 'on' : 'off'); } catch { /* storage may be blocked */ }
    apply(next);
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => {
    let saved: string | null = null;
    try { saved = localStorage.getItem(key); } catch { /* ignore */ }
    if (saved !== 'on' && saved !== 'off') apply(!e.matches);
  });
}

/**
 * Runs `frame` on every animation frame, only while `el` is near the viewport,
 * the tab is visible and motion is on.
 */
export function loopWhileVisible(el: Element, frame: (now: number, dt: number) => void): void {
  let near = false;
  let raf = 0;
  let last = 0;
  const tick = (now: number) => {
    const dt = Math.min(50, now - last || 16);
    last = now;
    frame(now, dt);
    raf = requestAnimationFrame(tick);
  };
  const sync = () => {
    const run = near && !document.hidden && motionOn();
    if (run && !raf) { last = 0; raf = requestAnimationFrame(tick); }
    if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
  };
  new IntersectionObserver(([e]) => { near = !!e?.isIntersecting; sync(); }, { rootMargin: '10%' }).observe(el);
  document.addEventListener('visibilitychange', sync);
  onMotionChange(sync);
}

export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const smooth = (a: number, b: number, v: number): number => {
  const x = clamp((v - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const mix = (a: number, b: number, v: number): number => a + (b - a) * v;
