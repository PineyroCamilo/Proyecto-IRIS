import { initCatalog } from './catalog';
import { initEntry } from './entry';
import { initHero } from './hero';
import { initLocaleLinks } from './locale';
import { clamp, initMotionToggle, motionOn, onMotionChange } from './motion';
import { initField, initStory } from './story';

const $ = <T extends Element>(s: string, r: ParentNode = document) => r.querySelector<T>(s);
const $$ = <T extends Element>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];

function initHeader(): void {
  const header = $<HTMLElement>('[data-header]');
  if (!header) return;
  // The header takes the colours of whatever section is under it.
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) header.dataset.tone = (e.target as HTMLElement).dataset.tone;
  }, { rootMargin: `-${36}px 0px -${innerHeight - 38}px 0px` });
  $$('main [data-tone], .footer').forEach((el) => io.observe(el));
  let y = scrollY;
  addEventListener('scroll', () => {
    const down = scrollY > y && scrollY > 400;
    header.toggleAttribute('data-away', down && !header.querySelector('details[open]') && !header.contains(document.activeElement));
    header.toggleAttribute('data-scrolled', scrollY > 8);
    y = scrollY;
  }, { passive: true });
  header.addEventListener('focusin', () => header.removeAttribute('data-away'));
}

function initPopovers(): void {
  const menu = $<HTMLDetailsElement>('[data-menu]');
  const drops = $$<HTMLDetailsElement>('[data-popover]');
  const rest = $$<HTMLElement>('main, .footer, .logo, .nav, .skip, .lang');
  menu?.addEventListener('toggle', () => {
    const s = $<HTMLElement>('summary', menu)!;
    s.setAttribute('aria-label', (menu.open ? s.dataset.close : s.dataset.open) ?? '');
    rest.forEach((el) => { el.inert = menu.open; });
    document.documentElement.toggleAttribute('data-menu-open', menu.open);
  });
  matchMedia('(min-width: 900px)').addEventListener('change', () => { if (menu) menu.open = false; });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    for (const d of [menu, ...drops]) if (d?.open) { d.open = false; $<HTMLElement>('summary', d)?.focus(); }
  });
  // One at a time: a click elsewhere or moving on with the keyboard closes it.
  document.addEventListener('click', (e) => { for (const d of drops) if (d.open && !d.contains(e.target as Node)) d.open = false; });
  // Pressing on plain text inside the panel moves focus to <main>, which holds it: that isn't leaving.
  for (const d of drops) d.addEventListener('focusout', (e) => { const to = e.relatedTarget as Node | null; if (to && !d.contains(to) && !to.contains(d)) d.open = false; });
  addEventListener('pageshow', (e) => { if (e.persisted) for (const d of [menu, ...drops]) if (d) d.open = false; });
}

function initReveal(): void {
  // Only hides what is still below the fold, and only once this script is running.
  const targets = $$<HTMLElement>('[data-reveal]');
  if (!motionOn()) return;
  const io = new IntersectionObserver((entries) => {
    let n = 0;
    for (const e of entries) if (e.isIntersecting) {
      (e.target as HTMLElement).style.setProperty('--wait', `${n++ * 90}ms`);
      e.target.classList.add('is-in');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  for (const el of targets) {
    if (el.getBoundingClientRect().top < innerHeight * 0.92) continue;
    el.classList.add('will-reveal');
    io.observe(el);
  }
  onMotionChange((on) => { if (!on) targets.forEach((el) => el.classList.add('is-in')); });
}

/** Writes --p (0 to 1 while the element crosses the screen) for CSS to use. */
function initScrub(): void {
  const items = $$<HTMLElement>('[data-scrub]');
  if (!items.length) return;
  const visible = new Set<HTMLElement>();
  let queued = false;
  const paint = () => {
    queued = false;
    for (const el of visible) {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--p', motionOn() ? clamp((innerHeight - r.top) / (innerHeight + r.height)).toFixed(4) : '0.5');
    }
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(paint); } };
  const io = new IntersectionObserver((es) => { es.forEach((e) => visible[e.isIntersecting ? 'add' : 'delete'](e.target as HTMLElement)); ask(); });
  items.forEach((el) => io.observe(el));
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  onMotionChange(() => { items.forEach((el) => visible.add(el)); ask(); });
}

/** Pauses CSS loops that nobody can see. */
function initPause(): void {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.target.toggleAttribute('data-paused', !e.isIntersecting)));
  $$('.hero, .land, .brand-scene, .lost-code, .brand-hero').forEach((el) => io.observe(el));
  document.addEventListener('visibilitychange', () => document.documentElement.toggleAttribute('data-hidden', document.hidden));
}

function initTilt(): void {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  $$<HTMLElement>('[data-tilt]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      if (!motionOn()) return;
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      el.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
    el.addEventListener('pointerleave', () => { el.style.setProperty('--mx', '0'); el.style.setProperty('--my', '0'); });
  });
}

/**
 * While a page opens, browsers give every click to <html> and it gets lost.
 * Finish the opening at once and hand the click to what was under it.
 */
function initEarlyClicks(): void {
  document.addEventListener('click', (e) => {
    if (e.target !== document.documentElement || !e.isTrusted) return;
    (document as Document & { activeViewTransition?: { skipTransition(): void } | null }).activeViewTransition?.skipTransition();
    const until = performance.now() + 700;
    const retry = () => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (el && el !== document.documentElement) {
        const target = el.closest<HTMLElement>('a, button, summary, label, input');
        if (target instanceof HTMLInputElement) target.focus();
        target?.click();
      } else if (performance.now() < until) requestAnimationFrame(retry);
    };
    requestAnimationFrame(retry);
  });
}

// One failing module must not take the others down.
for (const init of [initEntry, initEarlyClicks, initMotionToggle, initLocaleLinks, initHeader, initPopovers, initCatalog, initStory, initField, initHero, initReveal, initScrub, initPause, initTilt]) {
  try { init(); } catch (error) { console.error(error); }
}
