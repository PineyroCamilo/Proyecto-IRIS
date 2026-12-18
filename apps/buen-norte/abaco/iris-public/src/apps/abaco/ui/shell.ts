import { matches, starts } from '../search';
import { emit } from '../events';

// What every page of Ábaco shares: search and light or dark. Each workspace
// brings its own script, so nobody downloads the ones they aren't using.
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

// ---------------------------------------------------------------- search
function startSearch(root: HTMLElement): void {
  for (const box of root.querySelectorAll<HTMLElement>('[data-finder]')) {
    const input = box.querySelector<HTMLInputElement>('input')!, none = box.querySelector<HTMLElement>('[data-none]')!, clear = box.querySelector<HTMLElement>('[data-clear]')!;
    const links = [...box.querySelectorAll<HTMLElement>('[data-words]')], groups = [...box.querySelectorAll<HTMLElement>('[data-group]')];
    const update = () => {
      const q = input.value.trim();
      let found = 0;
      // Whole beginnings first; anywhere inside a word only when nothing else fits.
      const by = /^[\u0000-\u024f]+$/.test(q) && links.some((l) => starts(q, l.dataset.words!)) ? starts : matches;
      for (const l of links) { const ok = !q || by(q, l.dataset.words!); l.hidden = !ok; if (ok) found++; }
      for (const g of groups) g.hidden = !g.querySelector('[data-words]:not([hidden])');
      none.hidden = found > 0;
      none.textContent = found ? '' : fill(none.dataset.none!, { q });
      clear.hidden = !q;
    };
    input.addEventListener('input', update);
    clear.addEventListener('click', () => { input.value = ''; update(); input.focus(); });
    input.addEventListener('keydown', (e) => {
      const first = links.find((l) => !l.hidden);
      if (e.key === 'Enter' && input.value.trim() && first) { e.preventDefault(); first.querySelector('a')!.click(); }
    });
    update();
  }
  const dialog = root.querySelector<HTMLDialogElement>('[data-search]');
  if (!dialog) return;
  const show = () => { dialog.showModal(); dialog.querySelector('input')!.select(); };
  root.querySelector('[data-find]')?.addEventListener('click', show);
  dialog.addEventListener('click', (e) => { if (e.target === dialog || (e.target as Element).closest('[data-close]')) dialog.close(); });
}

// ---------------------------------------------------------------- light or dark
function startTheme(button: HTMLElement): void {
  const page = document.documentElement, system = matchMedia('(prefers-color-scheme: dark)');
  const name = () => { const dark = page.dataset.caTheme === 'dark'; button.setAttribute('aria-label', (dark ? button.dataset.light : button.dataset.dark)!); };
  button.addEventListener('click', () => {
    const next = page.dataset.caTheme === 'dark' ? 'light' : 'dark';
    page.dataset.caTheme = next;
    // Only a choice is remembered, and only the choice.
    try { localStorage.setItem('abaco:theme', next); } catch { /* storage may be blocked */ }
    name();
  });
  system.addEventListener('change', (e) => { let chosen: string | null = null; try { chosen = localStorage.getItem('abaco:theme'); } catch { /* ignore */ } if (!chosen) { page.dataset.caTheme = e.matches ? 'dark' : 'light'; name(); } });
  name();
}

const root = document.querySelector<HTMLElement>('[data-ca]');
if (root) {
  startSearch(root);
  startTheme(root.querySelector<HTMLElement>('[data-theme-switch]')!);
  if (root.hasAttribute('data-ca-static')) { root.setAttribute('data-booted', ''); emit({ name: 'app_open', tool: 'index' }); }
}
