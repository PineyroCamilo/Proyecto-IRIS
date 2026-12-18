// The same artwork, in volume. Buildings are described with the few shapes of
// Pen; Mold answers to the same calls, but leaves triangles instead of paint.
// What a fixed view never showed, such as back walls, is completed here.
import { noise, Pen, tone, type P3, type Roof, type Skin } from '../art/pen';

export const mat = { plain: 0, brick: 1, metal: 2, wood: 3, stone: 4, glass: 5, tiles: 6, panel: 7, pane: 8, glow: 9, grass: 10, road: 11, water: 12, leaf: 13, lamp: 14, belt: 15, dirt: 16, cloth: 17 } as const;
export type Mat = (typeof mat)[keyof typeof mat];
const skins: Record<Skin, Mat> = { plain: 0, brick: 1, metal: 2, wood: 3, stone: 4, glass: 5, tiles: 6, panel: 7 };
export const STRIDE = 24;

/** Triangles ready for the graphics card: 24 bytes for each corner. */
export class Geo {
  private buf = new ArrayBuffer(STRIDE * 512);
  private f = new Float32Array(this.buf);
  private b = new Uint8Array(this.buf);
  private i = new Int8Array(this.buf);
  index: number[] = [];
  n = 0;
  /** (x, y) on the ground and z up, as everywhere in the game. */
  vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: readonly number[], m: Mat, lit = 0, lift = 0): number {
    if ((this.n + 1) * STRIDE > this.buf.byteLength) { const next = new ArrayBuffer(this.buf.byteLength * 2); new Uint8Array(next).set(this.b); this.buf = next; this.f = new Float32Array(next); this.b = new Uint8Array(next); this.i = new Int8Array(next); }
    const o = this.n * STRIDE, k = o / 4;
    this.f[k] = x; this.f[k + 1] = z; this.f[k + 2] = y;
    this.i[o + 12] = nx * 127; this.i[o + 13] = nz * 127; this.i[o + 14] = ny * 127;
    this.b[o + 16] = c[0]!; this.b[o + 17] = c[1]!; this.b[o + 18] = c[2]!; this.b[o + 19] = m;
    this.b[o + 20] = lit; this.b[o + 21] = Math.min(255, lift);
    return this.n++;
  }
  tri(a: number, b: number, c: number): void { this.index.push(a, b, c); }
  bytes(): Uint8Array { return this.b.subarray(0, this.n * STRIDE); }
}

const seen = new Map<string, [number, number, number, number]>();
function color(c: string): [number, number, number, number] {
  let v = seen.get(c);
  if (!v) {
    if (c[0] === '#') v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(1) as typeof v & object;
    else { const q = c.match(/[\d.]+/g)!.map(Number); v = [q[0]!, q[1]!, q[2]!, q[3] ?? 1]; }
    seen.set(c, v!);
  }
  return v!;
}
/** Nothing to paint on: the few strokes that go straight to the canvas are lost. */
const blank = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) as unknown as CanvasRenderingContext2D;

export interface Block { x0: number; y0: number; x1: number; y1: number; z: number }
interface Box { x: number; y: number; z: number; w: number; d: number; h: number }

export class Mold extends Pen {
  readonly geo = new Geo();
  /** What a person can't walk through. */
  readonly blocks: Block[] = [];
  readonly lamps: P3[] = [];
  private boxes: Box[] = [];
  private lift = 0;
  private floor = 0;
  /** `rough` halves the detail, for what is only seen from far away. */
  constructor(private rough = false) { super(blank, false, true); }

  override poly(): void {}
  override shadow(): void {}

  private flat(pts: P3[], c: readonly number[], m: Mat, lit = 0, lift = 0): void {
    let nx = 0, ny = 0, nz = 0, mx = 0, my = 0, mz = 0; const k = pts.length;
    for (let i = 0; i < k; i++) { const [a, b] = [pts[i]!, pts[(i + 1) % k]!]; nx += (a[1] - b[1]) * (a[2] + b[2]); ny += (a[2] - b[2]) * (a[0] + b[0]); nz += (a[0] - b[0]) * (a[1] + b[1]); mx += a[0] / k; my += a[1] / k; mz += a[2] / k; }
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
    const { geo } = this, ids = pts.map((p) => geo.vertex(p[0], p[1], p[2], nx, ny, nz, c, m, lit, lift));
    if (k <= 4) for (let i = 2; i < k; i++) geo.tri(ids[0]!, ids[i - 1]!, ids[i]!);
    else { const o = geo.vertex(mx, my, mz, nx, ny, nz, c, m, lit, lift); for (let i = 0; i < k; i++) geo.tri(o, ids[i]!, ids[(i + 1) % k]!); }
  }
  wall(pts: P3[], c: string, m: Mat): void { this.flat(pts, color(c), m); }
  /** Something painted or laid on a surface: it always wins over what is below. */
  decal(pts: P3[], c: string, m: Mat = mat.plain, lit = 0): void { this.lift = Math.min(40, this.lift + 1); this.flat(pts, color(c), m, lit, this.lift); }
  override face(pts: P3[], fill: string): void {
    const c = color(fill); if (c[3] < 0.5) return;
    const level = pts.every((p) => Math.abs(p[2] - pts[0]![2]) < 1e-6);
    if (level && pts[0]![2] < 0.035) { this.floor++; const z = pts[0]![2] + 0.004 + Math.min(this.floor, 12) * 0.0012; this.flat(pts.map(([x, y]): P3 => [x, y, z]), c, mat.dirt, 0, Math.min(8, this.floor)); return; }
    this.lift = Math.min(40, this.lift + 1); this.flat(pts, c, c[3] < 1 ? mat.pane : mat.plain, 0, this.lift);
  }
  /** A bar between points, as thick as the stroke would have been. */
  override line(pts: P3[], stroke: string, w = 1.5): void {
    const c = color(stroke); if (c[3] < 0.5) return;
    const r = Math.max(0.0075, w / 84), m = w === 9 ? mat.wood : mat.plain;
    for (let i = 1; i < pts.length; i++) this.bar(pts[i - 1]!, pts[i]!, r, w >= 9 ? 12 : w >= 4 ? 8 : 4, c, m, w === 9 ? color('#e3c08c') : c);
  }
  private bar(a: P3, b: P3, r: number, n: number, c: readonly number[], m: Mat, end: readonly number[] = c): void {
    const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d);
    if (l < 0.02) { this.ball(a[0], a[1], a[2], r, r, stringOf(c), m); return; }
    d[0] /= l; d[1] /= l; d[2] /= l;
    const u: P3 = Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], s: P3 = norm(cross(d, u)), t: P3 = cross(s, d), { geo } = this;
    const ring = (p: P3) => Array.from({ length: n }, (_, i) => { const q = ((i + 0.5) / n) * Math.PI * 2, x = Math.cos(q), y = Math.sin(q); return { p: [p[0] + (s[0] * x + t[0] * y) * r, p[1] + (s[1] * x + t[1] * y) * r, p[2] + (s[2] * x + t[2] * y) * r] as P3, n: [s[0] * x + t[0] * y, s[1] * x + t[1] * y, s[2] * x + t[2] * y] as P3 }; });
    const A = ring(a), B = ring(b), v = (q: { p: P3; n: P3 }) => geo.vertex(...q.p, ...q.n, c, m);
    const ia = A.map(v), ib = B.map(v);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; geo.tri(ia[i]!, ib[i]!, ib[j]!); geo.tri(ia[i]!, ib[j]!, ia[j]!); }
    if (r > 0.02) { this.flat(A.map((q) => q.p), end, m === mat.wood ? mat.plain : m); this.flat(B.map((q) => q.p), end, m === mat.wood ? mat.plain : m); }
  }

  private block(x0: number, y0: number, x1: number, y1: number, z: number, h: number): void { if (z < 0.4 && z + h > 0.22) this.blocks.push({ x0, y0, x1, y1, z: z + h }); }
  override box(x: number, y: number, z: number, w: number, d: number, h: number, c: string, o: { skin?: Skin; top?: string; shadow?: boolean; rim?: string } = {}): void {
    const m = skins[o.skin ?? 'plain'], X = x + w, Y = y + d, Z = z + h;
    this.wall([[x, Y, z], [X, Y, z], [X, Y, Z], [x, Y, Z]], c, m); this.wall([[x, y, z], [X, y, z], [X, y, Z], [x, y, Z]], c, m);
    this.wall([[x, y, z], [x, Y, z], [x, Y, Z], [x, y, Z]], c, m); this.wall([[X, y, z], [X, Y, z], [X, Y, Z], [X, y, Z]], c, m);
    this.wall([[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z]], o.top ?? tone(c, 0.12), mat.plain);
    if (z > 0.06) this.wall([[x, y, z], [X, y, z], [X, Y, z], [x, Y, z]], tone(c, -0.2), mat.plain);
    if (o.rim) { const r = color(o.rim), q: P3[] = [[x, y, Z], [X, y, Z], [X, Y, Z], [x, Y, Z], [x, y, Z]]; for (let i = 1; i < 5; i++) this.bar(q[i - 1]!, q[i]!, 0.055, 4, r, mat.plain); }
    else if (w > 0.8 && d > 0.8 && h > 0.5 && !z) { const e = 0.03, b = Math.min(0.12, h * 0.1); this.skirt(x - e, y - e, w + e * 2, d + e * 2, b, tone(c, -0.3)); }
    this.boxes.push({ x, y, z, w, d, h }); this.block(x, y, X, Y, z, h);
  }
  /** A low plinth: walls never end bare on the ground. */
  private skirt(x: number, y: number, w: number, d: number, h: number, c: string): void {
    const X = x + w, Y = y + d; for (const [a, b] of [[[x, Y], [X, Y]], [[x, y], [X, y]], [[x, y], [x, Y]], [[X, y], [X, Y]]] as [number, number][][]) this.wall([[...a!, 0] as P3, [...b!, 0] as P3, [...b!, h] as P3, [...a!, h] as P3], c, mat.stone);
    this.wall([[x, y, h], [X, y, h], [X, Y, h], [x, Y, h]], c, mat.plain);
  }
  override deck(x: number, y: number, z: number, w: number, d: number, c: string, rim = 0.14): void {
    const t = 0.07, e = tone(c, 0.06); this.wall([[x, y, z + 0.01], [x + w, y, z + 0.01], [x + w, y + d, z + 0.01], [x, y + d, z + 0.01]], tone(c, -0.18), mat.stone);
    const keep = this.boxes.length, held = this.blocks.length;
    this.box(x, y, z, w, t, rim, e); this.box(x, y + d - t, z, w, t, rim, e); this.box(x, y, z, t, d, rim, e); this.box(x + w - t, y, z, t, d, rim, e);
    this.boxes.length = keep; this.blocks.length = held;
  }
  private slab(a: P3, b: P3, c: P3, d: P3, fill: string, m: Mat): void {
    const t = 0.05; this.wall([a, b, c, d], fill, m); const low = (p: P3): P3 => [p[0], p[1], p[2] - t], under = tone(fill, -0.35);
    this.wall([low(a), low(b), low(c), low(d)], under, mat.plain); for (const [p, q] of [[b, c], [c, d], [d, a]] as [P3, P3][]) this.wall([p, q, low(q), low(p)], tone(fill, 0.22), mat.plain);
  }
  override gable(x: number, y: number, z: number, w: number, d: number, r: Roof, along: 'x' | 'y', wall: string): void {
    const o = (r.over ?? 0.14) + 0.02, h = r.h, m = skins[r.skin ?? 'metal'], C = r.color, e = z - o * 0.6;
    if (along === 'x') {
      const c = y + d / 2, a: P3 = [x - o, c, z + h], b: P3 = [x + w + o, c, z + h];
      this.slab(a, b, [x + w + o, y - o, e], [x - o, y - o, e], C, m); this.slab(a, b, [x + w + o, y + d + o, e], [x - o, y + d + o, e], C, m);
      for (const u of [x, x + w]) this.wall([[u, y, z], [u, y + d, z], [u, c, z + h]], wall, mat.plain);
      this.bar([a[0], c, z + h + 0.02], [b[0], c, z + h + 0.02], 0.045, 6, color(tone(C, 0.2)), mat.plain);
    } else {
      const c = x + w / 2, a: P3 = [c, y - o, z + h], b: P3 = [c, y + d + o, z + h];
      this.slab(a, b, [x - o, y + d + o, e], [x - o, y - o, e], C, m); this.slab(a, b, [x + w + o, y + d + o, e], [x + w + o, y - o, e], C, m);
      for (const v of [y, y + d]) this.wall([[x, v, z], [x + w, v, z], [c, v, z + h]], wall, mat.plain);
      this.bar([c, a[1], z + h + 0.02], [c, b[1], z + h + 0.02], 0.045, 6, color(tone(C, 0.2)), mat.plain);
    }
  }
  override saw(x: number, y: number, z: number, w: number, d: number, n: number, h: number, c: string, glass = '#9cc3bd'): void {
    const k = w / n;
    for (let i = 0; i < n; i++) {
      const a = x + i * k, b = a + k;
      this.slab([b, y, z + h], [b, y + d, z + h], [a, y + d, z], [a, y, z], c, mat.metal);
      for (const v of [y, y + d]) this.wall([[a, v, z], [b, v, z], [b, v, z + h]], tone(c, 0.1), mat.plain);
      this.flat([[b, y, z], [b, y + d, z], [b, y + d, z + h], [b, y, z + h]], color(glass), mat.pane, 200);
      for (let u = 0.3; u < d - 0.1; u += 0.3) this.line([[b + 0.012, y + u, z], [b + 0.012, y + u, z + h]], tone(c, 0.2), 1.4);
      this.line([[b, y, z + h], [b, y + d, z + h]], tone(c, 0.25), 3);
    }
  }
  override barrel(x: number, y: number, z: number, w: number, d: number, h: number, c: string, wall: string): void {
    const n = 14, { geo } = this, C = color(c), p = (i: number): [number, number, number, number] => { const a = (i / n) * Math.PI; return [y + d / 2 - Math.cos(a) * (d / 2 + 0.1), z + Math.sin(a) * h, -Math.cos(a), Math.sin(a)]; };
    for (let i = 0; i < n; i++) { const [a, az, an, am] = p(i), [b, bz, bn, bm] = p(i + 1), q = [geo.vertex(x, a, az, 0, an, am, C, mat.metal), geo.vertex(x + w, a, az, 0, an, am, C, mat.metal), geo.vertex(x + w, b, bz, 0, bn, bm, C, mat.metal), geo.vertex(x, b, bz, 0, bn, bm, C, mat.metal)] as const; geo.tri(q[0], q[1], q[2]); geo.tri(q[0], q[2], q[3]); }
    for (const u of [x + 0.04, x + w - 0.04]) this.wall(Array.from({ length: n + 1 }, (_, i): P3 => [u, p(i)[0], p(i)[1]]), wall, mat.plain);
    for (const u of [x, x + w]) this.line(Array.from({ length: n + 1 }, (_, i): P3 => [u, p(i)[0], p(i)[1]]), tone(c, 0.25), 3.4);
    this.block(x, y, x + w, y + d, z, h);
  }

  override tube(x: number, y: number, z: number, r: number, h: number, c: string, o: { top?: string; shadow?: boolean; bands?: string; r2?: number; open?: boolean } = {}): void {
    const { geo } = this, r2 = o.r2 ?? r, n = r > 0.5 ? 24 : r > 0.16 ? 16 : 10, C = color(c), sl = (r - r2) / h, sk = Math.hypot(1, sl), m = c === '#b9694a' && r > 0.15 ? mat.brick : mat.plain;
    const a: number[] = [], b: number[] = []; for (let i = 0; i <= n; i++) { const q = (i / n) * Math.PI * 2, u = Math.cos(q), v = Math.sin(q); a.push(geo.vertex(x + u * r, y + v * r, z, u / sk, v / sk, sl / sk, C, m)); b.push(geo.vertex(x + u * r2, y + v * r2, z + h, u / sk, v / sk, sl / sk, C, m)); }
    for (let i = 0; i < n; i++) { geo.tri(a[i]!, a[i + 1]!, b[i + 1]!); geo.tri(a[i]!, b[i + 1]!, b[i]!); }
    const disc = (R: number, zz: number, col: string, lift = 0) => this.flat(Array.from({ length: n }, (_, i): P3 => [x + Math.cos((i / n) * 6.2832) * R, y + Math.sin((i / n) * 6.2832) * R, zz]), color(col), mat.plain, 0, lift);
    if (r2 > 0.01) disc(r2, z + h, o.top ?? tone(c, 0.14)); if (o.open) { disc(r2 * 0.7, z + h, tone(c, -0.75), 2); this.hoop(x, y, z + h - 0.05, r2, tone(c, 0.2), 3); }
    if (o.bands) for (const f of [0.72, 0.86]) this.hoop(x, y, z + h * f, r + (r2 - r) * f, o.bands, Math.max(3, h * 2));
    if (r > 0.1) this.block(x - r * 0.86, y - r * 0.86, x + r * 0.86, y + r * 0.86, z, h);
  }
  override hoop(x: number, y: number, z: number, r: number, c: string, w = 0.8): void {
    const { geo } = this, n = r > 0.4 ? 24 : 14, R = r + 0.012, h = Math.max(0.018, w / 40), C = color(c); let p = 0, q = 0;
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, u = Math.cos(a), v = Math.sin(a), s = geo.vertex(x + u * R, y + v * R, z - h / 2, u, v, 0, C, mat.plain), t = geo.vertex(x + u * R, y + v * R, z + h / 2, u, v, 0, C, mat.plain); if (i) { geo.tri(p, s, t); geo.tri(p, t, q); } p = s; q = t; }
  }
  override ribs(x: number, y: number, z: number, r: number, k: number, c: string): void {
    const H = r * 1.1 * k, R = r * 1.012; for (let j = 0; j < 8; j++) { const a = (j / 8) * Math.PI * 2; this.line(Array.from({ length: 8 }, (_, i): P3 => { const b = (i / 7) * (Math.PI / 2); return [x + Math.cos(a) * Math.cos(b) * R, y + Math.sin(a) * Math.cos(b) * R, z + Math.sin(b) * H * 1.012]; }), c, 1.8); }
    for (const t of [0.35, 0.7]) this.hoop(x, y, z + H * Math.sin(t * 1.5), r * Math.cos(t * 1.5), c, 1.2);
  }
  override cone(x: number, y: number, z: number, r: number, h: number, c: string): void {
    const leafy = isLeaf(c), { geo } = this, n = this.rough ? 6 : r > 0.3 ? 18 : 12, C = color(c), l = Math.hypot(h, r), m = leafy ? mat.leaf : mat.plain; let pa = 0, pt = 0;
    for (let i = 0; i <= n; i++) { const q = (i / n) * Math.PI * 2, u = Math.cos(q), v = Math.sin(q), k = leafy ? 0.86 + noise(i % n, r * 9 + z) * 0.28 : 1 + (noise(i % n, r * 5) - 0.5) * (z ? 0 : 0.14), a = geo.vertex(x + u * r * k, y + v * r * k, z, (u * h) / l, (v * h) / l, r / l, C, m), t = geo.vertex(x, y, z + h, (u * h) / l, (v * h) / l, r / l, C, m); if (i) geo.tri(pa, a, t); pa = a; pt = t; } void pt;
    if (leafy) this.flat(Array.from({ length: n }, (_, i): P3 => [x + Math.cos((i / n) * 6.2832) * r * 0.95, y + Math.sin((i / n) * 6.2832) * r * 0.95, z + 0.02]), color(tone(c, -0.4)), mat.leaf);
    if (!z && r > 0.3) this.block(x - r * 0.6, y - r * 0.6, x + r * 0.6, y + r * 0.6, 0, h);
  }
  override dome(x: number, y: number, z: number, r: number, c: string, k = 1): void {
    if (!isLeaf(c)) { this.half(x, y, z, r, r * 1.1 * k, c); return; }
    // Crowns of trees are whole and uneven.
    this.ball(x, y, z + r * 0.55 * k, r, r * 0.66 * k, c, mat.leaf, 0.17);
  }
  private half(x: number, y: number, z: number, r: number, H: number, c: string): void {
    const { geo } = this, n = r > 0.4 ? 24 : 12, rows = r > 0.4 ? 8 : 5, C = color(c), m = c === '#b9694a' ? mat.brick : mat.plain, id: number[][] = [];
    for (let j = 0; j <= rows; j++) { const b = (j / rows) * (Math.PI / 2), row: number[] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, u = Math.cos(a) * Math.cos(b), v = Math.sin(a) * Math.cos(b), w = Math.sin(b), q = norm([u / r, v / r, w / H]); row.push(geo.vertex(x + u * r, y + v * r, z + w * H, q[0], q[1], q[2], C, m)); } id.push(row); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { geo.tri(id[j]![i]!, id[j]![i + 1]!, id[j + 1]![i + 1]!); geo.tri(id[j]![i]!, id[j + 1]![i + 1]!, id[j + 1]![i]!); }
  }
  ball(x: number, y: number, z: number, r: number, H: number, c: string, m: Mat = mat.plain, rough = 0, lit = 0): void {
    const { geo } = this, n = this.rough ? 6 : r > 0.2 ? 11 : 7, rows = this.rough ? 4 : r > 0.2 ? 7 : 5, C = color(c), id: number[][] = [];
    for (let j = 0; j <= rows; j++) { const b = (j / rows - 0.5) * Math.PI, row: number[] = []; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, e = 1 + (rough && j && j < rows ? (noise((i % n) + j * 17, r * 7 + z) - 0.5) * 2 * rough : 0), u = Math.cos(a) * Math.cos(b), v = Math.sin(a) * Math.cos(b), w = Math.sin(b), q = norm([u / r, v / r, w / H]); row.push(geo.vertex(x + u * r * e, y + v * r * e, z + w * H * e, q[0], q[1], q[2], C, m, lit)); } id.push(row); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { geo.tri(id[j]![i]!, id[j]![i + 1]!, id[j + 1]![i + 1]!); geo.tri(id[j]![i]!, id[j + 1]![i + 1]!, id[j + 1]![i]!); }
  }

  /** The wall behind a wall, if the side belongs to a block already standing. */
  private behind(side: 'l' | 'r', x: number, y: number, z: number, len: number): number | null {
    for (let i = this.boxes.length - 1; i >= 0; i--) { const b = this.boxes[i]!; if (z < b.z - 0.05 || z > b.z + b.h) continue; if (side === 'l' ? Math.abs(b.y + b.d - y) < 0.03 && x >= b.x - 0.05 && x + len <= b.x + b.w + 0.05 : Math.abs(b.x + b.w - x) < 0.03 && y >= b.y - 0.05 && y + len <= b.y + b.d + 0.05) return side === 'l' ? b.y : b.x; }
    return null;
  }
  override windows(side: 'l' | 'r', x: number, y: number, z: number, len: number, h: number, cols: number, rows: number, o: { glass?: string; frame?: string; fill?: number; arch?: boolean } = {}): void {
    const { glass = '#7fa6a3', frame = '#efe6d3', fill = 0.62 } = o, cw = len / cols, ch = h / rows, back = this.behind(side, x, y, z, len);
    for (const [k, plane] of [side === 'l' ? y : x, back].entries()) {
      if (plane === null) continue;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const u = c * cw + (cw * (1 - fill)) / 2, v = r * ch + ch * 0.18, w = cw * fill, hh = ch * 0.64, lit = (r * 5 + c * 3 + k * 2 + Math.round(x * 7 + y * 11)) % 5 < 3 ? 255 : 0;
        const at = (a: number, b: number): P3 => (side === 'l' ? [x + a, plane, z + b] : [plane, y + a, z + b]), e = Math.min(0.03, w * 0.12);
        const pane = (g: number): P3[] => (o.arch ? [at(u - g, v - g), at(u + w + g, v - g), at(u + w + g, v + hh * 0.7), at(u + w * 0.8 + g * 0.7, v + hh * 0.94 + g * 0.7), at(u + w / 2, v + hh * 1.04 + g), at(u + w * 0.2 - g * 0.7, v + hh * 0.94 + g * 0.7), at(u - g, v + hh * 0.7)] : [at(u - g, v - g), at(u + w + g, v - g), at(u + w + g, v + hh + g), at(u - g, v + hh + g)]);
        this.flat(pane(e), color(frame), mat.plain, 0, 3); this.flat(pane(0), color(glass), mat.pane, lit, 5);
        if (w > 0.2) this.flat([at(u + w / 2 - 0.008, v), at(u + w / 2 + 0.008, v), at(u + w / 2 + 0.008, v + hh), at(u + w / 2 - 0.008, v + hh)], color(frame), mat.plain, 0, 7);
        if (w > 0.16 && !o.arch) { const s = side === 'l' ? (k ? -1 : 1) : k ? -1 : 1, p = 0.035 * s, q = (a: number, b: number): P3 => (side === 'l' ? [a, plane + b, z + v - e] : [plane + b, a, z + v - e]), A = (side === 'l' ? x : y) + u - e, B = A + w + e * 2; this.wall([q(A, 0), q(B, 0), q(B, p), q(A, p)], tone(frame, -0.1), mat.plain); }
      }
    }
  }
  override glow(pts: P3[], alpha: number): void { this.flat(pts, [255, 190, 104], mat.glow, Math.round(alpha * 255), 9); }
  override lamp(x: number, y: number, z: number, r = 5): void { this.ball(x, y, z, r * 0.011, r * 0.011, '#f6d79a', mat.lamp, 0, 255); this.lamps.push([x, y, z]); }
  override door(side: 'l' | 'r', x: number, y: number, z: number, w: number, h: number, c: string, open = 0.35): void {
    const at = (a: number, b: number): P3 => (side === 'l' ? [x + a, y, z + b] : [x, y + a, z + b]), q = (a: number, b: number, d: number, e: number): P3[] => [at(a, b), at(d, b), at(d, e), at(a, e)], k = h * open;
    this.flat(q(-0.05, 0, w + 0.05, h + 0.06), color(tone(c, -0.25)), mat.plain, 0, 3); this.flat(q(0, 0, w, h), color('#26312d'), mat.pane, open > 0.1 ? 150 : 0, 5); this.flat(q(0, k, w, h), color(c), mat.wood, 0, 7);
  }
  override lattice(a: P3, b: P3, size: number, c: string, n = 8, w = 1.6): void {
    const up = Math.abs(a[2] - b[2]) > Math.hypot(a[0] - b[0], a[1] - b[1]), s = size / 2, d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], flat = Math.hypot(d[0], d[1]) || 1, side: [number, number] = [-d[1] / flat, d[0] / flat];
    const legs: P3[] = up ? [[-s, -s, 0], [s, -s, 0], [s, s, 0], [-s, s, 0]] : [[side[0] * s, side[1] * s, 0], [-side[0] * s, -side[1] * s, 0], [-side[0] * s, -side[1] * s, size], [side[0] * s, side[1] * s, size]];
    const at = (t: number, o: P3): P3 => [a[0] + d[0] * t + o[0], a[1] + d[1] * t + o[1], a[2] + d[2] * t + o[2]];
    for (const l of legs) this.line([at(0, l), at(1, l)], c, w * 1.3);
    for (let i = 0; i < n; i++) for (let f = 0; f < 4; f++) { const p = legs[f]!, q = legs[(f + 1) % 4]!; this.line(i % 2 ? [at(i / n, p), at((i + 1) / n, q)] : [at(i / n, q), at((i + 1) / n, p)], tone(c, -0.12), w * 0.7); }
    if (up && a[2] < 0.3) this.block(a[0] - s, a[1] - s, a[0] + s, a[1] + s, 0, 2);
  }
  override pipe(pts: P3[], c: string, w = 5): void { this.line(pts, c, Math.max(4, w)); for (const p of pts.slice(1, -1)) this.ball(p[0], p[1], p[2], w / 76, w / 76, c); }
  override badge(side: 'l' | 'r', x: number, y: number, z: number, r: number, c: string, back: string): void {
    const at = (a: number, b: number): P3 => (side === 'l' ? [x + a, y, z + b] : [x, y + a, z + b]);
    this.flat(Array.from({ length: 20 }, (_, i) => at(Math.cos(i * 0.31416) * r, Math.sin(i * 0.31416) * r)), color(back), mat.plain, 0, 4);
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, cs = Math.cos(a), sn = Math.sin(a); this.flat(Array.from({ length: 8 }, (_, j) => { const t = (j / 8) * Math.PI * 2, u = Math.cos(t) * r * 0.17, v = r * 0.53 + Math.sin(t) * r * 0.34; return at(u * cs - v * sn, u * sn + v * cs); }), color(c), mat.plain, 0, 6); }
  }
}

const isLeaf = (c: string): boolean => { const [r, g, b] = color(c); return g > r && g > b * 1.25 || (g > b * 1.4 && r < g * 1.06 && r > 120 && r < 170); };
const stringOf = (c: readonly number[]): string => `#${c.slice(0, 3).map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
