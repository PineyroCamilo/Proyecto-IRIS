import { parseNumber, separators } from '../../core/number';
import { emit } from '../../events';
import { createFormat } from '../../format';
import type { StudioText } from '../../i18n/studio';
import { mathml } from '../../math';
import { breaks, meetings, peaks, roots, strokes, type Break, type Found, type Window } from '../analyse';
import { examples, type ExampleId } from '../examples';
import { build, decode, encode, fromNeutral, statementNotation, toNeutral, type Line, type Saved } from '../model';
import { dark, light, paint, piLabel, toPlane, toScreen, type Drawn, type Mark, type Palette, type Scene } from './draw';

interface Entry { id: number; text: string; color: number; off: boolean; lo: number; hi: number; st: number; el: HTMLElement; input: HTMLInputElement }
interface Key { id: number; label: string; x: number; y: number | null; found?: Found; color: number }
type Panel = 'points' | 'table' | 'view' | 'save';

function start(root: HTMLElement): void {
  const $ = <T extends HTMLElement = HTMLElement>(s: string, from: ParentNode = root): T => from.querySelector<T>(s)!;
  const { g: t, errors } = JSON.parse(root.dataset.text!) as { g: StudioText['graph']; errors: Record<string, string> };
  const tag = root.dataset.tag!, region = navigator.languages.find((x) => x.split('-')[0] === tag.split('-')[0] && x.includes('-')) ?? tag;
  const sep = separators(region), format = createFormat(region), fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => v[k] ?? m);
  const tick = (n: number) => format.n(Number(n.toPrecision(10)), 6), short = (n: number) => format.n(Math.abs(n) < 1e-12 ? 0 : n, 6);
  const wide = (n: number) => short(Number(n.toPrecision(3)));
  const semi = sep.decimal === ',' ? '; ' : ', ', pair = (x: string, y: string) => `(${x}${semi}${y})`;
  const canvas = $<HTMLCanvasElement>('[data-canvas]'), list = $('[data-lines]'), live = $('[data-live]'), strip = $('[data-symbols]');
  const moving = () => document.documentElement.dataset.motion === 'on';

  let entries: Entry[] = [], lines: Line[] = [], drawn: Drawn[] = [], active: Entry | null = null, keys: Key[] = [];
  let view = { x: [-10, 10] as [number, number], y: [-10, 10] as [number, number] };
  let size = { w: 0, h: 0 }, deg = false, pi = false, dirty = false, counted = false, nextId = 1, nextColor = 0;
  let pins: { id: number; x: number }[] = [], hover: { id: number; x: number } | null = null, focus: Key | null = null;
  let panel: Panel = 'points', table = { from: -5, step: 1, rows: 11 };
  const playing = new Map<number, 1 | -1>();

  const win = (): Window => ({ x: { from: view.x[0], to: view.x[1] }, y: { from: view.y[0], to: view.y[1] }, width: size.w, height: size.h });
  const lineOf = (e: Entry) => lines[entries.indexOf(e)]!;
  const nameOf = (e: Entry) => { const s = lineOf(e)?.statement; return s && 'name' in s && s.name ? (s.kind === 'function' ? `${s.name}(x)` : s.name) : e.text.replace(/^\s*y\s*=\s*/, ''); };
  let talk = 0;
  const say = (s: string) => { clearTimeout(talk); talk = window.setTimeout(() => { live.textContent = s; }, 500); };

  // ---------------------------------------------------------------- drawing
  let frame = 0, late = 0;
  const render = () => { frame ||= requestAnimationFrame(() => { frame = 0; draw(); }); };
  const scene = (w: Window): Scene => {
    drawn = entries.flatMap((e, i): Drawn[] => {
      const l = lines[i]!, base = { color: e.color, active: e === active, strokes: [] as Drawn['strokes'], breaks: [] as Break[] };
      if (e.off || l.error || !l.statement) return [];
      if (l.curve) { const cuts = breaks(l.curve, w.x); return [{ ...base, breaks: cuts, strokes: strokes(l.curve, w, cuts) }]; }
      if (l.point && l.statement.kind === 'point') return Number.isFinite(l.point.x + l.point.y) ? [{ ...base, point: { ...l.point, name: l.statement.name } }] : [];
      return l.statement.kind === 'vertical' && Number.isFinite(l.value) ? [{ ...base, vertical: l.value! }] : [];
    });
    const marks: Mark[] = [], on = (p: { id: number; x: number }, label = true) => {
      const e = entries.find((q) => q.id === p.id), y = e && !e.off ? lineOf(e).curve?.f(p.x) : undefined;
      if (e && y !== undefined && Number.isFinite(y)) marks.push({ x: p.x, y, color: e.color, ...(label ? { label: pair(short(p.x), short(y)) } : {}) });
    };
    for (const k of keys) if (k.y !== null && panel === 'points') marks.push({ x: k.x, y: k.y, color: k.color });
    for (const p of pins) on(p);
    if (hover) on(hover);
    if (focus && focus.y !== null) marks.push({ x: focus.x, y: focus.y, color: focus.color, label: pair(short(focus.x), short(focus.y)) });
    return { window: w, lines: drawn, marks, pi, number: tick, font: getComputedStyle(root).getPropertyValue('--text') || 'sans-serif' };
  };
  function draw(): void {
    if (!size.w) return;
    const ratio = Math.min(3, devicePixelRatio || 1), c = canvas.getContext('2d')!;
    if (canvas.width !== Math.round(size.w * ratio)) canvas.width = Math.round(size.w * ratio);
    if (canvas.height !== Math.round(size.h * ratio)) canvas.height = Math.round(size.h * ratio);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    paint(c, scene(win()), { ...dark, paper: getComputedStyle(canvas).backgroundColor });
  }

  // ---------------------------------------------------------------- key points
  function study(): void {
    clearTimeout(late);
    late = window.setTimeout(() => {
      keys = [];
      const w = win().x, e = active, l = e && lineOf(e), rows: (Key | string)[] = [];
      if (e && l?.curve && !e.off) {
        const c = l.curve, cuts = breaks(c, w), add = (label: string, f: { x: number; y: number | null; exact?: boolean; pi?: number }) => rows.push({ id: e.id, label, x: f.x, y: f.y, color: e.color, ...(f.exact === undefined ? {} : { found: f as Found }) });
        if (!cuts.length && c.edges.length && strokes(c, win(), []).length > 60) rows.push(t.dense);
        const zero = roots(c, w, cuts);
        if (zero === null) rows.push(t.flat); else for (const r of zero) add(t.root, r);
        for (const p of peaks(c, w, cuts)) add(p.kind === 'max' ? t.maximum : t.minimum, p);
        const y0 = c.f(0);
        if (w.from <= 0 && w.to >= 0 && Number.isFinite(y0)) add(t.start, { x: 0, y: y0 === 0 ? 0 : y0, exact: true });
        entries.forEach((o, i) => {
          const other = lines[i]!;
          if (o === e || o.off || !other.curve) return;
          const m = meetings(c, other.curve, w), name = fill(t.meets, { name: nameOf(o) });
          if (m === null) rows.push(fill(t.same, { name: nameOf(o) })); else for (const p of m) add(name, p);
        });
        for (const b of cuts) {
          if (b.kind === 'asymptote') add(t.asymptote, { x: b.x, y: null });
          else if (b.kind === 'hole') add(t.hole, { x: b.x, y: b.left ?? b.right ?? b.at });
          else if (b.kind === 'jump') add(t.jump, { x: b.x, y: null });
        }
      }
      keys = rows.filter((r): r is Key => typeof r !== 'string').slice(0, 80);
      const box = $('[data-points]');
      const texts = rows.filter((r): r is string => typeof r === 'string');
      const items = keys.map((k) => {
        const li = document.createElement('li'), b = Object.assign(document.createElement('button'), { type: 'button' }), name = document.createElement('span'), at = document.createElement('bdi');
        at.dir = 'ltr';
        const sure = !k.found || k.found.exact, across = k.found?.pi === undefined ? short(k.x) : piLabel(k.found.pi);
        name.textContent = k.label;
        at.textContent = `${sure ? '' : '≈ '}${k.y === null ? `x = ${across}` : pair(across, short(k.y))}`;
        b.append(name, at);
        b.addEventListener('click', () => { focus = focus?.x === k.x && focus.y === k.y ? null : k; say(`${k.label} ${at.textContent}`); render(); });
        li.append(b);
        return li;
      });
      $('ul', box).replaceChildren(...items);
      const note = $('[data-points-note]', box);
      note.textContent = !l?.curve || e!.off ? t.pick : [...texts, items.length ? t.note : texts.length ? '' : t.none].filter(Boolean).join(' ');
      if (focus && !keys.some((k) => k.x === focus!.x && k.y === focus!.y)) focus = null;
      render();
    }, 140);
  }
  function drawTable(): void {
    if (panel !== 'table') return;
    const on = entries.filter((e) => !e.off && lineOf(e).curve).slice(0, 5), el = $<HTMLTableElement>('[data-values] table');
    const head = document.createElement('tr'), cell = (tagName: 'th' | 'td', text: string) => { const c = document.createElement(tagName), b = document.createElement('bdi'); b.dir = 'ltr'; b.textContent = text; c.append(b); if (tagName === 'th') (c as HTMLTableCellElement).scope = 'col'; return c; };
    head.append(cell('th', 'x'), ...on.map((e) => { const c = cell('th', nameOf(e)); c.dataset.color = String(e.color); return c; }));
    el.tHead!.replaceChildren(head);
    el.tBodies[0]!.replaceChildren(...Array.from({ length: table.rows }, (_, i) => {
      const x = Number((table.from + i * table.step).toPrecision(12)), tr = document.createElement('tr');
      tr.append(cell('td', short(x)), ...on.map((e) => { const y = lineOf(e).curve!.f(x), c = cell('td', Number.isNaN(y) ? t.undefined : short(y)); if (Number.isNaN(y)) c.dataset.none = ''; return c; }));
      return tr;
    }));
  }

  // ---------------------------------------------------------------- expressions
  function refresh(typing = false): void {
    lines = build(entries.map((e) => e.text), sep, deg);
    entries.forEach((e, i) => {
      const l = lines[i]!, s = l.statement, n = String(i + 1), here = document.activeElement === e.input;
      e.el.dataset.color = String(e.color);
      e.el.toggleAttribute('data-off', e.off);
      e.el.toggleAttribute('data-active', e === active);
      const math = $('[data-math]', e.el), clean = s && !(l.error && l.error.problem !== 'unknown');
      e.el.dataset.show = clean && !here ? 'math' : 'text';
      math.innerHTML = clean ? mathml(statementNotation(s, (v) => format.n(v, 12))) : '';
      e.input.setAttribute('aria-label', fill(t.line, { n }));
      const toggle = $('[data-toggle]', e.el);
      toggle.setAttribute('aria-label', fill(e.off ? t.show : t.hide, { n }));
      toggle.hidden = !s || s.kind === 'parameter';
      $('[data-drop]', e.el).setAttribute('aria-label', fill(t.remove, { n }));
      // While someone is still typing, an unfinished line isn't a mistake.
      const bad = l.error && l.error.problem !== 'unknown' && !(here && typing && l.error.problem === 'syntax');
      const error = $('[data-error]', e.el);
      error.textContent = !bad ? '' : l.error!.problem === 'twice' ? fill(t.twice, { name: l.error!.detail! }) : l.error!.problem === 'circular' ? t.circular : `${errors[l.error!.problem] ?? errors.syntax}${l.error!.detail ? ` ${l.error!.detail}` : ''}`;
      e.input.toggleAttribute('aria-invalid', !!bad);
      const missing = $('[data-missing]', e.el);
      missing.hidden = !l.missing.length || l.error?.problem === 'circular';
      if (missing.dataset.names !== l.missing.join()) {
        missing.dataset.names = l.missing.join();
        missing.replaceChildren(Object.assign(document.createElement('span'), { textContent: t.slider }), ...l.missing.map((m) => {
          const b = Object.assign(document.createElement('button'), { type: 'button', textContent: m });
          b.setAttribute('aria-label', `${t.slider} ${m}`);
          b.addEventListener('click', () => { add(`${m}=1`, {}, entries.indexOf(e) + 1); changed(); });
          return b;
        }));
      }
      const value = $('[data-result]', e.el), constant = l.value !== undefined && Number.isFinite(l.value) && s?.kind === 'parameter' && !s.slider;
      value.textContent = constant ? `= ${short(l.value!)}` : '';
      const slider = $('[data-slider]', e.el), on = s?.kind === 'parameter' && s.slider && !l.error;
      slider.hidden = !on;
      if (on) {
        const range = $<HTMLInputElement>('input[type=range]', slider), name = s.name, v = l.value!;
        if (v < e.lo) e.lo = Math.floor(v); if (v > e.hi) e.hi = Math.ceil(v);
        range.min = String(e.lo); range.max = String(e.hi); range.step = String(e.st); range.value = String(v);
        range.setAttribute('aria-label', fill(t.value, { name }));
        range.setAttribute('aria-valuetext', short(v));
        const play = $('[data-play]', slider), busy = playing.has(e.id);
        play.setAttribute('aria-label', fill(busy ? t.stop : t.play, { name }));
        play.toggleAttribute('data-on', busy);
        for (const k of ['lo', 'hi', 'st'] as const) { const b = $<HTMLInputElement>(`[data-bound=${k}]`, slider); if (b !== document.activeElement) b.value = format.plain(e[k]); }
      }
    });
    const visible = entries.filter((e, i) => !e.off && lines[i]!.statement && !lines[i]!.error && lines[i]!.statement!.kind !== 'parameter');
    const [a, b] = view.x.map(wide) as [string, string], [c, d] = view.y.map(wide) as [string, string];
    canvas.setAttribute('aria-label', visible.length ? fill(t.canvas, { list: visible.map(nameOf).join('; '), a, b, c, d }) : t.empty);
    drawTable();
    study();
    render();
  }
  /** After any change by the person: redraw, and keep it in the address. */
  let keep = 0;
  function changed(typing = false): void {
    dirty = true;
    refresh(typing);
    store();
    if (!counted && lines.some((l) => l.curve)) { counted = true; emit({ name: 'calc_complete', tool: 'graph' }); }
  }
  const digits = (n: number) => Number(n.toPrecision(8));
  const state = (): Saved => ({ lines: entries.filter((e) => e.text.trim()).map((e, _, all) => ({ t: toNeutral(e.text, sep), ...(e.off ? { off: 1 as const } : {}), ...(lines[entries.indexOf(e)]?.statement?.kind === 'parameter' && all ? { lo: e.lo, hi: e.hi, st: e.st } : {}) })), x: view.x.map(digits) as [number, number], y: view.y.map(digits) as [number, number], ...(deg ? { deg: 1 as const } : {}), ...(pi ? { pi: 1 as const } : {}) });
  function store(): void { clearTimeout(keep); keep = window.setTimeout(() => { if (dirty) history.replaceState(history.state, '', encode(state())); }, 400); }

  function add(text: string, o: Partial<Pick<Entry, 'off' | 'lo' | 'hi' | 'st'>> = {}, where = entries.length): Entry | null {
    if (entries.length >= 30) return null;
    const el = ($<HTMLTemplateElement>('template[data-line]').content.cloneNode(true) as DocumentFragment).firstElementChild as HTMLElement, input = $<HTMLInputElement>('[data-text]', el);
    const e: Entry = { id: nextId++, text, color: /^\s*[a-zA-Z]\s*=\s*[-−\d.,]+\s*$/.test(text) && !/^\s*[xy]/i.test(text) ? 4 : nextColor++ % 6, off: false, lo: -10, hi: 10, st: 0.1, el, input, ...o };
    input.value = text;
    const set = (v: string) => { e.text = input.value = v; };
    input.addEventListener('input', () => { e.text = input.value; playing.delete(e.id); changed(true); });
    input.addEventListener('focus', () => { active = e; el.append(strip); strip.hidden = false; refresh(true); });
    input.addEventListener('blur', () => setTimeout(() => { if (!el.contains(document.activeElement)) strip.hidden = true; refresh(); }));
    input.addEventListener('keydown', (k) => {
      const i = entries.indexOf(e);
      if (k.key === 'Enter') { k.preventDefault(); const n = add('', {}, i + 1); refresh(); n?.input.focus(); } else if (k.key === 'Backspace' && !input.value && entries.length > 1) { k.preventDefault(); drop(e); } else if (k.key === 'ArrowUp' && i > 0) { k.preventDefault(); entries[i - 1]!.input.focus(); } else if (k.key === 'ArrowDown' && i + 1 < entries.length) { k.preventDefault(); entries[i + 1]!.input.focus(); } else if (k.key === 'Escape') input.blur();
    });
    $('[data-toggle]', el).addEventListener('click', () => { e.off = !e.off; active = e; changed(); });
    $('[data-drop]', el).addEventListener('click', () => drop(e));
    const slider = $('[data-slider]', el), put = (v: number) => set(`${(lineOf(e).statement as { name: string }).name} = ${format.plain(Number(v.toPrecision(10)))}`);
    $<HTMLInputElement>('input[type=range]', slider).addEventListener('input', (ev) => { playing.delete(e.id); put(Number((ev.target as HTMLInputElement).value)); changed(); });
    $('[data-play]', slider).addEventListener('click', () => { if (!playing.delete(e.id)) { playing.set(e.id, 1); requestAnimationFrame(play); } refresh(); });
    for (const k of ['lo', 'hi', 'st'] as const) $<HTMLInputElement>(`[data-bound=${k}]`, slider).addEventListener('change', (ev) => {
      const b = ev.target as HTMLInputElement;
      try { const v = parseNumber(b.value, sep); if (k === 'st' ? v > 0 : k === 'lo' ? v < e.hi : v > e.lo) { e[k] = v; const now = lineOf(e).value!; if (now < e.lo || now > e.hi) put(Math.min(e.hi, Math.max(e.lo, now))); } } catch { /* the field goes back to the last good value */ }
      b.blur();
      changed();
    });
    (el as HTMLElement & { put?: (v: number) => void }).put = put;
    entries.splice(where, 0, e);
    list.insertBefore(el, list.children[where] ?? null);
    return e;
  }
  function drop(e: Entry): void {
    const i = entries.indexOf(e);
    if (e.el.contains(strip)) { strip.hidden = true; root.append(strip); }
    entries.splice(i, 1);
    e.el.remove();
    pins = pins.filter((p) => p.id !== e.id);
    playing.delete(e.id);
    if (!entries.length) add('');
    const next = entries[Math.max(0, i - 1)]!;
    if (active === e) active = next;
    changed();
    next.input.focus();
  }
  let last = 0;
  function play(now: number): void {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    if (!playing.size) { last = 0; return; }
    for (const [id, way] of playing) {
      const e = entries.find((x) => x.id === id), l = e && lineOf(e);
      if (!e || l!.value === undefined) { playing.delete(id); continue; }
      let v = l!.value + (way * (e.hi - e.lo) * dt) / 5;
      if (v >= e.hi || v <= e.lo) { playing.set(id, v >= e.hi ? -1 : 1); v = Math.min(e.hi, Math.max(e.lo, v)); }
      (e.el as HTMLElement & { put?: (v: number) => void }).put!(Number(v.toPrecision(4)));
    }
    refresh();
    requestAnimationFrame(play);
  }

  // ---------------------------------------------------------------- moving around
  const okay = (r: [number, number]) => r[1] - r[0] > 1e-9 * Math.max(1, Math.abs(r[0]), Math.abs(r[1])) && r[1] - r[0] < 1e12 && Math.max(Math.abs(r[0]), Math.abs(r[1])) < 1e12;
  function look(x: [number, number], y: [number, number]): void { if (!okay(x) || !okay(y)) return; view = { x, y }; dirty = true; canvasText(); study(); store(); render(); fields(); }
  const canvasText = () => { clearTimeout(talk); talk = window.setTimeout(() => refresh(true), 300); };
  function zoom(k: number, px = size.w / 2, py = size.h / 2, ways = 'xy', smooth = false): void {
    const w = win(), [cx, cy] = toPlane(w, px, py), fit = (r: [number, number], c: number, on: boolean, q: number): [number, number] => (on ? [c - (c - r[0]) * q, c + (r[1] - c) * q] : r);
    const go = (q: number, from = view) => look(fit(from.x, cx, ways.includes('x'), q), fit(from.y, cy, ways.includes('y'), q));
    if (smooth) glide((p) => go(k ** p, start)); else go(k);
    const start = view;
  }
  let ride = 0;
  function glide(step: (p: number) => void): void {
    cancelAnimationFrame(ride);
    if (!moving()) { step(1); return; }
    const t0 = performance.now(), run = (now: number) => { const p = Math.min(1, Math.max(0, (now - t0) / 220)); step(1 - (1 - p) ** 3); if (p < 1) ride = requestAnimationFrame(run); };
    ride = requestAnimationFrame(run);
  }
  const even = (x: [number, number], centre = 0): [number, number] => { const h = ((x[1] - x[0]) * size.h) / size.w / 2; return [centre - h, centre + h]; };
  function home(): void {
    const half = size.w < 520 ? 6 : 10, x: [number, number] = [-half, half], to = { x, y: even(x) }, from = view, mix = (a: [number, number], b: [number, number], p: number): [number, number] => [a[0] + (b[0] - a[0]) * p, a[1] + (b[1] - a[1]) * p];
    glide((p) => look(p === 1 ? to.x : mix(from.x, to.x, p), p === 1 ? to.y : mix(from.y, to.y, p)));
  }
  const fields = () => { if (panel === 'view') for (const el of root.querySelectorAll<HTMLInputElement>('[data-window]')) if (el !== document.activeElement) { const [axis, i] = el.dataset.window!.split('') as ['x' | 'y', string]; el.value = format.plain(Number(view[axis][Number(i)]!.toPrecision(5))); } };

  const pointers = new Map<number, [number, number]>();
  let grab: { view: typeof view; at: [number, number]; gap: number; moved: boolean; point: Entry | null } | null = null;
  const local = (e: PointerEvent | WheelEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const middle = (): [number, number] => { const p = [...pointers.values()]; return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; };
  const gap = () => { const [a, b] = [...pointers.values()]; return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
  /** A point typed as plain figures can be dragged; one that depends on others follows them. */
  const pointAt = ([px, py]: [number, number]): Entry | null => entries.find((e, i) => { const l = lines[i]!, s = l.statement; if (e.off || !l.point || s?.kind !== 'point' || ![s.x, s.y].every((v) => v.k === 'num' || (v.k === 'neg' && v.a.k === 'num'))) return false; const [x, y] = toScreen(win(), l.point.x, l.point.y); return Math.hypot(x - px, y - py) < 24; }) ?? null;
  const curveAt = ([px, py]: [number, number], reach: number): { id: number; x: number } | null => {
    const w = win();
    // Key points attract the pointer, so exact places are easy to pick.
    const near = keys.find((k) => { if (k.y === null) return false; const [a, b] = toScreen(w, k.x, k.y); return Math.hypot(a - px, b - py) < 12; });
    if (near && entries.some((e) => e.id === near.id && !e.off && lineOf(e).curve)) return { id: near.id, x: near.x };
    // Readings as round as a pixel allows: 2 rather than 1.9975.
    const places = Math.min(12, Math.max(0, Math.ceil(-Math.log10((w.x.to - w.x.from) / w.width)))), tidy = (q: number) => Number(q.toFixed(places));
    let best: { id: number; x: number } | null = null, least = reach;
    entries.forEach((e, i) => { const f = lines[i]!.curve?.f; if (e.off || !f) return; for (const dx of [0, -6, 6, -12, 12]) { const q = tidy(toPlane(w, px + dx, py)[0]), y = f(q); if (Number.isNaN(y)) continue; const d = Math.hypot(dx, toScreen(w, q, y)[1] - py); if (d < least) { least = d; best = { id: e.id, x: q }; } } });
    return best;
  };
  const hold = () => { grab = { view, at: middle(), gap: gap(), moved: grab?.moved ?? false, point: pointers.size === 1 && !grab ? pointAt(middle()) : null }; };
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; cancelAnimationFrame(ride); canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, local(e)); hold(); hover = null; });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType !== 'mouse') return;
      const p = local(e);
      hover = curveAt(p, 18);
      canvas.style.cursor = pointAt(p) ? 'move' : hover ? 'crosshair' : '';
      render();
      return;
    }
    pointers.set(e.pointerId, local(e));
    const g = grab!, [mx, my] = middle(), dx = mx - g.at[0], dy = my - g.at[1];
    if (!g.moved && Math.hypot(dx, dy) < 5 && Math.abs(gap() - g.gap) < 5) return;
    g.moved = true;
    const w = { ...win(), x: { from: g.view.x[0], to: g.view.x[1] }, y: { from: g.view.y[0], to: g.view.y[1] } };
    if (g.point) {
      const [x, y] = toPlane(w, mx, my), unit = (w.x.to - w.x.from) / size.w, d = Math.max(0, Math.ceil(-Math.log10(unit * 4))), r = (n: number) => format.plain(Number(n.toFixed(Math.min(10, d)))), s = lineOf(g.point).statement as { name: string | null };
      g.point.text = g.point.input.value = `${s.name ? `${s.name} = ` : ''}${pair(r(x), r(y))}`;
      active = g.point;
      changed();
      return;
    }
    const k = g.gap && gap() ? g.gap / gap() : 1, [cx, cy] = toPlane(w, ...g.at), ux = ((w.x.to - w.x.from) / size.w) * k, uy = ((w.y.to - w.y.from) / size.h) * k;
    look([cx - mx * ux, cx + (size.w - mx) * ux], [cy - (size.h - my) * uy, cy + my * uy]);
  });
  const release = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) { hold(); return; }
    const g = grab;
    grab = null;
    if (g && !g.moved && e.type === 'pointerup') {
      const p = local(e), hit = curveAt(p, e.pointerType === 'mouse' ? 18 : 30), w = win();
      const old = pins.findIndex((q) => { const en = entries.find((x) => x.id === q.id), y = en && lineOf(en).curve?.f(q.x); if (y === undefined) return false; const [a, b] = toScreen(w, q.x, y); return Math.hypot(a - p[0], b - p[1]) < 22; });
      if (old >= 0) pins.splice(old, 1);
      else if (hit) { pins = [...pins.slice(-11), hit]; const en = entries.find((x) => x.id === hit.id)!; say(pair(short(hit.x), short(lineOf(en).curve!.f(hit.x)))); if (active !== en) { active = en; refresh(); } } else focus = null;
      hover = null;
      render();
    }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (hover) { hover = null; render(); } });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); cancelAnimationFrame(ride); const d = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 18 : 1); zoom(Math.exp(Math.max(-120, Math.min(120, d)) * (e.ctrlKey ? 0.01 : 0.0022)), ...local(e), e.shiftKey ? 'x' : e.altKey ? 'y' : 'xy'); }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (move) { const k = e.shiftKey ? 0.25 : 0.08, dx = move[0]! * k * (view.x[1] - view.x[0]), dy = move[1]! * k * (view.y[1] - view.y[0]); look([view.x[0] + dx, view.x[1] + dx], [view.y[0] + dy, view.y[1] + dy]); } else if (e.key === '+' || e.key === '=') zoom(0.8); else if (e.key === '-') zoom(1.25); else if (e.key === '0') home(); else return;
    e.preventDefault();
  });

  // ---------------------------------------------------------------- panels and buttons
  function show(p: Panel): void {
    panel = p;
    for (const b of root.querySelectorAll<HTMLElement>('[data-panel-to]')) b.setAttribute('aria-pressed', String(b.dataset.panelTo === p));
    for (const el of root.querySelectorAll<HTMLElement>('[data-panel]')) el.hidden = el.dataset.panel !== p;
    fields(); drawTable(); render();
  }
  function save(p: Palette): void {
    const scale = Math.max(2, 1600 / size.w), on = entries.filter((_, i) => drawn.length && lines[i]!.statement && !lines[i]!.error && (!entries[i]!.off));
    const pretty = (s: string) => s.replace(/\^(\d)(?!\d)/g, (_, d: string) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]!).replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/\*/g, '×').replace(/sqrt/g, '√').replace(/\bpi\b/g, 'π');
    const out = document.createElement('canvas'), c = out.getContext('2d')!, font = getComputedStyle(root).getPropertyValue('--text') || 'sans-serif';
    c.font = `18px ${font}`;
    const spots: { e: Entry; x: number; y: number }[] = [];
    let x = 24, y = size.h + 34;
    for (const e of on) { const w = c.measureText(pretty(e.text)).width + 58; if (x + w > size.w && x > 24) { x = 24; y += 32; } spots.push({ e, x, y }); x += w; }
    const tall = y + 34;
    out.width = Math.round(size.w * scale); out.height = Math.round(tall * scale);
    c.scale(scale, scale);
    c.fillStyle = p.paper;
    c.fillRect(0, 0, size.w, tall);
    c.save(); c.beginPath(); c.rect(0, 0, size.w, size.h); c.clip();
    const held = hover; hover = null;
    paint(c, scene(win()), p);
    hover = held;
    c.restore();
    c.font = `18px ${font}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.direction = 'ltr';
    for (const s of spots) { const l = lineOf(s.e); if (l.statement!.kind !== 'parameter') { c.strokeStyle = p.curves[s.e.color % 6]!; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x + 18, s.y); c.stroke(); } c.fillStyle = p.ink; c.fillText(pretty(s.e.text), s.x + (l.statement!.kind === 'parameter' ? 0 : 28), s.y); }
    // toDataURL answers at once; toBlob may wait until the page is idle.
    const bytes = Uint8Array.from(atob(out.toDataURL('image/png').split(',')[1]!), (q) => q.charCodeAt(0)), url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'abaco-graph.png' });
    root.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    emit({ name: 'result_copy', tool: 'graph' });
  }
  const acts: Record<string, () => void> = {
    add: () => { const e = add(''); refresh(); e?.input.focus(); },
    in: () => zoom(0.6, undefined, undefined, 'xy', true), out: () => zoom(1 / 0.6, undefined, undefined, 'xy', true), home,
    square: () => { const y = even(view.x, (view.y[0] + view.y[1]) / 2); look(view.x, y); fields(); },
    more: () => { table.rows = Math.min(201, table.rows + 10); drawTable(); },
    light: () => save(light), dark: () => save(dark),
  };
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.act) acts[b.dataset.act]?.();
    else if (b.dataset.panelTo) show(b.dataset.panelTo as Panel);
    else if (b.dataset.example) { load(examples[b.dataset.example as ExampleId], true); changed(); canvas.scrollIntoView({ block: 'nearest' }); } else if (b.dataset.put && active) {
      const i = active.input, [before, after = ''] = b.dataset.put.split('|') as [string, string?], a = i.selectionStart ?? i.value.length, z = i.selectionEnd ?? a;
      i.setRangeText(before + i.value.slice(a, z) + after, a, z, 'end');
      const caret = after ? i.selectionEnd! - after.length : i.selectionEnd!;
      i.focus(); i.setSelectionRange(caret, caret);
      active.text = i.value;
      changed(true);
    }
  });
  strip.addEventListener('pointerdown', (e) => e.preventDefault()); // the caret stays where it was
  for (const r of root.querySelectorAll<HTMLInputElement>('input[name=deg]')) r.addEventListener('change', () => { deg = r.value === '1'; changed(); });
  $<HTMLInputElement>('[data-pi]').addEventListener('change', (e) => { pi = (e.target as HTMLInputElement).checked; changed(); });
  for (const el of root.querySelectorAll<HTMLInputElement>('[data-window]')) el.addEventListener('change', () => { const [axis, i] = el.dataset.window!.split('') as ['x' | 'y', string]; try { const r = [...view[axis]] as [number, number]; r[Number(i)] = parseNumber(el.value, sep); if (okay(r)) look(axis === 'x' ? r : view.x, axis === 'y' ? r : view.y); } catch { /* back to the last good value */ } el.blur(); fields(); });
  for (const el of root.querySelectorAll<HTMLInputElement>('[data-table-set]')) { const k = el.dataset.tableSet as 'from' | 'step'; el.value = format.plain(table[k]); el.addEventListener('change', () => { try { const v = parseNumber(el.value, sep); if (k === 'from' || v > 0) table[k] = v; } catch { /* keep */ } el.value = format.plain(table[k]); drawTable(); }); }
  // The graph goes along when changing language.
  for (const a of root.querySelectorAll<HTMLAnchorElement>('.lang-panel a')) a.addEventListener('click', () => { if (dirty) a.hash = encode(state()); });

  // ---------------------------------------------------------------- opening
  function load(s: Saved, fit = false): void {
    if (root.contains(strip)) { strip.hidden = true; root.append(strip); }
    entries.forEach((e) => e.el.remove());
    entries = []; pins = []; focus = null; playing.clear(); nextColor = 0;
    deg = !!s.deg; pi = !!s.pi;
    for (const l of s.lines) add(fromNeutral(l.t, sep), { off: !!l.off, ...(l.lo === undefined ? {} : { lo: l.lo }), ...(l.hi === undefined ? {} : { hi: l.hi }), ...(l.st === undefined ? {} : { st: l.st }) });
    if (!entries.length) add('');
    active = entries[0]!;
    const half = size.w < 520 ? 6 : 10, x: [number, number] = fit ? [-half, half] : s.x;
    view = { x, y: fit ? even(x) : s.y };
    root.querySelector<HTMLInputElement>(`input[name=deg][value="${deg ? 1 : 0}"]`)!.checked = true;
    $<HTMLInputElement>('[data-pi]').checked = pi;
    refresh();
  }
  const measure = () => { const r = canvas.getBoundingClientRect(); return { w: Math.round(r.width), h: Math.round(r.height) }; };
  size = measure();
  const saved = decode(location.hash);
  if (saved) { dirty = true; load(saved); } else load(examples.parabola, true);
  addEventListener('hashchange', () => { const s = decode(location.hash); if (s) load(s); });
  new ResizeObserver(() => {
    const n = measure();
    if (!n.w || (n.w === size.w && n.h === size.h)) return;
    // A bigger window shows more of the plane; the scale stays.
    const ux = (view.x[1] - view.x[0]) / (size.w || n.w), uy = (view.y[1] - view.y[0]) / (size.h || n.h), cx = (view.x[0] + view.x[1]) / 2, cy = (view.y[0] + view.y[1]) / 2;
    view = { x: [cx - (ux * n.w) / 2, cx + (ux * n.w) / 2], y: [cy - (uy * n.h) / 2, cy + (uy * n.h) / 2] };
    size = n;
    refresh(true);
  }).observe(canvas);
  void document.fonts?.ready.then(render);
  show('points');
  root.setAttribute('data-booted', '');
  emit({ name: 'app_open', tool: 'graph' });
}

const root = document.querySelector<HTMLElement>('[data-ca=graph]');
if (root) start(root);
