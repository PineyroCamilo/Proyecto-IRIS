import type { Year } from '../core/finance';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const r1 = (n: number) => Math.round(n * 10) / 10;
export const svg = (w: number, h: number, body: string, label: string): string => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}" direction="ltr">${body}</svg>`;
export const tx = (x: number, y: number, s: string, anchor = 'middle', cls = ''): string => `<text x="${r1(x)}" y="${r1(y)}" text-anchor="${anchor}"${cls ? ` class="${cls}"` : ''}>${esc(s)}</text>`;
const poly = (p: number[][], cls = 'fill') => `<path class="${cls}" d="M${p.map((q) => q.map(r1).join(' ')).join('L')}Z"/>`;
const line = (a: number, b: number, c: number, d: number, cls = 'thin') => `<path class="${cls}" d="M${r1(a)} ${r1(b)}L${r1(c)} ${r1(d)}"/>`;

type V = Record<string, number>;
type T = Record<string, string>;
const W = 360, H = 230;

/** Scales two sides to the drawing, without letting either one vanish. */
function box(a: number, b: number, maxW = 220, maxH = 140): [number, number] {
  const k = Math.min(maxW / a, maxH / b);
  return [Math.max(46, a * k), Math.max(36, b * k)];
}

/** Flat shapes. Proportional where the data fixes the shape; `t` has the captions. */
export function areaFigure(kind: string, v: V, t: T, label: string): string {
  const cx = W / 2, cy = 108;
  const body = (() => {
    switch (kind) {
      case 'square': return poly([[110, 38], [250, 38], [250, 178], [110, 178]]) + tx(cx, 202, t.a!);
      case 'rectangle': { const [w, h] = box(v.b!, v.h!); return poly([[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]]) + tx(cx, cy + h / 2 + 24, t.b!) + tx(cx + w / 2 + 10, cy + 5, t.h!, 'start'); }
      case 'triangle': { const [w, h] = box(v.b!, v.h!); const x = cx - w / 2, y = cy + h / 2; return poly([[x, y], [x + w, y], [x + w * 0.36, y - h]]) + line(x + w * 0.36, y - h, x + w * 0.36, y, 'dash') + tx(cx, y + 24, t.b!) + tx(x + w * 0.36 + 8, y - h * 0.3, t.h!, 'start'); }
      case 'triangle3': {
        const A = v.a!, B = v.b!, C = v.c!; // c on the floor, a opposite the left corner
        const x = (B * B + C * C - A * A) / (2 * C), y = Math.sqrt(Math.max(0, B * B - x * x));
        const x0 = Math.min(0, x), x1 = Math.max(C, x), k = Math.min(230 / (x1 - x0), 140 / Math.max(y, 1e-9));
        const ox = cx - ((x0 + x1) / 2) * k, oy = cy + (y * k) / 2, p = [ox + x * k, oy - y * k] as const;
        return poly([[ox, oy], [ox + C * k, oy], [...p]]) + tx(ox + (C * k) / 2, oy + 24, t.c!) + tx((ox + p[0]) / 2 - 10, (oy + p[1]) / 2, t.b!, 'end') + tx((ox + C * k + p[0]) / 2 + 10, (oy + p[1]) / 2, t.a!, 'start');
      }
      case 'parallelogram': return poly([[86, 170], [236, 170], [276, 50], [126, 50]]) + line(126, 50, 126, 170, 'dash') + tx(161, 194, t.b!) + tx(134, 116, t.h!, 'start');
      case 'trapezoid': return poly([[80, 170], [280, 170], [232, 50], [136, 50]]) + line(136, 50, 136, 170, 'dash') + tx(180, 194, t.a!) + tx(184, 40, t.b!) + tx(144, 116, t.h!, 'start');
      case 'rhombus': { const [w, h] = box(v.D!, v.d!); return poly([[cx - w / 2, cy], [cx, cy - h / 2], [cx + w / 2, cy], [cx, cy + h / 2]]) + line(cx - w / 2, cy, cx + w / 2, cy, 'dash') + line(cx, cy - h / 2, cx, cy + h / 2, 'dash') + tx(cx + w / 2 + 8, cy + 5, t.D!, 'start') + tx(cx, cy + h / 2 + 22, t.d!); }
      case 'polygon': {
        const n = Math.min(60, v.n!), R = 86, p = Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + Math.PI / n + (i * 2 * Math.PI) / n; return [cx + R * Math.cos(a), cy - 4 + R * Math.sin(a)]; });
        return poly(p) + tx(cx, cy + R + 22, t.a!) + tx(cx, cy + 2, t.n!);
      }
      case 'circle': return `<circle class="fill" cx="${cx}" cy="${cy}" r="86"/>` + line(cx, cy, cx + 86, cy) + `<circle class="dot" cx="${cx}" cy="${cy}" r="3"/>` + tx(cx + 43, cy - 9, t.r!);
      case 'sector': {
        const g = v.angle!, a = (g * Math.PI) / 180, R = 88, x = cx + R * Math.cos(a), y = cy - R * Math.sin(a);
        const shape = g >= 360 ? `<circle class="fill" cx="${cx}" cy="${cy}" r="${R}"/>` : `<circle class="ghost" cx="${cx}" cy="${cy}" r="${R}"/><path class="fill" d="M${cx} ${cy}H${cx + R}A${R} ${R} 0 ${g > 180 ? 1 : 0} 0 ${r1(x)} ${r1(y)}Z"/>`;
        return shape + tx(cx + R + 8, cy + 5, t.r!, 'start') + tx(cx, cy + R + 24, t.angle!);
      }
      case 'ellipse': { const [w, h] = box(v.a!, v.b!, 120, 78); return `<ellipse class="fill" cx="${cx}" cy="${cy}" rx="${r1(w)}" ry="${r1(h)}"/>` + line(cx, cy, cx + w, cy) + line(cx, cy, cx, cy - h) + tx(cx + w + 8, cy + 5, t.a!, 'start') + tx(cx, cy - h - 9, t.b!); }
      default: return '';
    }
  })();
  return svg(W, H, body, label);
}

/** Solids are sketches: the letters say which side is which. */
export function volumeFigure(kind: string, t: T, label: string): string {
  const prism = (w: number, h: number, dx: number, dy: number) => {
    const x = W / 2 - (w + dx) / 2, y = 46 + dy;
    return { x, y, s: poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) + poly([[x, y], [x + dx, y - dy], [x + w + dx, y - dy], [x + w, y]], 'fill2') + poly([[x + w, y], [x + w + dx, y - dy], [x + w + dx, y + h - dy], [x + w, y + h]], 'fill3') };
  };
  const body = (() => {
    switch (kind) {
      case 'cube': { const p = prism(110, 110, 46, 34); return p.s + tx(p.x + 55, p.y + 134, t.a!); }
      case 'box': { const p = prism(150, 92, 56, 40); return p.s + tx(p.x + 75, p.y + 116, t.a!) + tx(p.x + 188, p.y + 92, t.b!, 'start') + tx(p.x - 10, p.y + 50, t.h!, 'end'); }
      case 'prism': return poly([[70, 180], [160, 180], [115, 92]]) + poly([[160, 180], [290, 130], [245, 42], [115, 92]], 'fill2') + line(115, 92, 115, 180, 'dash') + tx(115, 204, t.b!) + tx(108, 150, t.t!, 'end') + tx(240, 178, t.l!, 'start');
      case 'pyramid': return poly([[86, 168], [206, 186], [180, 34]]) + poly([[206, 186], [274, 146], [180, 34]], 'fill2') + line(180, 34, 180, 157, 'dash') + tx(140, 206, t.a!) + tx(172, 118, t.h!, 'end') + tx(250, 182, t.a!, 'start');
      case 'cylinder': return '<path class="fill" d="M110 54V166A70 22 0 0 0 250 166V54Z"/><ellipse class="fill2" cx="180" cy="54" rx="70" ry="22"/>' + line(180, 54, 250, 54) + tx(214, 48, t.r!) + tx(262, 116, t.h!, 'start');
      case 'cone': return '<path class="fill" d="M180 24L256 168A76 24 0 0 1 104 168Z"/>' + line(180, 24, 180, 168, 'dash') + line(180, 168, 256, 168) + tx(172, 116, t.h!, 'end') + tx(218, 162, t.r!);
      case 'sphere': return '<circle class="fill" cx="180" cy="108" r="86"/><path class="dash" d="M94 108A86 24 0 0 0 266 108"/>' + line(180, 108, 266, 108) + '<circle class="dot" cx="180" cy="108" r="3"/>' + tx(223, 99, t.r!);
      default: return '';
    }
  })();
  return svg(W, H, body, label);
}

export function rightTriangle(a: number, b: number, t: T, label: string): string {
  const [w, h] = box(b, a, 230, 140), x = W / 2 - w / 2, y = 108 + h / 2;
  return svg(W, H, poly([[x, y], [x + w, y], [x, y - h]]) + `<path class="thin" d="M${r1(x)} ${r1(y - 14)}h14v14"/>` + tx(x - 10, y - h / 2 + 5, t.a!, 'end') + tx(x + w / 2, y + 24, t.b!) + tx(x + w / 2 + 12, y - h / 2 - 8, t.c!, 'start'), label);
}

/** One whole split in parts, left to right. */
export function shareBar(parts: { value: number; caption: string }[], label: string): string {
  const total = parts.reduce((s, p) => s + p.value, 0) || 1;
  let x = 0;
  const bars = parts.map((p, i) => { const w = (p.value / total) * 400, s = `<rect class="part${i}" x="${r1(x)}" y="0" width="${r1(Math.max(0, w - (i < parts.length - 1 && w > 3 ? 2 : 0)))}" height="26"/>`; x += w; return s; }).join('');
  return `<div class="ca-share"><svg viewBox="0 0 400 26" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">${bars}</svg><ul>${parts.map((p, i) => `<li class="key${i}"><span>${esc(p.caption)}</span></li>`).join('')}</ul></div>`;
}

/** Yearly columns: what was put in below, interest above. */
export function growth(series: Year[], captions: [string, string], ticks: (n: number) => string, label: string): string {
  const pts = series.length > 60 ? series.filter((_, i) => i % Math.ceil(series.length / 60) === 0 || i === series.length - 1) : series;
  const top = Math.max(...pts.map((p) => p.paidIn + p.interest)) || 1, w = 400 / pts.length;
  const bars = pts.map((p, i) => {
    const a = (p.paidIn / top) * 150, b = (p.interest / top) * 150, gap = Math.min(4, w * 0.22);
    return `<rect class="part0" x="${r1(i * w)}" y="${r1(160 - a)}" width="${r1(w - gap)}" height="${r1(a)}"/><rect class="part1" x="${r1(i * w)}" y="${r1(160 - a - b)}" width="${r1(w - gap)}" height="${r1(b)}"/>`;
  }).join('');
  const every = Math.ceil(pts.length / 8);
  const axis = pts.map((p, i) => (i % every === 0 ? tx(i * w + w / 2, 180, ticks(p.year)) : '')).join('');
  return `<div class="ca-share">${svg(400, 188, bars + axis, label)}<ul><li class="key0"><span>${esc(captions[0])}</span></li><li class="key1"><span>${esc(captions[1])}</span></li></ul></div>`;
}

/** Every figure on a line, with the mean, the median and one deviation around. */
export function dotPlot(xs: number[], mean: number, median: number, sd: number, captions: [string, string, string], label: string): string {
  const lo = Math.min(xs[0]!, mean - sd), hi = Math.max(xs.at(-1)!, mean + sd), span = hi - lo || 1;
  const at = (x: number) => 14 + ((x - lo) / span) * 372;
  const stack = new Map<number, number>();
  const dots = (xs.length > 400 ? xs.filter((_, i) => i % Math.ceil(xs.length / 400) === 0) : xs).map((x) => {
    const bin = Math.round(at(x) / 9), k = stack.get(bin) ?? 0;
    stack.set(bin, k + 1);
    return k < 11 ? `<circle class="dot" cx="${r1(at(x))}" cy="${116 - k * 9}" r="4"/>` : '';
  }).join('');
  const band = `<rect class="band" x="${r1(at(mean - sd))}" y="8" width="${r1(Math.max(1, at(mean + sd) - at(mean - sd)))}" height="116"/>`;
  return `<div class="ca-share">${svg(400, 140, `${band}${line(8, 124, 392, 124)}${dots}${line(at(mean), 4, at(mean), 130, 'mean')}${line(at(median), 4, at(median), 130, 'median')}`, label)}<ul><li class="key-mean"><span>${esc(captions[0])}</span></li><li class="key-median"><span>${esc(captions[1])}</span></li><li class="key-band"><span>${esc(captions[2])}</span></li></ul></div>`;
}

/** Each shift on its own 24-hour line. */
export function dayLines(shifts: { start: number; end: number }[], label: string): string {
  const x = (m: number) => 30 + (m / 1440) * 360;
  const rows = shifts.map((s, i) => {
    const y = 8 + i * 16, bar = (a: number, b: number) => `<rect class="part0" x="${r1(x(a))}" y="${y}" width="${r1(Math.max(1, x(b) - x(a)))}" height="8" rx="4"/>`;
    return tx(20, y + 8, String(i + 1), 'end', 'small') + `<rect class="ghost" x="30" y="${y}" width="360" height="8" rx="4"/>` + (s.end > s.start ? bar(s.start, s.end) : bar(s.start, 1440) + bar(0, s.end));
  }).join('');
  const h = 8 + shifts.length * 16;
  return svg(400, h + 18, rows + [0, 6, 12, 18, 24].map((k) => tx(x(k * 60), h + 14, String(k), 'middle', 'small')).join(''), label);
}
