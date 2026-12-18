/**
 * The IRIS marks as clouds of seeds. Each shape returns the same number of
 * seeds in a box of width 2 centred on 0, so any mark can become any other.
 */
export interface Shape {
  x: Float32Array;
  y: Float32Array;
  /** Direction of the seed, radians. */
  a: Float32Array;
  /** 1 for the seeds that carry the accent colour. */
  accent: Uint8Array;
  /** Drift along the wind; 0 for still shapes. */
  spin: Float32Array;
}
export type ShapeName = 'flower' | 'wind' | 'open-patio' | 'buen-norte' | 'pineyro-autos' | 'scatter';

// Small deterministic generator: the figure is the same on every visit.
function random(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Seed = [x: number, y: number, a: number, accent: number, spin: number];

function pack(seeds: Seed[], sort: boolean): Shape {
  // Ordering by angle keeps neighbours together, so a change of shape reads as a turn.
  if (sort) seeds.sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]));
  const n = seeds.length;
  const s: Shape = { x: new Float32Array(n), y: new Float32Array(n), a: new Float32Array(n), accent: new Uint8Array(n), spin: new Float32Array(n) };
  seeds.forEach(([x, y, a, accent, spin], i) => { s.x[i] = x; s.y[i] = y; s.a[i] = a; s.accent[i] = accent; s.spin[i] = spin; });
  return s;
}

/** Evenly spread points by keeping the best of a few candidates. */
function spread(n: number, rnd: () => number, inside: (x: number, y: number) => boolean, w: number, h: number): [number, number][] {
  const out: [number, number][] = [];
  const cell = Math.sqrt((w * h) / n);
  const cols = Math.ceil(w / cell) + 3;
  const grid: [number, number][][] = [];
  const key = (x: number, y: number) => (Math.floor((y + h / 2) / cell) + 1) * cols + Math.floor((x + w / 2) / cell) + 1;
  const near = (x: number, y: number) => {
    let best = Infinity;
    const at = key(x, y);
    for (let row = -cols; row <= cols; row += cols) for (let i = -1; i <= 1; i++) {
      const list = grid[at + row + i];
      if (list) for (const p of list) { const dx = p[0] - x, dy = p[1] - y, d = dx * dx + dy * dy; if (d < best) best = d; }
    }
    return best;
  };
  while (out.length < n) {
    let px = 0, py = 0, score = -1;
    for (let c = 0, tries = 0; c < 4 && tries < 400; tries++) {
      const x = (rnd() - 0.5) * w, y = (rnd() - 0.5) * h;
      if (!inside(x, y)) continue;
      c++;
      const d = near(x, y);
      if (d > score) { score = d; px = x; py = y; }
    }
    if (score < 0) break;
    out.push([px, py]);
    (grid[key(px, py)] ??= []).push([px, py]);
  }
  return out;
}

const TURN = [0, 1, 2, 3].map((k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)] as const);

function flower(n: number, rnd: () => number): Seed[] {
  const inside = (x: number, y: number) => {
    const u = x / 1.25;
    if (u * u + y * y < 27 * 27) return false;
    for (const [c, s] of TURN) {
      const px = u * c + y * s, py = Math.abs(-u * s + y * c);
      if ((px / 17) ** 2 + ((py - 50) / 36) ** 2 < 1) return true;
    }
    return false;
  };
  return spread(n, rnd, inside, 216, 172).map(([x, y]) => {
    const petal = (Math.round(Math.atan2(y, x / 1.25) / (Math.PI / 4)) * Math.PI) / 4;
    return [x / 108, y / 108, Math.atan2(Math.sin(petal), Math.cos(petal) * 1.25), 0, 0];
  });
}

/** Height of the wind at x, both in box units. */
export const gust = (x: number): number => 0.36 * Math.sin(x * 2.1 + 0.5) - 0.1 * x;

function wind(n: number, rnd: () => number): Seed[] {
  return Array.from({ length: n }, () => {
    const x = rnd() * 2.8 - 1.4;
    // Most seeds keep to the stream, a few stray.
    const stray = (rnd() + rnd() + rnd() - 1.5) * (rnd() < 0.14 ? 0.5 : 0.17);
    return [x, stray, 0, rnd() < 0.07 ? 1 : 0, 0.018 + rnd() * 0.03] as Seed;
  });
}

/** Seeds set in even rows along a polyline, like stitches. */
function stitch(lines: [number, number][][], n: number): Seed[] {
  const cuts = lines.map((pts) => pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i]![0], q[1] - pts[i]![1])));
  const lengths = cuts.map((c) => c.reduce((x, y) => x + y, 0));
  const total = lengths.reduce((x, y) => x + y, 0);
  const out: Seed[] = [];
  lines.forEach((pts, l) => {
    const count = l === lines.length - 1 ? n - out.length : Math.round((lengths[l]! / total) * n);
    for (let k = 0; k < count; k++) {
      // Alternate rows start half a step later, as in brickwork.
      let at = ((k + (l % 2 ? 0.75 : 0.25)) / count) * lengths[l]!;
      let i = 0;
      while (i < cuts[l]!.length - 1 && at > cuts[l]![i]!) { at -= cuts[l]![i]!; i++; }
      const p = pts[i]!, q = pts[i + 1]!, f = at / cuts[l]![i]!;
      out.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, Math.atan2(q[1] - p[1], q[0] - p[0]), 0, 0]);
    }
  });
  return out;
}

function arches(n: number, rnd: () => number): Seed[] {
  const light = Math.round(n * 0.03);
  const door = (half: number, top: number): [number, number][][] => [-4.8, -3.2, -1.6, 0, 1.6, 3.2, 4.8].map((o) => [[-half - o, 29], [-half - o, top - o], [half + o, top - o], [half + o, 29]]);
  const body = stitch([...door(49.5, -23.5), ...door(17.5, -5.5)], n - light).map(([x, y, a]) => [x / 60, y / 60, a, 0, 0] as Seed);
  const lamp = spread(light, rnd, (x, y) => (x / 6.5) ** 2 + (y / 3.4) ** 2 < 1, 13, 6.8).map(([x, y]) => [x / 60, (y - 14) / 60, 0, 1, 0] as Seed);
  return [...body, ...lamp];
}

function star(n: number): Seed[] {
  // Rays from the pupil to the edge of the star.
  const tips: [number, number][] = [[59, 0], [19, 10], [0, 34], [-19, 10], [-59, 0], [-19, -10], [0, -34], [19, -10], [59, 0]];
  const rays = 152;
  const lines = Array.from({ length: rays }, (_, i) => {
    const u = ((i + 0.5) / rays) * 8, k = Math.floor(u), f = u - k;
    const p = tips[k]!, q = tips[k + 1]!;
    const x = p[0] + (q[0] - p[0]) * f, y = p[1] + (q[1] - p[1]) * f;
    const inner = 1 / Math.hypot(x / 14.5, y / 8.5);
    return { x, y, inner, length: Math.max(0, Math.hypot(x, y) * (1 - inner)) };
  });
  const total = lines.reduce((s, l) => s + l.length, 0);
  const out: Seed[] = [];
  let carry = 0;
  lines.forEach((l, i) => {
    const want = (l.length / total) * n + carry;
    const count = i === rays - 1 ? n - out.length : Math.round(want);
    carry = want - count;
    for (let k = 0; k < count; k++) {
      const f = l.inner + (1 - l.inner) * ((k + (i % 2 ? 0.7 : 0.3)) / count);
      out.push([(l.x * f) / 60, (l.y * f) / 60, Math.atan2(l.y, l.x), 0, 0]);
    }
  });
  return out;
}

function car(n: number, rnd: () => number): Seed[] {
  const lamps = Math.round(n * 0.03);
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  const lines: [number, number][][] = [];
  // Each stroke of the symbol becomes five parallel rows.
  for (const d of ['M33 29 39 12q2-6 8-6h26q6 0 8 6l6 17', 'M29 29h62q6 0 6 6v17q0 4-4 4H27q-4 0-4-4V35q0-6 6-6Z', 'M31 59v5', 'M89 59v5', 'M18 20l8 6', 'M102 20l-8 6']) {
    path.setAttribute('d', d);
    const len = path.getTotalLength(), steps = Math.max(3, Math.round(len / 1.2));
    for (const off of [-2.5, -1.25, 0, 1.25, 2.5]) lines.push(Array.from({ length: steps + 1 }, (_, i) => {
      const at = (i / steps) * len, p = path.getPointAtLength(at);
      const a = path.getPointAtLength(Math.max(0, at - 0.3)), b = path.getPointAtLength(Math.min(len, at + 0.3));
      const t = Math.atan2(b.y - a.y, b.x - a.x);
      return [p.x - Math.sin(t) * off - 60, p.y + Math.cos(t) * off - 35] as [number, number];
    }));
  }
  const body = stitch(lines, n - lamps * 2).map(([x, y, a]) => [x / 46, y / 46, a, 0, 0] as Seed);
  const lamp = [-22, 22].flatMap((cx) => spread(lamps, rnd, (x, y) => (x / 5) ** 2 + (y / 3.4) ** 2 < 1, 10, 6.8).map(([x, y]) => [(x + cx) / 46, (y + 7) / 46, 0, 1, 0] as Seed));
  return [...body, ...lamp];
}

function scatter(n: number, rnd: () => number): Seed[] {
  return Array.from({ length: n }, () => {
    const th = rnd() * Math.PI * 2, r = 0.9 + rnd() * 1.6;
    return [Math.cos(th) * r, Math.sin(th) * r * 0.8, th, 0, 0] as Seed;
  });
}

const makers: Record<ShapeName, (n: number, rnd: () => number) => Seed[]> = {
  flower, wind, 'open-patio': arches, 'buen-norte': star, 'pineyro-autos': car, scatter,
};

export const makeShape = (name: ShapeName, n: number): Shape => pack(makers[name](n, random(name.length * 977 + n)), true);
