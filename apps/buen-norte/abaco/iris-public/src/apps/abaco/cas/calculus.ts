import { CalcError } from '../core/errors';
import { breaks, peaks, roots as zerosOf, zeros } from '../graph/analyse';
import { usesX, type Expr } from '../graph/parse';
import { agree, approach, area, guesses, heads, slope } from './checks';
import { bends, constant, curve, curveOf, decimals, delicate, frame, functionOf, group, isRational, neat, line, match, round, spread, steps, tidy, wavy } from './common';
import { mentions, real, rough, toExpr, toJson, write, type J } from './json';
import type { Answer, CasContext, CasTool, Plot } from './types';

const inf = (n: number): J => (n > 0 ? 'PositiveInfinity' : 'NegativeInfinity');
const at = (j: J, v: J): J => (j === 'x' ? v : Array.isArray(j) ? ([j[0], ...(j.slice(1) as J[]).map((q) => at(q, v))] as J) : j);
const show = (c: CasContext, n: number) => (Number.isFinite(n) ? `«${c.f.n(n)}»` : n > 0 ? 'inf' : '- inf');
/** The exact value of an expression at a point, if it stands the check. */
async function value(c: CasContext, e: J, v: J, want: number): Promise<J> {
  const r = await c.ask('apply', { op: 'Simplify', e: at(e, v) }).catch(() => null);
  return r !== null && Math.abs(real(r) - want) <= 1e-8 * (1 + Math.abs(want)) && !rough(r) ? r : tidy(want);
}
const draw = (j: J): Expr | null => { try { return toExpr(j); } catch { return null; } };

export const derivative: CasTool = {
  id: 'derivative', category: 'calculus',
  fields: [{ id: 'function', kind: 'expression', label: 'function', value: 'x^2 sin(x)' }, { id: 'order', kind: 'select', label: 'order', value: '1', options: ['1', '2', '3', '4'].map((id) => ({ id, text: id })) }, { id: 'at', kind: 'expression', label: 'tangentAt', value: '1', optional: true }],
  examples: [{ function: 'ln(x)/x', at: '1' }, { function: 'e^(x^2)', at: '' }, { function: '(3x+1)^5', at: '0' }, { function: 'x^x', at: '1' }, { function: 'sqrt(1+x^2)', at: '2' }, { function: 'atan(2x)', at: '0' }],
  async compute(c) {
    const { e, name, others } = functionOf(c, 'function'), n = Number(c.text('order')), w = (j: J) => line(c, j, name), shown: Answer['steps'] & object = [];
    let j = toJson(e), points = 0;
    for (let k = 1; k <= n; k++) {
      const d = await c.ask('derive', { e: j });
      // Every order is compared with the measured slope of the one before.
      const env = guesses(others, 0), ok = agree((x) => real(d.value, { ...env, x }), slope((x) => real(j, { ...env, x })), 1e-5);
      if (ok === null || (ok === 0 && (usesX(e) || !others.length))) throw new CalcError('domain', 'function');
      points = ok;
      shown.push({ math: `${k > 1 ? `"${k - 1} → ${k}" " " ` : ''}${w(['D', j, 'x'])}` }, ...steps(c, d.steps, name));
      j = others.length ? d.value : await neat(c, d.value);
      if (w(j) !== w(d.value)) shown.push({ key: 'simplify', math: w(j) });
    }
    const tick = '′'.repeat(Math.min(n, 3)), out: Answer = { label: 'derivative', main: [`f${n > 3 ? `^{(4)}` : `"${tick}"`} ( ${name} ) = ${w(j)}`], kind: rough(j) ? 'near' : 'exact', steps: shown, check: { key: 'checkedSlope', n: points } };
    if (others.length) return out;
    const d = draw(j), curves: Plot['curves'] = [{ e, color: 0 }, ...(d ? [{ e: d, color: 1 }] : [])], rows: Answer['rows'] = [];
    let x: [number, number] = [-6, 6], marks: Plot['marks'] = [], extra: number[] = [];
    if (c.text('at')) {
      const p = constant(c, 'at'), { f } = curve(e), m1 = n === 1 ? j : (await c.ask('derive', { e: toJson(e) })).value, y0 = f(p.n), m0 = real(m1, { x: p.n });
      if (p.infinite || !Number.isFinite(y0) || !Number.isFinite(m0)) throw new CalcError('domain', 'at');
      const a = toJson(p.e!), y = await value(c, toJson(e), a, y0), m = await value(c, m1, a, m0), b = tidy(y0 - m0 * p.n), exactB = await value(c, ['Subtract', y, ['Multiply', m, a]], 0, y0 - m0 * p.n);
      rows.push({ label: 'slopeAt', math: w(m) }, { label: 'tangent', math: `y ${rough(m) || rough(exactB) ? '~' : '='} ${w(m0 === 0 ? exactB : real(exactB) === 0 ? ['Multiply', m, 'x'] : ['Add', ['Multiply', m, 'x'], exactB])}` });
      curves.push({ e: { k: 'bin', op: '+', a: { k: 'bin', op: '*', a: num(m0), b: { k: 'x' } }, b: num(real(b)) }, color: 2 });
      x = spread([p.n], 6); marks = [{ x: p.n, y: y0, label: `(${c.f.n(p.n, 5)}; ${c.f.n(y0, 5)})` }]; extra = [y0];
    }
    return { ...out, rows, plot: { curves, x, y: frame(curves.slice(0, 1), x, extra), marks } };
  },
};
const num = (v: number): Expr => (v < 0 ? { k: 'neg', a: { k: 'num', v: -v } } : { k: 'num', v });

export const integral: CasTool = {
  id: 'integral', category: 'calculus',
  modes: [{ id: 'definite', label: 'mDefinite' }, { id: 'indefinite', label: 'mIndefinite' }],
  fields: [{ id: 'function', kind: 'expression', label: 'function', value: 'x^2' }, { id: 'from', kind: 'expression', label: 'from', value: '0', modes: ['definite'] }, { id: 'to', kind: 'expression', label: 'to', value: '2', modes: ['definite'] }],
  examples: [{ function: 'sin(x)', from: '0', to: 'π' }, { function: 'x e^x', from: '0', to: '1' }, { function: '1/(x^2+1)', from: '-∞', to: '∞' }, { function: 'e^(-x^2)', from: '-1', to: '1' }, { function: '1/x', from: '-1', to: '1' }, { function: 'x^x', from: '1', to: '2' }],
  async compute(c) {
    const { e, name, others } = functionOf(c, 'function'), j = toJson(e), w = (q: J) => line(c, q, name), dx = `" " d ${name}`;
    const anti = await c.ask('integrate', { e: j }).catch(() => null), env = guesses(others, 0);
    const back = anti && !mentions(anti, ['Integrate']) ? agree(slope((x) => real(anti, { ...env, x })), (x) => real(j, { ...env, x }), 1e-5) : null, sure = back !== null && back > 1;
    const proof: Answer['steps'] & object = [];
    if (sure) { const d = await c.ask('derive', { e: anti! }).catch(() => null); proof.push({ key: 'antiderivative', math: `F ( ${name} ) = ${w(anti!)}` }, ...(d ? [{ key: 'deriveBack' as const, math: w(['D', anti!, 'x']) }, ...steps(c, d.steps, name)] : [])); }
    const special = sure && mentions(anti!, ['Erf']) ? [{ key: 'errorFunction' as const }] : [];
    if (c.mode === 'indefinite') {
      const plot = !others.length && sure && draw(anti!) ? { curves: [{ e, color: 0 }, { e: draw(anti!)!, color: 1 }], x: [-6, 6] as [number, number] } : others.length ? undefined : { curves: [{ e, color: 0 }], x: [-6, 6] as [number, number] };
      if (!sure) return { label: 'antiderivative', words: 'noClosedForm', kind: 'open', notes: [{ key: 'tryDefinite' }], ...(plot ? { plot } : {}) };
      return { label: 'antiderivative', main: [`int ${group(c, j, name)} ${dx} = ${w(anti!)} + C`], kind: 'exact', steps: proof, check: { key: 'checkedDerivative', n: back! }, notes: special, ...(plot ? { plot } : {}) };
    }
    if (others.length) throw new CalcError('letters', 'function');
    const a = constant(c, 'from'), b = constant(c, 'to'), k = curve(e), lo = Math.min(a.n, b.n), hi = Math.max(a.n, b.n), seen = [Math.max(lo, -1e3), Math.min(hi, 1e3)] as const;
    const cuts = breaks(k, { from: seen[0], to: seen[1] === seen[0] ? seen[0] + 1 : seen[1] });
    // Outside its domain there is no area to speak of.
    for (let i = 1; i < 60; i++) { const x = seen[0] + ((seen[1] - seen[0]) * i) / 60; if (Number.isNaN(k.f(x)) && Number.isNaN(k.f(x + 1e-7))) throw new CalcError('domain', 'function'); }
    const kinks = bends(e).flatMap((q) => zeros(curve(q).f, { from: seen[0] - 1e-9, to: seen[1] + 1e-9 })?.map((z) => z.x) ?? []);
    const r = area(k.f, a.n, b.n, [...cuts.map((q) => q.x), ...kinks]), J = (p: typeof a) => (p.e ? toJson(p.e) : inf(p.n)), sym = `int_{ ${w(J(a))} }^{ ${w(J(b))} } ${group(c, j, name)} ${dx}`;
    const x = spread([a.n, b.n].filter(Number.isFinite), 3), plot: Plot = { curves: [{ e, color: 0 }], x, y: frame([{ e, color: 0 }], x), area: { from: a.n, to: b.n } };
    // Too slow for the measurement to tell: the antiderivative decides.
    if (!r.sure && sure) for (const q of [a, b]) if (q.infinite && Math.abs(real(await c.ask('limit', { e: anti!, at: inf(q.n), side: 0 }).catch(() => NaN))) === Infinity && heads((x) => Math.abs(real(anti!, { x })), q.n, 1, Infinity)) r.diverges = true;
    if (r.diverges) return { label: 'integral', words: 'diverges', kind: 'exact', notes: [{ key: 'endlessArea' }], plot, steps: [{ math: sym }] };
    const got = await c.ask('integrate', { e: j, from: J(a), to: J(b) }).catch(() => null), v = got === null || mentions(got, ['Integrate']) ? NaN : real(got), agreeing = Math.abs(v - r.value) <= 1e-6 * (1 + Math.abs(r.value));
    if (!agreeing && !r.sure) return { label: 'integral', words: 'notSettled', kind: 'open', plot };
    const exact = agreeing && !rough(got!), ends = sure && exact && !cuts.length && Number.isFinite(a.n) && Number.isFinite(b.n) && [a.n, b.n].every((q) => Number.isFinite(real(anti!, { x: q })));
    return {
      label: 'integral', main: [`${sym} ${exact ? '=' : '~'} ${exact ? w(got!) : show(c, r.value)}`], kind: exact ? 'exact' : 'near', plot,
      ...(exact && decimals(c, got!) ? { decimal: decimals(c, got!)! } : {}),
      check: exact ? { key: 'checkedArea' } : { key: 'numericOnly' }, notes: [...special, ...(k.f((Math.max(lo, -50) + Math.min(hi, 50)) / 2) < 0 || crosses(k.f, seen) ? [{ key: 'signedArea' as const }] : [])],
      steps: [...proof, ...(ends ? [{ key: 'barrow' as const, math: `F ( ${w(J(b))} ) - F ( ${w(J(a))} ) = ${w(got!)}` }] : [])],
    };
  },
};
const crosses = (f: (x: number) => number, [a, b]: readonly [number, number]) => { let up = false, down = false; for (let i = 1; i < 80; i++) { const y = f(a + ((b - a) * i) / 80); if (y > 1e-9) up = true; if (y < -1e-9) down = true; } return up && down; };

export const limitTool: CasTool = {
  id: 'limit', category: 'calculus',
  fields: [{ id: 'function', kind: 'expression', label: 'function', value: 'sin(x)/x' }, { id: 'at', kind: 'expression', label: 'tendsTo', value: '0' }, { id: 'side', kind: 'select', label: 'side', value: 'both', options: [{ id: 'both', label: 'bothSides' }, { id: 'left', label: 'fromLeft' }, { id: 'right', label: 'fromRight' }] }],
  examples: [{ function: '(x^2-4)/(x-2)', at: '2', side: 'both' }, { function: '(1+1/x)^x', at: '∞', side: 'both' }, { function: '1/x', at: '0', side: 'both' }, { function: '(1-cos(x))/x^2', at: '0', side: 'both' }, { function: 'sqrt(x^2+x)-x', at: '∞', side: 'both' }, { function: 'sin(1/x)', at: '0', side: 'both' }],
  async compute(c) {
    const { e, name, others } = functionOf(c, 'function');
    if (others.length) throw new CalcError('letters', 'function');
    const p = constant(c, 'at'), j = toJson(e), k = curve(e), w = (q: J) => line(c, q, name), point = p.e ? toJson(p.e) : inf(p.n), want = p.infinite ? 'both' : c.text('side');
    /** Engine and measurement must tell the same story; otherwise the measured one is shown as such. */
    const go = async (side: -1 | 1): Promise<{ j: J | null; n: number; exact: boolean }> => {
      const seen = approach(k.f, p.n, side), q = await c.ask('limit', { e: j, at: point, side: p.infinite ? 0 : side }).catch(() => null), v = q === null || mentions(q, ['Limit']) ? NaN : real(q);
      const both = v === seen.value || (Number.isFinite(v) && Number.isFinite(seen.value) && Math.abs(v - seen.value) <= Math.max(1e-4, seen.slack) * (1 + Math.abs(v)));
      if ((both || (Number.isNaN(seen.value) && !Number.isNaN(v) && heads(k.f, p.n, side, v))) && !rough(q!)) return { j: q, n: v, exact: true };
      return Number.isNaN(seen.value) ? { j: null, n: NaN, exact: false } : { j: Number.isFinite(seen.value) ? tidy(Math.abs(seen.value - Math.round(seen.value)) < 1e-5 ? Math.round(seen.value) : Number(seen.value.toPrecision(6))) : inf(seen.value), n: seen.value, exact: false };
    };
    const x = p.infinite ? (p.n > 0 ? [-2, 30] : [-30, 2]) as [number, number] : [p.n - 5, p.n + 5] as [number, number], head = (s: string) => `lim_{ ${name} to ${w(point)}${s} } ${group(c, j, name)}`;
    const plotWith = (y?: number): Plot => ({ curves: [{ e, color: 0 }], x, y: frame([{ e, color: 0 }], x, y !== undefined && Number.isFinite(y) ? [y] : []), marks: y !== undefined && Number.isFinite(y) && !p.infinite ? [{ x: p.n, y }] : [] });
    const table = { label: 'nearby' as const, math: (p.infinite ? [1, 2, 3].map((q) => Math.sign(p.n) * 10 ** q) : want === 'left' ? [1, 2, 3].map((q) => p.n - 10 ** -q) : [1, 2, 3].map((q) => p.n + 10 ** -q)).filter((q) => Number.isFinite(k.f(q))).map((q) => `f ( ${show(c, Number(q.toPrecision(10)))} ) ~ «${c.f.n(k.f(q), 7)}»`).join(' " " ') }, rows = (more: NonNullable<Answer['rows']> = []) => [...more, ...(table.math ? [table] : [])];
    const done = (r: { j: J | null; n: number; exact: boolean }, s: string, more: NonNullable<Answer['rows']> = [], notes: Answer['notes'] & object = []): Answer => (r.j === null
      ? { label: 'limit', words: 'noLimitFound', kind: 'open', notes: [{ key: 'doesNotSettle' }], rows: rows(more), plot: plotWith() }
      : { label: 'limit', main: [`${head(s)} ${r.exact ? '=' : '~'} ${w(r.j)}`], kind: r.exact ? 'exact' : 'near', check: r.exact ? { key: 'checkedApproach' } : { key: 'numericOnly' }, ...(r.exact && decimals(c, r.j) ? { decimal: decimals(c, r.j)! } : {}), notes, rows: rows(more), plot: plotWith(r.n) });
    if (p.infinite) return done(await go(1), '');
    if (want !== 'both') return done(await go(want === 'left' ? -1 : 1), want === 'left' ? ' ^{-}' : ' ^{+}');
    const [l, r] = [await go(-1), await go(1)], alive = (s: number) => [1e-3, 1e-5, 1e-7].some((h) => Number.isFinite(k.f(p.n + s * h)));
    if (!alive(-1) && !alive(1)) throw new CalcError('domain', 'at');
    if (!alive(-1)) return done(r, ' ^{+}', [], [{ key: 'onlyRight' }]);
    if (!alive(1)) return done(l, ' ^{-}', [], [{ key: 'onlyLeft' }]);
    if (l.j !== null && r.j !== null && (l.n === r.n || Math.abs(l.n - r.n) < 1e-4 * (1 + Math.abs(l.n)))) return done(l.exact ? l : r, '');
    if (l.j === null || r.j === null) return done({ j: null, n: NaN, exact: false }, '');
    return { label: 'limit', words: 'noLimit', kind: l.exact && r.exact ? 'exact' : 'near', notes: [{ key: 'sidesDiffer' }], rows: rows([{ label: 'fromLeft', math: w(l.j) }, { label: 'fromRight', math: w(r.j) }]), plot: plotWith() };
  },
};

export const analysis: CasTool = {
  id: 'function-analysis', category: 'calculus',
  fields: [{ id: 'function', kind: 'expression', label: 'function', value: 'x^3-3x' }],
  examples: [{ function: '(x^2+1)/(x-1)' }, { function: 'x e^(-x)' }, { function: 'ln(x)/x' }, { function: 'x^4-4x^2' }, { function: '1/(x^2-4)' }],
  async compute(c) {
    const { e, name, others } = functionOf(c, 'function');
    if (others.length) throw new CalcError('letters', 'function');
    if (!usesX(e)) throw new CalcError('letters', 'function');
    const j = toJson(e), k = curve(e), reach = 30, span = { from: -reach, to: reach }, cuts = breaks(k, span), w = (q: J) => line(c, q, name), gap = ' " " ';
    const d1 = await neat(c, (await c.ask('derive', { e: j })).value), d2 = await neat(c, (await c.ask('derive', { e: d1 })).value), k1 = curveOf(d1), k2 = curveOf(d2);
    if (!k1 || !k2 || agree((x) => real(d1, { x }), slope((x) => real(j, { x })), 1e-5) === null) throw new CalcError('domain', 'function');
    const solve = async (q: J): Promise<J[]> => (await c.ask('solve', { left: q, right: 0 }).catch(() => null))?.roots?.filter((v) => Number.isFinite(real(v))) ?? [];
    const exactZeros = await solve(j), exactTurns = await solve(d1), exactBends = await solve(d2), edges: J[] = [];
    for (const q of delicate(e)) edges.push(...(await solve(toJson(q))));
    const trig = wavy(e), J = (x: number, known: J[]) => match(x, known) ?? (trig ? round(x) : undefined) ?? tidy(x), zero = zerosOf(k, span, cuts), turns = peaks(k, span, cuts);
    const pair = async (x: number, known: J[]) => { const a = J(x, known), b = await value(c, j, a, k.f(x)); return `( ${w(a)} ; ${w(b)} )`; };
    const rows: Answer['rows'] = [], none = c.l('none');
    const put = (label: NonNullable<Answer['rows']>[number]['label'], math: string | undefined) => rows.push(math ? { label, math } : { label, text: none });
    // Domain: the window cut where the function has no value.
    const marks = [-Infinity, ...cuts.map((b) => b.x), Infinity], parts: [number, number, boolean, boolean][] = [];
    for (let i = 0; i + 1 < marks.length; i++) {
      const [a, b] = [marks[i]!, marks[i + 1]!], m = !Number.isFinite(a) ? (Number.isFinite(b) ? b - 0.71 : 0.31) : !Number.isFinite(b) ? a + 0.71 : (a + b) / 2;
      if (Number.isNaN(k.f(m))) continue;
      const last = parts.at(-1), solid = (x: number) => Number.isFinite(k.f(x)) && !cuts.some((q) => q.x === x && q.kind === 'asymptote'), holdsA = Number.isFinite(a) && solid(a);
      if (last && last[1] === a && holdsA) { last[1] = b; last[3] = false; } else parts.push([a, b, holdsA, false]);
      if (Number.isFinite(b) && solid(b)) parts.at(-1)![3] = true;
    }
    const iv = (l: [number, number, boolean, boolean][], known: J[]) => l.map(([a, b, p, q]) => `iv${p ? 'c' : 'o'}${q ? 'c' : 'o'}{ ${Number.isFinite(a) ? w(J(a, known)) : '- inf'} }{ ${Number.isFinite(b) ? w(J(b, known)) : 'inf'} }`).join(' union ');
    if (cuts.length < 12) put('domain', iv(parts, edges));
    const test = [0.37, 1.21, 2.63, 4.9], f = k.f, even = test.every((x) => Math.abs(f(x) - f(-x)) < 1e-9 * (1 + Math.abs(f(x)))), odd = test.every((x) => Math.abs(f(x) + f(-x)) < 1e-9 * (1 + Math.abs(f(x))));
    if (even || odd) rows.push({ label: 'symmetry', text: c.l(even ? 'even' : 'odd') });
    put('roots', zero === null ? undefined : zero.slice(0, 8).map((z) => w(J(z.x, exactZeros))).join(gap));
    if (Number.isFinite(f(0))) put('yAxis', w(await value(c, j, 0, f(0))));
    const tops = turns.filter((t) => t.kind === 'max').slice(0, 5), lows = turns.filter((t) => t.kind === 'min').slice(0, 5);
    put('maxima', (await Promise.all(tops.map((t) => pair(t.x, exactTurns)))).join(gap));
    put('minima', (await Promise.all(lows.map((t) => pair(t.x, exactTurns)))).join(gap));
    const stops = [...marks, ...turns.map((t) => t.x)].sort((a, b) => a - b), up: [number, number, boolean, boolean][] = [], down: typeof up = [];
    if (stops.length < 14) for (let i = 0; i + 1 < stops.length; i++) { const [a, b] = [stops[i]!, stops[i + 1]!], m = !Number.isFinite(a) ? (Number.isFinite(b) ? b - 0.71 : 0.31) : !Number.isFinite(b) ? a + 0.71 : (a + b) / 2, s = k1.f(m); if (!(b - a > 1e-9) || Number.isNaN(s) || Math.abs(s) < 1e-12) continue; (s > 0 ? up : down).push([a, b, false, false]); }
    put('rising', iv(up, [...exactTurns, ...edges])); put('falling', iv(down, [...exactTurns, ...edges]));
    const bends = (zerosOf(k2, span, breaks(k2, span)) ?? []).filter((z) => Number.isFinite(f(z.x)) && k2.f(z.x - 1e-3) * k2.f(z.x + 1e-3) < 0).slice(0, 5);
    put('inflections', (await Promise.all(bends.map((z) => pair(z.x, exactBends)))).join(gap));
    const walls = cuts.filter((b) => b.kind === 'asymptote').slice(0, 6), lines = walls.map((b) => `${name} = ${w(J(b.x, edges))}`);
    for (const s of [1, -1] as const) {
      if (Number.isNaN(f(s * 40)) || Number.isNaN(f(s * 4000))) continue;
      const m = approach((x) => f(x) / x, s * Infinity, 1), level = approach((x) => f(x) - (Math.abs(m.value) < 1e-5 ? 0 : tidyN(m.value)) * x, s * Infinity, 1);
      if (!Number.isFinite(m.value) || !Number.isFinite(level.value)) continue;
      const a = Math.abs(m.value) < 1e-5 ? 0 : tidyN(m.value), b = Math.abs(level.value) < 1e-5 ? 0 : tidyN(level.value), t = `y = ${w(a === 0 ? tidy(b) : b === 0 ? ['Multiply', tidy(a), 'x'] : ['Add', ['Multiply', tidy(a), 'x'], tidy(b)])}`;
      if (!lines.includes(t)) lines.push(t);
    }
    put('asymptotes', lines.join(gap));
    const xs = spread([...(zero ?? []).map((z) => z.x), ...turns.map((t) => t.x), ...walls.map((b) => b.x), ...bends.map((b) => b.x)].filter((x) => Math.abs(x) < 25), 2.5), peaksAt = [...tops, ...lows].map((t) => t.y), tall = Math.max(...peaksAt, 0) - Math.min(...peaksAt, 0);
    const complete = isRational(e);
    return { label: 'derivative', main: [`f"′" ( ${name} ) = ${w(d1)}`, `f"″" ( ${name} ) = ${w(d2)}`], kind: complete ? 'exact' : 'open', rows, steps: [], check: { key: 'checkedSlope', n: 16 }, notes: [{ key: complete ? 'studyWindow' : 'studyWindowOpen' }], plot: { curves: [{ e, color: 0 }], x: xs, y: peaksAt.length > 1 && !walls.length ? [Math.min(...peaksAt, 0) - tall * 1.1, Math.max(...peaksAt, 0) + tall * 1.1] : frame([{ e, color: 0 }], xs, peaksAt), marks: [...tops, ...lows].map((t) => ({ x: t.x, y: t.y })) } };
  },
};
const tidyN = (x: number): number => { for (const d of [1, 2, 3, 4, 5, 6, 8, 10]) if (Math.abs(x * d - Math.round(x * d)) < 2e-4) return Math.round(x * d) / d; return x; };

export const taylor: CasTool = {
  id: 'taylor-series', category: 'calculus',
  fields: [{ id: 'function', kind: 'expression', label: 'function', value: 'sin(x)' }, { id: 'at', kind: 'expression', label: 'around', value: '0' }, { id: 'order', kind: 'select', label: 'degree', value: '5', options: Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1), text: String(i + 1) })) }],
  examples: [{ function: 'e^x', at: '0', order: '4' }, { function: 'ln(x)', at: '1', order: '4' }, { function: 'cos(x)', at: '0', order: '6' }, { function: 'sqrt(1+x)', at: '0', order: '3' }, { function: '1/(1-x)', at: '0', order: '5' }],
  async compute(c) {
    const { e, name, others } = functionOf(c, 'function');
    if (others.length) throw new CalcError('letters', 'function');
    const p = constant(c, 'at'), n = Number(c.text('order')), k = curve(e), w = (q: J) => line(c, q, name);
    if (p.infinite || !Number.isFinite(k.f(p.n)) || !Number.isFinite(slope(k.f)(p.n))) throw new CalcError('domain', 'at');
    // Term by term from the derivatives, so the working is the definition itself.
    let d = toJson(e), fact = 1;
    const a = toJson(p.e!), terms: J[] = [], shown: Answer['steps'] & object = [], base: J = p.n === 0 ? 'x' : ['Subtract', 'x', a];
    for (let i = 0; i <= n; i++) {
      if (i) { d = (await c.ask('derive', { e: d })).value; fact *= i; }
      const v = real(d, { x: p.n });
      if (!Number.isFinite(v)) throw new CalcError('domain', 'at');
      const q = await value(c, d, a, v);
      shown.push({ math: `f${i > 3 ? `^{(${i})}` : i ? `"${'′'.repeat(i)}"` : ''} ( ${w(a)} ) = ${w(q)}` });
      if (v === 0 || Math.abs(v) < 1e-14) continue;
      const coef = await c.ask('apply', { op: 'Simplify', e: ['Divide', q, fact] });
      terms.push(i === 0 ? coef : ['Multiply', coef, i === 1 ? base : ['Power', base, i]]);
    }
    const write1 = (t: J): string => w(t), poly = terms.length ? terms.map(write1).map((s, i) => (i ? (s.startsWith('- ') ? ` - ${s.slice(2)}` : ` + ${s}`) : s)).join('').replace(/«1» (?=x|\()/g, '') : '«0»';
    const sum: J = terms.length > 1 ? ['Add', ...terms] : terms[0] ?? 0, near = [0.01, -0.01, 0.02].filter((h) => Number.isFinite(k.f(p.n + h))), ok = near.length > 0 && near.every((h) => Math.abs(real(sum, { x: p.n + h }) - k.f(p.n + h)) < 1e3 * Math.abs(h) ** Math.min(n + 1, 5) + 1e-9);
    if (!ok) throw new CalcError('domain', 'function');
    const t = draw(sum), curves: Plot['curves'] = [{ e, color: 0 }, ...(t ? [{ e: t, color: 1 }] : [])], x = [p.n - 6, p.n + 6] as [number, number], gaps = [0.1, 0.5, 1].map((h) => ({ h, v: Math.abs(real(sum, { x: p.n + h }) - k.f(p.n + h)) })).filter((g) => Number.isFinite(g.v));
    return { label: 'polynomial', main: [`${group(c, toJson(e), name)} "≈" ${poly}`], kind: terms.some(rough) ? 'near' : 'exact', steps: [{ key: 'taylorRule', math: 'sum frac{ f^{(n)} ( a ) }{ n ! } { ( x - a ) }^{ n }' }, ...shown], check: { key: 'checkedNear' }, rows: gaps.map((g) => ({ label: 'errorAt' as const, math: `${name} = ${show(c, Number((p.n + g.h).toPrecision(8)))} " " «${c.f.n(g.v, 3)}»` })), plot: { curves, x, y: frame(curves.slice(0, 1), x), marks: [{ x: p.n, y: k.f(p.n) }] } };
  },
};

export const sums: CasTool = {
  id: 'sums-and-sequences', category: 'calculus',
  fields: [{ id: 'term', kind: 'expression', label: 'term', value: '1/2^n' }, { id: 'from', kind: 'expression', label: 'from', value: '0' }, { id: 'to', kind: 'expression', label: 'to', value: '∞' }],
  examples: [{ term: 'n^2', from: '1', to: '10' }, { term: '1/n^2', from: '1', to: '∞' }, { term: '1/n', from: '1', to: '∞' }, { term: '(-1)^n/n', from: '1', to: '∞' }, { term: '1/n!', from: '0', to: '∞' }, { term: '2n+1', from: '0', to: '20' }],
  async compute(c) {
    const { e, name, others } = functionOf(c, 'term');
    if (others.length) throw new CalcError('letters', 'term');
    const a = constant(c, 'from'), b = constant(c, 'to'), j = toJson(e), n = usesX(e) ? name : 'n', w = (q: J) => line(c, q, n);
    if (a.infinite || !Number.isInteger(a.n)) throw new CalcError('integer', 'from');
    if ((!b.infinite && !Number.isInteger(b.n)) || b.n === -Infinity) throw new CalcError('integer', 'to');
    if (b.n < a.n) throw new CalcError('order', 'to');
    if (!b.infinite && b.n - a.n > 20000) throw new CalcError('big', 'to');
    const t = (i: number) => real(j, { x: i }), last = b.infinite ? a.n + 4000 : b.n, partial: number[] = [];
    let s = 0, lost = 0;
    for (let i = a.n; i <= last; i++) { const v = t(i); if (!Number.isFinite(v)) { if (b.infinite && i > a.n + 100) break; throw new CalcError('domain', 'term', `${n} = ${i}`); } const q = s + v; lost += Math.abs(s) >= Math.abs(v) ? s - q + v : v - q + s; s = q; partial.push(s + lost); }
    const total = partial.at(-1)!, first = Array.from({ length: Math.min(6, partial.length) }, (_, i) => a.n + i), sym = `sum_{ ${n} = «${c.f.integer(a.n)}» }^{ ${b.infinite ? 'inf' : `«${c.f.integer(b.n)}»`} } ${group(c, j, n)}`;
    const marks = partial.slice(0, 30).map((y, i) => ({ x: a.n + i, y, color: 1 })).concat(partial.slice(0, 30).map((_, i) => ({ x: a.n + i, y: t(a.n + i), color: 0 }))), xs: [number, number] = [a.n - 1, a.n + Math.min(30, partial.length) + 0.5], ys = marks.map((m) => m.y), pad = (Math.max(0, ...ys) - Math.min(0, ...ys)) * 0.12 || 1, plot: Plot = { curves: [], x: xs, y: [Math.min(0, ...ys) - pad, Math.max(0, ...ys) + pad], marks };
    const firstTerms = await Promise.all(first.map((i) => value(c, j, i, t(i)))), rows: Answer['rows'] = [{ label: 'firstTerms', math: firstTerms.map(w).join(' ; ') }], got = await c.ask('sum', { e: at(j, n === 'x' ? 'x' : n), name: n, from: a.n, to: b.infinite ? 'PositiveInfinity' : b.n }).catch(() => null), v = got === null || mentions(got, ['Sum', 'Reduce']) ? NaN : real(got);
    const base = { label: 'sum' as const, plot, steps: [{ math: `${sym} = ${firstTerms.slice(0, 5).map(w).map((q, i) => (i && !q.startsWith('- ') ? `+ ${q}` : q)).join(' ')}${partial.length > 5 ? ' + "…"' : ''}` }] };
    if (!b.infinite) { const exact = Math.abs(v - total) <= 1e-9 * (1 + Math.abs(total)) && !rough(got!); return { ...base, main: [`${sym} ${exact || Number.isInteger(total) ? '=' : '~'} ${exact ? w(got!) : show(c, total)}`], kind: exact ? 'exact' : 'near', rows, check: { key: 'checkedAdding', n: partial.length }, ...(exact && decimals(c, got!) ? { decimal: decimals(c, got!)! } : {}) }; }
    rows.push({ label: 'partialSums', math: [10, 100, 1000].filter((q) => q <= partial.length).map((q) => `S_{${q}} ~ «${c.f.n(partial[q - 1]!, 8)}»`).join(' " " ') });
    const away = [partial[999], partial[1999], partial[3999]].map((q) => (q === undefined ? total : q)) as [number, number, number], settling = Math.abs(v - away[2]) <= Math.abs(v - away[0]) + 1e-12 && Math.abs(v - away[2]) < 0.05 * (1 + Math.abs(v));
    if (Number.isFinite(v) && settling) return { ...base, main: [`${sym} = ${w(got!)}`], kind: rough(got!) ? 'near' : 'exact', rows, check: { key: 'checkedPartial' }, ...(decimals(c, got!) ? { decimal: decimals(c, got!)! } : {}) };
    // Added up by hand when a theorem says it settles: a rational term two degrees down, or a steady ratio below one.
    const size = (i: number) => Math.abs(t(i)), degree = Math.log2(size(2e6) / size(1e6)), ratios = [40, 60, 90, 130].map((i) => size(a.n + i + 1) / size(a.n + i)).filter(Number.isFinite);
    const tail = isRational(e) && degree < -1.9 ? area(t, last + 0.5, Infinity, []) : ratios.length > 1 && ratios.every((q) => q < 0.9) ? { value: 0, sure: true, diverges: false } : partial.length > 50 && size(a.n + 40) < 1e-60 ? { value: 0, sure: true, diverges: false } : null;
    if (tail?.sure && !tail.diverges) return { ...base, main: [`${sym} ~ ${show(c, total + tail.value)}`], kind: 'near', rows, check: { key: 'checkedPartial' } };
    const term = [100, 1000, 4000].map((i) => Math.abs(t(a.n + i))).filter(Number.isFinite);
    // Terms that don't fade can't add up: that much is a theorem, not a guess.
    if (Math.abs(v) === Infinity || (term.length === 3 && term.every((q) => q > 1e-3) && term[2]! >= term[0]! * 0.99)) return { ...base, words: 'sumDiverges', kind: Math.abs(v) === Infinity ? 'exact' : 'open', rows, notes: Math.abs(v) === Infinity ? [] : [{ key: 'termsStay' }] };
    return { ...base, words: 'notSettled', kind: 'open', rows };
  },
};
export { write };
