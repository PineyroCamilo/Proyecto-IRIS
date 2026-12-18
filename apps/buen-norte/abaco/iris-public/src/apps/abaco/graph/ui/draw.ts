import { gridStep, type Break, type Window } from '../analyse';

export interface Palette { paper: string; ink: string; soft: string; minor: string; major: string; axis: string; curves: readonly string[] }
// Six hues told apart by lightness too. The plate is dark in both modes; the
// light set is for saved images and for the expressions on the wall.
export const dark: Palette = { paper: '#3d252d', ink: '#f8ecdc', soft: '#dfc3b2', minor: '#f8ecdc12', major: '#f8ecdc2b', axis: '#f8ecdcb0', curves: ['#efb27c', '#8fcbdc', '#b9d695', '#f09a94', '#f8ecdc', '#cdb2ee'] };
export const light: Palette = { paper: '#fbf6ee', ink: '#38232a', soft: '#6b4f51', minor: '#38232a12', major: '#38232a2b', axis: '#38232ab0', curves: ['#a35418', '#1f6a80', '#4d7130', '#ad3f3a', '#38232a', '#74509f'] };

export interface Drawn { color: number; active: boolean; strokes: [number, number][][]; breaks: Break[]; point?: { x: number; y: number; name: string | null }; vertical?: number }
export interface Mark { x: number; y: number; color: number; label?: string }
export interface Scene { window: Window; lines: Drawn[]; marks: Mark[]; pi: boolean; number: (n: number) => string; font: string; areas?: [number, number][][]; bare?: boolean }

export const toScreen = (w: Window, x: number, y: number): [number, number] => [((x - w.x.from) / (w.x.to - w.x.from)) * w.width, ((w.y.to - y) / (w.y.to - w.y.from)) * w.height];
export const toPlane = (w: Window, px: number, py: number): [number, number] => [w.x.from + (px / w.width) * (w.x.to - w.x.from), w.y.to - (py / w.height) * (w.y.to - w.y.from)];

/** 3π/4, −π, 2π… from a number of twelfths. */
export function piLabel(twelfths: number): string {
  const n = Math.abs(twelfths), g = [12, 6, 4, 3, 2, 1].find((d) => n % d === 0 && 12 % d === 0)!, a = n / g, b = 12 / g;
  return n === 0 ? '0' : `${twelfths < 0 ? '−' : ''}${a === 1 ? '' : a}π${b === 1 ? '' : `/${b}`}`;
}

export function paint(c: CanvasRenderingContext2D, s: Scene, p: Palette): void {
  const w = s.window, at = (x: number, y: number) => toScreen(w, x, y);
  c.direction = 'ltr'; // signs stay in front of the figures in every language
  c.fillStyle = p.paper;
  c.fillRect(0, 0, w.width, w.height);
  if (s.bare) return;
  const sx = gridStep(w.x.to - w.x.from, w.width, 76, s.pi), sy = gridStep(w.y.to - w.y.from, w.height, 60);

  // ---- grid
  c.lineWidth = 1;
  const rule = (step: number, vertical: boolean, color: string) => {
    const r = vertical ? w.x : w.y;
    c.strokeStyle = color;
    c.beginPath();
    for (let k = Math.ceil(r.from / step); k * step <= r.to; k++) {
      const [x, y] = at(vertical ? k * step : 0, vertical ? 0 : k * step), q = Math.round(vertical ? x : y) + 0.5;
      if (vertical) { c.moveTo(q, 0); c.lineTo(q, w.height); } else { c.moveTo(0, q); c.lineTo(w.width, q); }
    }
    c.stroke();
  };
  const split = (step: number) => (String(step).replace(/[0.e+-]/g, '')[0] === '2' ? 4 : 5);
  if (!s.pi) rule(sx / split(Number(sx.toPrecision(1))), true, p.minor);
  rule(sy / split(Number(sy.toPrecision(1))), false, p.minor);
  rule(sx, true, p.major);
  rule(sy, false, p.major);
  const [ox, oy] = at(0, 0).map(Math.round) as [number, number];
  c.strokeStyle = p.axis;
  c.lineWidth = 1.4;
  c.beginPath();
  if (ox >= 0 && ox <= w.width) { c.moveTo(ox + 0.5, 0); c.lineTo(ox + 0.5, w.height); }
  if (oy >= 0 && oy <= w.height) { c.moveTo(0, oy + 0.5); c.lineTo(w.width, oy + 0.5); }
  c.stroke();

  // ---- areas against the axis
  for (const area of s.areas ?? []) if (area.length > 1) {
    c.beginPath();
    c.moveTo(...at(area[0]![0], 0));
    for (const [x, y] of area) c.lineTo(...at(x, y));
    c.lineTo(...at(area.at(-1)![0], 0));
    c.closePath();
    c.globalAlpha = 0.26;
    c.fillStyle = p.curves[0]!;
    c.fill();
    c.globalAlpha = 1;
  }

  // ---- curves
  c.lineCap = c.lineJoin = 'round';
  const dot = (x: number, y: number, color: string, full: boolean, r = 4.5) => { const [a, b] = at(x, y); c.beginPath(); c.arc(a, b, r, 0, 7); c.fillStyle = full ? color : p.paper; c.fill(); c.lineWidth = 2; c.strokeStyle = color; c.stroke(); };
  for (const l of [...s.lines].sort((a, b) => Number(a.active) - Number(b.active))) {
    const color = p.curves[l.color % p.curves.length]!;
    c.strokeStyle = color;
    if (l.vertical !== undefined) { const [x] = at(l.vertical, 0); c.lineWidth = l.active ? 3.2 : 2.4; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, w.height); c.stroke(); }
    c.globalAlpha = 0.6;
    c.lineWidth = 1.2;
    c.setLineDash([5, 6]);
    c.beginPath();
    for (const b of l.breaks) if (b.kind === 'asymptote') { const [x] = at(b.x, 0); c.moveTo(x, 0); c.lineTo(x, w.height); }
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
    c.lineWidth = l.active ? 3.2 : 2.4;
    c.beginPath();
    for (const stroke of l.strokes) stroke.forEach(([x, y], i) => { const [a, b] = at(x, y); if (i) c.lineTo(a, b); else c.moveTo(a, b); });
    c.stroke();
    // Filled where the curve has a value, hollow where it only tends to one.
    if (l.breaks.length <= 60) for (const b of l.breaks) {
      if (b.kind === 'edge' && b.at !== null) continue;
      const here = b.at, same = (n: number | null) => n !== null && here !== null && Math.abs(n - here) < 1e-4 * (1 + Math.abs(here));
      for (const side of new Set([b.left, b.right])) if (side !== null && !same(side)) dot(b.x, side, color, false);
      if (here !== null && b.kind !== 'asymptote') dot(b.x, here, color, true);
    }
    if (l.point) { dot(l.point.x, l.point.y, color, true, l.active ? 7 : 6); if (l.point.name) { const [a, b] = at(l.point.x, l.point.y); c.font = `italic 17px ${s.font}`; c.fillStyle = p.ink; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(l.point.name, a + 11, b - 9); } }
  }

  // ---- figures on the axes
  c.font = `14px ${s.font}`;
  c.fillStyle = p.soft;
  const behind = (t: string, x: number, y: number) => { c.lineWidth = 4; c.strokeStyle = p.paper; c.strokeText(t, x, y); c.fillText(t, x, y); };
  const low = Math.min(Math.max(oy + 6, 6), w.height - 22), side = Math.min(Math.max(ox - 8, 44), w.width - 8);
  c.textAlign = 'center';
  c.textBaseline = 'top';
  for (let k = Math.ceil(w.x.from / sx); k * sx <= w.x.to; k++) {
    const [x] = at(k * sx, 0);
    if (k === 0 || x < 16 || x > w.width - 16) continue;
    const twelfths = (k * sx) / (Math.PI / 12);
    behind(s.pi && Math.abs(twelfths) < 1e5 ? piLabel(Math.round(twelfths)) : s.number(k * sx), x, low);
  }
  c.textAlign = 'right';
  c.textBaseline = 'middle';
  for (let k = Math.ceil(w.y.from / sy); k * sy <= w.y.to; k++) { const [, y] = at(0, k * sy); if (k !== 0 && y > 12 && y < w.height - 30) behind(s.number(k * sy), side, y); }

  // ---- marks and their coordinates
  const taken: number[][] = [];
  for (const m of s.marks) {
    const color = p.curves[m.color % p.curves.length]!, [x, y] = at(m.x, m.y);
    dot(m.x, m.y, color, !!m.label, m.label ? 5.5 : 4);
    if (!m.label) continue;
    c.font = `16px ${s.font}`;
    const wide = c.measureText(m.label).width, left = x + 14 + wide + 18 > w.width ? x - wide - 32 : x + 12, above = y - 42 < 4 ? y + 12 : y - 42, hit = taken.some(([l, t]) => Math.abs(t! - above) < 30 && Math.abs(l! - left) < wide + 24), top = hit ? (above < y ? y + 12 : y - 42) : above;
    taken.push([left, top]);
    c.beginPath();
    c.roundRect(left, top, wide + 20, 30, 15);
    c.fillStyle = p.ink;
    c.fill();
    c.fillStyle = p.paper;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText(m.label, left + 10, top + 16);
  }
}
