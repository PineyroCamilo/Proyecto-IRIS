import { CalcError } from '../core/errors';
import { fromSerial, iso, parseDay, serial } from '../core/time';
import { separators } from '../core/number';
import { run, type Settings } from '../engine';
import { emit } from '../events';
import { createFormat, type Decimals } from '../format';
import type { en } from '../i18n/en';
import type { ToolId } from '../ids';
import { mathml } from '../math';
import { toolById } from '../tools';
import type { Result, Row, Values } from '../tools/types';
import { startCalculator } from './calculator';

type Words = { [K in keyof (typeof en)['ui']]: string };
export interface Page { root: HTMLElement; tool: ToolId; tag: string; settings: Settings; ui: Words; errors: Record<string, string>; calc: Record<string, string>; say: (s: string) => void; copy: (read: () => string) => void }

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);

// ---------------------------------------------------------------- tools
function startTool(page: Page): void {
  const { root, settings, ui, errors } = page;
  const $ = <T extends HTMLElement = HTMLElement>(s: string): T => root.querySelector<T>(s)!;
  const form = $<HTMLFormElement>('form[data-form]');
  const tool = toolById(page.tool);
  const plain = createFormat(page.tag).plain;
  const touched = new Set<string>();
  let complete = false;

  const controls = () => [...form.elements].filter((e): e is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement => 'value' in e && !!(e as HTMLInputElement).name && (e as HTMLInputElement).name !== 'mode');
  const mode = () => { const m = form.elements.namedItem('mode'); return m ? (m as RadioNodeList | HTMLSelectElement).value : ''; };

  const setDefaults = () => {
    for (const el of controls()) {
      const raw = el.dataset.default;
      if (el.type === 'checkbox') (el as HTMLInputElement).checked = raw === 'true';
      else if (el.type === 'date') {
        const now = new Date(), today = serial(parseDay(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`));
        el.value = iso(fromSerial(today + Number(raw?.split('+')[1] ?? 0)));
      } else if (el.dataset.number !== undefined) el.value = raw ? plain(Number(raw)) : '';
      else if (raw !== undefined) el.value = raw;
    }
  };

  // --- shifts: a list that grows
  const shifts = root.querySelector<HTMLElement>('[data-shifts]');
  let nextShift = 0;
  const renumber = () => shifts!.querySelectorAll<HTMLElement>('[data-shift]').forEach((li, i, all) => {
    li.querySelector('legend')!.textContent = fill(ui.shift, { n: String(i + 1) });
    const x = li.querySelector<HTMLElement>('[data-remove]')!;
    x.setAttribute('aria-label', fill(ui.removeShift, { n: String(i + 1) }));
    x.hidden = all.length === 1;
  });
  const addShift = (start = '', end = '', pause = '') => {
    const li = ($<HTMLTemplateElement>('template[data-shift-row]').content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement;
    const i = String(nextShift++);
    li.dataset.shift = i;
    for (const [k, v] of [['start', start], ['end', end], ['pause', pause]] as const) {
      const input = li.querySelector<HTMLInputElement>(`[data-part=${k}]`)!;
      input.name = k + i; input.value = v; input.setAttribute('aria-describedby', `err-${k}${i}`);
      li.querySelector(`[data-error=${k}]`)!.id = `err-${k}${i}`;
    }
    li.querySelector('[data-remove]')!.addEventListener('click', () => { const next = (li.nextElementSibling ?? li.previousElementSibling) as HTMLElement; li.remove(); renumber(); next.querySelector('input')!.focus(); update(); });
    shifts!.append(li);
    renumber();
    return li;
  };
  const resetShifts = () => { shifts!.replaceChildren(); addShift('09:00', '17:30', '30'); addShift('09:00', '13:00'); };

  const values = (): Values => {
    const v: Values = {};
    for (const el of controls()) v[el.name] = el.type === 'checkbox' ? (el as HTMLInputElement).checked : el.value;
    if (shifts) v.shifts = JSON.stringify([...shifts.querySelectorAll<HTMLElement>('[data-shift]')].map((li) => { const i = li.dataset.shift!; return { i: Number(i), start: v[`start${i}`], end: v[`end${i}`] }; }));
    return v;
  };

  // --- drawing the answer
  const bdi = (r: { text: string; words?: boolean }) => { const b = document.createElement('bdi'); if (!r.words) b.dir = 'ltr'; b.textContent = r.text; return b; };
  const figure = (el: HTMLElement, r: Row) => {
    const b = bdi(r);
    if (r.unit) { const u = document.createElement('small'); u.textContent = ` ${r.unit}`; b.append(u); }
    if (r.approx) { const a = document.createElement('i'); a.textContent = '≈ '; b.prepend(a); }
    el.replaceChildren(b);
  };
  const plate = $('[data-plate]'), number = $('[data-answer]'), label = $('[data-label]'), rows = $('[data-rows]'), drawing = $('[data-figure]'), note = $('[data-note]'), working = $('[data-working]'), steps = $('[data-steps]');
  const table = (t: NonNullable<Result['table']>): HTMLElement => {
    const el = document.createElement('table'), head = el.createTHead().insertRow(), body = el.createTBody();
    for (const h of t.head) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = h; head.append(th); }
    for (const r of t.rows) { const tr = body.insertRow(); for (const c of r) tr.insertCell().append(bdi({ text: c, words: c === r[0] })); }
    return el;
  };
  function paint(r: Result): void {
    label.textContent = settings.l[r.main.label]!;
    figure(number, r.main);
    number.style.setProperty('--len', String(Math.max(5, r.main.text.length + (r.main.approx ? 1.2 : 0) + (r.main.unit?.length ?? 0) * 0.5)));
    number.toggleAttribute('data-words', !!r.main.words);
    rows.replaceChildren(...(r.rows ?? []).map((x) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = settings.l[x.label]!; figure(dd, x); d.append(dt, dd); return d; }));
    drawing.innerHTML = r.figure ?? ''; // built by tools/figures.ts, which escapes every caption
    drawing.hidden = !r.figure;
    note.textContent = r.note ? settings.l[r.note]! : '';
    note.hidden = !r.note;
    working.hidden = !r.steps?.length;
    steps.replaceChildren(...(r.steps ?? []).map((s) => { const li = document.createElement('li'); li.dir = 'ltr'; li.innerHTML = mathml(s); return li; }));
    const units = root.querySelector<HTMLElement>('[data-units]'), schedule = root.querySelector<HTMLElement>('[data-table]');
    if (units) units.replaceChildren(...(r.table ? [table(r.table)] : []));
    if (schedule) { schedule.hidden = !r.table; if (r.table) schedule.querySelector('[data-scroll]')!.replaceChildren(table(r.table)); }
  }
  function showError(e: CalcError | null): void {
    for (const p of form.querySelectorAll<HTMLElement>('.ca-error')) p.textContent = '';
    for (const el of controls()) el.removeAttribute('aria-invalid');
    if (!e) return;
    // An untouched empty field is a question, not a mistake.
    if (e.problem === 'required' && e.field && !touched.has(e.field)) return;
    const slot = e.field ? document.getElementById(`err-${e.field}`) : null;
    (slot ?? $('[data-general]')).textContent = (errors[e.problem] ?? '') + (e.detail ? ` ${e.detail}` : '');
    if (slot) (form.elements.namedItem(e.field!) as HTMLElement | null)?.setAttribute('aria-invalid', 'true');
  }

  function showMode(): void {
    const m = mode();
    for (const el of root.querySelectorAll<HTMLElement>('[data-modes]')) {
      const on = el.dataset.modes!.split(' ').includes(m);
      el.hidden = !on;
      for (const c of el.querySelectorAll<HTMLInputElement>('input, select, textarea')) c.disabled = !on;
    }
    const unit = (form.elements.namedItem('unit') as HTMLSelectElement | null)?.value;
    if (unit) for (const s of root.querySelectorAll('[data-length]')) s.textContent = unit;
  }
  function update(): void {
    showMode();
    try {
      const r = run(tool, mode(), values(), settings);
      paint(r);
      showError(null);
      plate.dataset.state = 'ready';
      page.say(`${settings.l[r.main.label]}: ${r.main.approx ? '≈ ' : ''}${r.main.text} ${r.main.unit ?? ''}`.trim());
      if (!complete && touched.size) { complete = true; emit({ name: 'calc_complete', tool: page.tool }); }
    } catch (e) {
      const known = e instanceof CalcError ? e : new CalcError('big');
      showError(known);
      plate.dataset.state = 'waiting';
      working.hidden = true;
      root.querySelector<HTMLElement>('[data-table]')?.setAttribute('hidden', '');
      page.say('');
    }
  }

  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => { touched.add((e.target as HTMLInputElement).name); update(); });
  form.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.sign) { const el = form.elements.namedItem(b.dataset.sign) as HTMLInputElement, v = el.value.trim(); el.value = /^[-−]/.test(v) ? v.slice(1) : `-${v}`; touched.add(el.name); update(); }
    if (b.hasAttribute('data-swap')) { const a = form.elements.namedItem('from') as HTMLSelectElement, z = form.elements.namedItem('to') as HTMLSelectElement; [a.value, z.value] = [z.value, a.value]; b.toggleAttribute('data-turned'); touched.add('from'); update(); }
    if (b.hasAttribute('data-add-shift')) { addShift().querySelector('input')!.focus(); update(); }
    if (b.hasAttribute('data-example')) { for (const [k, v] of Object.entries(tool.example!)) { const el = form.elements.namedItem(k) as HTMLInputElement | null; if (el) el.value = v ? plain(v) : ''; } for (const k of Object.keys(tool.example!)) touched.add(k); update(); }
    if (b.hasAttribute('data-reset')) { setDefaults(); if (shifts) resetShifts(); touched.clear(); update(); }
  });
  const decimals = root.querySelector<HTMLSelectElement>('[data-decimals]');
  decimals?.addEventListener('change', () => { settings.decimals = (decimals.value === 'auto' ? 'auto' : Number(decimals.value)) as Decimals; update(); });
  page.copy(() => number.textContent!.replace(/^≈\s*/, '').replace(/ /g, ' '));
  setDefaults();
  if (shifts) resetShifts();
  update();
}

// ---------------------------------------------------------------- start
const root = document.querySelector<HTMLElement>('[data-ca]');
if (root) {
  const id = root.dataset.ca as ToolId | 'index';
  if (id !== 'index') {
    const words = JSON.parse(root.dataset.text!) as { ui: Words; l: Record<string, string>; u: Record<string, string>; errors: Record<string, string>; calc: Record<string, string> };
    const tag = root.dataset.tag!;
    // Someone reading Spanish in Mexico writes 1,234.5; in Uruguay, 1.234,5.
    const region = navigator.languages.find((x) => x.split('-')[0] === tag.split('-')[0] && x.includes('-')) ?? tag;
    const settings: Settings = { tag: region, sep: separators(region), decimals: 'auto', l: words.l, u: words.u };
    const live = root.querySelector<HTMLElement>('[data-live]')!;
    let talk = 0, done = 0;
    const page: Page = {
      root, tool: id, tag: region, settings, ui: words.ui, errors: words.errors, calc: words.calc,
      say(s) { clearTimeout(talk); talk = window.setTimeout(() => { live.textContent = s; }, 700); },
      copy(read) {
        const b = root.querySelector<HTMLButtonElement>('[data-copy]')!, rest = b.textContent!;
        if (!navigator.clipboard) { b.hidden = true; return; }
        b.addEventListener('click', () => { void navigator.clipboard.writeText(read()).then(() => { b.textContent = words.ui.copied; b.setAttribute('data-done', ''); emit({ name: 'result_copy', tool: id }); clearTimeout(done); done = window.setTimeout(() => { b.textContent = rest; b.removeAttribute('data-done'); }, 1600); }, () => { b.hidden = true; }); });
      },
    };
    const hint = root.querySelector<HTMLElement>('[data-numbers]');
    if (hint) hint.textContent = fill(words.ui.numbers, { n: `⁦${new Intl.NumberFormat(region, { numberingSystem: 'latn', useGrouping: 'always' } as unknown as Intl.NumberFormatOptions).format(1234.5)}⁩` });
    if (id === 'calculator') startCalculator(page); else startTool(page);
  }
  root.setAttribute('data-booted', '');
  emit({ name: 'app_open', tool: id });
}
