import { clamp, loopWhileVisible, motionOn, onMotionChange, smooth } from './motion';
import { css, mixRgb, rgb, SeedField, type Box, type Rgb } from './seeds';
import type { ShapeName } from './shapes';

interface Chapter { el: HTMLElement; text: HTMLElement[]; figure: HTMLElement; shape: ShapeName; bg: Rgb; ink: Rgb; accent: Rgb }

/**
 * Home narrative. The page scrolls normally; a sticky canvas behind the text
 * redraws the same seeds as flower, orbits, arch, star and car. Without motion
 * or JavaScript every chapter keeps its own background and static symbol.
 */
export function initStory(): void {
  const story = document.querySelector<HTMLElement>('[data-story]');
  const canvas = story?.querySelector<HTMLCanvasElement>('[data-canvas]');
  if (!story || !canvas) return;
  const stage = canvas.parentElement!;
  const flower = story.querySelector<HTMLElement>('.hero-flower')!;
  let chapters: Chapter[] = [];
  let field: SeedField | null = null;

  const start = () => {
    if (!motionOn()) { story.removeAttribute('data-live'); flower.style.opacity = ''; chapters.forEach((c) => c.text.forEach((x) => x.style.removeProperty('opacity'))); return; }
    if (!field) {
      chapters = [...story.querySelectorAll<HTMLElement>('[data-chapter]')].map((el) => {
        const s = getComputedStyle(el);
        return {
          el, figure: el.querySelector<HTMLElement>('[data-figure]')!, text: [...el.querySelectorAll<HTMLElement>('.chapter-text, .hero-title, .hero-foot')],
          shape: el.dataset.chapter as ShapeName, bg: rgb(s.backgroundColor),
          ink: rgb(s.getPropertyValue('--seed')), accent: rgb(s.getPropertyValue('--seed-accent')),
        };
      });
      field = new SeedField(canvas);
      // Shapes are built when the visitor is about to need them, not while the page loads.
      const names = chapters.map((c) => c.shape);
      const warm = () => { clearTimeout(timer); for (const e of wake) removeEventListener(e, warm); field!.warm(names); };
      const wake = ['scroll', 'pointermove', 'touchstart', 'keydown'] as const;
      const timer = setTimeout(warm, 6000);
      for (const e of wake) addEventListener(e, warm, { passive: true });
    }
    story.setAttribute('data-live', '');
  };
  start();
  onMotionChange(start);

  const boxOf = (el: HTMLElement, base: DOMRect): Box => {
    const r = el.getBoundingClientRect();
    return { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height };
  };

  // Chapter centres in page coordinates, so frames don't force layout.
  let marks: number[] = [];
  const measure = () => { marks = chapters.map((c) => { const r = c.el.getBoundingClientRect(); return r.top + scrollY + r.height / 2; }); rested = -1; };
  let rested = -1;
  new ResizeObserver(measure).observe(story);

  loopWhileVisible(story, (now) => {
    if (!field || !chapters.length || !marks.length) return;
    // At rest over the solid flower there is nothing to redraw.
    if (rested === scrollY) return;
    const view = innerHeight / 2;
    const centers = marks.map((y) => y - scrollY);
    // Continuous chapter index at the middle of the screen.
    let at = 0;
    for (let i = 0; i < centers.length - 1; i++) {
      const a = centers[i]!, b = centers[i + 1]!;
      if (view >= a) at = i + clamp((view - a) / (b - a));
    }
    const i = Math.min(Math.floor(at), chapters.length - 2);
    const local = at - i;
    const A = chapters[i]!, B = chapters[i + 1]!;
    const t = clamp((local - 0.16) / 0.68);
    const tone = smooth(0.42, 0.58, local);
    const base = stage.getBoundingClientRect();
    const a = boxOf(A.figure, base), b = boxOf(B.figure, base), m = smooth(0.1, 0.9, local);
    stage.style.backgroundColor = css(mixRgb(A.bg, B.bg, tone));
    chapters.forEach((c, n) => { const o = String(1 - smooth(0.3, 0.44, Math.abs(at - n))); c.text.forEach((x) => { x.style.opacity = o; }); });

    // The solid flower dissolves into seeds as soon as the visitor scrolls.
    const solid = i === 0 ? 1 - smooth(0.04, 0.16, local) : 0;
    flower.style.opacity = String(solid);
    flower.style.visibility = solid < 0.01 ? 'hidden' : '';
    field.draw({
      from: A.shape, to: B.shape, t,
      box: { x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m, w: a.w + (b.w - a.w) * m, h: a.h + (b.h - a.h) * m },
      ink: mixRgb(A.ink, B.ink, tone), accent: mixRgb(A.accent, B.accent, tone), alpha: i === 0 ? smooth(0.02, 0.1, local) : 1,
    }, now);
    rested = i === 0 && local < 0.02 ? scrollY : -1;
  });
}

/** Brand pages: the symbol assembles itself once and answers the pointer. */
export function initField(): void {
  const host = document.querySelector<HTMLElement>('[data-field]');
  const canvas = host?.querySelector<HTMLCanvasElement>('[data-canvas]');
  const figure = host?.querySelector<HTMLElement>('[data-figure]');
  if (!host || !canvas || !figure) return;
  let field: SeedField | null = null;
  let began = 0;
  const setup = () => {
    if (motionOn()) { field ??= new SeedField(canvas); began = 0; host.setAttribute('data-live', ''); }
    else host.removeAttribute('data-live');
  };
  setup();
  onMotionChange(setup);
  const s = getComputedStyle(host);
  const ink = rgb(s.getPropertyValue('--seed')), accent = rgb(s.getPropertyValue('--seed-accent'));
  loopWhileVisible(host, (now) => {
    if (!field) return;
    began ||= now;
    const base = canvas.getBoundingClientRect(), r = figure.getBoundingClientRect();
    const e = clamp((now - began) / 1900);
    field.draw({
      from: 'scatter', to: figure.dataset.figure as ShapeName, t: e, ink, accent, alpha: smooth(0, 0.3, e),
      box: { x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height },
    }, now);
  });
}
