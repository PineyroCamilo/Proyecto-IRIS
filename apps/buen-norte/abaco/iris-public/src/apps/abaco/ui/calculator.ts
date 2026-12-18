import { CalcError } from '../core/errors';
import { evaluate, parse, toNotation, type Angle } from '../core/expression';
import { emit } from '../events';
import { createFormat, type Decimals } from '../format';
import { mathml } from '../math';
import type { Page } from './app';

export function startCalculator(page: Page): void {
  const { root, settings, errors, calc } = page;
  const $ = <T extends HTMLElement = HTMLElement>(s: string): T => root.querySelector<T>(s)!;
  const input = $<HTMLInputElement>('[data-expression]'), number = $('[data-answer]'), read = $('[data-read]'), readBox = $('[data-read-box]'), problem = $('[data-general]'), past = $('[data-history]'), pastBox = $('[data-history-box]');
  const { sep } = settings;
  let angle: Angle = 'deg', ans = 0, fresh = false, inverse = false, counted = false;
  for (const k of root.querySelectorAll('[data-key="."]')) k.textContent = sep.decimal;

  const same = createFormat(page.tag);
  const typed = (n: number) => (n !== 0 && (Math.abs(n) >= 1e15 || Math.abs(n) < 1e-9) ? String(n).replace('.', sep.decimal).replace('e+', 'e') : same.plain(n));

  /** Live while typing; says what's wrong only when asked for the result. */
  function update(asked = false): number | null {
    const f = createFormat(page.tag, settings.decimals);
    problem.textContent = '';
    input.removeAttribute('aria-invalid');
    try {
      const tree = parse(input.value, sep, ans), r = evaluate(tree, angle), text = f.n(r, 12);
      const b = document.createElement('bdi');
      b.dir = 'ltr';
      b.textContent = `${Math.abs(Number(r.toPrecision(12)) - r) > Math.abs(r) * 1e-14 || (settings.decimals !== 'auto' && f.cut(r)) ? '≈ ' : ''}${text}`;
      number.replaceChildren(b);
      number.style.setProperty('--len', String(Math.max(6, b.textContent.length)));
      read.innerHTML = mathml(toNotation(tree, (n) => `«${f.n(n, 15)}»`));
      readBox.hidden = tree.k === 'num';
      root.querySelector<HTMLElement>('[data-plate]')!.dataset.state = 'ready';
      page.say(text);
      if (!counted && asked) { counted = true; emit({ name: 'calc_complete', tool: 'calculator' }); }
      return r;
    } catch (e) {
      const known = e instanceof CalcError ? e : new CalcError('big');
      // Mid-typing, an unfinished sum isn't a mistake; an impossible one is.
      if (asked || !['syntax', 'required'].includes(known.problem)) {
        if (known.problem !== 'required') { problem.textContent = errors[known.problem] ?? ''; input.setAttribute('aria-invalid', 'true'); page.say(problem.textContent); }
      }
      if (!input.value.trim()) { number.textContent = '0'; number.style.setProperty('--len', '6'); }
      root.querySelector<HTMLElement>('[data-plate]')!.dataset.state = input.value.trim() ? 'stale' : 'ready';
      readBox.hidden = true;
      return null;
    }
  }

  function insert(text: string): void {
    if (fresh && /^[\dπe.,(√a-z∛]/.test(text)) input.value = '';
    fresh = false;
    const start = document.activeElement === input ? input.selectionStart ?? input.value.length : input.value.length, end = document.activeElement === input ? input.selectionEnd ?? start : start;
    input.setRangeText(text, Math.min(start, input.value.length), Math.min(end, input.value.length), 'end');
    input.scrollLeft = input.scrollWidth;
    update();
  }
  function equals(): void {
    const expression = input.value, r = update(true);
    if (r === null || !expression.trim()) return;
    ans = r;
    const button = Object.assign(document.createElement('button'), { type: 'button' });
    const a = document.createElement('bdi'), b = document.createElement('bdi');
    a.dir = b.dir = 'ltr';
    a.textContent = expression;
    b.textContent = same.n(r, 12);
    button.append(a, b);
    button.setAttribute('aria-label', `${expression} = ${b.textContent}. ${calc.reuse!.replace('{value}', b.textContent)}`);
    button.addEventListener('click', () => { if (fresh) input.value = ''; fresh = false; insert(r < 0 ? `(${typed(r)})` : typed(r)); });
    if (typed(r) !== expression.trim()) {
      const li = document.createElement('li');
      li.append(button);
      past.prepend(li);
      while (past.children.length > 8) past.lastElementChild!.remove();
      pastBox.hidden = false;
    }
    input.value = typed(r);
    fresh = true;
  }

  root.addEventListener('click', (e) => {
    const key = (e.target as Element).closest<HTMLElement>('[data-key]')?.dataset.key;
    if (!key) return;
    if (key === '=') equals();
    else if (key === 'clear') { input.value = ''; fresh = false; update(); }
    else if (key === 'del') {
      const caret = document.activeElement === input ? input.selectionStart ?? input.value.length : input.value.length;
      const gone = /(?:(?:a?(?:sin|cos|tan)|ln|log|exp|abs|sqrt)\(?|[\s\S])$/u.exec(input.value.slice(0, caret))?.[0].length ?? 0;
      input.setRangeText('', caret - gone, caret, 'end');
      fresh = false;
      update();
    } else if (key === 'inv') {
      inverse = !inverse;
      for (const k of root.querySelectorAll<HTMLElement>('[data-alt]')) { const swap = [k.dataset.key!, k.innerHTML] as const; k.dataset.key = k.dataset.alt!; k.innerHTML = k.dataset.altText!; [k.dataset.alt, k.dataset.altText] = swap; }
      root.querySelector('[data-key=inv]')!.setAttribute('aria-pressed', String(inverse));
    } else insert(key === '.' ? sep.decimal : key);
  });
  // Keys keep the caret in the calculation.
  root.querySelector('[data-keys]')!.addEventListener('pointerdown', (e) => { if (document.activeElement === input) e.preventDefault(); });
  input.addEventListener('input', () => {
    fresh = false;
    const at = input.selectionStart, v = input.value.replace(/\*/g, '×').replace(/\//g, '÷');
    if (v !== input.value) { input.value = v; input.setSelectionRange(at, at); }
    update();
  });
  input.addEventListener('beforeinput', (e) => { if (fresh && e.data && /^[\d.,(a-z√π]/i.test(e.data)) input.value = ''; });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); equals(); } else if (e.key === 'Escape') { input.value = ''; update(); } });
  root.querySelector('form[data-form]')!.addEventListener('submit', (e) => e.preventDefault());
  for (const r of root.querySelectorAll<HTMLInputElement>('input[name=angle]')) r.addEventListener('change', () => { angle = r.value as Angle; update(); });
  const more = $('[data-more]');
  more.addEventListener('click', () => { const open = more.getAttribute('aria-expanded') !== 'true'; more.setAttribute('aria-expanded', String(open)); $('[data-keys]').toggleAttribute('data-open', open); });
  const decimals = $<HTMLSelectElement>('[data-decimals]');
  decimals.addEventListener('change', () => { settings.decimals = (decimals.value === 'auto' ? 'auto' : Number(decimals.value)) as Decimals; update(); });
  page.copy(() => number.textContent!.replace(/^≈\s*/, ''));
  update();
}
