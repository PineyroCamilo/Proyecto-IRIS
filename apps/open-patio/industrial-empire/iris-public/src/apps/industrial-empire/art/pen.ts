// Isometric drawing kit. One tile is 64 x 32 units, one unit of height is 36.
// Light comes from the left front, so left walls are bright and shadows fall
// to the right. Every building, tree and truck is made with these few shapes.
export const TW = 32, TH = 16, ZH = 36;
export type Pt = [number, number];
export type P3 = [number, number, number];
export const iso = (x: number, y: number, z = 0): Pt => [(x - y) * TW, (x + y) * TH - z * ZH];
export const unIso = (px: number, py: number): Pt => [px / (2 * TW) + py / (2 * TH), py / (2 * TH) - px / (2 * TW)];

const parsed = new Map<string, [number, number, number]>();
const rgb = (c: string): [number, number, number] => {
  let v = parsed.get(c);
  if (!v) { v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as [number, number, number]; parsed.set(c, v); }
  return v;
};
const mixed = new Map<string, string>();
/** Mixes towards warm light (k > 0) or cool green shade (k < 0). */
export function tone(c: string, k: number): string {
  if (c.length !== 7 || !k) return c;
  const key = c + k;
  let v = mixed.get(key);
  if (!v) {
    const a = rgb(c), b = k > 0 ? [255, 246, 222] : [24, 40, 42], t = Math.abs(k);
    v = `#${a.map((n, i) => Math.round(n + (b[i]! - n) * t).toString(16).padStart(2, '0')).join('')}`;
    mixed.set(key, v);
  }
  return v;
}

export type Skin = 'plain' | 'brick' | 'metal' | 'wood' | 'stone' | 'glass' | 'tiles' | 'panel';
export interface Roof { color: string; skin?: Skin; h: number; over?: number }

export class Pen {
  /** `lights` draws only what glows at night, for the second layer of a sprite. */
  constructor(readonly g: CanvasRenderingContext2D, readonly lights = false, readonly solid = false) {}

  poly(pts: Pt[], fill: string, line?: string, w = 1): void {
    if (this.lights) { if (!fill.startsWith('rgb(30 46 40')) this.hide(() => this.path(pts)); return; }
    this.path(pts);
    this.g.fillStyle = fill;
    this.g.fill();
    if (line) { this.g.strokeStyle = line; this.g.lineWidth = w; this.g.lineJoin = 'round'; this.g.stroke(); }
  }
  /** In the light layer a solid body only covers the lamps behind it. */
  private hide(shape: () => void): void { const { g } = this; g.save(); g.globalCompositeOperation = 'destination-out'; shape(); g.fillStyle = '#000'; g.fill(); g.restore(); }
  private path(pts: Pt[]): void {
    const { g } = this;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  }
  face(pts: P3[], fill: string, line?: string, w?: number): void { this.poly(pts.map((p) => iso(...p)), fill, line, w); }
  line(pts: P3[], color: string, w = 1.5, dash?: number[]): void {
    if (this.lights) return;
    const { g } = this;
    g.beginPath();
    pts.forEach((p, i) => { const [x, y] = iso(...p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
    g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round';
    if (dash) g.setLineDash(dash);
    g.stroke();
    if (dash) g.setLineDash([]);
  }

  /** Soft shadow of a block: its foot joined with its top pushed to the right. */
  shadow(x: number, y: number, w: number, d: number, h: number, z = 0): void {
    if (this.lights) return;
    const sx = Math.min(h, 5) * 0.42, sy = -Math.min(h, 5) * 0.2;
    const pts: Pt[] = [];
    for (const [a, b] of [[x, y], [x + w, y], [x + w, y + d], [x, y + d]] as Pt[]) pts.push(iso(a, b, z), iso(a + sx, b + sy, z));
    this.poly(hull(pts), 'rgb(30 46 40 / .17)');
  }

  /** Courses, ribs or boards over a wall. `left` is the bright wall (y constant). */
  private texture(left: boolean, x: number, y: number, z: number, len: number, h: number, skin: Skin, c: string): void {
    if (this.lights || skin === 'plain') return;
    const { g } = this;
    const at = (u: number, v: number): Pt => (left ? iso(x + u, y, z + v) : iso(x, y + u, z + v));
    const dark = tone(c, left ? -0.16 : -0.3), soft = tone(c, left ? 0.14 : -0.04);
    g.lineWidth = 0.8; g.lineCap = 'butt';
    const stroke = (color: string, seg: [Pt, Pt][]) => { g.beginPath(); for (const [a, b] of seg) { g.moveTo(...a); g.lineTo(...b); } g.strokeStyle = color; g.stroke(); };
    const seg: [Pt, Pt][] = [], alt: [Pt, Pt][] = [];
    if (skin === 'metal' || skin === 'panel') {
      const gap = skin === 'metal' ? 0.14 : 0.5;
      for (let u = gap; u < len - 0.02; u += gap) seg.push([at(u, 0), at(u, h)]);
      if (skin === 'panel') for (let v = 0.5; v < h; v += 0.5) seg.push([at(0, v), at(len, v)]);
      else for (let u = gap * 1.4; u < len - 0.02; u += gap) alt.push([at(u, 0), at(u, h)]);
    } else if (skin === 'wood' || skin === 'tiles') {
      for (let v = 0.16; v < h - 0.02; v += 0.16) seg.push([at(0, v), at(len, v)]);
    } else {
      const row = skin === 'brick' ? 0.15 : 0.3, col = skin === 'brick' ? 0.34 : 0.7;
      let i = 0;
      for (let v = row; v < h - 0.02; v += row, i++) {
        seg.push([at(0, v), at(len, v)]);
        for (let u = (i % 2 ? 0.5 : 1) * col; u < len; u += col) if ((i * 7 + Math.round(u * 9)) % 3) seg.push([at(u, v - row), at(u, v)]);
      }
    }
    stroke(dark, seg);
    if (alt.length) stroke(soft, alt);
  }

  box(x: number, y: number, z: number, w: number, d: number, h: number, c: string, o: { skin?: Skin; top?: string; shadow?: boolean; rim?: string } = {}): void {
    const { skin = 'plain' } = o;
    if (o.shadow) this.shadow(x, y, w, d, h, z);
    const L = tone(c, 0.05), R = tone(c, -0.2), T = o.top ?? tone(c, 0.2);
    this.face([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], L);
    this.texture(true, x, y + d, z, w, h, skin, L);
    this.face([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], R);
    this.texture(false, x + w, y, z, d, h, skin, R);
    this.face([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], T);
    // The front edge catches the light; the foot is grounded by a darker line.
    this.line([[x + w, y + d, z + 0.03], [x + w, y + d, z + h]], tone(c, 0.3), 1);
    if (o.rim) {
      this.line([[x, y + d, z + h], [x + w, y + d, z + h], [x + w, y, z + h]], o.rim, 2.4);
    } else this.line([[x, y + d, z + h], [x + w, y + d, z + h], [x + w, y, z + h]], tone(c, 0.34), 1);
    if (!z) this.line([[x, y + d, 0.02], [x + w, y + d, 0.02], [x + w, y, 0.02]], 'rgb(24 40 42 / .3)', 1.6);
  }

  /** Flat roof with a parapet, to hold machinery. */
  deck(x: number, y: number, z: number, w: number, d: number, c: string, rim = 0.14): void {
    this.face([[x, y, z], [x + w, y, z], [x + w, y + d, z], [x, y + d, z]], tone(c, -0.18));
    this.face([[x, y, z], [x + w, y, z], [x + w, y, z + rim], [x, y, z + rim]], tone(c, 0.12));
    this.face([[x, y, z], [x, y + d, z], [x, y + d, z + rim], [x, y, z + rim]], tone(c, -0.08));
    this.line([[x, y, z + rim], [x + w, y, z + rim], [x + w, y + d, z + rim], [x, y + d, z + rim], [x, y, z + rim]], tone(c, 0.3), 2);
  }

  private slope(a: P3, b: P3, c: P3, d: P3, color: string, skin: Skin): void {
    this.face([a, b, c, d], color);
    if (this.lights || skin === 'plain') return;
    // Lines run from the ridge to the eaves, or along them for tiles.
    const { g } = this, n = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / (skin === 'tiles' ? 0.3 : 0.2));
    g.lineWidth = 0.8; g.beginPath();
    const mid = (p: P3, q: P3, t: number): P3 => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
    for (let i = 1; i < n; i++) { g.moveTo(...iso(...mid(a, b, i / n))); g.lineTo(...iso(...mid(d, c, i / n))); }
    if (skin === 'tiles') for (let i = 1; i < 6; i++) { g.moveTo(...iso(...mid(a, d, i / 6))); g.lineTo(...iso(...mid(b, c, i / 6))); }
    g.strokeStyle = tone(color, -0.16); g.stroke();
  }
  /** Two-slope roof. `along` is the direction of the ridge. */
  gable(x: number, y: number, z: number, w: number, d: number, r: Roof, along: 'x' | 'y', wall: string): void {
    const o = r.over ?? 0.14, h = r.h, skin = r.skin ?? 'metal', C = r.color;
    if (along === 'x') {
      const m = y + d / 2;
      this.slope([x - o, m, z + h], [x + w + o, m, z + h], [x + w + o, y - o, z - o * 0.6], [x - o, y - o, z - o * 0.6], tone(C, -0.14), skin);
      this.face([[x + w, y, z], [x + w, y + d, z], [x + w, m, z + h]], tone(wall, -0.2));
      this.slope([x - o, m, z + h], [x + w + o, m, z + h], [x + w + o, y + d + o, z - o * 0.6], [x - o, y + d + o, z - o * 0.6], tone(C, 0.08), skin);
      this.line([[x + w + o, y - o, z - o * 0.6], [x + w + o, m, z + h], [x + w + o, y + d + o, z - o * 0.6]], tone(C, 0.36), 2);
      this.line([[x - o, m, z + h], [x + w + o, m, z + h]], tone(C, 0.4), 2);
      this.line([[x - o, y + d + o, z - o * 0.6], [x + w + o, y + d + o, z - o * 0.6]], tone(C, -0.34), 1.6);
    } else {
      const m = x + w / 2;
      this.slope([m, y - o, z + h], [m, y + d + o, z + h], [x - o, y + d + o, z - o * 0.6], [x - o, y - o, z - o * 0.6], tone(C, 0.14), skin);
      this.face([[x, y + d, z], [x + w, y + d, z], [m, y + d, z + h]], tone(wall, 0.05));
      this.slope([m, y - o, z + h], [m, y + d + o, z + h], [x + w + o, y + d + o, z - o * 0.6], [x + w + o, y - o, z - o * 0.6], tone(C, -0.2), skin);
      this.line([[x - o, y + d + o, z - o * 0.6], [m, y + d + o, z + h], [x + w + o, y + d + o, z - o * 0.6]], tone(C, 0.36), 2);
      this.line([[m, y - o, z + h], [m, y + d + o, z + h]], tone(C, 0.4), 2);
      this.line([[x + w + o, y - o, z - o * 0.6], [x + w + o, y + d + o, z - o * 0.6]], tone(C, -0.4), 1.6);
    }
  }
  /** The skyline of a factory: each tooth rises to the right and ends in glass. */
  saw(x: number, y: number, z: number, w: number, d: number, n: number, h: number, c: string, glass = '#9cc3bd'): void {
    const k = w / n;
    for (let i = 0; i < n; i++) {
      const a = x + i * k, b = a + k;
      this.slope([b, y, z + h], [b, y + d, z + h], [a, y + d, z], [a, y, z], tone(c, 0.06), 'metal');
      this.face([[b, y, z], [b, y + d, z], [b, y + d, z + h], [b, y, z + h]], tone(glass, 0.06));
      for (let u = 0.3; u < d - 0.1; u += 0.3) this.line([[b, y + u, z], [b, y + u, z + h]], tone(c, 0.3), 0.9);
      this.face([[a, y + d, z], [b, y + d, z], [b, y + d, z + h]], tone(c, 0.16));
      this.line([[a, y + d, z], [b, y + d, z + h], [b, y, z + h]], tone(c, 0.44), 1.8);
      this.line([[b, y + d, z], [b, y, z]], tone(c, -0.3), 1.2);
      this.glow([[b, y + 0.06, z + 0.05], [b, y + d - 0.06, z + 0.05], [b, y + d - 0.06, z + h - 0.06], [b, y + 0.06, z + h - 0.06]], 0.6);
    }
  }
  barrel(x: number, y: number, z: number, w: number, d: number, h: number, c: string, wall: string): void {
    const n = 10, p = (i: number): [number, number] => [y + d / 2 - Math.cos((i / n) * Math.PI) * (d / 2 + 0.1), z + Math.sin((i / n) * Math.PI) * h];
    for (let i = 3; i < n; i++) { const [a, az] = p(i), [b, bz] = p(i + 1); this.face([[x, a, az], [x + w, a, az], [x + w, b, bz], [x, b, bz]], tone(c, -0.26 + (i / n) * 0.42), tone(c, -0.26 + (i / n) * 0.42), 0.6); }
    this.face(Array.from({ length: n + 1 }, (_, i): P3 => [x + w, p(i)[0], p(i)[1]]), tone(wall, -0.2));
    this.line(Array.from({ length: n + 1 }, (_, i): P3 => [x + w, p(i)[0], p(i)[1]]), tone(c, 0.35), 2);
    if (!this.lights) for (let u = 0.5; u < w; u += 0.5) this.line(Array.from({ length: n - 2 }, (_, i): P3 => [x + u, p(i + 3)[0], p(i + 3)[1]]), tone(c, -0.2), 0.8);
  }

  private ring(x: number, y: number, z: number, r: number): [number, number, number, number] { const [a, b] = iso(x, y, z); return [a, b, r * TW * 1.414, r * TH * 1.414]; }
  tube(x: number, y: number, z: number, r: number, h: number, c: string, o: { top?: string; shadow?: boolean; bands?: string; r2?: number; open?: boolean } = {}): void {
    if (o.shadow) this.shadow(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6, h, z);
    const { g } = this, r2 = o.r2 ?? r;
    const [a, b, rx, ry] = this.ring(x, y, z, r), [, t, sx, sy] = this.ring(x, y, z + h, r2);
    if (this.lights) { this.hide(() => { g.beginPath(); g.moveTo(a - sx, t); g.lineTo(a - rx, b); g.ellipse(a, b, rx, ry, 0, Math.PI, 0, true); g.lineTo(a + sx, t); g.ellipse(a, t, sx, sy, 0, 0, Math.PI, true); g.closePath(); }); return; }
    const side = g.createLinearGradient(a - rx, 0, a + rx, 0);
    side.addColorStop(0, tone(c, 0.02)); side.addColorStop(0.28, tone(c, 0.26)); side.addColorStop(0.62, tone(c, -0.08)); side.addColorStop(1, tone(c, -0.34));
    g.beginPath(); g.moveTo(a - sx, t); g.lineTo(a - rx, b); g.ellipse(a, b, rx, ry, 0, Math.PI, 0, true); g.lineTo(a + sx, t); g.closePath();
    g.fillStyle = side; g.fill();
    if (o.bands) for (const f of [0.72, 0.86]) { const k = sx + (rx - sx) * (1 - f), yy = b + (t - b) * f; g.beginPath(); g.ellipse(a, yy, k, k / 2, 0, Math.PI, 0, true); g.strokeStyle = o.bands; g.lineWidth = Math.max(2.5, h * 2); g.stroke(); }
    g.beginPath(); g.ellipse(a, t, sx, sy, 0, 0, 7); g.fillStyle = o.top ?? tone(c, 0.24); g.fill();
    g.strokeStyle = tone(c, 0.36); g.lineWidth = 1; g.stroke();
    if (o.open) { g.beginPath(); g.ellipse(a, t, sx * 0.68, sy * 0.68, 0, 0, 7); g.fillStyle = tone(c, -0.62); g.fill(); }
  }
  /** The visible half of a hoop around a round body. */
  hoop(x: number, y: number, z: number, r: number, color: string, w = 0.8): void {
    if (this.lights) return;
    const [a, b, rx, ry] = this.ring(x, y, z, r);
    this.g.beginPath(); this.g.ellipse(a, b, rx, ry, 0, Math.PI, 0, true); this.g.strokeStyle = color; this.g.lineWidth = w; this.g.lineCap = 'butt'; this.g.stroke();
  }
  /** Ribs of a glass dome. */
  ribs(x: number, y: number, z: number, r: number, k: number, color: string): void {
    if (this.lights) return;
    const { g } = this, [a, b, rx, ry] = this.ring(x, y, z, r), H = r * ZH * 1.13 * k;
    g.strokeStyle = color; g.lineWidth = 1.1;
    for (const t of [0.36, 0.78]) { g.beginPath(); g.ellipse(a, b + ry * 0.92, rx * t, H + ry * 0.92, 0, Math.PI, 0); g.stroke(); }
    for (const t of [0, 0.5]) { const c = Math.cos(t * 1.2); g.beginPath(); g.ellipse(a, b - H * t, rx * c, ry * c, 0, Math.PI, 0, true); g.stroke(); }
  }
  cone(x: number, y: number, z: number, r: number, h: number, c: string): void {
    if (this.lights) return;
    const { g } = this, [a, b, rx, ry] = this.ring(x, y, z, r), [, t] = iso(x, y, z + h);
    const side = g.createLinearGradient(a - rx, 0, a + rx, 0);
    side.addColorStop(0, tone(c, 0.12)); side.addColorStop(0.35, tone(c, 0.24)); side.addColorStop(1, tone(c, -0.34));
    g.beginPath(); g.moveTo(a, t); g.lineTo(a - rx, b); g.ellipse(a, b, rx, ry, 0, Math.PI, 0, true); g.closePath(); g.fillStyle = side; g.fill();
  }
  dome(x: number, y: number, z: number, r: number, c: string, k = 1): void {
    const { g } = this, [a, b, rx, ry] = this.ring(x, y, z, r), H = r * ZH * 1.2 * k;
    if (this.lights) { this.hide(() => { g.beginPath(); g.ellipse(a, b, rx, ry, 0, 0, Math.PI); g.bezierCurveTo(a - rx, b - H * 1.25, a + rx, b - H * 1.25, a + rx, b); }); return; }
    const f = g.createRadialGradient(a - rx * 0.35, b - H * 0.6, 2, a, b, rx * 1.3);
    f.addColorStop(0, tone(c, 0.4)); f.addColorStop(0.5, c); f.addColorStop(1, tone(c, -0.36));
    g.beginPath(); g.ellipse(a, b, rx, ry, 0, 0, Math.PI); g.bezierCurveTo(a - rx, b - H * 1.25, a + rx, b - H * 1.25, a + rx, b); g.fillStyle = f; g.fill();
  }

  /** Rows of windows on a wall; at night some stay lit, always the same ones. */
  windows(side: 'l' | 'r', x: number, y: number, z: number, len: number, h: number, cols: number, rows: number, o: { glass?: string; frame?: string; fill?: number; arch?: boolean } = {}): void {
    const { glass = '#7fa6a3', frame = '#efe6d3', fill = 0.62 } = o;
    const cw = len / cols, ch = h / rows;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const u = c * cw + (cw * (1 - fill)) / 2, v = r * ch + ch * 0.18, w = cw * fill, hh = ch * 0.64;
      const at = (a: number, b: number): P3 => (side === 'l' ? [x + a, y, z + b] : [x, y + a, z + b]);
      const quad: P3[] = o.arch
        ? [at(u, v), at(u + w, v), at(u + w, v + hh * 0.7), at(u + w * 0.8, v + hh * 0.94), at(u + w / 2, v + hh * 1.04), at(u + w * 0.2, v + hh * 0.94), at(u, v + hh * 0.7)]
        : [at(u, v), at(u + w, v), at(u + w, v + hh), at(u, v + hh)];
      if (this.lights) { if ((r * 5 + c * 3 + Math.round(x * 7 + y * 11)) % 5 < 3) this.glow(quad, side === 'l' ? 0.95 : 0.8); continue; }
      this.face(quad, tone(glass, side === 'l' ? 0.04 : -0.24), tone(frame, side === 'l' ? 0 : -0.22), 1.2);
      // Two reflections, so the pane reads as glass.
      this.face([at(u + w * 0.12, v + hh * 0.1), at(u + w * 0.34, v + hh * 0.1), at(u + w * 0.62, v + hh * 0.9), at(u + w * 0.4, v + hh * 0.9)], side === 'l' ? 'rgb(255 250 232 / .34)' : 'rgb(255 250 232 / .14)');
    }
  }
  glow(pts: P3[], alpha: number): void {
    if (!this.lights) return;
    this.path(pts.map((p) => iso(...p)));
    this.g.fillStyle = `rgb(255 206 120 / ${alpha})`; this.g.shadowColor = '#ffb75a'; this.g.shadowBlur = 9; this.g.fill(); this.g.shadowBlur = 0;
  }
  lamp(x: number, y: number, z: number, r = 5): void {
    const { g } = this, [a, b] = iso(x, y, z);
    if (this.lights) { const f = g.createRadialGradient(a, b, 0, a, b, r * 7); f.addColorStop(0, 'rgb(255 214 140 / .85)'); f.addColorStop(0.2, 'rgb(255 196 104 / .34)'); f.addColorStop(1, 'rgb(255 190 96 / 0)'); g.fillStyle = f; g.fillRect(a - r * 7, b - r * 7, r * 14, r * 14); return; }
    g.beginPath(); g.ellipse(a, b, r * 0.62, r * 0.46, 0, 0, 7); g.fillStyle = '#f2cf8e'; g.fill();
  }
  /** Rolling door: an opening with a dark inside and slats. */
  door(side: 'l' | 'r', x: number, y: number, z: number, w: number, h: number, c: string, open = 0.35): void {
    const at = (a: number, b: number): P3 => (side === 'l' ? [x + a, y, z + b] : [x, y + a, z + b]);
    this.face([at(0, 0), at(w, 0), at(w, h), at(0, h)], '#24322f', tone(c, -0.3), 1.4);
    const k = h * open;
    this.face([at(0, k), at(w, k), at(w, h), at(0, h)], tone(c, side === 'l' ? 0.06 : -0.18));
    for (let v = k + 0.1; v < h; v += 0.12) this.line([at(0, v), at(w, v)], tone(c, -0.2), 0.8);
    if (open > 0.1) this.glow([at(0.04, 0.02), at(w - 0.04, 0.02), at(w - 0.04, k), at(0.04, k)], 0.6);
  }
  /** Straight lattice, for cranes, masts and bridges. */
  lattice(a: P3, b: P3, size: number, c: string, n = 8, w = 1.6): void {
    if (this.lights) return;
    const upright = Math.abs(a[2] - b[2]) > Math.hypot(a[0] - b[0], a[1] - b[1]);
    const off = (p: P3, s: number): P3 => (upright ? [p[0] + s, p[1] - s, p[2]] : [p[0], p[1], p[2] + s * 2]);
    const mid = (t: number): P3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const A = upright ? -size / 2 : 0, B = upright ? size / 2 : size / 2;
    for (let i = 0; i < n; i++) this.line([off(mid(i / n), i % 2 ? A : B), off(mid((i + 1) / n), i % 2 ? B : A)], tone(c, -0.12), w * 0.6);
    this.line([off(a, A), off(b, A)], c, w); this.line([off(a, B), off(b, B)], tone(c, 0.18), w);
  }
  pipe(pts: P3[], c: string, w = 5): void { this.line(pts, tone(c, -0.3), w); this.line(pts.map(([x, y, z]): P3 => [x, y, z + 0.02]), tone(c, 0.08), w * 0.66); this.line(pts.map(([x, y, z]): P3 => [x, y, z + 0.05]), tone(c, 0.36), w * 0.2); }
  rail(pts: P3[], c = '#e8dcc0', h = 0.22): void {
    this.line(pts.map(([x, y, z]): P3 => [x, y, z + h]), c, 1.1);
    for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i]!, pts[i + 1]!], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.35)); for (let k = 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, y = a[1] + ((b[1] - a[1]) * k) / n; this.line([[x, y, a[2]], [x, y, a[2] + h]], c, 0.9); } }
  }
  /** Painted sign on a wall, with the petals of IRIS. */
  badge(side: 'l' | 'r', x: number, y: number, z: number, r: number, c: string, back: string): void {
    if (this.lights) return;
    const { g } = this, [a, b] = iso(x, y, z);
    g.save(); g.transform(side === 'l' ? 0.89 : 0.89, side === 'l' ? 0.445 : -0.445, 0, 1, a, b);
    const R = r * ZH; g.beginPath(); g.arc(0, 0, R, 0, 7); g.fillStyle = back; g.fill();
    g.fillStyle = c; for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.beginPath(); g.ellipse(0, -R * 0.53, R * 0.17, R * 0.34, 0, 0, 7); g.fill(); g.restore(); }
    g.restore();
  }
}

/** The same drawing serves the map (a canvas) and the walk (a Pen that makes volumes). */
export type Sheet = CanvasRenderingContext2D | Pen;
export const penOf = (g: Sheet, lights = false): Pen => (g instanceof Pen ? g : new Pen(g, lights));

function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Pt[]) => { const out: Pt[] = []; for (const q of list) { while (out.length > 1) { const [a, b] = [out[out.length - 2]!, out[out.length - 1]!]; if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break; out.pop(); } out.push(q); } out.pop(); return out; };
  return [...half(p), ...half(p.reverse())];
}
/** Repeatable scatter: the same tree always stands in the same place. */
export const noise = (i: number, k = 0): number => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };
