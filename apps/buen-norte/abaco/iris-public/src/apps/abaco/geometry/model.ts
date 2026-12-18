// Constructions that remember how they were made. Every object keeps a recipe
// (which objects it comes from), and positions are worked out from it, so
// moving one point moves all that depends on it.

export interface Pt { x: number; y: number }
export type Shape =
  | { t: 'point'; x: number; y: number }
  /** Goes from `a` in direction `d` (length one), between `from` and `to`. `unit` is what 1 means for a point on it. */
  | { t: 'line'; a: Pt; d: Pt; from: number; to: number; unit: number }
  | { t: 'circle'; c: Pt; r: number }
  | { t: 'polygon'; p: Pt[] }
  | { t: 'angle'; o: Pt; start: number; sweep: number }
  | { t: 'distance'; a: Pt; b: Pt };

export const kinds = ['point', 'on', 'mid', 'meet', 'center', 'segment', 'line', 'ray', 'parallel', 'perpendicular', 'mediatrix', 'bisector', 'tangent', 'circle', 'compass', 'round', 'polygon', 'regular', 'angle', 'distance', 'mirror', 'rotate', 'translate', 'scale'] as const;
export type Kind = (typeof kinds)[number];
export interface Obj { id: number; k: Kind; of: number[]; v?: number[]; name: string; color: number; off?: 1 }
export type Figure = readonly Obj[];
export type Placed = Map<number, Shape | null>;

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Pt, b: Pt, k = 1): Pt => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x;
export const gap = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const left = (d: Pt): Pt => ({ x: -d.y, y: d.x });
const unit = (d: Pt): Pt | null => { const n = Math.hypot(d.x, d.y); return n > 1e-12 ? { x: d.x / n, y: d.y / n } : null; };
const point = (p: Pt | null): Shape | null => (p && Number.isFinite(p.x + p.y) ? { t: 'point', x: p.x, y: p.y } : null);
const straight = (a: Pt, d: Pt | null, from = -Infinity, to = Infinity, size = 1): Shape | null => (d ? { t: 'line', a, d, from, to, unit: size } : null);

export const sides = (p: readonly Pt[]): { t: 'line'; a: Pt; d: Pt; from: number; to: number; unit: number }[] => p.flatMap((a, i) => { const b = p[(i + 1) % p.length]!, d = unit(sub(b, a)), n = gap(a, b); return d ? [{ t: 'line' as const, a, d, from: 0, to: n, unit: n }] : []; });

/** Where two shapes cross. The order never depends on which one is nearer, so a chosen crossing stays itself while things move. */
export function crossings(p: Shape, q: Shape): (Pt | null)[] {
  if (p.t === 'polygon') return sides(p.p).flatMap((s) => crossings(s, q));
  if (q.t === 'polygon') return sides(q.p).flatMap((s) => crossings(p, s));
  if (p.t === 'circle' && q.t === 'line') return crossings(q, p);
  const within = (l: Shape & { t: 'line' }, t: number) => t >= l.from - 1e-9 * l.unit && t <= l.to + 1e-9 * l.unit;
  if (p.t === 'line' && q.t === 'line') {
    const c = cross(p.d, q.d);
    if (Math.abs(c) < 1e-12) return [null];
    const w = sub(q.a, p.a), t = cross(w, q.d) / c, s = cross(w, p.d) / c;
    return [within(p, t) && within(q, s) ? add(p.a, p.d, t) : null];
  }
  if (p.t === 'line' && q.t === 'circle') {
    const w = sub(q.c, p.a), m = dot(w, p.d), far = cross(p.d, w), h2 = q.r * q.r - far * far, tiny = 1e-9 * (q.r * q.r + 1e-30);
    if (h2 < -tiny) return [null, null];
    const h = Math.sqrt(Math.max(0, h2));
    return [m - h, m + h].map((t) => (within(p, t) ? add(p.a, p.d, t) : null));
  }
  if (p.t === 'circle' && q.t === 'circle') {
    const w = sub(q.c, p.c), n = Math.hypot(w.x, w.y), d = unit(w);
    if (!d) return [null, null];
    const m = (n * n + p.r * p.r - q.r * q.r) / (2 * n), h2 = p.r * p.r - m * m;
    if (h2 < -1e-9 * (p.r * p.r + 1e-30)) return [null, null];
    const h = Math.sqrt(Math.max(0, h2)), c = add(p.c, d, m);
    return [add(c, left(d), h), add(c, left(d), -h)];
  }
  return [];
}
/** Points that sit on an object because of how either was made. */
const held = (f: Figure, o: Obj): number[] => [
  ...(o.k === 'circle' ? [o.of[1]!] : ['segment', 'line', 'ray', 'round', 'polygon', 'regular'].includes(o.k) ? o.of : ['parallel', 'perpendicular'].includes(o.k) ? [o.of[0]!] : o.k === 'bisector' ? [o.of[1]!] : []),
  ...f.filter((q) => (q.k === 'on' || q.k === 'meet') && q.of.includes(o.id)).map((q) => q.id),
];
/** Crossings of two objects; one they share by construction always comes first. */
export function meets(f: Figure, at: Placed, a: Obj, b: Obj, before = Infinity): { points: (Pt | null)[]; shared: number | null } {
  const p = at.get(a.id), q = at.get(b.id);
  if (!p || !q) return { points: [], shared: null };
  const points = crossings(p, q), mine = held(f, a), common = held(f, b).filter((i) => i < before && mine.includes(i)), s = common.length ? at.get(common[0]!) : null;
  if (points.length === 2 && s?.t === 'point') {
    const [u, v] = points, du = u ? gap(u, s) : Infinity, dv = v ? gap(v, s) : Infinity;
    return { points: dv < du ? [v!, u!] : [u!, v!], shared: common[0]! };
  }
  return { points, shared: s ? common[0]! : null };
}

/** The place on a shape for a parameter, and back. */
export function along(s: Shape, t: number): Pt | null {
  if (s.t === 'line') return add(s.a, s.d, Math.min(s.to, Math.max(s.from, t * s.unit)));
  if (s.t === 'circle') return add(s.c, { x: Math.cos(t), y: Math.sin(t) }, s.r);
  if (s.t === 'polygon') { const n = s.p.length, i = ((Math.floor(t) % n) + n) % n, a = s.p[i]!; return add(a, sub(s.p[(i + 1) % n]!, a), t - Math.floor(t)); }
  return null;
}
export function nearest(s: Shape, p: Pt): { t: number; p: Pt; d: number } | null {
  if (s.t === 'line') { const t = Math.min(s.to, Math.max(s.from, dot(sub(p, s.a), s.d))), q = add(s.a, s.d, t); return { t: t / s.unit, p: q, d: gap(p, q) }; }
  if (s.t === 'circle') { const d = unit(sub(p, s.c)) ?? { x: 1, y: 0 }, q = add(s.c, d, s.r); return { t: Math.atan2(d.y, d.x), p: q, d: gap(p, q) }; }
  if (s.t === 'polygon') { let best: { t: number; p: Pt; d: number } | null = null; s.p.forEach((a, i) => { const b = s.p[(i + 1) % s.p.length]!, w = sub(b, a), n = dot(w, w), u = n ? Math.min(1, Math.max(0, dot(sub(p, a), w) / n)) : 0, q = add(a, w, u), d = gap(p, q); if (!best || d < best.d) best = { t: i + Math.min(u, 1 - 1e-12), p: q, d }; }); return best; }
  if (s.t === 'point') return { t: 0, p: s, d: gap(p, s) };
  return null;
}

function circumcentre(a: Pt, b: Pt, c: Pt): Pt | null {
  const u = sub(b, a), v = sub(c, a), d = 2 * cross(u, v), uu = dot(u, u), vv = dot(v, v);
  return Math.abs(d) < 1e-12 * (uu + vv) ? null : { x: a.x + (v.y * uu - u.y * vv) / d, y: a.y + (u.x * vv - v.x * uu) / d };
}
export const centers = ['centroid', 'circumcenter', 'incenter', 'orthocenter'] as const;
function center(which: number, a: Pt, b: Pt, c: Pt): Pt | null {
  const g = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 };
  if (which === 0) return g;
  if (which === 2) { const [p, q, r] = [gap(b, c), gap(c, a), gap(a, b)], s = p + q + r; return s > 1e-12 ? { x: (p * a.x + q * b.x + r * c.x) / s, y: (p * a.y + q * b.y + r * c.y) / s } : null; }
  const o = circumcentre(a, b, c);
  return !o || which === 1 ? o : { x: 3 * g.x - 2 * o.x, y: 3 * g.y - 2 * o.y };
}
/** Any of the movements, applied to a whole shape. `turn` carries directions. */
function carry(s: Shape, f: (p: Pt) => Pt, grow: number, flips: boolean): Shape | null {
  switch (s.t) {
    case 'point': return point(f(s));
    case 'circle': return { t: 'circle', c: f(s.c), r: s.r * grow };
    case 'polygon': return { t: 'polygon', p: s.p.map(f) };
    case 'distance': return { t: 'distance', a: f(s.a), b: f(s.b) };
    case 'line': { const a = f(s.a), d = unit(sub(f(add(s.a, s.d)), a)); return straight(a, d, s.from * grow, s.to * grow, s.unit * grow); }
    case 'angle': { const o = f(s.o), d = sub(f(add(s.o, { x: Math.cos(s.start), y: Math.sin(s.start) })), o); return { t: 'angle', o, start: Math.atan2(d.y, d.x), sweep: flips ? -s.sweep : s.sweep }; }
  }
}

function place(f: Figure, o: Obj, at: Placed): Shape | null {
  const s = o.of.map((i) => at.get(i) ?? null), v = o.v ?? [];
  if (s.some((q) => !q)) return null;
  const [p, q, r] = s as [Shape, Shape, Shape], pts = s.filter((z): z is Shape & { t: 'point' } => z?.t === 'point'), [a, b, c] = pts as Pt[] as [Pt, Pt, Pt];
  switch (o.k) {
    case 'point': return point({ x: v[0]!, y: v[1]! });
    case 'on': return point(along(p, v[0]!));
    case 'mid': return point({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    case 'meet': return point(meets(f, at, f.find((z) => z.id === o.of[0])!, f.find((z) => z.id === o.of[1])!, o.id).points[v[0]!] ?? null);
    case 'center': return point(center(v[0]!, a, b, c));
    case 'segment': return straight(a, unit(sub(b, a)), 0, gap(a, b), gap(a, b));
    case 'line': return straight(a, unit(sub(b, a)), -Infinity, Infinity, gap(a, b));
    case 'ray': return straight(a, unit(sub(b, a)), 0, Infinity, gap(a, b));
    case 'parallel': return q.t === 'line' ? straight(a, q.d) : null;
    case 'perpendicular': return q.t === 'line' ? straight(a, left(q.d)) : null;
    case 'mediatrix': { const d = unit(sub(b, a)); return straight({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, d && left(d)); }
    case 'bisector': {
      const u = unit(sub(a, b)), w = unit(sub(c, b));
      if (!u || !w) return null;
      // In a straight angle the two directions cancel out: half of it is a quarter turn.
      return straight(b, unit(add(u, w)) ?? left(u), 0, Infinity);
    }
    case 'tangent': {
      if (q.t !== 'circle') return null;
      const w = sub(a, q.c), n = Math.hypot(w.x, w.y), d = unit(w);
      if (!d || n < q.r * (1 - 1e-9)) return null;
      const m = Math.min(1, q.r / n), h = Math.sqrt(1 - m * m) * (v[0] ? -1 : 1), normal = { x: d.x * m - d.y * h, y: d.y * m + d.x * h };
      return straight(a, left(normal));
    }
    case 'circle': return gap(a, b) > 1e-12 ? { t: 'circle', c: a, r: gap(a, b) } : null;
    case 'compass': return v[0]! > 0 ? { t: 'circle', c: a, r: v[0]! } : null;
    case 'round': { const m = circumcentre(a, b, c); return m && { t: 'circle', c: m, r: gap(m, a) }; }
    case 'polygon': return { t: 'polygon', p: pts };
    case 'regular': {
      const n = v[0]!, turn = (2 * Math.PI) / n, out: Pt[] = [a, b];
      if (gap(a, b) < 1e-12) return null;
      let d = sub(b, a);
      for (let i = 2; i < n; i++) { d = { x: d.x * Math.cos(turn) - d.y * Math.sin(turn), y: d.x * Math.sin(turn) + d.y * Math.cos(turn) }; out.push(add(out[i - 1]!, d)); }
      return { t: 'polygon', p: out };
    }
    case 'angle': {
      const u = sub(a, b), w = sub(c, b);
      if (!unit(u) || !unit(w)) return null;
      return { t: 'angle', o: b, start: Math.atan2(u.y, u.x), sweep: Math.atan2(cross(u, w), dot(u, w)) };
    }
    case 'distance': return { t: 'distance', a, b };
    case 'mirror': {
      if (q.t === 'point') return carry(p, (z) => ({ x: 2 * q.x - z.x, y: 2 * q.y - z.y }), 1, false);
      if (q.t !== 'line') return null;
      return carry(p, (z) => { const w = sub(z, q.a); return add(add(q.a, q.d, 2 * dot(w, q.d)), w, -1); }, 1, true);
    }
    case 'rotate': { if (q.t !== 'point') return null; const t = (v[0]! * Math.PI) / 180, [cs, sn] = turn(v[0]!, t); return carry(p, (z) => { const w = sub(z, q); return { x: q.x + w.x * cs - w.y * sn, y: q.y + w.x * sn + w.y * cs }; }, 1, false); }
    case 'translate': return q.t === 'point' && r.t === 'point' ? carry(p, (z) => add(z, sub(r, q)), 1, false) : null;
    case 'scale': { const k = v[0]!; return q.t === 'point' && k ? carry(p, (z) => add(q, sub(z, q), k), Math.abs(k), false) : null; }
  }
}
/** Quarter turns without binary noise. */
const turn = (degrees: number, t: number): [number, number] => { const q = ((degrees % 360) + 360) % 360; return q === 0 ? [1, 0] : q === 90 ? [0, 1] : q === 180 ? [-1, 0] : q === 270 ? [0, -1] : [Math.cos(t), Math.sin(t)]; };

export function solve(f: Figure): Placed {
  const at: Placed = new Map();
  for (const o of f) at.set(o.id, place(f, o, at));
  return at;
}

// ---------------------------------------------------------------- measuring
export const area = (p: readonly Pt[]) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + cross(sub(a, p[0]!), sub(b, p[0]!)); }, 0)) / 2;
export const perimeter = (p: readonly Pt[]) => p.reduce((s, a, i) => s + gap(a, p[(i + 1) % p.length]!), 0);
/** A shape whose sides cross has no single area to speak of. */
export function crossed(p: readonly Pt[]): boolean {
  const s = p.map((a, i) => ({ a, b: p[(i + 1) % p.length]! })), side = (a: Pt, b: Pt, c: Pt) => Math.sign(cross(sub(b, a), sub(c, a)));
  for (let i = 0; i < s.length; i++) for (let j = i + 2; j < s.length; j++) {
    if (i === 0 && j === s.length - 1) continue;
    const u = s[i]!, w = s[j]!;
    if (side(u.a, u.b, w.a) * side(u.a, u.b, w.b) < 0 && side(w.a, w.b, u.a) * side(w.a, w.b, u.b) < 0) return true;
  }
  return false;
}
export const degrees = (s: Shape & { t: 'angle' }) => (Math.abs(s.sweep) * 180) / Math.PI;
/** A line as ax + by = c, with the usual y = mx + n when it isn't vertical. */
export function equation(s: Shape & { t: 'line' }): { m: number; n: number } | { x: number } {
  return Math.abs(s.d.x) < 1e-12 ? { x: s.a.x } : { m: s.d.y / s.d.x, n: s.a.y - (s.d.y / s.d.x) * s.a.x };
}

// ---------------------------------------------------------------- editing
/** An object and everything built on it. */
export function family(f: Figure, id: number): Set<number> {
  const out = new Set([id]);
  for (const o of f) if (o.of.some((i) => out.has(i))) out.add(o.id);
  return out;
}
const small = '₀₁₂₃₄₅₆₇₈₉', letters = (a: string) => a.split(''), upper = letters('ABCDEFGHIJKLMNOPQRSTUVWXYZ'), lower = letters('abcdfghjklmnpqrstuvwxyz'), greek = letters('αβγδεζηθκλμνξρστφψω');
export const isPoint = (f: Figure, o: Pick<Obj, 'k' | 'of'>): boolean => ['point', 'on', 'mid', 'meet', 'center'].includes(o.k) || (['mirror', 'rotate', 'translate', 'scale'].includes(o.k) && isPoint(f, f.find((q) => q.id === o.of[0])!));
/** The next free letter: capitals for points, Greek for angles, small for the rest. */
export function nameFor(f: Figure, o: Pick<Obj, 'k' | 'of'>): string {
  const set = isPoint(f, o) ? upper : o.k === 'angle' ? greek : lower, used = new Set(f.map((q) => q.name));
  for (let i = 0; ; i++) for (const l of set) { const n = l + (i ? String(i).replace(/\d/g, (d) => small[Number(d)]!) : ''); if (!used.has(n)) return n; }
}

// ---------------------------------------------------------------- saving
export interface Saved { o: Obj[]; x: [number, number]; y: [number, number]; grid?: 0; snap?: 0; names?: 0 }
const counts: Record<Kind, [number, number]> = { point: [0, 2], on: [1, 1], mid: [2, 0], meet: [2, 1], center: [3, 1], segment: [2, 0], line: [2, 0], ray: [2, 0], parallel: [2, 0], perpendicular: [2, 0], mediatrix: [2, 0], bisector: [3, 0], tangent: [2, 1], circle: [2, 0], compass: [1, 1], round: [3, 0], polygon: [-3, 0], regular: [2, 1], angle: [3, 0], distance: [2, 0], mirror: [2, 0], rotate: [2, 1], translate: [3, 0], scale: [2, 1] };
/** How many of its parents, from the first, must be points. */
const needs: Partial<Record<Kind, number[]>> = { mid: [0, 1], center: [0, 1, 2], segment: [0, 1], line: [0, 1], ray: [0, 1], parallel: [0], perpendicular: [0], mediatrix: [0, 1], bisector: [0, 1, 2], tangent: [0], circle: [0, 1], compass: [0], round: [0, 1, 2], regular: [0, 1], angle: [0, 1, 2], distance: [0, 1], rotate: [1], translate: [1, 2], scale: [1] };
export const limit = 200;
export const encode = (s: Saved): string => `#f=${encodeURIComponent(JSON.stringify({ ...s, o: s.o.map((o) => [o.id, kinds.indexOf(o.k), o.of, (o.v ?? []).map((n) => Number(n.toPrecision(12))), o.name, o.color, o.off ?? 0]) }))}`;
/** The address can be edited by anyone, so nothing in it is trusted. */
export function decode(hash: string): Saved | null {
  try {
    if (!hash.startsWith('#f=') || hash.length > 60_000) return null;
    const raw = JSON.parse(decodeURIComponent(hash.slice(3))) as { o: unknown[]; x: unknown; y: unknown; grid?: 0; snap?: 0; names?: 0 };
    const range = (r: unknown): [number, number] | null => (Array.isArray(r) && r.length === 2 && r.every((n) => typeof n === 'number' && Math.abs(n) <= 1e9) && r[1] - r[0] > 1e-6 ? [r[0] as number, r[1] as number] : null);
    const x = range(raw.x), y = range(raw.y), o: Obj[] = [];
    if (!x || !y || !Array.isArray(raw.o) || raw.o.length > limit) return null;
    for (const q of raw.o) {
      if (!Array.isArray(q)) return null;
      const [id, k, of, v, name, color, off] = q as unknown[], kind = kinds[k as number];
      if (!kind || !Number.isInteger(id) || !Array.isArray(of) || !Array.isArray(v) || typeof name !== 'string' || !/^[\p{L}][₀-₉]{0,3}$/u.test(name) || !Number.isInteger(color)) return null;
      const [n, m] = counts[kind];
      if ((n < 0 ? of.length < -n || of.length > 30 : of.length !== n) || v.length !== m || !v.every((z) => typeof z === 'number' && Math.abs(z) <= 1e9) || !of.every((i) => o.some((p) => p.id === i)) || (o.at(-1)?.id ?? 0) >= (id as number)) return null;
      if ((kind === 'polygon' ? of.map((_, i) => i) : needs[kind] ?? []).some((i) => !isPoint(o, o.find((p) => p.id === of[i])!))) return null;
      if (kind === 'regular' && !(Number.isInteger(v[0]) && v[0] >= 3 && v[0] <= 30)) return null;
      o.push({ id: id as number, k: kind, of: of as number[], ...(m ? { v: v as number[] } : {}), name, color: (color as number) % 6, ...(off ? { off: 1 as const } : {}) });
    }
    return { o, x, y, ...(raw.grid === 0 ? { grid: 0 as const } : {}), ...(raw.snap === 0 ? { snap: 0 as const } : {}), ...(raw.names === 0 ? { names: 0 as const } : {}) };
  } catch { return null; }
}
