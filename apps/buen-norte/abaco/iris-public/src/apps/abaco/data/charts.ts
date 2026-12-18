import { gridStep } from '../graph/analyse';
import type { Box, Class, Pair } from './stats';

/** Plain colours, so the same drawing works on the page and as a saved image. */
export interface Ink { paper: string; ink: string; soft: string; rule: string; main: string; second: string; warn: string }
export const onDark: Ink = { paper: '#3d252d', ink: '#f8ecdc', soft: '#dfc3b2', rule: '#f8ecdc2b', main: '#efb27c', second: '#8fcbdc', warn: '#f09a94' };
export const onLight: Ink = { paper: '#fbf6ee', ink: '#38232a', soft: '#6b4f51', rule: '#38232a2b', main: '#a35418', second: '#1f6a80', warn: '#ad3f3a' };
export interface Frame { w: number; n: (x: number) => string; ink: Ink; font: string; title: string; xName?: string; yName?: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r = (x: number) => Math.round(x * 10) / 10;
const cut = (s: string, n: number) => ([...s].length > n ? `${[...s].slice(0, n - 1).join('')}…` : s);
const svg = (f: Frame, h: number, inside: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(f.w)} ${h}" role="img" aria-label="${esc(f.title)}" direction="ltr" font-family="${esc(f.font)}" font-size="14">${inside}</svg>`;
const text = (x: number, y: number, s: string, color: string, anchor = 'middle', extra = '') => `<text x="${r(x)}" y="${r(y)}" text-anchor="${anchor}" fill="${color}"${extra}>${esc(s)}</text>`;
export interface Axis { from: number; to: number; step: number }
/** Round ends that hold every value. */
export function axis(lo: number, hi: number, pixels: number, gap: number, zero = false): Axis {
  if (zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
  if (!(hi > lo)) { const d = Math.abs(lo) * 0.1 || 1; lo -= d; hi += d; }
  const step = gridStep(hi - lo, pixels, gap), t = (x: number) => Number(x.toPrecision(12));
  return { from: t(Math.floor(lo / step + 1e-9) * step), to: t(Math.ceil(hi / step - 1e-9) * step), step };
}
const ticks = (a: Axis) => Array.from({ length: Math.round((a.to - a.from) / a.step) + 1 }, (_, i) => Number((a.from + i * a.step).toPrecision(12)));
const whole = (a: Axis): Axis => (a.step < 1 ? { from: 0, to: Math.max(1, Math.ceil(a.to)), step: 1 } : a);

export function histogram(c: readonly Class[], f: Frame): string {
  const h = Math.min(380, Math.max(260, f.w * 0.6)), L = 52, R = 10, T = 14, B = f.xName ? 58 : 36, iw = f.w - L - R, ih = h - T - B, top = whole(axis(0, Math.max(...c.map((q) => q.n)), ih, 48, true)), lo = c[0]!.from, hi = c.at(-1)!.to;
  const X = (x: number) => L + ((x - lo) / (hi - lo)) * iw, Y = (y: number) => T + ih - (y / top.to) * ih, every = Math.max(1, Math.ceil(((c.length + 1) * Math.max(44, 9 * Math.max(...c.map((q) => f.n(q.from).length)))) / iw));
  return svg(f, h, ticks(top).map((y) => `<path d="M${L} ${r(Y(y))}H${r(f.w - R)}" stroke="${f.ink.rule}"/>${text(L - 8, Y(y) + 5, f.n(y), f.ink.soft, 'end')}`).join('')
    + c.map((q) => (q.n ? `<path d="M${r(X(q.from) + 1)} ${r(Y(0))}V${r(Y(q.n))}H${r(Math.max(X(q.from) + 2, X(q.to) - 1))}V${r(Y(0))}z" fill="${f.ink.main}"><title>${esc(`${f.n(q.from)} – ${f.n(q.to)}: ${f.n(q.n)}`)}</title></path>` : '')).join('')
    + `<path d="M${L} ${r(Y(0))}H${r(f.w - R)}" stroke="${f.ink.soft}"/>` + [...c.map((q) => q.from), hi].map((x, i) => (i % every ? '' : text(X(x), T + ih + 20, f.n(x), f.ink.soft))).join('') + (f.xName ? text(L + iw / 2, h - 8, cut(f.xName, 48), f.ink.ink) : ''));
}
export function bars(items: readonly { value: string; n: number }[], f: Frame): string {
  const row = 34, wide = Math.min(f.w * 0.36, 12 + 8 * Math.max(...items.map((q) => [...q.value].length))), L = Math.max(44, wide), R = 54, h = items.length * row + 10, most = Math.max(...items.map((q) => q.n)), k = (f.w - L - R) / most, fit = Math.max(4, Math.floor((L - 10) / 7.5));
  return svg(f, h, items.map((q, i) => { const y = 5 + i * row; return `${text(L - 10, y + 22, cut(q.value, fit), f.ink.ink, 'end')}<path d="M${r(L)} ${y + 5}H${r(L + q.n * k)}V${y + row - 5}H${r(L)}z" fill="${f.ink.main}"><title>${esc(`${q.value}: ${f.n(q.n)}`)}</title></path>${text(L + q.n * k + 8, y + 22, f.n(q.n), f.ink.soft, 'start')}`; }).join(''));
}
export function boxes(list: readonly { name: string; box: Box }[], f: Frame): string {
  const named = list.length > 1, row = named ? 84 : 116, T = 8, B = 40, L = 16, R = 16, h = T + list.length * row + B, all = list.flatMap(({ box }) => [box.low, box.high, ...box.outliers]), a = axis(Math.min(...all), Math.max(...all), f.w - L - R, 84), X = (x: number) => L + ((x - a.from) / (a.to - a.from)) * (f.w - L - R), end = h - B;
  return svg(f, h, ticks(a).map((x) => `<path d="M${r(X(x))} ${T}V${end}" stroke="${f.ink.rule}"/>${text(Math.min(f.w - 18, Math.max(18, X(x))), end + 21, f.n(x), f.ink.soft)}`).join('')
    + list.map(({ name, box: b }, i) => {
      const y = T + i * row + (named ? 52 : row / 2), half = named ? 19 : 30;
      return (named ? `<text x="${L}" y="${y - half - 9}" fill="${f.ink.ink}" stroke="${f.ink.paper}" stroke-width="5" paint-order="stroke">${esc(cut(name, Math.floor(f.w / 9)))}</text>` : '')
        + `<g stroke="${f.ink.main}" stroke-width="2" fill="none"><path d="M${r(X(b.low))} ${y}H${r(X(b.q1))}M${r(X(b.q3))} ${y}H${r(X(b.high))}M${r(X(b.low))} ${y - half / 2}v${half}M${r(X(b.high))} ${y - half / 2}v${half}"/><path d="M${r(X(b.q1))} ${y - half}H${r(X(b.q3))}V${y + half}H${r(X(b.q1))}z" fill="${f.ink.main}" fill-opacity=".28"/></g><path d="M${r(X(b.median))} ${y - half}v${half * 2}" stroke="${f.ink.ink}" stroke-width="3"/>`
        + b.outliers.slice(0, 400).map((x) => `<circle cx="${r(X(x))}" cy="${y}" r="4.500" fill="none" stroke="${f.ink.warn}" stroke-width="2"><title>${esc(f.n(x))}</title></circle>`).join('');
    }).join(''));
}
export function scatter(p: readonly Pair[], curve: ((x: number) => number) | null, f: Frame, extra?: Pair): string {
  const h = Math.min(440, Math.max(290, f.w * 0.7)), xs = p.map((q) => q.x), ys = p.map((q) => q.y), T = 14, B = 58, R = 14;
  if (extra) { xs.push(extra.x); ys.push(extra.y); }
  const y = axis(Math.min(...xs.length ? ys : [0]), Math.max(...ys), h - T - B, 52), L = Math.max(44, 18 + 8 * Math.max(...ticks(y).map((v) => f.n(v).length))) + 18, x = axis(Math.min(...xs), Math.max(...xs), f.w - L - R, 78), X = (v: number) => L + ((v - x.from) / (x.to - x.from)) * (f.w - L - R), Y = (v: number) => h - B - ((v - y.from) / (y.to - y.from)) * (h - T - B);
  // The trend only where there are data, and only while it stays inside.
  let d = '', down = false;
  if (curve) { const lo = Math.min(...xs), hi = Math.max(...xs); for (let i = 0; i <= 160; i++) { const v = lo + ((hi - lo) * i) / 160, u = curve(v), ok = Number.isFinite(u) && u >= y.from && u <= y.to; if (ok) d += `${down ? 'L' : 'M'}${r(X(v))} ${r(Y(u))}`; down = ok; } }
  const small = p.length > 400 ? 2.2 : p.length > 120 ? 3.2 : 4.6, shown = p.length > 4000 ? p.filter((_, i) => i % Math.ceil(p.length / 4000) === 0) : p;
  return svg(f, h, ticks(y).map((v) => `<path d="M${L} ${r(Y(v))}H${r(f.w - R)}" stroke="${f.ink.rule}"/>${text(L - 8, Y(v) + 5, f.n(v), f.ink.soft, 'end')}`).join('') + ticks(x).map((v) => `<path d="M${r(X(v))} ${T}V${h - B}" stroke="${f.ink.rule}"/>${text(X(v), h - B + 21, f.n(v), f.ink.soft)}`).join('')
    + `<g fill="${f.ink.main}" fill-opacity="${p.length > 120 ? 0.6 : 0.9}">${shown.map((q) => `<circle cx="${r(X(q.x))}" cy="${r(Y(q.y))}" r="${small}"/>`).join('')}</g>` + (d ? `<path d="${d}" fill="none" stroke="${f.ink.second}" stroke-width="2.800" stroke-linejoin="round" stroke-linecap="round"/>` : '')
    + (extra ? `<circle cx="${r(X(extra.x))}" cy="${r(Y(extra.y))}" r="7" fill="${f.ink.paper}" stroke="${f.ink.ink}" stroke-width="2.500"/>` : '')
    + text(L + (f.w - L - R) / 2, h - 8, cut(f.xName ?? 'x', 48), f.ink.ink) + text(14, T + (h - T - B) / 2, cut(f.yName ?? 'y', 34), f.ink.ink, 'middle', ` transform="rotate(-90 14 ${r(T + (h - T - B) / 2)})"`));
}
