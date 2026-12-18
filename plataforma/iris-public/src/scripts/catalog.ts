import type { PluralForms } from '../i18n/types';
import { keys, matches, normalize, type Filters } from '../lib/filter';
import { motionOn } from './motion';

export function initCatalog(): void {
  const host = document.querySelector<HTMLElement>('[data-catalog]');
  const form = host?.querySelector<HTMLFormElement>('[data-filters]');
  if (!host || !form) return;
  const cards = [...host.querySelectorAll<HTMLElement>('[data-slug]')].map((el) => ({
    el, search: normalize(el.dataset.search ?? ''), brand: el.dataset.brand ?? '', type: el.dataset.type ?? '', status: el.dataset.status ?? '',
  }));
  const result = host.querySelector<HTMLElement>('[data-result]')!;
  const empty = host.querySelector<HTMLElement>('[data-empty]')!;
  const resets = [...host.querySelectorAll<HTMLButtonElement>('[data-reset]')];
  const shelves = [...host.querySelectorAll<HTMLElement>('[data-shelf]')];
  const picks = [...form.querySelectorAll<HTMLDetailsElement>('[data-pick]')];
  const input = form.querySelector<HTMLInputElement>('input[name=q]')!;
  const rules = new Intl.PluralRules(host.dataset.tag);
  const number = new Intl.NumberFormat(host.dataset.tag);
  const forms = JSON.parse(host.dataset.count ?? '{}') as PluralForms;

  const read = (): Filters => {
    const f = new FormData(form);
    const get = (k: string) => String(f.get(k) ?? '');
    return { q: get('q'), brand: get('brand'), type: get('type'), status: get('status') };
  };
  const paint = (f: Filters) => {
    let n = 0;
    for (const c of cards) { const ok = matches(c, f); c.el.hidden = !ok; if (ok) n++; }
    for (const s of shelves) s.hidden = !s.querySelector('[data-slug]:not([hidden])');
    // Each option says how many products it would leave, so none is a blind choice.
    for (const pick of picks) {
      const key = pick.dataset.pick as (typeof keys)[number];
      for (const r of pick.querySelectorAll<HTMLInputElement>('input')) {
        const out = r.parentElement!.querySelector<HTMLElement>('[data-n]')!;
        const left = cards.filter((c) => matches(c, { ...f, [key]: r.value })).length;
        out.textContent = number.format(left);
        out.toggleAttribute('data-zero', left === 0);
      }
      pick.querySelector('[data-chosen]')!.textContent = f[key] ? pick.querySelector('input:checked ~ [data-label]')!.textContent : '';
    }
    const text = (forms[rules.select(n)] ?? forms.other).replace('{n}', number.format(n));
    if (result.textContent !== text) result.textContent = text;
    empty.hidden = n > 0;
    const active = !!(f.q.trim() || f.brand || f.type || f.status);
    resets[0]!.hidden = !active || n === 0;
  };
  const save = (f: Filters) => {
    const p = new URLSearchParams();
    if (f.q.trim()) p.set('q', f.q.trim());
    for (const k of keys) if (f[k]) p.set(k, f[k]);
    const query = p.toString();
    try { history.replaceState(history.state, '', query ? `?${query}` : location.pathname); } catch { /* file:// in some browsers */ }
  };
  const update = (animate: boolean) => {
    const f = read();
    save(f);
    if (animate && motionOn() && 'startViewTransition' in document) {
      // Named only while filtering, so cards slide to their new place.
      document.documentElement.dataset.shuffle = '';
      cards.forEach((c) => { c.el.style.viewTransitionName = `card-${c.el.dataset.slug}`; });
      const vt = document.startViewTransition(() => paint(f));
      vt.finished.finally(() => { delete document.documentElement.dataset.shuffle; cards.forEach((c) => { c.el.style.viewTransitionName = ''; }); });
    } else paint(f);
  };
  const load = () => {
    const p = new URLSearchParams(location.search);
    input.value = p.get('q') ?? '';
    for (const k of keys) {
      const radios = [...form.querySelectorAll<HTMLInputElement>(`input[name=${k}]`)];
      // Unknown values in a hand-edited link fall back to "all".
      (radios.find((r) => r.value === (p.get(k) ?? '')) ?? radios[0])!.checked = true;
    }
    paint(read());
  };

  form.addEventListener('change', (e) => { if (e.target !== input) update(true); });
  // A pointer picks and leaves; arrow keys keep the list open until Enter or Escape.
  for (const pick of picks) {
    const done = () => { pick.open = false; pick.querySelector('summary')!.focus(); };
    pick.querySelectorAll('label').forEach((l) => l.addEventListener('click', (e) => { if (e.detail > 0 && e.target !== l.querySelector('input')) setTimeout(done); }));
    pick.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) { e.preventDefault(); done(); } });
  }
  input.addEventListener('input', () => update(false));
  form.addEventListener('submit', (e) => e.preventDefault());
  resets.forEach((b) => b.addEventListener('click', () => {
    input.value = '';
    for (const k of keys) form.querySelector<HTMLInputElement>(`input[name=${k}][value=""]`)!.checked = true;
    update(true);
    input.focus({ preventScroll: true });
  }));
  addEventListener('popstate', load);
  load();
}
