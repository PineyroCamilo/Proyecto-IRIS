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
  const lang = $<HTMLDetailsElement>('[data-popover]');
  const rest = $$<HTMLElement>('main, .footer, .logo, .nav, .skip, [data-popover]');
  menu?.addEventListener('toggle', () => {
    const s = $<HTMLElement>('summary', menu)!;
    s.setAttribute('aria-label', (menu.open ? s.dataset.close : s.dataset.open) ?? '');
    rest.forEach((el) => { el.inert = menu.open; });
    document.documentElement.toggleAttribute('data-menu-open', menu.open);
  });
  matchMedia('(min-width: 900px)').addEventListener('change', () => { if (menu) menu.open = false; });
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    for (const d of [menu, lang]) if (d?.open) { d.open = false; $<HTMLElement>('summary', d)?.focus(); }
  });
  document.addEventListener('click', (e) => { if (lang?.open && !lang.contains(e.target as Node)) lang.open = false; });
  lang?.addEventListener('focusout', (e) => { if (e.relatedTarget && !lang.contains(e.relatedTarget as Node)) lang.open = false; });
  addEventListener('pageshow', (e) => { if (e.persisted && menu) menu.open = false; });
}

function initReveal(): void {
  // Only hides what is still below the fold, and only once this script is running.
  const targets = $$<HTMLElement>('[data-reveal], [data-voice], .grid > .product, .rows > .product, .values > div, .petal-list > li, .routes > div');
  if (!motionOn()) return;
  const io = new IntersectionObserver((entries) => {
    let n = 0;
    for (const e of entries) if (e.isIntersecting) {
      (e.target as HTMLElement).style.setProperty('--wait', `${n++ * 70}ms`);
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
  $$('.hero-world, .door, .contact-art, .lost-code, .brand-hero').forEach((el) => io.observe(el));
  document.addEventListener('visibilitychange', () => document.documentElement.toggleAttribute('data-hidden', document.hidden));
}

function initShelf(): void {
  const host = $<HTMLElement>('[data-shelf]');
  const track = host && $<HTMLElement>('[data-shelf-track]', host);
  if (!host || !track) return;
  const cards = $$<HTMLElement>('[data-brand]', track);
  const moves = $$<HTMLButtonElement>('[data-shelf-move]', host);
  const behavior = (): ScrollBehavior => (motionOn() ? 'smooth' : 'auto');
  const sync = () => {
    const max = track.scrollWidth - track.clientWidth - 4, x = Math.abs(track.scrollLeft);
    moves.forEach((b) => b.setAttribute('aria-disabled', String(b.dataset.shelfMove === '1' ? x >= max : x <= 4)));
  };
  moves.forEach((b) => b.addEventListener('click', () => {
    const rtl = getComputedStyle(track).direction === 'rtl' ? -1 : 1;
    track.scrollBy({ left: Number(b.dataset.shelfMove) * rtl * track.clientWidth * 0.8, behavior: behavior() });
  }));
  const chips = $$<HTMLButtonElement>('[data-shelf-filter]', host);
  chips.forEach((chip) => chip.addEventListener('click', () => {
    chips.forEach((c) => c.setAttribute('aria-pressed', String(c === chip)));
    cards.forEach((c) => { c.hidden = !!chip.dataset.shelfFilter && c.dataset.brand !== chip.dataset.shelfFilter; });
    track.scrollTo({ left: 0 });
    if (motionOn()) cards.filter((c) => !c.hidden).forEach((c, i) => c.animate([{ opacity: 0, transform: 'translateY(22px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 45, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' }));
    sync();
  }));
  track.addEventListener('scroll', sync, { passive: true });
  addEventListener('resize', sync);
  sync();
}

function initPrinciples(): void {
  const host = $<HTMLElement>('[data-principles]');
  if (!host) return;
  const items = $$<HTMLDetailsElement>('[data-principle]', host);
  const sync = () => {
    const open = items.findIndex((d) => d.open);
    if (open >= 0) host.style.setProperty('--turn', `${open * -45}deg`);
    $$('[data-pair]', host).forEach((p) => p.toggleAttribute('data-on', p.getAttribute('data-pair') === String(open)));
  };
  items.forEach((d) => d.addEventListener('toggle', sync));
  sync();
}

function initTilt(): void {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  $$<HTMLElement>('[data-tilt], [data-door]').forEach((el) => {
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
for (const init of [initEntry, initEarlyClicks, initMotionToggle, initLocaleLinks, initHeader, initPopovers, initCatalog, initStory, initField, initHero, initReveal, initScrub, initPause, initShelf, initPrinciples, initTilt]) {
  try { init(); } catch (error) { console.error(error); }
}
