import { CalcError } from '../core/errors';
import { parseNumber, separators } from '../core/number';
import { emit } from '../events';
import { createFormat } from '../format';
import { gridStep, type Window } from '../graph/analyse';
import { dark, light, paint, toPlane, type Palette } from '../graph/ui/draw';
import type { GeometryText } from '../i18n/geometry';
import { paintFigure } from './draw';
import { area, centers, crossed, decode, degrees, encode, equation, family, gap, isPoint, limit, meets, nameFor, nearest, perimeter, solve, type Kind, type Obj, type Placed, type Pt, type Saved, type Shape } from './model';
import { examples, fits, toolById, usable, type ExampleId, type Tool, type ToolId } from './tools';

const root = document.querySelector<HTMLElement>('[data-ca=geometry]');
if (root) start(root);

function start(root: HTMLElement): void {
  const $ = <T extends HTMLElement = HTMLElement>(s: string, from: ParentNode = root): T => from.querySelector<T>(s)!;
  const t = JSON.parse(root.dataset.text!) as GeometryText, base = root.dataset.tag!;
  const tag = navigator.languages.find((x) => x.split('-')[0] === base.split('-')[0] && x.includes('-')) ?? base, sep = separators(tag), f = createFormat(tag);
  const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(v[k] ?? m));
  const n = (x: number) => f.n(Math.abs(x) < 1e-10 ? 0 : Number(x.toPrecision(11)), 6), semi = sep.decimal === ',' ? '; ' : ', ', pair = (p: Pt) => `(${n(p.x)}${semi}${n(p.y)})`;
  const canvas = $<HTMLCanvasElement>('[data-canvas]'), live = $('[data-live]'), list = $('[data-objects]'), hint = $('[data-hint]'), note = $('[data-note]');

  let figure: Obj[] = [], at: Placed = new Map(), view = { x: [-10, 10] as [number, number], y: [-10, 10] as [number, number] }, size = { w: 0, h: 0 };
  let tool: Tool = toolById('select'), picked: number[] = [], chosen: number | null = null, ghost: Pt | null = null, dirty = false, counted = false;
  let show = { grid: true, snap: true, names: true };
  const values: Partial<Record<ToolId, number>> = {}, past: string[] = [], future: string[] = [];
  let which = 0;

  const win = (): Window => ({ x: { from: view.x[0], to: view.x[1] }, y: { from: view.y[0], to: view.y[1] }, width: size.w, height: size.h });
  const get = (id: number) => figure.find((o) => o.id === id)!;
  const free = (o: Obj) => o.k === 'point' || o.k === 'on';
  const nextId = () => (figure.at(-1)?.id ?? 0) + 1;
  let talk = 0;
  const say = (s: string) => { clearTimeout(talk); talk = window.setTimeout(() => { live.textContent = s; }, 250); };

  // ---------------------------------------------------------------- words
  const made = (o: Obj): string => { const [a, b, c] = o.of.map((i) => get(i)?.name ?? ''); return o.k === 'center' ? `${t.centers[o.v![0]!]} ${o.of.map((i) => get(i).name).join('')}` : fill(t.made[o.k], { a: a ?? '', b: b ?? '', c: c ?? '', all: o.of.map((i) => get(i).name).join('') }); };
  const line = (s: Shape & { t: 'line' }) => { const e = equation(s); if ('x' in e) return `x = ${n(e.x)}`; const m = Number(e.m.toPrecision(6)), k = Math.abs(e.n) < 1e-10 ? 0 : e.n; return `y = ${m === 0 || Math.abs(m) < 1e-10 ? n(k) : `${m === 1 ? '' : m === -1 ? '−' : `${n(m)} `}x${k ? ` ${k < 0 ? '−' : '+'} ${n(Math.abs(k))}` : ''}`}`; };
  const square = (v: string, c: number) => (Math.abs(c) < 1e-10 ? `${v}²` : `(${v} ${c < 0 ? '+' : '−'} ${n(Math.abs(c))})²`);
  const measures = (o: Obj): [string, string][] => {
    const s = at.get(o.id), { l } = t;
    if (!s) return [];
    switch (s.t) {
      case 'point': return [[l.coordinates, pair(s)]];
      case 'line': return [...(Number.isFinite(s.to - s.from) ? [[l.length, n(s.to - s.from)] as [string, string]] : []), [l.equation, line(s)]];
      case 'circle': return [[l.radius, n(s.r)], [l.circumference, n(2 * Math.PI * s.r)], [l.area, n(Math.PI * s.r * s.r)], [l.equation, `${square('x', s.c.x)} + ${square('y', s.c.y)} = ${n(s.r * s.r)}`]];
      case 'polygon': return [[l.perimeter, n(perimeter(s.p))], ...(crossed(s.p) ? [] : [[l.area, n(area(s.p))] as [string, string]])];
      case 'angle': return [[t.tools.angle, `${n(degrees(s))}°`]];
      case 'distance': return [[l.length, n(gap(s.a, s.b))]];
    }
  };
  const brief = (o: Obj): string => { const s = at.get(o.id); return !s ? '' : s.t === 'line' ? (Number.isFinite(s.to - s.from) ? n(s.to - s.from) : line(s)) : s.t === 'circle' ? `r = ${n(s.r)}` : s.t === 'polygon' ? (crossed(s.p) ? '' : n(area(s.p))) : measures(o)[0]![1]; };

  // ---------------------------------------------------------------- drawing
  let frame = 0;
  const render = () => { frame ||= requestAnimationFrame(() => { frame = 0; draw(); }); };
  /** What the next click would make, following the pointer. */
  function preview(): { list: Obj[]; at: Placed; id: number | null } {
    const none = { list: figure, at, id: null };
    if (!ghost || !picked.length || !tool.makes || tool.id === 'center') return none;
    const p = nextId(), o = p + 1, picks = tool.picks, next = picks[picked.length];
    if (tool.id === 'polygon') { const g = [...figure, { id: p, k: 'point', of: [], v: [ghost.x, ghost.y], name: '', color: 4 } as Obj, { id: o, k: 'polygon', of: [...picked, p], name: '', color: tint() } as Obj]; return { list: g, at: solve(g), id: o }; }
    if (next !== 'point' || picked.length !== picks.length - 1) return none;
    const g = [...figure, { id: p, k: 'point', of: [], v: [ghost.x, ghost.y], name: '', color: 4 } as Obj, { id: o, k: tool.makes, of: [...picked, p], ...(tool.value ? { v: [value()] } : {}), name: '', color: tint() } as Obj];
    return { list: g, at: solve(g), id: o };
  }
  function board(c: CanvasRenderingContext2D, p: Palette, clean = false): void {
    const w = win(), g = clean ? { list: figure, at, id: null } : preview(), font = getComputedStyle(root).getPropertyValue('--text') || 'sans-serif';
    paint(c, { window: w, lines: [], marks: [], pi: false, number: (x) => f.n(Number(x.toPrecision(10)), 6), font, bare: !show.grid }, p);
    const list = g.id === null ? g.list : g.list.filter((o) => o.id !== g.id! - 1);
    paintFigure(c, w, list, g.at, p, { names: show.names, chosen: new Set(clean || chosen === null ? [] : [chosen]), picked: new Set(clean ? [] : picked), ghost: g.id, font, free, value: (_, s) => (s.t === 'angle' ? `${f.n(degrees(s), 5)}°` : s.t === 'distance' ? f.n(gap(s.a, s.b), 5) : '') });
  }
  function draw(): void {
    if (!size.w) return;
    const ratio = Math.min(3, devicePixelRatio || 1), c = canvas.getContext('2d')!;
    canvas.width = Math.round(size.w * ratio); canvas.height = Math.round(size.h * ratio);
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    board(c, { ...dark, paper: getComputedStyle(canvas).backgroundColor });
  }

  // ---------------------------------------------------------------- changing the figure
  const state = (): Saved => ({ o: figure, x: view.x.map((v) => Number(v.toPrecision(8))) as [number, number], y: view.y.map((v) => Number(v.toPrecision(8))) as [number, number], ...(show.grid ? {} : { grid: 0 as const }), ...(show.snap ? {} : { snap: 0 as const }), ...(show.names ? {} : { names: 0 as const }) });
  let keep = 0;
  const store = () => { clearTimeout(keep); keep = window.setTimeout(() => { if (dirty) history.replaceState(history.state, '', encode(state())); }, 400); };
  const remember = () => { past.push(JSON.stringify(figure)); if (past.length > 100) past.shift(); future.length = 0; dirty = true; };
  function changed(words = true): void { at = solve(figure); if (words) describe(); render(); store(); if (!counted && figure.length > 2 && dirty) { counted = true; emit({ name: 'calc_complete', tool: 'geometry' }); } }
  const step = (from: string[], to: string[]) => { const s = from.pop(); if (s === undefined) return; to.push(JSON.stringify(figure)); figure = JSON.parse(s) as Obj[]; picked = []; if (chosen !== null && !figure.some((o) => o.id === chosen)) chosen = null; dirty = true; changed(); };
  let colors = 0;
  const tint = () => colors % 4;
  function make(k: Kind, of: number[], v?: number[]): Obj | null {
    if (figure.length >= limit) { note.textContent = fill(t.l.full, { n: limit }); return null; }
    const dot = isPoint(figure, { k, of }), o: Obj = { id: nextId(), k, of, ...(v ? { v } : {}), name: nameFor(figure, { k, of }), color: dot ? 4 : k === 'angle' ? 2 : k === 'distance' ? 5 : colors++ % 4 };
    figure = [...figure, o];
    at = solve(figure);
    return o;
  }
  function drop(id: number): void { const gone = family(figure, id); remember(); figure = figure.filter((o) => !gone.has(o.id)); if (chosen !== null && gone.has(chosen)) chosen = null; picked = []; changed(); }

  // ---------------------------------------------------------------- finding things under the pointer
  const places = () => Math.max(0, Math.min(8, Math.ceil(-Math.log10((view.x[1] - view.x[0]) / size.w))));
  const snapTo = (p: Pt): Pt => {
    if (!show.snap) return { x: Number(p.x.toFixed(places())), y: Number(p.y.toFixed(places())) };
    const g = gridStep(view.x[1] - view.x[0], size.w, 76), s = g / (String(Number(g.toPrecision(1))).replace(/[0.e+-]/g, '')[0] === '2' ? 4 : 5), r = (v: number) => Number((Math.round(v / s) * s).toPrecision(12)) || 0;
    return { x: r(p.x), y: r(p.y) };
  };
  const px = (d: number) => (d / (view.x[1] - view.x[0])) * size.w;
  const far = (o: Obj, p: Pt) => { const s = at.get(o.id); if (!s) return Infinity; if (s.t === 'angle') return px(gap(s.o, p)) < 34 ? 6 : Infinity; if (s.t === 'distance') return px(nearest({ t: 'line', a: s.a, d: { x: (s.b.x - s.a.x) / (gap(s.a, s.b) || 1), y: (s.b.y - s.a.y) / (gap(s.a, s.b) || 1) }, from: 0, to: gap(s.a, s.b), unit: 1 }, p)!.d); return px(nearest(s, p)?.d ?? Infinity); };
  const inside = (o: Obj, p: Pt) => { const s = at.get(o.id); if (s?.t !== 'polygon') return false; let odd = false; s.p.forEach((a, i) => { const b = s.p[(i + 1) % s.p.length]!; if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) odd = !odd; }); return odd; };
  const visible = () => figure.filter((o) => !o.off && at.get(o.id));
  const best = (from: Obj[], p: Pt, reach: number) => from.map((o) => ({ o, d: far(o, p) })).filter((q) => q.d <= reach).sort((a, b) => a.d - b.d)[0]?.o ?? null;
  /** Points come first, then lines, then the inside of shapes. */
  function hit(p: Pt, touch: boolean, ok: (o: Obj) => boolean = () => true): Obj | null {
    const all = visible().filter(ok), k = touch ? 1.7 : 1, kind = (o: Obj) => at.get(o.id)!.t;
    return best(all.filter((o) => kind(o) === 'point'), p, 14 * k) ?? best(all.filter((o) => kind(o) !== 'point'), p, 9 * k) ?? all.filter((o) => inside(o, p)).sort((a, b) => area((at.get(a.id) as Shape & { t: 'polygon' }).p) - area((at.get(b.id) as Shape & { t: 'polygon' }).p))[0] ?? null;
  }
  function crossing(p: Pt, touch: boolean): { of: [number, number]; i: number } | null {
    const near = visible().filter((o) => fits('path', at.get(o.id)) && far(o, p) < (touch ? 18 : 12)).slice(0, 8);
    let top: { of: [number, number]; i: number; d: number } | null = null;
    for (let a = 0; a < near.length; a++) for (let b = a + 1; b < near.length; b++) meets(figure, at, near[a]!, near[b]!).points.forEach((q, i) => { const d = q ? px(gap(q, p)) : Infinity; if (d < (touch ? 20 : 12) && (!top || d < top.d)) top = { of: [near[a]!.id, near[b]!.id], i, d }; });
    return top;
  }
  /** The point meant by a click: one already there, a crossing, a place on a line, or a new one. */
  function pointAt(p: Pt, touch: boolean): Obj | null {
    const old = hit(p, touch, (o) => at.get(o.id)!.t === 'point');
    if (old) return old;
    const x = crossing(p, touch);
    if (x) return make('meet', x.of, [x.i]);
    const on = best(visible().filter((o) => fits('path', at.get(o.id))), p, touch ? 15 : 9);
    if (on) return make('on', [on.id], [nearest(at.get(on.id)!, p)!.t]);
    const s = snapTo(p);
    return make('point', [], [s.x, s.y]);
  }

  // ---------------------------------------------------------------- tools
  const value = () => values[tool.id] ?? tool.value?.start ?? 0;
  function choose(id: ToolId): void {
    abandon();
    tool = toolById(id); ghost = null; note.textContent = '';
    if (id !== 'select') chosen = null;
    canvas.style.cursor = id === 'select' ? '' : 'crosshair';
    for (const b of root.querySelectorAll<HTMLElement>('[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === id));
    describe(); render();
  }
  let before: string | null = null;
  /** Corners placed for something never finished go away with it. */
  function abandon(): void { if (picked.length && before !== null) { figure = JSON.parse(before) as Obj[]; past.pop(); at = solve(figure); } picked = []; before = null; }
  function finish(): void {
    const of = picked, k = tool.makes!;
    let last: Obj | null = null;
    note.textContent = '';
    if (k === 'meet') {
      const [a, b] = of.map(get) as [Obj, Obj], m = meets(figure, at, a, b), taken = (p: Pt) => figure.some((o) => { const s = at.get(o.id); return s?.t === 'point' && gap(s, p) < 1e-9 * (1 + Math.abs(p.x) + Math.abs(p.y)); });
      m.points.forEach((p, i) => { if (p && !taken(p)) last = make('meet', [a.id, b.id], [i]); });
      if (!m.points.some(Boolean)) { abandon(); note.textContent = t.l.apart; say(t.l.apart); changed(); return; }
    } else if (k === 'tangent') {
      const p = at.get(of[0]!) as Shape & Pt, c = at.get(of[1]!) as Shape & { c: Pt; r: number }, d = gap(p, c.c);
      if (d < c.r * (1 - 1e-9)) { abandon(); note.textContent = t.l.inside; say(t.l.inside); changed(); return; }
      last = make(k, of, [0]);
      if (d > c.r * (1 + 1e-9)) make(k, of, [1]);
    } else last = make(k, of, tool.value ? [value()] : k === 'center' ? [which] : undefined);
    picked = []; before = null; ghost = null;
    if (last) { chosen = (last as Obj).id; say(`${made(last)}. ${brief(last)}`); }
    changed();
  }
  /** One more piece for the tool in hand. */
  function take(o: Obj): void {
    if (tool.id === 'polygon') {
      if (picked.length > 2 && o.id === picked[0]) { finish(); return; }
      if (!picked.includes(o.id)) picked.push(o.id);
    } else if (!picked.includes(o.id)) picked.push(o.id);
    if (tool.id !== 'polygon' && picked.length === tool.picks.length) finish(); else { say(fill(t.l.chosen, { list: picked.map((i) => get(i).name).join(', ') })); changed(); }
  }
  function click(p: Pt, touch: boolean): void {
    if (tool.id === 'select') { chosen = hit(p, touch)?.id ?? null; if (chosen !== null) say(`${made(get(chosen))}. ${brief(get(chosen))}`); describe(); render(); return; }
    const snapshot = JSON.stringify(figure), next = tool.id === 'polygon' ? 'point' : tool.picks[picked.length]!;
    if (tool.id === 'point') { const had = figure.length, o = pointAt(p, touch); if (!o) return; if (figure.length > had) { const now = figure; figure = JSON.parse(snapshot) as Obj[]; remember(); figure = now; } chosen = o.id; say(`${made(o)} ${o.name}. ${brief(o)}`); changed(); return; }
    if (tool.id === 'meet' && !picked.length) { const x = crossing(p, touch); if (x) { remember(); const o = make('meet', x.of, [x.i]); if (o) { chosen = o.id; say(made(o)); } changed(); return; } }
    const o = next === 'point' ? pointAt(p, touch) : hit(p, touch, (q) => usable(next, q, at) && !picked.includes(q.id));
    if (!o) { note.textContent = t.how[tool.id]; return; }
    begin(snapshot);
    take(o);
  }
  const begin = (snapshot: string) => { if (!picked.length) { const now = figure; figure = JSON.parse(snapshot) as Obj[]; remember(); figure = now; before = snapshot; } };

  // ---------------------------------------------------------------- lists and fields
  function button(label: string, path: string): HTMLButtonElement { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', label); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`; return b; }
  function describe(): void {
    hint.textContent = t.how[tool.id] + (picked.length ? ` ${fill(t.l.chosen, { list: picked.map((i) => get(i).name).join(', ') })}.` : '');
    $('[data-close]').hidden = !(tool.id === 'polygon' && picked.length > 2);
    $('[data-place]').hidden = tool.id !== 'point';
    $('[data-which]').hidden = tool.id !== 'center';
    const box = $('[data-value-box]');
    box.hidden = !tool.value;
    if (tool.value) { $('[data-value-name]', box).textContent = t.values[tool.value.key]; const i = $<HTMLInputElement>('input', box); if (i !== document.activeElement) i.value = f.plain(value()); }
    const next = tool.id === 'select' ? null : tool.id === 'polygon' ? 'point' : tool.picks[picked.length] ?? null;
    const focused = (document.activeElement as HTMLElement | null)?.dataset.focus;
    $('[data-none]').hidden = figure.length > 0;
    list.replaceChildren(...figure.map((o) => {
      const li = document.createElement('li'), main = document.createElement('button'), name = document.createElement('bdi'), what = document.createElement('span'), val = document.createElement('bdi'), words = made(o);
      li.dataset.color = String(o.color); li.toggleAttribute('data-off', !!o.off); li.toggleAttribute('data-active', o.id === chosen || picked.includes(o.id));
      main.type = 'button'; main.dataset.focus = `o${o.id}`; main.className = 'ca-object'; name.textContent = o.name; what.textContent = at.get(o.id) ? words : `${words}. ${t.l.missing}`; val.dir = 'ltr'; val.textContent = brief(o);
      main.append(name, what, val);
      main.setAttribute('aria-pressed', String(o.id === chosen || picked.includes(o.id)));
      // With a tool in hand, the list also works to choose: no pointer needed.
      main.disabled = !!next && !usable(next, o, at);
      main.addEventListener('click', () => { if (next) { begin(JSON.stringify(figure)); take(o); } else { chosen = chosen === o.id ? null : o.id; describe(); render(); } });
      const eye = button(fill(o.off ? t.l.show : t.l.hide, { name: o.name }), 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.200a2.800 2.800 0 1 0 0 5.600 2.800 2.800 0 0 0 0-5.600z'), bin = button(fill(t.l.drop, { name: o.name }), 'm6 6 12 12M18 6 6 18');
      eye.dataset.focus = `e${o.id}`; eye.addEventListener('click', () => { remember(); figure = figure.map((q) => { if (q.id !== o.id) return q; const { off, ...rest } = q; return off ? rest : { ...rest, off: 1 as const }; }); changed(); });
      bin.addEventListener('click', () => { drop(o.id); canvas.focus({ preventScroll: true }); });
      li.append(main, eye, bin);
      return li;
    }));
    if (focused) list.querySelector<HTMLElement>(`[data-focus="${focused}"]`)?.focus({ preventScroll: true });
    inspect();
    for (const [k, on] of [['undo', past.length], ['redo', future.length], ['clear', figure.length]] as const) $<HTMLButtonElement>(`[data-act=${k}]`).disabled = !on;
    canvas.setAttribute('aria-label', fill(t.l.canvas, { n: figure.length, list: visible().slice(0, 12).map((o) => `${o.name}: ${made(o)} ${brief(o)}`).join('; ') }));
  }
  function inspect(): void {
    const box = $('[data-inspect]'), o = chosen === null ? null : get(chosen), s = o && at.get(o.id);
    box.hidden = !o;
    if (!o) return;
    $('h2', box).textContent = `${o.name} `;
    $('[data-made]', box).textContent = made(o);
    $('[data-measures]', box).replaceChildren(...measures(o).map(([k, v]) => { const d = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'), b = document.createElement('bdi'); b.dir = 'ltr'; dt.textContent = k; b.textContent = v; dd.append(b); d.append(dt, dd); return d; }));
    $('[data-trouble]', box).textContent = !s ? t.l.missing : s.t === 'polygon' && crossed(s.p) ? t.l.crossed : '';
    const name = { compass: t.values.radius, regular: t.values.sides, rotate: t.values.degrees, scale: t.values.factor }[o.k as 'compass'], fields = o.k === 'point' ? [['x', 0], ['y', 1]] as const : name ? [[name, 0]] as const : [], host = $('[data-edit]', box);
    if (host.dataset.for === `${o.id}${o.k}` && host.contains(document.activeElement)) return;
    host.dataset.for = `${o.id}${o.k}`;
    host.replaceChildren(...fields.map(([label, i]) => {
      const l = document.createElement('label'), input = document.createElement('input');
      Object.assign(input, { type: 'text', value: f.plain(Number(o.v![i]!.toPrecision(10))), autocomplete: 'off' }); input.dir = 'ltr';
      l.append(label, input);
      input.addEventListener('change', () => { const v = read(input, o.k === 'regular' ? toolById('regular') : o.k === 'compass' ? toolById('compass') : null); if (v === null || (o.k === 'scale' && v === 0)) return; remember(); figure = figure.map((q) => (q.id === o.id ? { ...q, v: q.v!.map((z, k) => (k === i ? v : z)) } : q)); changed(); });
      return l;
    }));
  }
  function read(input: HTMLInputElement, q: Tool | null): number | null {
    let v: number | null = null;
    try { v = parseNumber(input.value, sep); } catch (e) { if (!(e instanceof CalcError)) throw e; }
    const b = q?.value, ok = v !== null && Math.abs(v) <= 1e6 && (!b || ((b.min === undefined || v >= b.min) && (b.max === undefined || v <= b.max) && (!b.whole || Number.isInteger(v))));
    input.toggleAttribute('aria-invalid', !ok);
    if (!ok) { note.textContent = t.l.badValue; say(t.l.badValue); } else note.textContent = '';
    return ok ? v : null;
  }

  // ---------------------------------------------------------------- moving around
  const even = (x: [number, number], c = (view.y[0] + view.y[1]) / 2): [number, number] => { const h = ((x[1] - x[0]) * size.h) / size.w / 2; return [c - h, c + h]; };
  function look(x: [number, number], y: [number, number]): void { const w = x[1] - x[0]; if (!(w > 1e-5 && w < 1e7) || Math.max(...x.map(Math.abs), ...y.map(Math.abs)) > 1e8) return; view = { x, y }; dirty ||= figure.length > 0; render(); store(); }
  function zoom(k: number, sx = size.w / 2, sy = size.h / 2): void { const [cx, cy] = toPlane(win(), sx, sy); look([cx - (cx - view.x[0]) * k, cx + (view.x[1] - cx) * k], [cy - (cy - view.y[0]) * k, cy + (view.y[1] - cy) * k]); }
  /** Shows the whole drawing, or the usual window when there is none. */
  function home(): void {
    const pts = visible().flatMap((o): Pt[] => { const s = at.get(o.id)!; return s.t === 'point' ? [s] : s.t === 'circle' ? [{ x: s.c.x - s.r, y: s.c.y - s.r }, { x: s.c.x + s.r, y: s.c.y + s.r }] : s.t === 'polygon' ? s.p : []; }).filter((p) => Math.abs(p.x) + Math.abs(p.y) < 1e6);
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), a = pts.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : [-10, 10, -5, 5], half = Math.max((a[1]! - a[0]!) / 2, (((a[3]! - a[2]!) / 2) * size.w) / size.h, pts.length ? 1 : 0) * (pts.length ? (size.w < 520 ? 1.5 : 1.25) : 1), cx = (a[0]! + a[1]!) / 2, x: [number, number] = [cx - half, cx + half];
    look(x, even(x, (a[2]! + a[3]!) / 2));
  }
  const pointers = new Map<number, [number, number]>();
  let grab: { view: typeof view; at: [number, number]; gap: number; moved: boolean; own: Obj | null; was: Map<number, number[]>; shot: string } | null = null;
  const local = (e: PointerEvent | WheelEvent): [number, number] => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const plane = (q: [number, number]): Pt => { const [x, y] = toPlane(win(), ...q); return { x, y }; };
  const middle = (): [number, number] => { const p = [...pointers.values()]; return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; };
  const wide = () => { const [a, b] = [...pointers.values()]; return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0; };
  /** The loose points an object hangs from: dragging it moves them all. */
  const anchors = (o: Obj): Obj[] => { const out = new Set<Obj>(), go = (q: Obj) => { if (q.k === 'point') out.add(q); else q.of.forEach((i) => go(get(i))); }; go(o); return [...out]; };
  function hold(touch: boolean): void {
    const one = pointers.size === 1 && !grab, o = one ? hit(plane(middle()), touch, (q) => (tool.id === 'select' ? true : free(q))) : null;
    grab = { view, at: middle(), gap: wide(), moved: grab?.moved ?? false, own: o && (o.k === 'on' || anchors(o).length) && !['angle', 'distance'].includes(o.k) ? o : null, was: new Map(o ? (o.k === 'on' ? [o] : anchors(o)).map((q) => [q.id, q.v!]) : []), shot: JSON.stringify(figure) };
  }
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, local(e)); hold(e.pointerType !== 'mouse'); });
  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) {
      if (e.pointerType !== 'mouse') return;
      const p = plane(local(e)), o = hit(p, false);
      if (tool.id === 'select') canvas.style.cursor = o ? 'move' : '';
      ghost = picked.length ? snapTo(p) : null;
      if (picked.length) { const near = o && at.get(o.id)!.t === 'point' ? (at.get(o.id) as Shape & Pt) : null; if (near) ghost = { x: near.x, y: near.y }; render(); }
      return;
    }
    pointers.set(e.pointerId, local(e));
    const g = grab!, m = middle(), dx = m[0] - g.at[0], dy = m[1] - g.at[1];
    if (!g.moved && Math.hypot(dx, dy) < (e.pointerType === 'mouse' ? 4 : 9) && Math.abs(wide() - g.gap) < 6) return;
    if (g.own && pointers.size === 1) {
      if (!g.moved) { if (picked.length) { g.own = null; g.moved = true; return; } remember(); chosen = g.own.id; describe(); }
      g.moved = true;
      const p = plane(m), u = (view.x[1] - view.x[0]) / size.w, own = g.own;
      if (own.k === 'on') { const s = at.get(own.of[0]!), q = s && nearest(s, p); if (q) figure = figure.map((o) => (o.id === own.id ? { ...o, v: [q.t] } : o)); } else if (own.k === 'point') { const q = snapTo(p); figure = figure.map((o) => (o.id === own.id ? { ...o, v: [q.x, q.y] } : o)); } else { const d = show.snap ? snapTo({ x: dx * u, y: -dy * u }) : { x: dx * u, y: -dy * u }; figure = figure.map((o) => { const w = g.was.get(o.id); return w && o.k === 'point' ? { ...o, v: [Number((w[0]! + d.x).toPrecision(12)), Number((w[1]! + d.y).toPrecision(12))] } : o; }); }
      at = solve(figure);
      touchUp();
      render();
      return;
    }
    g.moved = true;
    const k = g.gap && wide() ? g.gap / wide() : 1, w = { ...win(), x: { from: g.view.x[0], to: g.view.x[1] }, y: { from: g.view.y[0], to: g.view.y[1] } }, [cx, cy] = toPlane(w, ...g.at), u = ((w.x.to - w.x.from) / size.w) * k;
    look([cx - m[0] * u, cx + (size.w - m[0]) * u], [cy - (size.h - m[1]) * u, cy + m[1] * u]);
  });
  /** While dragging, only the figures change: rebuilding the list would be wasteful. */
  function touchUp(): void { figure.forEach((o, i) => { const v = list.children[i]?.querySelector('bdi:last-child'); if (v) v.textContent = brief(o); }); inspect(); }
  const release = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return;
    const g = grab;
    if (pointers.size) { hold(false); grab!.moved = true; return; }
    grab = null;
    if (!g) return;
    if (!g.moved && e.type === 'pointerup') click(plane(local(e)), e.pointerType !== 'mouse');
    else if (g.own) { changed(); say(`${get(g.own.id).name}: ${brief(get(g.own.id))}`); }
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (ghost) { ghost = null; render(); } });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const d = (e.deltaY || e.deltaX) * (e.deltaMode === 1 ? 18 : 1); zoom(Math.exp(Math.max(-120, Math.min(120, d)) * (e.ctrlKey ? 0.01 : 0.0022)), ...local(e)); }, { passive: false });
  canvas.addEventListener('keydown', (e) => {
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], o = chosen === null ? null : get(chosen);
    if (move && o && free(o)) {
      const g = gridStep(view.x[1] - view.x[0], size.w, 76) / (e.shiftKey ? 1 : 10);
      remember();
      if (o.k === 'point') figure = figure.map((q) => (q === o ? { ...q, v: [Number((q.v![0]! + move[0]! * g).toPrecision(12)), Number((q.v![1]! + move[1]! * g).toPrecision(12))] } : q));
      else { const p = at.get(o.id) as Shape & Pt, s = at.get(o.of[0]!), q = s && p && nearest(s, { x: p.x + move[0]! * g, y: p.y + move[1]! * g }); if (q) figure = figure.map((z) => (z === o ? { ...z, v: [q.t] } : z)); }
      changed(); say(`${o.name}: ${brief(get(o.id))}`);
    } else if (move) { const k = e.shiftKey ? 0.25 : 0.08, dx = move[0]! * k * (view.x[1] - view.x[0]), dy = move[1]! * k * (view.y[1] - view.y[0]); look([view.x[0] + dx, view.x[1] + dx], [view.y[0] + dy, view.y[1] + dy]); } else if (e.key === '+' || e.key === '=') zoom(0.8); else if (e.key === '-') zoom(1.25); else if (e.key === '0') home(); else if ((e.key === 'Delete' || e.key === 'Backspace') && o) drop(o.id); else if (e.key === 'Enter' && tool.id === 'polygon' && picked.length > 2) finish(); else if (e.key === 'Escape') { if (picked.length) { abandon(); changed(); } else choose('select'); } else return;
    e.preventDefault();
  });
  root.addEventListener('keydown', (e) => { if (!(e.ctrlKey || e.metaKey) || (e.target as Element).matches('input')) return; const k = e.key.toLowerCase(); if (k === 'z' || k === 'y') { e.preventDefault(); acts[k === 'y' || e.shiftKey ? 'redo' : 'undo']!(); } });

  // ---------------------------------------------------------------- buttons
  function save(p: Palette): void {
    const scale = Math.max(2, 1600 / size.w), out = document.createElement('canvas'), c = out.getContext('2d')!;
    out.width = Math.round(size.w * scale); out.height = Math.round(size.h * scale);
    c.scale(scale, scale);
    board(c, p, true);
    const bytes = Uint8Array.from(atob(out.toDataURL('image/png').split(',')[1]!), (q) => q.charCodeAt(0)), url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' })), a = Object.assign(document.createElement('a'), { href: url, download: 'abaco-geometry.png' });
    root.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    emit({ name: 'result_copy', tool: 'geometry' });
  }
  const acts: Record<string, () => void> = {
    undo: () => { if (picked.length) { abandon(); changed(); } else step(past, future); }, redo: () => step(future, past),
    clear: () => { if (!figure.length) return; abandon(); remember(); figure = []; picked = []; chosen = null; changed(); canvas.focus({ preventScroll: true }); },
    in: () => zoom(0.7), out: () => zoom(1 / 0.7), home, light: () => save(light), dark: () => save(dark), close: finish,
    place: () => {
      const i = $<HTMLInputElement>('[data-place] input'), parts = i.value.replace(/[()]/g, '').split(sep.decimal === ',' ? /\s*;\s*|\s+/ : /\s*[;,]\s*|\s+/).filter(Boolean);
      let v: number[] = [];
      try { v = parts.map((q) => parseNumber(q, sep)); } catch (e) { if (!(e instanceof CalcError)) throw e; }
      const ok = v.length === 2 && v.every((q) => Math.abs(q) <= 1e6);
      i.toggleAttribute('aria-invalid', !ok);
      if (!ok) { note.textContent = fill(t.l.badPlace, { example: `3${semi}${f.n(-1.5)}` }); say(note.textContent); return; }
      note.textContent = ''; remember(); const o = make('point', [], v); if (o) { chosen = o.id; say(`${o.name} ${brief(o)}`); } i.value = ''; changed();
    },
  };
  function group(id: string): void { for (const b of root.querySelectorAll<HTMLElement>('[data-group-to]')) b.setAttribute('aria-pressed', String(b.dataset.groupTo === id)); for (const el of root.querySelectorAll<HTMLElement>('[data-tools]')) el.hidden = el.dataset.tools !== id; }
  root.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('button');
    if (!b) return;
    if (b.dataset.act) acts[b.dataset.act]?.();
    else if (b.dataset.tool) choose(b.dataset.tool as ToolId);
    else if (b.dataset.groupTo) group(b.dataset.groupTo);
    else if (b.dataset.figure) { abandon(); if (figure.length) remember(); figure = structuredClone(examples[b.dataset.figure as ExampleId]) as Obj[]; colors = 0; chosen = null; dirty = true; choose('select'); changed(); home(); canvas.scrollIntoView({ block: 'nearest' }); }
  });
  $<HTMLInputElement>('[data-value-box] input').addEventListener('change', (e) => { const v = read(e.target as HTMLInputElement, tool); if (v !== null && !(tool.id === 'scale' && v === 0)) values[tool.id] = v; });
  $('[data-place] input').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); acts.place!(); } });
  $<HTMLSelectElement>('[data-which] select').addEventListener('change', (e) => { which = Math.max(0, centers.indexOf((e.target as HTMLSelectElement).value as 'centroid')); });
  for (const k of ['grid', 'snap', 'names'] as const) $<HTMLInputElement>(`[data-show-${k}]`).addEventListener('change', (e) => { show = { ...show, [k]: (e.target as HTMLInputElement).checked }; dirty = true; render(); store(); });

  function load(s: Saved): void { figure = s.o; view = { x: s.x, y: s.y }; show = { grid: s.grid !== 0, snap: s.snap !== 0, names: s.names !== 0 }; for (const k of ['grid', 'snap', 'names'] as const) $<HTMLInputElement>(`[data-show-${k}]`).checked = show[k]; past.length = future.length = 0; picked = []; chosen = null; at = solve(figure); }
  const kept = decode(location.hash);
  let first = true;
  if (kept) load(kept); else { figure = structuredClone(examples.euler) as Obj[]; at = solve(figure); }
  window.addEventListener('hashchange', () => { const s = decode(location.hash); if (s) { load(s); view.y = even(view.x); changed(); } });
  new ResizeObserver(() => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h || (w === size.w && h === size.h)) return; size = { w, h }; if (first && !kept) home(); else view.y = even(view.x); first = false; dirty = dirty && true; draw(); }).observe(canvas);
  new MutationObserver(render).observe(document.documentElement, { attributeFilter: ['data-ca-theme'] });
  void document.fonts?.ready.then(render);
  group('draw'); choose('select'); changed();
  root.setAttribute('data-booted', '');
  emit({ name: 'app_open', tool: 'geometry' });
}
