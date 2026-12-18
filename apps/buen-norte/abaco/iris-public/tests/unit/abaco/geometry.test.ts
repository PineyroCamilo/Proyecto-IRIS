import { describe, expect, test } from 'vitest';
import { along, area, crossed, decode, degrees, encode, equation, family, gap, nameFor, nearest, perimeter, solve, type Obj, type Pt, type Shape } from '../../../src/apps/abaco/geometry/model';
import { examples, fits, toolIds, tools } from '../../../src/apps/abaco/geometry/tools';

const O = (id: number, k: Obj['k'], of: number[] = [], v?: number[]): Obj => ({ id, k, of, name: 'A', color: 0, ...(v ? { v } : {}) });
const P = (id: number, x: number, y: number) => O(id, 'point', [], [x, y]);
const at = (f: Obj[], id: number) => solve(f).get(id) as never as Shape & Pt & { c: Pt; r: number; p: Pt[]; a: Pt; d: Pt };
const near = (p: Pt | null, x: number, y: number) => { expect(p).toBeTruthy(); expect(p!.x).toBeCloseTo(x, 9); expect(p!.y).toBeCloseTo(y, 9); };

describe('constructions', () => {
  const tri = [P(1, 0, 0), P(2, 6, 0), P(3, 0, 8)];
  test('centres of a 6-8-10 triangle', () => { for (const [i, x, y] of [[0, 2, 8 / 3], [1, 3, 4], [2, 2, 2], [3, 0, 0]] as const) near(at([...tri, O(4, 'center', [1, 2, 3], [i])], 4), x, y); const c = at([...tri, O(4, 'round', [1, 2, 3])], 4); near(c.c, 3, 4); expect(c.r).toBeCloseTo(5, 12); });
  test('a circle through three points in line doesn’t exist', () => expect(at([P(1, 0, 0), P(2, 1, 1), P(3, 2, 2), O(4, 'round', [1, 2, 3])], 4)).toBeNull());
  test('lines', () => {
    const f = [...tri, O(4, 'line', [1, 2])], foot = (k: Obj['k']) => equation(at([...f, O(5, k, [3, 4])], 5) as never);
    expect(foot('parallel')).toEqual({ m: 0, n: 8 }); expect(foot('perpendicular')).toEqual({ x: 0 });
    expect(equation(at([...tri, O(4, 'mediatrix', [1, 2])], 4) as never)).toEqual({ x: 3 });
    const b = equation(at([...tri, O(4, 'bisector', [2, 1, 3])], 4) as never) as { m: number }; expect(b.m).toBeCloseTo(1, 12);
    expect(at([P(1, -1, 0), P(2, 0, 0), P(3, 1, 0), O(4, 'bisector', [1, 2, 3])], 4).d.x).toBeCloseTo(0, 12);
  });
  test('both tangents touch the circle at a right angle', () => { for (const i of [0, 1]) { const f = [P(1, 5, 0), P(2, 0, 0), O(3, 'compass', [2], [3]), O(4, 'tangent', [1, 3], [i])], l = at(f, 4); expect(Math.abs((0 - l.a.x) * l.d.y - (0 - l.a.y) * l.d.x)).toBeCloseTo(3, 12); } expect(at([P(1, 1, 0), P(2, 0, 0), O(3, 'compass', [2], [3]), O(4, 'tangent', [1, 3], [0])], 4)).toBeNull(); expect(at([P(1, 3, 0), P(2, 0, 0), O(3, 'compass', [2], [3]), O(4, 'tangent', [1, 3], [0])], 4).d.x).toBeCloseTo(0, 6); });
  test('regular shapes close', () => { for (const n of [3, 4, 7, 12]) { const s = at([P(1, 0, 0), P(2, 2, 0), O(3, 'regular', [1, 2], [n])], 3).p; expect(s).toHaveLength(n); expect(gap(s.at(-1)!, s[0]!)).toBeCloseTo(2, 10); expect(area(s)).toBeCloseTo(n / Math.tan(Math.PI / n), 9); expect(perimeter(s)).toBeCloseTo(2 * n, 9); } });
  test('angles up to a straight one', () => { const a = (x: number, y: number) => degrees(at([P(1, 1, 0), P(2, 0, 0), P(3, x, y), O(4, 'angle', [1, 2, 3])], 4) as never); expect(a(0, 1)).toBeCloseTo(90, 12); expect(a(-1, 0)).toBeCloseTo(180, 12); expect(a(0, -1)).toBeCloseTo(90, 12); expect(a(2, 2)).toBeCloseTo(45, 12); });
  test('movements', () => {
    const f = [P(1, 1, 2), P(2, 0, 0), P(3, 1, 1), O(4, 'line', [2, 3])], m = (k: Obj['k'], of: number[], v?: number[]) => at([...f, O(5, k, of, v)], 5);
    near(m('mirror', [1, 4]), 2, 1); near(m('mirror', [1, 2]), -1, -2); near(m('rotate', [1, 2], [90]), -2, 1); near(m('translate', [1, 2, 3]), 2, 3); near(m('scale', [1, 2], [-2]), -2, -4);
    const c = at([P(1, 1, 0), P(2, 0, 0), O(3, 'compass', [1], [2]), O(4, 'scale', [3, 2], [-3])], 4); near(c.c, -3, 0); expect(c.r).toBe(6);
  });
});
describe('crossings', () => {
  test('segments stop at their ends', () => { const f = (x: number) => at([P(1, 0, 0), P(2, 2, 0), P(3, x, 1), P(4, x, -1), O(5, 'segment', [1, 2]), O(6, 'segment', [3, 4]), O(7, 'meet', [5, 6], [0])], 7); near(f(1), 1, 0); near(f(2), 2, 0); expect(f(3)).toBeNull(); });
  test('each crossing stays itself, disappears and comes back', () => {
    const f = (y: number, i: number) => at([P(1, -9, y), P(2, 9, y), P(3, 0, 0), O(4, 'line', [1, 2]), O(5, 'compass', [3], [5]), O(6, 'meet', [4, 5], [i])], 6);
    for (const y of [-4, 0, 3]) { expect(f(y, 0).x).toBeLessThan(0); expect(f(y, 1).x).toBeGreaterThan(0); }
    near(f(5, 0), 0, 5); expect(f(5.1, 0)).toBeNull();
  });
  test('the other crossing never jumps onto the shared point', () => {
    // A circle through A, and a line through A: the second crossing must never be A.
    for (let t = 0; t < 6.28; t += 0.1) { const f = [P(1, 2, 0), P(2, 0, 0), P(3, 2 + Math.cos(t), Math.sin(t)), O(4, 'circle', [2, 1]), O(5, 'line', [1, 3]), O(6, 'meet', [5, 4], [1])], q = at(f, 6); if (Math.abs(Math.cos(t)) > 0.05) expect(gap(q, { x: 2, y: 0 }), String(t)).toBeGreaterThan(0.01); expect(Math.hypot(q.x, q.y)).toBeCloseTo(2, 9); }
  });
  test('two circles, also touching', () => { const f = (d: number, i: number) => at([P(1, 0, 0), P(2, d, 0), O(3, 'compass', [1], [2]), O(4, 'compass', [2], [2]), O(5, 'meet', [3, 4], [i])], 5); near(f(2, 0), 1, Math.sqrt(3)); near(f(2, 1), 1, -Math.sqrt(3)); near(f(4, 0), 2, 0); expect(f(4.1, 0)).toBeNull(); expect(f(0, 0)).toBeNull(); });
});
test('a point on something follows it', () => {
  const f = (x: number) => at([P(1, 0, 0), P(2, x, 0), O(3, 'segment', [1, 2]), O(4, 'on', [3], [0.25])], 4);
  near(f(4), 1, 0); near(f(8), 2, 0);
  for (const [shape, p] of [[at([P(1, 0, 0), P(2, 4, 0), O(3, 'ray', [1, 2])], 3), { x: -3, y: 2 }], [at([P(1, 0, 0), O(2, 'compass', [1], [2])], 2), { x: 3, y: 3 }], [at(examples.euler.slice(0, 4) as Obj[], 4), { x: 1, y: 0 }]] as [Shape, Pt][]) { const n = nearest(shape, p)!; near(along(shape, n.t), n.p.x, n.p.y); }
});
test('sides that cross are noticed', () => { const s = (p: number[][]) => crossed(p.map(([x, y]) => ({ x: x!, y: y! }))); expect(s([[0, 0], [2, 2], [2, 0], [0, 2]])).toBe(true); expect(s([[0, 0], [2, 0], [2, 2], [0, 2]])).toBe(false); expect(s([[0, 0], [4, 0], [1, 1], [0, 4]])).toBe(false); });
test('theorems hold wherever the points go', () => {
  const moved = (f: readonly Obj[], k: number) => f.map((o) => (o.k === 'point' ? { ...o, v: o.v!.map((n, i) => n + Math.sin(k * 3 + o.id * 5 + i) * 2) } : o));
  for (let k = 0; k < 40; k++) {
    const e = solve(moved(examples.euler, k)), [g, c, h] = [5, 6, 7].map((i) => e.get(i) as never as Pt); expect((c!.x - g!.x) * (h!.y - g!.y) - (c!.y - g!.y) * (h!.x - g!.x)).toBeCloseTo(0, 6);
    expect(degrees(solve(moved(examples.thales, k)).get(9) as never)).toBeCloseTo(90, 7);
    const p = solve(moved(examples.pythagoras, k)), A = (i: number) => area((p.get(i) as never as { p: Pt[] }).p); expect(A(7) + A(8)).toBeCloseTo(A(9), 6);
    const s = (solve(moved(examples.square, k)).get(10) as never as { p: Pt[] }).p; expect(area(s)).toBeCloseTo(gap(s[0]!, s[1]!) ** 2, 6); expect(crossed(s)).toBe(false);
  }
});
test('saving, and refusing what doesn’t fit', () => {
  for (const f of Object.values(examples)) { const s = { o: f as Obj[], x: [-9, 9] as [number, number], y: [-6, 6] as [number, number] }, back = decode(encode(s))!; expect(back.o.map((o) => [o.id, o.k, o.of, o.name])).toEqual(f.map((o) => [o.id, o.k, o.of, o.name])); }
  const bad = (o: unknown) => decode(`#f=${encodeURIComponent(JSON.stringify({ o, x: [-1, 1], y: [-1, 1] }))}`);
  expect(bad([[1, 0, [], [0, 0], 'A', 0, 0]])).toBeTruthy();
  for (const o of [[[1, 0, [], [0], 'A', 0, 0]], [[1, 1, [1], [0], 'A', 0, 0]], [[1, 99, [], [], 'A', 0, 0]], [[1, 0, [], [0, 0], '<b>', 0, 0]], [[2, 0, [], [0, 0], 'A', 0, 0], [1, 0, [], [0, 0], 'B', 0, 0]], [[1, 0, [], [0, 1], 'A', 0, 0], [2, 0, [], [0, 0], 'B', 0, 0], [3, 6, [1, 2], [], 'a', 0, 0], [4, 6, [1, 3], [], 'b', 0, 0]], 'x']) expect(bad(o), JSON.stringify(o)).toBeNull();
  expect(decode('#f=%')).toBeNull();
});
test('names, families and tools', () => {
  expect(nameFor([], { k: 'point', of: [] })).toBe('A'); expect(nameFor(examples.euler, { k: 'segment', of: [] })).toBe('d'); expect(nameFor(examples.thales, { k: 'angle', of: [] })).toBe('β');
  const many = Array.from({ length: 26 }, (_, i) => ({ ...P(i + 1, 0, 0), name: String.fromCharCode(65 + i) })); expect(nameFor(many, { k: 'mid', of: [] })).toBe('A₁');
  expect([...family(examples.thales, 4)]).toEqual([4, 5, 6, 7, 8, 9]);
  expect(tools.map((t) => t.id)).toEqual([...toolIds]); expect(fits('path', { t: 'point', x: 0, y: 0 })).toBe(false);
  for (const f of Object.values(examples)) expect([...solve(f).values()].every(Boolean)).toBe(true);
});
