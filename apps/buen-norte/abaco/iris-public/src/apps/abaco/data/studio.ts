import { CalcError } from '../core/errors';
import { parseNumber, separators } from '../core/number';
import { emit } from '../events';
import { createFormat } from '../format';
import { encode } from '../graph/model';
import type { DataText } from '../i18n/data';
import { mathml } from '../math';
import { bars, boxes, histogram, onDark, onLight, scatter, type Frame, type Ink } from './charts';
import { box, classes, correlation, fit, summary, tally, type Fit, type Method, type Model } from './stats';
import { column, most, pairs, parseCsv, toCsv, toTable, type Column, type Table } from './table';

const root = document.querySelector<HTMLElement>('[data-ca=data]');
if (root) start(root);
type View = 'one' | 'two' | 'all';

function start(root: HTMLElement): void {
  const $ = <T extends HTMLElement = HTMLElement>(s: string, from: ParentNode = root): T => from.querySelector<T>(s)!;
  const t = JSON.parse(root.dataset.text!) as DataText, base = root.dataset.tag!;
  const tag = navigator.languages.find((x) => x.split('-')[0] === base.split('-')[0] && x.includes('-')) ?? base, sep = separators(tag), f = createFormat(tag);
  const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(v[k] ?? m)), n = (x: number, d = 7) => f.n(Number(x.toPrecision(12)), d), axisN = (x: number) => f.n(x, 6);
  const live = $('[data-live]'), note = $('[data-note]'), scroller = $('[data-scroller]'), head = $<HTMLTableRowElement>('[data-head]'), body = $<HTMLTableSectionElement>('[data-body]'), chart = $('[data-chart]'), rows = $('[data-rows]');
  let talk = 0;
  const say = (s: string) => { clearTimeout(talk); talk = window.setTimeout(() => { live.textContent = s; }, 500); };

  let table: Table = blank(), past: string[] = [], view: View = 'one', counted = false;
  const pick = { of: 0, x: 0, y: 1 };
  function blank(): Table { return { names: [1, 2].map((i) => fill(t.column, { n: i })), rows: Array.from({ length: 8 }, () => ['', '']) }; }
  const remember = () => { if (table.rows.length <= 5000) { past.push(JSON.stringify(table)); if (past.length > 30) past.shift(); } else past = []; $<HTMLButtonElement>('[data-act=undo]').disabled = !past.length; };

  // ---------------------------------------------------------------- the table: only the rows in view exist
  const tall = 44;
  let from = -1;
  function heads(): void {
    const corner = document.createElement('td');
    corner.className = 'ca-corner';
    head.replaceChildren(corner, ...table.names.map((name, i) => {
      const th = document.createElement('th'), input = document.createElement('input'), x = document.createElement('button'), wrap = document.createElement('div');
      th.scope = 'col';
      Object.assign(input, { value: name, type: 'text', autocomplete: 'off', spellcheck: false }); input.setAttribute('aria-label', fill(t.nameOf, { n: i + 1 }));
      input.addEventListener('input', () => { table.names[i] = input.value; });
      input.addEventListener('change', () => { table.names[i] = input.value.trim() || fill(t.column, { n: i + 1 }); input.value = table.names[i]!; menus(); study(); });
      x.type = 'button'; x.setAttribute('aria-label', fill(t.drop, { column: name })); x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>'; x.hidden = table.names.length < 2;
      x.addEventListener('click', () => { remember(); table.names.splice(i, 1); table.rows.forEach((r) => r.splice(i, 1)); for (const k of ['of', 'x', 'y'] as const) if (pick[k] >= i && pick[k] > 0) pick[k]--; all(); $('[data-act=undo]').focus(); });
      wrap.append(input, x); th.append(wrap);
      return th;
    }));
  }
  function window_(force = false): void {
    const shown = Math.ceil((scroller.clientHeight || 400) / tall) + 8, at = Math.max(0, Math.min(table.rows.length - 1, Math.floor(scroller.scrollTop / tall) - 4)), a = at - (at % 4);
    if (a === from && !force) return;
    from = a;
    const now = document.activeElement as HTMLElement | null, held = now && body.contains(now) ? now.dataset.at : undefined, caret = now instanceof HTMLInputElement ? now.selectionStart : null;
    const end = Math.min(table.rows.length, a + shown), space = (h: number) => { const tr = document.createElement('tr'), td = document.createElement('td'); tr.setAttribute('aria-hidden', 'true'); td.style.height = `${h}px`; td.colSpan = table.names.length + 1; tr.className = 'ca-space'; tr.append(td); return tr; };
    body.replaceChildren(...(a ? [space(a * tall)] : []), ...table.rows.slice(a, end).map((r, k) => {
      const i = a + k, tr = document.createElement('tr'), th = document.createElement('th');
      tr.setAttribute('aria-rowindex', String(i + 2)); th.scope = 'row'; th.textContent = f.integer(i + 1);
      tr.append(th, ...table.names.map((name, j) => { const td = document.createElement('td'), c = document.createElement('input'); Object.assign(c, { type: 'text', value: r[j] ?? '', autocomplete: 'off', spellcheck: false, enterKeyHint: 'next' }); c.dataset.at = `${i}:${j}`; c.setAttribute('aria-label', fill(t.cell, { column: name, n: i + 1 })); td.append(c); return td; }));
      return tr;
    }), ...(end < table.rows.length ? [space((table.rows.length - end) * tall)] : []));
    $('[data-grid]').setAttribute('aria-rowcount', String(table.rows.length + 1));
    if (held) { const c = body.querySelector<HTMLInputElement>(`[data-at="${held}"]`); if (c) { c.focus({ preventScroll: true }); if (caret !== null) c.setSelectionRange(caret, caret); } else scroller.focus({ preventScroll: true }); }
  }
  function go(i: number, j: number): void {
    i = Math.max(0, Math.min(table.rows.length - 1, i)); j = Math.max(0, Math.min(table.names.length - 1, j));
    const y = i * tall, top = scroller.scrollTop, room = scroller.clientHeight - head.offsetHeight;
    if (y < top) scroller.scrollTop = y; else if (y + tall > top + room) scroller.scrollTop = y + tall - room;
    window_(true);
    const c = body.querySelector<HTMLInputElement>(`[data-at="${i}:${j}"]`);
    c?.focus({ preventScroll: true }); c?.select();
  }
  const where = (el: Element): [number, number] => (el as HTMLElement).dataset.at!.split(':').map(Number) as [number, number];
  const roomy = () => { let grew = false; while (table.rows.length < 8 || table.rows.at(-1)!.some((c) => c.trim())) { table.rows.push(table.names.map(() => '')); grew = true; } return grew; };
  let edited = false;
  body.addEventListener('focusin', () => { edited = false; });
  body.addEventListener('input', (e) => { const [i, j] = where(e.target as Element); if (!edited) { edited = true; remember(); } table.rows[i]![j] = (e.target as HTMLInputElement).value; if (roomy()) window_(true); later(); });
  body.addEventListener('keydown', (e) => {
    const el = e.target as HTMLInputElement, [i, j] = where(el), edge = (s: 0 | 1) => el.selectionStart === el.selectionEnd && el.selectionStart === (s ? el.value.length : 0);
    const to = e.key === 'Enter' ? [i + (e.shiftKey ? -1 : 1), j] : e.key === 'ArrowDown' ? [i + 1, j] : e.key === 'ArrowUp' ? [i - 1, j] : e.key === 'ArrowLeft' && edge(0) ? [i, j - 1] : e.key === 'ArrowRight' && edge(1) ? [i, j + 1] : null;
    if (to) { e.preventDefault(); go(to[0]!, to[1]!); }
  });
  body.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text/plain') ?? '';
    if (!/[\t\n]/.test(text.trim())) return; // one figure: the usual paste
    e.preventDefault();
    const got = parseCsv(text, text.includes('\t') ? '\t' : undefined), [i, j] = where(e.target as Element);
    // Pasting at the corner of an empty table brings the names along too.
    if (i === 0 && j === 0 && table.rows.every((r) => r.every((c) => !c.trim()))) { take(got, false); return; }
    remember();
    while (table.names.length < Math.min(most.columns, j + Math.max(...got.map((r) => r.length)))) widen();
    got.slice(0, most.rows - i).forEach((r, k) => { (table.rows[i + k] ??= table.names.map(() => '')); r.forEach((c, m) => { if (j + m < table.names.length) table.rows[i + k]![j + m] = c; }); });
    all(); go(i, j);
  });
  scroller.addEventListener('scroll', () => window_());
  const widen = () => { table.names.push(fill(t.column, { n: table.names.length + 1 })); table.rows.forEach((r) => r.push('')); };
  function all(): void { roomy(); heads(); window_(true); menus(); study(); }

  function take(got: string[][], file: boolean): void {
    const next = toTable(got, sep, (i) => fill(t.column, { n: i + 1 }), f.plain);
    if (!next.names.length || !next.rows.length) { note.textContent = t.badFile; return; }
    remember();
    const cols = Math.max(...got.map((r) => r.length)), lost = cols > most.columns || got.length - 1 > most.rows;
    table = next;
    if (table.names.length < 2) widen();
    note.textContent = file || lost ? `${lost ? fill(t.cut, { rows: f.integer(most.rows), columns: most.columns }) : fill(t.loaded, { rows: f.integer(next.rows.length), columns: cols })}` : '';
    const num = table.names.map((_, i) => column(table, i, sep)).flatMap((c, i) => (c.numeric ? [i] : []));
    pick.of = num[0] ?? 0; pick.x = num[0] ?? 0; pick.y = num[1] ?? num[0] ?? 0;
    scroller.scrollTop = 0; all();
  }
  async function read(file: File | undefined): Promise<void> {
    if (!file) return;
    note.textContent = '';
    if (file.size > most.bytes) { note.textContent = fill(t.bigFile, { n: most.bytes / 1e6 }); return; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    let text: string;
    try { text = new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8', { fatal: true }).decode(bytes); } catch { text = new TextDecoder('windows-1252').decode(bytes); }
    if (/\0/.test(text.slice(0, 4000)) || text.startsWith('PK')) { note.textContent = t.badFile; return; }
    take(parseCsv(text), true);
  }

  // ---------------------------------------------------------------- reading the columns
  let cols: Column[] = [];
  const select = (k: string) => $<HTMLSelectElement>(`[data-pick=${k}]`);
  function menus(): void {
    for (const k of ['of', 'x', 'y'] as const) { pick[k] = Math.max(0, Math.min(table.names.length - 1, pick[k])); select(k).replaceChildren(...table.names.map((name, i) => new Option(name, String(i), false, i === pick[k]))); }
  }
  const frame = (title: string, ink: Ink, w = Math.max(260, chart.parentElement!.clientWidth)): Frame => ({ w, n: axisN, ink, font: 'inherit', title });
  let paint: ((ink: Ink, w?: number) => string) | null = null;
  const draw = () => { const ink = { ...onDark, paper: getComputedStyle($('[data-plate]')).backgroundColor }; chart.innerHTML = paint?.(ink) ?? ''; chart.hidden = !paint; $('[data-act=image]').hidden = !paint; };
  const put = (list: [string, string, boolean?][]) => rows.replaceChildren(...list.map(([k, v, math]) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = k; if (math) { dd.dir = 'ltr'; dd.className = 'ca-scroll'; dd.innerHTML = mathml(v); } else { const b = document.createElement('bdi'); b.textContent = v; dd.append(b); } d.append(dt, dd); return d; }));
  const approx = (x: number) => `${f.cut(x) || Math.abs(Number(x.toPrecision(7)) - x) > 1e-12 * Math.abs(x) ? '≈ ' : ''}${n(x)}`;
  let late = 0;
  const later = () => { clearTimeout(late); late = window.setTimeout(study, 260); };
  function study(): void {
    clearTimeout(late);
    cols = table.names.map((_, i) => column(table, i, sep));
    for (const el of root.querySelectorAll<HTMLElement>('[data-for]')) el.hidden = !el.dataset.for!.split(' ').includes(view);
    const about = $('[data-about]'), freq = $('[data-frequencies]'), link = $<HTMLAnchorElement>('[data-graph]');
    paint = null; link.hidden = true; freq.hidden = true; about.textContent = ''; $('[data-extra]').textContent = ''; put([]);
    const any = cols.some((c) => c.texts.length);
    $<HTMLButtonElement>('[data-act=save]').disabled = !any;
    $('[data-controls]').hidden = !any;
    if (!any) about.textContent = t.empty; else if (view === 'one') one(about, freq); else if (view === 'two') two(about, link); else compare(about);
    draw();
    if (any && !counted && past.length) { counted = true; emit({ name: 'calc_complete', tool: 'data' }); }
  }
  const method = () => $<HTMLSelectElement>('[data-method]').value as Method;
  function one(about: HTMLElement, freq: HTMLElement): void {
    const c = cols[pick.of]!, kind = $<HTMLSelectElement>('[data-kind]'), extra: string[] = [];
    for (const el of root.querySelectorAll<HTMLElement>('[data-numeric]')) el.hidden = !c.numeric || (el.dataset.numeric === 'groups' && kind.value !== 'histogram');
    if (!c.texts.length) { about.textContent = t.empty; return; }
    if (c.odd && c.numeric) extra.push(fill(t.odd, { n: f.integer(c.odd) }));
    const inner = table.rows.reduce((last, r, i) => (r.some((x) => x.trim()) ? i + 1 : last), 0) - c.texts.length;
    if (inner > 0) extra.push(fill(t.blank, { n: f.integer(inner) }));
    $('[data-extra]').textContent = extra.join(' ');
    let list: { label: string; n: number }[], total: number;
    if (c.numeric) {
      const s = summary(c.values, method()), k = Number($<HTMLSelectElement>('[data-groups]').value) || undefined, cl = classes(c.values, k), names = { column: c.name }, only = s.modes.length && s.modes.length <= 5 ? s.modes.map((m) => n(m)).join('; ') : t.noMode;
      const few = new Set(c.values).size;
      if (kind.value === 'histogram') paint = (ink, w) => histogram(cl, { ...frame(fill(t.charted, { chart: t.histogram, ...names }), ink, w), xName: c.name });
      else if (kind.value === 'box') paint = (ink, w) => boxes([{ name: c.name, box: s }], frame(fill(t.charted, { chart: t.box, ...names }), ink, w));
      else { const q = tally(c.values.map((v) => n(v))).slice(0, 25); paint = (ink, w) => bars(q, frame(fill(t.charted, { chart: t.bars, ...names }), ink, w)); }
      put([[t.n, f.integer(s.n)], [t.mean, approx(s.mean)], [t.median, approx(s.median)], [t.mode, only], ...(s.sample ? [[t.sd, approx(s.sample.sd)], [t.variance, approx(s.sample.variance)]] as [string, string][] : []), [t.sdp, approx(s.population.sd)], [t.min, n(s.min)], [t.q1, approx(s.q1)], [t.q3, approx(s.q3)], [t.max, n(s.max)], [t.range, n(s.range)], [t.iqr, approx(s.iqr)], [t.outliers, s.outliers.length ? `${s.outliers.slice(0, 8).map((x) => n(x)).join('; ')}${s.outliers.length > 8 ? ` ${fill(t.more, { n: s.outliers.length - 8 })}` : ''}` : t.none], ...(s.skew === null ? [] : [[t.skew, approx(s.skew)]] as [string, string][]), [t.sum, n(s.sum, 12)]]);
      list = few <= 12 || kind.value === 'bars' ? [...new Map([...c.values].sort((a, b) => a - b).map((v) => [v, 0])).keys()].map((v) => ({ label: n(v), n: c.values.filter((z) => z === v).length })) : cl.map((q, i) => ({ label: `[${n(q.from)}; ${n(q.to)}${i === cl.length - 1 ? ']' : ')'}`, n: q.n }));
      total = c.values.length;
      say(`${c.name}. ${t.n}: ${s.n}. ${t.mean}: ${n(s.mean)}. ${t.median}: ${n(s.median)}.`);
    } else {
      const q = tally(c.texts);
      about.textContent = t.noNumbers;
      paint = (ink, w) => bars(q.slice(0, 25), frame(fill(t.charted, { chart: t.bars, column: c.name }), ink, w));
      put([[t.n, f.integer(c.texts.length)], [t.distinct, f.integer(q.length)], [t.mode, q[0]!.n > 1 ? q.filter((z) => z.n === q[0]!.n).slice(0, 5).map((z) => z.value).join('; ') : t.noMode]]);
      list = q.map((z) => ({ label: z.value, n: z.n })); total = c.texts.length;
    }
    freq.hidden = false;
    let run = 0;
    $('tbody', freq).replaceChildren(...list.slice(0, 200).map((q) => { run += q.n; const tr = document.createElement('tr'); for (const [i, v] of [q.label, f.integer(q.n), `${f.n((q.n / total) * 100, 4)} %`, f.integer(run)].entries()) { const c = document.createElement(i ? 'td' : 'th'), b = document.createElement('bdi'); if (!i) (c as HTMLTableCellElement).scope = 'row'; b.textContent = v; c.append(b); tr.append(c); } return tr; }));
    $('[data-freq-more]', freq).textContent = list.length > 200 ? fill(t.more, { n: f.integer(list.length - 200) }) : '';
  }
  const term = (k: number, rest: string, first: boolean) => { const a = `«${f.n(Math.abs(k), 5)}»`; return `${k < 0 ? (first ? '- ' : ' - ') : first ? '' : ' + '}${a} ${rest}`; };
  function formula(m: Fit): string {
    const [a, b] = m.c as [number, number], e = `«${b < 0 ? '−' : ''}${f.n(Math.abs(b), 5)}»`;
    if (m.model === 'exponential') return `y = ${term(a, '', true)} { e }^{ ${e} x }`;
    if (m.model === 'power') return `y = ${term(a, '', true)} { x }^{ ${e} }`;
    if (m.model === 'logarithmic') return `y = ${term(a, '', true)}${term(b, 'ln ( x )', false)}`;
    const top = m.c.length - 1;
    return `y = ${m.c.map((k, i) => term(k, top - i === 0 ? '' : top - i === 1 ? 'x' : `{ x }^{ ${top - i} }`, i === 0)).join('')}`;
  }
  /** The same curve, as Graph Studio reads it, with all its digits. */
  function typed(m: Fit): string {
    const q = (k: number) => `(${Number(k.toPrecision(12)).toFixed(20).replace(/\.?0+$/, '')})`, [a, b] = m.c as [number, number];
    return `y=${m.model === 'exponential' ? `${q(a)}*e^(${q(b)}x)` : m.model === 'power' ? `${q(a)}*x^${q(b)}` : m.model === 'logarithmic' ? `${q(a)}+${q(b)}*ln(x)` : m.c.map((k, i) => `${q(k)}${m.c.length - 1 - i ? `*x^${m.c.length - 1 - i}` : ''}`).join('+')}`;
  }
  function two(about: HTMLElement, link: HTMLAnchorElement): void {
    const a = cols[pick.x]!, b = cols[pick.y]!, p = a.numeric && b.numeric && pick.x !== pick.y ? pairs(table, pick.x, pick.y, sep) : [], box = $('[data-estimate]');
    if (p.length < 2) { about.textContent = t.needTwo; box.hidden = true; return; }
    const r = correlation(p), chosen = $<HTMLSelectElement>('[data-model]').value as Model | '', m = chosen ? fit(p, chosen) : null, ok = m && typeof m !== 'string' ? m : null, input = $<HTMLInputElement>('input', box), out = $('[data-estimated]', box);
    box.hidden = !ok;
    let extra: { x: number; y: number } | undefined;
    out.textContent = ''; input.removeAttribute('aria-invalid');
    if (ok && input.value.trim()) try {
      const x = parseNumber(input.value, sep), y = ok.f(x), xs = p.map((q) => q.x);
      if (!Number.isFinite(y)) throw new CalcError('domain');
      extra = { x, y };
      out.textContent = `${t.estimate}: ≈ ${n(y, 6)}.${x < Math.min(...xs) || x > Math.max(...xs) ? ` ${t.outside}` : ''}`;
    } catch (e) { if (!(e instanceof CalcError)) throw e; input.setAttribute('aria-invalid', 'true'); }
    paint = (ink, w) => scatter(p, ok && ok.f, { ...frame(`${a.name}, ${b.name}`, ink, w), xName: a.name, yName: b.name }, extra);
    put([[t.pairs, f.integer(p.length)], [t.r, r === null ? '—' : n(r, 5)], ...(ok ? [[t.equation, formula(ok), true] as [string, string, boolean], ...(ok.r2 === null ? [] : [[t.r2, n(ok.r2, 5)] as [string, string]]), ...(ok.error === null ? [] : [[t.error, n(ok.error, 5)] as [string, string]])] : [])]);
    about.textContent = [typeof m === 'string' ? t[m] : '', r === null ? t.noR : t.cause, ok && (ok.model === 'exponential' || ok.model === 'power') ? t.logs : ''].filter(Boolean).join(' ');
    if (p.length <= 29 || ok) {
      const xs = p.map((q) => q.x), ys = p.map((q) => q.y), wide = (v: number[]): [number, number] => { const lo = Math.min(...v), hi = Math.max(...v), g = (hi - lo || 1) * 0.15; return [lo - g, hi + g]; }, plain = (k: number) => Number(k.toPrecision(12)).toString();
      link.hidden = false;
      link.hash = encode({ lines: [...(ok ? [{ t: typed(ok) }] : []), ...p.filter((q) => !/e/.test(plain(q.x) + plain(q.y))).slice(0, 29).map((q) => ({ t: `(${plain(q.x)};${plain(q.y)})` }))], x: wide(xs), y: wide(ys) });
    }
    say(`${t.r}: ${r === null ? '—' : n(r, 4)}`);
  }
  function compare(about: HTMLElement): void {
    const on = cols.filter((c) => c.numeric).slice(0, 12);
    if (!on.length) { about.textContent = t.needTwo; return; }
    const s = on.map((c) => ({ c, s: summary(c.values, method()) }));
    paint = (ink, w) => boxes(s.map(({ c }) => ({ name: c.name, box: box(c.values, method()) })), frame(fill(t.charted, { chart: t.box, column: on.map((c) => c.name).join(', ') }), ink, w));
    const el = $<HTMLTableElement>('[data-compare] table'), cell = (tagName: 'th' | 'td', v: string, scope?: string) => { const q = document.createElement(tagName), b = document.createElement('bdi'); b.textContent = v; q.append(b); if (scope) (q as HTMLTableCellElement).scope = scope; return q; }, row = (...c: HTMLElement[]) => { const tr = document.createElement('tr'); tr.append(...c); return tr; };
    el.tHead!.replaceChildren(row(document.createElement('td'), ...on.map((c) => cell('th', c.name, 'col'))));
    el.tBodies[0]!.replaceChildren(...([[t.n, (q) => f.integer(q.n)], [t.mean, (q) => n(q.mean, 6)], [t.median, (q) => n(q.median, 6)], [t.sd, (q) => (q.sample ? n(q.sample.sd, 6) : '—')], [t.min, (q) => n(q.min, 6)], [t.max, (q) => n(q.max, 6)]] as [string, (q: ReturnType<typeof summary>) => string][]).map(([k, g]) => row(cell('th', k, 'row'), ...s.map((q) => cell('td', g(q.s))))));
  }

  // ---------------------------------------------------------------- buttons
  function download(name: string, blob: Blob): void { const url = URL.createObjectURL(blob), a = Object.assign(document.createElement('a'), { href: url, download: name }); root.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60_000); emit({ name: 'result_copy', tool: 'data' }); }
  async function image(): Promise<void> {
    if (!paint) return;
    const w = 900, source = paint(onLight, w).replace('font-family="inherit"', 'font-family="system-ui, sans-serif"'), h = Number(/viewBox="0 0 [\d.]+ ([\d.]+)"/.exec(source)![1]), img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source.replace('<svg ', `<svg width="${w}" height="${h}" `))}`;
    await img.decode();
    const out = document.createElement('canvas'), c = out.getContext('2d')!, pad = 24, k = 2;
    out.width = (w + pad * 2) * k; out.height = (h + pad * 2) * k;
    c.scale(k, k); c.fillStyle = onLight.paper; c.fillRect(0, 0, w + pad * 2, h + pad * 2); c.drawImage(img, pad, pad, w, h);
    download('abaco-chart.png', new Blob([Uint8Array.from(atob(out.toDataURL('image/png').split(',')[1]!), (q) => q.charCodeAt(0))], { type: 'image/png' }));
  }
  function sample(): void {
    // Made up, and said so next to the button.
    const light = [2, 2.5, 3, 3.5, 4, 4, 4.5, 5, 5.5, 6, 6, 6.5, 7, 7.5, 8, 8, 8.5, 9, 9.5, 10], grown = [1.1, 1.6, 1.9, 2.4, 2.2, 3.1, 3, 3.6, 3.4, 4.4, 4.1, 4.6, 5.3, 5, 5.9, 5.4, 6.3, 6.1, 6.9, 9.8], z = t.samples;
    remember();
    table = { names: [z.height, z.growth, z.kind], rows: light.map((x, i) => [f.plain(x), f.plain(grown[i]!), i % 3 === 1 ? z.glass : z.clay]) };
    Object.assign(pick, { of: 1, x: 0, y: 1 }); note.textContent = t.sampleNote; scroller.scrollTop = 0; all();
  }
  const file = $<HTMLInputElement>('[data-file]');
  const acts: Record<string, () => void> = {
    open: () => file.click(), sample, image: () => void image(),
    save: () => download('abaco-data.csv', new Blob([toCsv(table, sep)], { type: 'text/csv;charset=utf-8' })),
    clear: () => { remember(); table = blank(); note.textContent = ''; Object.assign(pick, { of: 0, x: 0, y: 1 }); scroller.scrollTop = 0; all(); go(0, 0); },
    undo: () => { const s = past.pop(); if (s) { table = JSON.parse(s) as Table; note.textContent = ''; all(); } $<HTMLButtonElement>('[data-act=undo]').disabled = !past.length; },
    column: () => { if (table.names.length >= most.columns) return; remember(); widen(); all(); head.querySelector<HTMLInputElement>('th:last-child input')!.select(); },
  };
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (b?.dataset.act) acts[b.dataset.act]?.();
    else if (b?.dataset.view) { view = b.dataset.view as View; for (const q of root.querySelectorAll<HTMLElement>('[data-view]')) q.setAttribute('aria-pressed', String(q === b)); study(); }
  });
  file.addEventListener('change', () => { void read(file.files?.[0]).finally(() => { file.value = ''; }); });
  for (const k of ['of', 'x', 'y'] as const) select(k).addEventListener('change', (e) => { pick[k] = Number((e.target as HTMLSelectElement).value); study(); });
  for (const q of ['kind', 'groups', 'method', 'model']) $(`[data-${q}]`).addEventListener('change', study);
  $('[data-estimate] input').addEventListener('input', later);
  const desk = $('.ca-desk');
  desk.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
  desk.addEventListener('drop', (e) => { if (e.dataTransfer?.files.length) { e.preventDefault(); void read(e.dataTransfer.files[0]); } });
  let width = 0;
  new ResizeObserver(() => { if (chart.parentElement!.clientWidth !== width) { width = chart.parentElement!.clientWidth; draw(); } }).observe(chart.parentElement!);
  new ResizeObserver(() => window_(true)).observe(scroller);
  new MutationObserver(draw).observe(document.documentElement, { attributeFilter: ['data-ca-theme'] });
  $<HTMLButtonElement>('[data-act=undo]').disabled = true;
  all();
  root.setAttribute('data-booted', '');
  emit({ name: 'app_open', tool: 'data' });
}
