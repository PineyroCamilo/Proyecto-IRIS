import { CalcError } from '../core/errors';
import { separators } from '../core/number';
import { emit } from '../events';
import { createFormat } from '../format';
import { breaks, strokes, type Window } from '../graph/analyse';
import { encode, notation, type Saved } from '../graph/model';
import { parseRelation } from '../graph/parse';
import { dark, paint, type Scene } from '../graph/ui/draw';
import type { CasText } from '../i18n/cas';
import type { CasId } from '../ids';
import { mathml } from '../math';
import { ask, CasError, warm } from './client';
import { curve } from './common';
import { casById } from './index';
import { toText } from './json';
import type { Answer, Plot } from './types';

type Control = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(v[k] ?? m));

const root = document.querySelector<HTMLElement>('[data-ca]');
if (root) start(root);

function start(root: HTMLElement): void {
  const $ = <T extends HTMLElement = HTMLElement>(s: string): T => root.querySelector<T>(s)!;
  const tool = casById(root.dataset.ca!), words = JSON.parse(root.dataset.text!) as CasText & { errors: Record<string, string>; copied: string }, base = root.dataset.tag!;
  const tag = navigator.languages.find((x) => x.split('-')[0] === base.split('-')[0] && x.includes('-')) ?? base, sep = separators(tag), f = createFormat(tag);
  const form = $<HTMLFormElement>('form[data-form]'), plate = $('[data-plate]'), answer = $('[data-answer]'), live = $('[data-live]');
  const ops = { '<': '<', '<=': '≤', '>': '>', '>=': '≥', '=': '=' } as const;
  const named = (id: string) => form.elements.namedItem(id) as Control | RadioNodeList | null;
  const mode = () => (named('mode') as RadioNodeList | HTMLSelectElement | null)?.value ?? '';

  // ---------------------------------------------------------------- grids
  const grids = new Map<string, { read: () => string; write: (v: string) => void }>();
  for (const q of tool.fields) if (q.kind === 'matrix' || q.kind === 'vector') {
    const box = $(`[data-field="${q.id}"]`), cells = box.querySelector<HTMLElement>('[data-cells]')!, sizes = [...box.querySelectorAll<HTMLSelectElement>('[data-size]')];
    const read = () => { const n = Number(cells.dataset.columns), all = [...cells.querySelectorAll('input')].map((i) => i.value); return Array.from({ length: all.length / n }, (_, r) => all.slice(r * n, (r + 1) * n).join('|')).join('\n'); };
    const write = (v: string) => {
      const m = v.split('\n').map((r) => r.split('|')), n = m[0]!.length;
      cells.dataset.columns = String(n);
      cells.style.setProperty('--n', String(n));
      cells.replaceChildren(...m.flatMap((r, i) => r.map((t, k) => { const el = document.createElement('input'); Object.assign(el, { type: 'text', value: t, autocomplete: 'off', spellcheck: false, enterKeyHint: 'next' }); el.setAttribute('aria-label', `${words.l[q.label]}: ${q.kind === 'matrix' ? fill(words.ui.cell, { r: i + 1, c: k + 1 }) : fill(words.ui.component, { c: k + 1 })}`); return el; })));
      if (sizes[0]) { sizes[0].value = String(m.length); sizes[1]!.value = String(n); }
    };
    const resize = (rows: number, columns: number) => { const old = read().split('\n').map((r) => r.split('|')); write(Array.from({ length: rows }, (_, i) => Array.from({ length: columns }, (_, k) => old[i]?.[k] ?? '0').join('|')).join('\n')); };
    for (const s of sizes) s.addEventListener('change', () => resize(Number(sizes[0]!.value), Number(sizes[1]!.value)));
    // Arrows move between cells, as on any table.
    cells.addEventListener('keydown', (e) => {
      const all = [...cells.querySelectorAll('input')], el = e.target as HTMLInputElement, i = all.indexOf(el), n = Number(cells.dataset.columns), edge = (s: boolean) => el.selectionStart === el.selectionEnd && el.selectionStart === (s ? 0 : el.value.length);
      const to = e.key === 'ArrowUp' ? i - n : e.key === 'ArrowDown' ? i + n : e.key === 'Enter' ? i + 1 : e.key === 'ArrowLeft' && edge(true) ? i - 1 : e.key === 'ArrowRight' && edge(false) ? i + 1 : NaN;
      if (Number.isNaN(to)) return;
      e.preventDefault();
      all[to]?.focus();
      all[to]?.select();
    });
    grids.set(q.id, { read, write });
  }
  if (tool.id === 'vectors') {
    const size = document.createElement('select'), label = document.createElement('label'), holder = document.createElement('div');
    size.append(...['2', '3'].map((n) => new Option(n, n)));
    size.dataset.size = 'both';
    label.append(words.ui.size, size);
    holder.className = 'ca-sizes';
    holder.append(label);
    $('.ca-fields').prepend(holder);
    size.addEventListener('change', () => { for (const g of grids.values()) { const v = g.read().split('|').slice(0, Number(size.value)); while (v.length < Number(size.value)) v.push('0'); g.write(v.join('|')); } });
  }

  // ---------------------------------------------------------------- fields
  const text = (id: string) => grids.get(id)?.read() ?? (named(id) as Control | null)?.value.trim() ?? '';
  const region = (t: string) => (sep.decimal === ',' ? t : t.replace(/;\s*/g, ', '));
  const set = (id: string, v: string) => { const g = grids.get(id); if (g) { g.write(v); const s = $<HTMLSelectElement>('[data-size=both]') as HTMLSelectElement | null; if (s) s.value = String(v.split('|').length); } else { (named(id) as Control).value = region(v); pretty(id); } };
  /** Out of focus, what was typed is shown the way it's written by hand. */
  const spell = (t: string): string => { const r = parseRelation(t, sep); return mathml(r.terms.map((e, i) => `${notation(e, (n) => f.n(n))}${r.ops[i] ? ` ${ops[r.ops[i]!]} ` : ''}`).join('')); };
  function pretty(id: string): void {
    const el = named(id), box = el instanceof HTMLInputElement ? el.closest<HTMLElement>('.ca-write') : null;
    if (!box) return;
    let shown = '';
    if (document.activeElement !== el) try { shown = spell((el as HTMLInputElement).value); } catch { /* left as typed */ }
    box.querySelector('[data-math]')!.innerHTML = shown;
    box.dataset.show = shown ? 'math' : 'text';
  }
  const defaults = () => tool.fields.forEach((q) => set(q.id, q.value ?? ''));

  // ---------------------------------------------------------------- the answer
  let plot: Plot | null = null;
  const canvas = $<HTMLCanvasElement>('[data-curve]');
  function draw(): void {
    canvas.hidden = !plot;
    if (!plot) return;
    const width = canvas.clientWidth, height = canvas.clientHeight, scale = Math.min(devicePixelRatio || 1, 2.5);
    if (!width) return;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const y = plot.y ?? [-10, 10], w: Window = { x: { from: plot.x[0], to: plot.x[1] }, y: { from: y[0], to: y[1] }, width, height }, areas: [number, number][][] = [];
    const lines = plot.curves.map(({ e, color }) => { const k = curve(e), cuts = breaks(k, w.x); return { color, active: color === 0, strokes: strokes(k, w, cuts), breaks: cuts }; });
    if (plot.area) {
      const { f: g } = curve(plot.curves[0]!.e), a = Math.max(Math.min(plot.area.from, plot.area.to), w.x.from), b = Math.min(Math.max(plot.area.from, plot.area.to), w.x.to), tall = (w.y.to - w.y.from) * 2;
      let run: [number, number][] = [];
      for (let i = 0; i <= 400; i++) { const x = a + ((b - a) * i) / 400, v = g(x); if (Number.isFinite(v)) run.push([x, Math.max(-tall, Math.min(tall, v))]); else { areas.push(run); run = []; } }
      areas.push(run);
    }
    const c = canvas.getContext('2d')!, scene: Scene = { window: w, lines, marks: (plot.marks ?? []).map((m, _, all) => ({ x: m.x, y: m.y, color: m.color ?? 4, ...(m.label && all.length <= 3 ? { label: m.label } : {}) })), pi: false, number: (n) => f.n(n, 6), font: getComputedStyle(root).fontFamily, areas };
    c.setTransform(scale, 0, 0, scale, 0, 0);
    paint(c, scene, getComputedStyle(plate).getPropertyValue('--plate').trim() === '#3d252d' ? dark : { ...dark, paper: getComputedStyle(plate).getPropertyValue('--plate').trim() });
  }
  new ResizeObserver(draw).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['data-ca-theme'] });
  void document.fonts?.ready.then(() => { fit(); settle(); draw(); });

  /** As large as the page allows; beyond that, it scrolls. */
  function fit(): void {
    const room = answer.clientWidth, widest = () => Math.max(0, ...[...answer.querySelectorAll('math')].map((m) => m.getBoundingClientRect().width));
    answer.style.removeProperty('font-size');
    if (!room || !answer.childElementCount) return;
    const most = parseFloat(getComputedStyle(answer).fontSize), wide = widest(), least = 19;
    answer.style.fontSize = `${Math.max(least, Math.min(most, (most * room * 0.98) / (wide || 1)))}px`;
  }
  /** Long lines shrink a little before they scroll, and what scrolls can be reached with the keyboard. */
  function settle(): void {
    for (const box of root.querySelectorAll<HTMLElement>('[data-rows] .ca-scroll, [data-steps] .ca-scroll, [data-remarks] .ca-scroll')) {
      box.removeAttribute('tabindex');
      for (const m of box.querySelectorAll<HTMLElement>('math')) {
        m.style.removeProperty('font-size');
        const size = parseFloat(getComputedStyle(m).fontSize), wide = m.getBoundingClientRect().width, room = box.clientWidth;
        if (room && wide > room) m.style.fontSize = `${Math.max(15, (size * room * 0.98) / wide)}px`;
      }
      if (box.scrollWidth > box.clientWidth + 1) box.tabIndex = 0;
    }
  }
  new ResizeObserver(() => { fit(); settle(); }).observe(plate);

  const item = (math: string | undefined, says: string | undefined) => { const li = document.createElement('li'); if (says) { const p = document.createElement('p'); p.textContent = says; li.append(p); } if (math) { const d = document.createElement('div'); d.className = 'ca-scroll'; d.dir = 'ltr'; d.innerHTML = mathml(math); li.append(d); } return li; };
  let plainAnswer = '';
  function show(a: Answer): void {
    const { l } = words;
    $('[data-label]').textContent = l[a.label];
    answer.innerHTML = (a.main ?? []).map(mathml).join('');
    answer.hidden = !a.main?.length;
    $('[data-words]').textContent = a.words ? l[a.words] : '';
    $('[data-kind-line]').hidden = !a.check && a.kind !== 'open' && !a.main?.length;
    $('[data-kind]').textContent = words.ui[a.kind];
    plate.dataset.sure = a.kind;
    $('[data-check]').textContent = a.check ? fill(l[a.check.key], { n: f.integer(a.check.n ?? 0) }) : words.ui[`${a.kind}Help`];
    const dec = $('[data-decimal]');
    dec.hidden = !a.decimal;
    dec.querySelector('bdi')!.textContent = a.decimal ?? '';
    $('[data-remarks]').replaceChildren(...(a.notes ?? []).map((n) => item(n.math, l[n.key])), ...(a.kind === 'open' && a.check ? [item(undefined, words.ui.openHelp)] : []));
    const figure = $('[data-figure]');
    figure.innerHTML = a.figure ?? '';
    figure.hidden = !a.figure;
    $('[data-rows]').replaceChildren(...(a.rows ?? []).map((r) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = l[r.label]; if (r.math) { dd.className = 'ca-scroll'; dd.dir = 'ltr'; dd.innerHTML = r.math.split(' "\u2003" ').map(mathml).join(''); } else dd.textContent = r.text ?? ''; d.append(dt, dd); return d; }));
    const list = a.steps ?? [];
    $('[data-working]').hidden = !list.length;
    $('[data-steps]').replaceChildren(...list.map((s) => item(s.math, s.key && words.steps[s.key])));
    plot = a.plot ?? null;
    const link = $<HTMLAnchorElement>('[data-graph]');
    link.hidden = !plot?.curves.length;
    if (plot?.curves.length) { const y = plot.y ?? [-10, 10], s: Saved = { lines: plot.curves.map(({ e }) => ({ t: `y=${toText(e)}` })), x: plot.x, y: [y[0], y[1]] }; link.hash = encode(s); }
    plate.toggleAttribute('data-bare', !plot && !a.figure);
    plate.dataset.state = 'ready';
    fit();
    settle();
    draw();
    plainAnswer = [...answer.querySelectorAll('math')].map((m) => m.getAttribute('aria-label') ?? m.textContent ?? '').join('\n') || $('[data-words]').textContent!;
    live.textContent = `${l[a.label]}: ${$('[data-words]').textContent || a.decimal || plainAnswer}. ${words.ui[a.kind]}`;
  }
  function fail(e: unknown, quiet: boolean): void {
    for (const p of form.querySelectorAll('.ca-error')) p.textContent = '';
    for (const i of form.querySelectorAll('[aria-invalid]')) i.removeAttribute('aria-invalid');
    if (!e) return;
    plate.dataset.state = 'waiting';
    $('[data-working]').hidden = true;
    $('[data-waiting]').textContent = $('[data-waiting]').dataset.idle!;
    if (quiet) return;
    const says = e instanceof CalcError ? `${words.errors[e.problem] ?? words.ui.failed}${e.detail ? ` ${e.detail}` : ''}` : e instanceof CasError && e.reason === 'slow' ? words.ui.slow : words.ui.failed;
    const slot = e instanceof CalcError && e.field ? form.querySelector(`[data-error="${e.field}"]`) : null;
    (slot ?? $('[data-general]')).textContent = says;
    const el = slot && named((e as CalcError).field!);
    if (el instanceof HTMLElement) el.setAttribute('aria-invalid', 'true');
    live.textContent = says;
  }

  // ---------------------------------------------------------------- asking
  let turn = 0, timer = 0, slowly = 0, counted = false, touched = false;
  function showMode(): void { const m = mode(); for (const el of root.querySelectorAll<HTMLElement>('[data-modes]')) el.hidden = !el.dataset.modes!.split(' ').includes(m); }
  async function solve(asked: boolean): Promise<void> {
    const mine = ++turn;
    clearTimeout(timer);
    clearTimeout(slowly);
    showMode();
    slowly = window.setTimeout(() => { if (mine === turn) { $('[data-waiting]').textContent = touched ? words.ui.working : words.ui.loading; plate.dataset.state = plate.dataset.state === 'ready' ? 'stale' : 'waiting'; } }, 350);
    try {
      const a = await tool.compute({ mode: mode(), sep, f, ask, text, l: (k) => words.l[k] });
      if (mine !== turn) return;
      fail(null, true);
      show(a);
      if (asked && !counted) { counted = true; emit({ name: 'calc_complete', tool: tool.id as CasId }); }
    } catch (e) {
      // Halfway through typing, an unfinished expression isn't a mistake.
      if (mine === turn) fail(e, !asked && e instanceof CalcError && ['syntax', 'required'].includes(e.problem));
    } finally { if (mine === turn) clearTimeout(slowly); }
  }
  const soon = () => { touched = true; clearTimeout(timer); timer = window.setTimeout(() => void solve(false), 420); };
  let last: HTMLInputElement | HTMLTextAreaElement | null = null;
  form.addEventListener('submit', (e) => { e.preventDefault(); void solve(true); });
  form.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.target as HTMLElement).matches('input[data-type]')) { e.preventDefault(); void solve(true); } });
  form.addEventListener('input', soon);
  form.addEventListener('change', () => { touched = true; void solve(true); });
  form.addEventListener('focusin', (e) => { const el = e.target as HTMLElement; if (el.matches('[data-type]')) { last = el as HTMLInputElement; pretty(last.name); } });
  form.addEventListener('focusout', (e) => { const el = e.target as HTMLInputElement; if (el.matches('[data-type]')) setTimeout(() => pretty(el.name)); });
  form.querySelector('.ca-symbols')?.addEventListener('pointerdown', (e) => e.preventDefault()); // keeps the caret
  form.addEventListener('click', (e) => {
    const key = (e.target as Element).closest<HTMLElement>('[data-write]')?.dataset.write;
    if (!key) return;
    const el = last ?? form.querySelector<HTMLInputElement>('[data-type]')!, at = key.indexOf('|'), a = document.activeElement === el ? el.selectionStart! : el.value.length, b = document.activeElement === el ? el.selectionEnd! : a, inside = el.value.slice(a, b);
    el.focus();
    el.setRangeText(key.replace('|', inside), a, b, 'end');
    if (at >= 0 && !inside) el.setSelectionRange(a + at, a + at);
    soon();
  });

  // Examples are written as the mathematics they stand for.
  const list = $('[data-examples]');
  for (const x of tool.examples) {
    const li = document.createElement('li'), b = document.createElement('button'), main = tool.fields[0]!, v = x[main.id]!;
    b.type = 'button';
    b.dir = 'ltr';
    const cells = (t: string) => { const m = t.split('\n').map((r) => r.split('|')); return mathml(`mat{ ${m[0]!.length} }{ ${m.flat().map((q) => { const [n, d] = q.split('/'); return `{ ${d ? `frac{ «${n}» }{ «${d}» }` : q.startsWith('-') ? `- «${q.slice(1)}»` : `«${q}»`} }`; }).join(' ')} }`); };
    b.innerHTML = main.kind === 'matrix' ? cells(v) : main.kind === 'vector' ? Object.values(x).map(cells).join('') : v.split('\n').map((t) => spell(region(t))).join('');
    // Read aloud as typed, since not every reader speaks MathML inside a button.
    const spoken = document.createElement('span'), drawn = document.createElement('span');
    spoken.className = 'sr';
    spoken.textContent = Object.values(x).filter(Boolean).map(region).join(main.kind === 'expression' ? '; ' : ' · ').replace(/\|/g, ' ').replace(/\n/g, '; ');
    drawn.setAttribute('aria-hidden', 'true');
    drawn.append(...b.childNodes);
    b.append(spoken, drawn);
    b.addEventListener('click', () => {
      for (const q of tool.fields) set(q.id, x[q.id] ?? (q.optional ? '' : q.modes || q.kind === 'matrix' ? text(q.id) : q.value ?? ''));
      touched = true;
      void solve(true);
      if (matchMedia('(max-width: 899px)').matches) plate.querySelector('.ca-result')!.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
    li.append(b);
    list.append(li);
  }

  const copy = $<HTMLButtonElement>('[data-copy]'), rest = copy.textContent!;
  if (!navigator.clipboard) copy.hidden = true;
  copy.addEventListener('click', () => void navigator.clipboard.writeText(plainAnswer).then(() => { copy.textContent = words.copied; copy.setAttribute('data-done', ''); emit({ name: 'result_copy', tool: tool.id as CasId }); setTimeout(() => { copy.textContent = rest; copy.removeAttribute('data-done'); }, 1600); }, () => { copy.hidden = true; }));

  warm();
  defaults();
  void solve(false);
  root.setAttribute('data-booted', '');
  emit({ name: 'app_open', tool: tool.id as CasId });
}
