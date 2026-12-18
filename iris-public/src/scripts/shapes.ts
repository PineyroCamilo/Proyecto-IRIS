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
  /** Orbital speed; 0 for still shapes. */
  spin: Float32Array;
}
export type ShapeName = 'flower' | 'orbits' | 'open-patio' | 'buen-norte' | 'pineyro-autos' | 'scatter';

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

function orbits(n: number, rnd: () => number): Seed[] {
  return Array.from({ length: n }, (_, i) => {
    const ring = i % 5;
    const r = 0.7 + ring * 0.13 + (rnd() - 0.5) * 0.05;
    const th = rnd() * Math.PI * 2;
    return [r * Math.cos(th), r * Math.sin(th) * 0.8, th + Math.PI / 2, rnd() < 0.12 ? 1 : 0, (ring % 2 ? -1 : 1) * (0.05 - ring * 0.006)];
  });
}

function arches(n: number, rnd: () => number): Seed[] {
  const light = Math.round(n * 0.035);
  const inside = (x: number, y: number) => {
    const ax = Math.abs(x);
    const outer = ax < 55 && y > -29 && y < 29 && !(ax < 44 && y > -18);
    const inner = ax < 23 && y > -11 && y < 29 && !(ax < 12 && y > 0);
    return outer || inner;
  };
  const body: Seed[] = spread(n - light, rnd, inside, 112, 60).map(([x, y]) => {
    const beam = (y < -18 && Math.abs(x) < 46) || (y < 0 && Math.abs(x) < 14);
    return [x / 60, (y + 2) / 60, beam ? 0 : Math.PI / 2, 0, 0];
  });
  const lamp: Seed[] = spread(light, rnd, (x, y) => (x / 6.5) ** 2 + (y / 3.6) ** 2 < 1, 13, 7.2).map(([x, y]) => [x / 60, (y - 14.5) / 60, 0, 1, 0]);
  return [...body, ...lamp];
}

function star(n: number, rnd: () => number): Seed[] {
  const pts: [number, number][] = [[0, -34], [19, -10], [59, 0], [19, 10], [0, 34], [-19, 10], [-59, 0], [-19, -10]];
  const inside = (x: number, y: number) => {
    if ((x / 14.5) ** 2 + (y / 8.5) ** 2 < 1) return false;
    let hit = false;
    for (let i = 0, j = 7; i < 8; j = i++) {
      const [xi, yi] = pts[i]!, [xj, yj] = pts[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
    return hit;
  };
  return spread(n, rnd, inside, 118, 68).map(([x, y]) => [x / 60, y / 60, Math.atan2(y, x), Math.abs(y) < 2.2 && Math.abs(x) > 24 ? 1 : 0, 0]);
}

function car(n: number, rnd: () => number): Seed[] {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M33 29 39 12q2-6 8-6h26q6 0 8 6l6 17M29 29h62q6 0 6 6v17q0 4-4 4H27q-4 0-4-4V35q0-6 6-6ZM31 58v6M89 58v6M18 20l9 7M102 20l-9 7M35 42h6M79 42h6');
  const len = path.getTotalLength();
  return Array.from({ length: n }, (_, i) => {
    const at = ((i + rnd() * 0.8) / n) * len;
    const p = path.getPointAtLength(at), q = path.getPointAtLength(Math.min(len, at + 0.4));
    const a = Math.atan2(q.y - p.y, q.x - p.x);
    const off = (rnd() - 0.5) * 6.4;
    const x = p.x - Math.sin(a) * off - 60, y = p.y + Math.cos(a) * off - 35;
    const lamp = p.y > 41 && p.y < 43 && Math.abs(Math.abs(x) - 22) < 5;
    return [x / 46, y / 46, a, lamp ? 1 : 0, 0] as Seed;
  });
}

function scatter(n: number, rnd: () => number): Seed[] {
  return Array.from({ length: n }, () => {
    const th = rnd() * Math.PI * 2, r = 0.9 + rnd() * 1.6;
    return [Math.cos(th) * r, Math.sin(th) * r * 0.8, th, 0, 0] as Seed;
  });
}

const makers: Record<ShapeName, (n: number, rnd: () => number) => Seed[]> = {
  flower, orbits, 'open-patio': arches, 'buen-norte': star, 'pineyro-autos': car, scatter,
};

export const makeShape = (name: ShapeName, n: number): Shape => pack(makers[name](n, random(name.length * 977 + n)), true);
