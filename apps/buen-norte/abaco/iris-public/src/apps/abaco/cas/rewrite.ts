import { CalcError } from '../core/errors';
import { breaks } from '../graph/analyse';
import { same } from './checks';
import { curve, curveOf, expression, functionOf, isRational, lettersOf, line, round, steps } from './common';
import { matrix, rowStep } from './equations';
import { args, evaluate, head, mentions, real, rough, toJson, write, type J } from './json';
import * as L from './linear';
import type { Answer, CasContext, CasTool } from './types';

/** Places the original leaves out and the short form doesn't: (x²−1)/(x−1) isn't x + 1 at 1. */
function lost(before: ReturnType<typeof curve>, after: J): number[] {
  const g = curveOf(after);
  return g ? breaks(before, { from: -50, to: 50 }).filter((b) => b.at === null && Number.isFinite(g.f(b.x))).map((b) => b.x).slice(0, 6) : [];
}
async function rewrite(c: CasContext, id: string, label: Answer['label'], make: (e: J) => Promise<{ value: J; steps?: Answer['steps'] }>, letters = false): Promise<Answer> {
  const f = functionOf(c, id), several = letters && f.name !== 'x' && f.others.length > 0, { e, name, others } = several ? { e: expression(c, id), name: 'x', others: [f.name, ...f.others] } : f, j = toJson(e), r = await make(j), n = same(j, r.value, others);
  if (n === null || n < 3) throw new CalcError('relation', id); // never show what the check rejects
  const gone = others.length ? [] : lost(curve(e), r.value), w = (q: J) => line(c, q, name), same0 = w(r.value) === w(j);
  const plot = others.length || lettersOf(e).length === 0 ? undefined : { curves: [{ e, color: 0 }], x: [-10, 10] as [number, number] };
  return { label, main: [w(r.value)], kind: rough(r.value) ? 'near' : 'exact', steps: r.steps?.length ? [{ math: w(j) }, ...r.steps] : [], check: { key: 'checkedPoints', n }, notes: [...(same0 ? [{ key: 'alreadyThere' as const }] : []), ...(gone.length ? [{ key: 'except' as const, math: gone.map((x) => `${name} "≠" ${write(Number.isInteger(x) ? x : Number(x.toPrecision(8)), c.f)}`).join(' , ') }] : [])], ...(plot ? { plot } : {}) };
}
/** 6(x − 3/2)(x + 2/3) is better known as (2x − 3)(3x + 2). */
function whole(j: J): J {
  if (head(j) !== 'Multiply') return j;
  const items = args(j), i = items.findIndex((q) => typeof q === 'number' && Number.isInteger(q));
  if (i < 0) return j;
  let left = items[i] as number;
  const out = items.filter((_, k) => k !== i).map((q): J => {
    const a = args(q), at = head(q) === 'Add' && a.length === 2 ? a.findIndex((v) => head(v) === 'Rational') : -1;
    if (at < 0 || a[1 - at] !== 'x') return q;
    const [n, d] = args(a[at]!) as [number, number];
    if (left % d) return q;
    left /= d;
    return ['Add', ['Multiply', d, 'x'], n];
  });
  return left === 1 ? ['Multiply', ...out] : ['Multiply', left, ...out];
}
const size = (c: CasContext, j: J) => write(j, c.f).replace(/\s/g, '').length;

export const simplify: CasTool = {
  id: 'simplify-expressions', category: 'algebra',
  modes: [{ id: 'simplify', label: 'mSimplify' }, { id: 'expand', label: 'mExpand' }, { id: 'factor', label: 'mFactor' }],
  fields: [{ id: 'expression', kind: 'expression', label: 'expression', value: '(x^2-1)/(x-1)' }],
  examples: [{ expression: '(x+1)^2-(x-1)^2' }, { expression: 'sin(x)^2+cos(x)^2' }, { expression: 'x^4-1' }, { expression: '(x+2)^3' }, { expression: 'a^2-b^2' }, { expression: 'sqrt(50)+sqrt(8)' }],
  compute: (c) => rewrite(c, 'expression', c.mode === 'factor' ? 'factored' : c.mode === 'expand' ? 'expanded' : 'simplified', async (e) => {
    if (c.mode === 'factor') return { value: whole(await c.ask('apply', { op: 'Factor', e })) };
    if (c.mode === 'expand') return { value: await c.ask('apply', { op: 'Expand', e }) };
    const s = await c.ask('simplify', { e }), joined = await c.ask('apply', { op: 'Together', e }).then((q) => c.ask('apply', { op: 'Simplify', e: q })).catch(() => s.value);
    return size(c, joined) < size(c, s.value) ? { value: joined } : { value: s.value, steps: steps(c, s.steps) };
  }, true),
};
export const fractions: CasTool = {
  id: 'algebraic-fractions', category: 'algebra',
  modes: [{ id: 'join', label: 'mJoin' }, { id: 'split', label: 'mSplit' }],
  fields: [{ id: 'expression', kind: 'expression', label: 'expression', value: '1/x+1/(x+1)' }],
  examples: [{ expression: '2/(x-1)-3/(x+2)' }, { expression: '1/(x^2-1)' }, { expression: 'x^3/(x^2-1)' }, { expression: '(3x+5)/(x^2+3x+2)' }],
  compute(c) {
    if (!isRational(functionOf(c, 'expression').e)) throw new CalcError('relation', 'expression');
    return rewrite(c, 'expression', c.mode === 'join' ? 'joined' : 'split', async (e) => {
      const one = await c.ask('apply', { op: 'Together', e });
      if (c.mode === 'join') return { value: one };
      const value = await c.ask('apply', { op: 'PartialFraction', e: one }), factors = await c.ask('apply', { op: 'Factor', e: one }).catch(() => one), { name } = functionOf(c, 'expression');
      return { value, steps: [...(line(c, factors) === line(c, e) ? [] : [{ key: 'factorDown' as const, math: line(c, factors, name) }]), { key: 'splitParts' as const, math: line(c, value, name) }] };
    });
  },
};

// ---------------------------------------------------------------- matrices and vectors
function grid(c: CasContext, id: string): L.Matrix {
  const rows = c.text(id).split('\n').map((r) => r.split('|'));
  return rows.map((r, i) => r.map((t, k) => { if (!t.trim()) return L.zero; const v = L.rational(expression(c, id, t)); if (!v) throw new CalcError('number', id, `(${i + 1}, ${k + 1})`); return v; }));
}
const square = (m: L.Matrix, id: string) => { if (m.length !== m[0]!.length) throw new CalcError('square', id); return m; };
export const matrices: CasTool = {
  id: 'matrices', category: 'algebra',
  modes: [{ id: 'det', label: 'mDeterminant' }, { id: 'inverse', label: 'mInverse' }, { id: 'product', label: 'mProduct' }, { id: 'sum', label: 'mSum' }, { id: 'difference', label: 'mDifference' }, { id: 'rows', label: 'mRows' }, { id: 'eigen', label: 'mEigen' }, { id: 'transpose', label: 'mTranspose' }],
  fields: [{ id: 'a', kind: 'matrix', label: 'matrixA', value: '2|1|3\n0|-1|4\n1|2|5' }, { id: 'b', kind: 'matrix', label: 'matrixB', value: '1|0|2\n3|1|0\n0|2|1', modes: ['product', 'sum', 'difference'] }],
  examples: [{ a: '1|2\n3|4' }, { a: '2|1\n1|2' }, { a: '1|2|3\n4|5|6\n7|8|9' }, { a: '1/2|1/3\n1/4|1/5' }],
  async compute(c) {
    const a = grid(c, 'a'), w = (m: L.Matrix) => matrix(m, c), walk = (s: L.RowStep[], kind: 'mat' | 'duo' = 'mat') => s.map((q) => ({ math: `${rowStep(q, c)} "  " ${matrix(q.after, c, kind)}` })), mark = (f: () => Answer): Answer => { try { return f(); } catch (e) { throw e instanceof CalcError && !e.field ? new CalcError(e.problem, 'a') : e; } };
    const exact = { kind: 'exact' as const };
    switch (c.mode) {
      case 'det': { const r = L.reduceRows(square(a, 'a')), [p, q, s, t] = a.flat(); return { label: 'determinant', main: [line(c, L.toJ(r.det))], ...exact, steps: a.length === 2 ? [{ math: `${line(c, L.toJ(p!))} * ${par(c, t!)} - ${par(c, q!)} * ${par(c, s!)} = ${line(c, L.toJ(r.det))}` }] : [{ key: 'asMatrix', math: w(a) }, ...walk(r.steps), { key: 'detProduct', math: `det ( A ) = ${r.pivots.length < a.length ? '«0»' : r.steps.filter((q) => q.kind !== 'add').map((q) => par(c, q.kind === 'swap' ? L.whole(-1) : L.op(L.one, q.by, '/'))).join(' * ') || '«1»'}${r.pivots.length < a.length ? '' : ` = ${line(c, L.toJ(r.det))}`}` }], rows: [{ label: 'rank', text: String(r.pivots.length) }] }; }
      case 'inverse': return mark(() => { const r = L.inverse(a); return { label: 'inverse', main: [w(r.value)], ...exact, steps: [{ key: 'besideIdentity', math: matrix(a.map((q, i) => [...q, ...a.map((_, k) => (i === k ? L.one : L.zero))]), c, 'duo') }, ...walk(r.steps, 'duo')], check: { key: 'checkedIdentity' }, rows: [{ label: 'determinant', math: line(c, L.toJ(L.reduceRows(a).det)) }] }; });
      case 'product': case 'sum': case 'difference': return mark(() => { const b = grid(c, 'b'), [r, o] = c.mode === 'product' ? [L.times(a, b), ''] : [L.plus(a, b, c.mode === 'sum' ? '+' : '-'), c.mode === 'sum' ? '+' : '-']; return { label: 'result', main: [w(r)], ...exact, steps: [{ math: `${w(a)} ${o} ${w(b)} = ${w(r)}` }, ...(o ? [] : [{ key: 'rowByColumn' as const, math: `${a[0]!.map((v, k) => `${par(c, v)} * ${par(c, b[k]![0]!)}`).join(' + ')} = ${line(c, L.toJ(r[0]![0]!))}` }])] }; });
      case 'rows': { const r = L.reduceRows(a); return { label: 'reduced', main: [w(r.form)], ...exact, steps: [{ key: 'asMatrix', math: w(a) }, ...walk(r.steps)], rows: [{ label: 'rank', text: String(r.pivots.length) }] }; }
      case 'transpose': return { label: 'result', main: [w(L.transpose(a))], ...exact };
      default: {
        if (square(a, 'a').length > 4) throw new CalcError('big', 'a');
        const list = await c.ask('eigen', { m: a.map((r) => r.map(L.toJ)) }), m = a.map((r) => r.map(L.toN)), good = list.filter((v) => small(m, v));
        if (!good.length) return { label: 'eigenvalues', words: 'notFound', kind: 'open' };
        return { label: 'eigenvalues', main: good.map((v, i) => `λ_{${i + 1}} ${rough(v) ? '~' : '='} ${line(c, v)}`), kind: good.length < list.length ? 'open' : good.some(rough) ? 'near' : 'exact', check: { key: 'checkedEigen' }, steps: [] };
      }
    }
  },
};
const par = (c: CasContext, v: L.F) => (v.n < 0n ? `( ${line(c, L.toJ(v))} )` : line(c, L.toJ(v)));
/** |A − λI| by complex elimination: next to nothing for a true eigenvalue. */
function small(a: number[][], v: J): boolean {
  const l = evaluate(v), n = a.length, m = a.map((r, i) => r.map((x, j) => ({ re: x - (i === j ? l.re : 0), im: i === j ? -l.im : 0 })));
  let least = Infinity, most = 0;
  for (let k = 0; k < n; k++) {
    let p = k;
    for (let r = k; r < n; r++) if (Math.hypot(m[r]![k]!.re, m[r]![k]!.im) > Math.hypot(m[p]![k]!.re, m[p]![k]!.im)) p = r;
    [m[p], m[k]] = [m[k]!, m[p]!];
    const d = m[k]![k]!, s = d.re * d.re + d.im * d.im;
    least = Math.min(least, Math.sqrt(s)); most = Math.max(most, Math.sqrt(s), 1);
    if (!s) return true;
    for (let r = k + 1; r < n; r++) { const x = m[r]![k]!, q = { re: (x.re * d.re + x.im * d.im) / s, im: (x.im * d.re - x.re * d.im) / s }; for (let j = k; j < n; j++) { const y = m[k]![j]!; m[r]![j] = { re: m[r]![j]!.re - q.re * y.re + q.im * y.im, im: m[r]![j]!.im - q.re * y.im - q.im * y.re }; } }
  }
  return least < 1e-5 * most;
}

export const vectors: CasTool = {
  id: 'vectors', category: 'algebra',
  fields: [{ id: 'u', kind: 'vector', label: 'vectorU', value: '3|4' }, { id: 'v', kind: 'vector', label: 'vectorV', value: '2|-1' }],
  examples: [{ u: '1|2|3', v: '4|5|6' }, { u: '1|0', v: '1|1' }, { u: '1/2|3|-1', v: '2|0|4' }],
  async compute(c) {
    const [u] = grid(c, 'u') as [L.F[]], [v] = grid(c, 'v') as [L.F[]], w = (q: L.F[]) => matrix([q], c), k = (a: L.F, b: L.F, o: '+' | '-' | '*' | '/') => L.op(a, b, o), dot = (a: L.F[], b: L.F[]) => a.reduce((s, x, i) => k(s, k(x, b[i]!, '*'), '+'), L.zero);
    if (u.length !== v.length) throw new CalcError('shape', 'v');
    const uv = dot(u, v), uu = dot(u, u), vv = dot(v, v), cosine = L.toN(uv) / Math.sqrt(L.toN(uu) * L.toN(vv)), angle = (Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI;
    const rows: Answer['rows'] = [{ label: 'vSum', math: w(u.map((x, i) => k(x, v[i]!, '+'))) }, { label: 'vDifference', math: w(u.map((x, i) => k(x, v[i]!, '-'))) }, { label: 'lengthU', math: line(c, L.root(uu)) }, { label: 'lengthV', math: line(c, L.root(vv)) }];
    if (!L.is0(uu) && !L.is0(vv)) rows.push({ label: 'angle', text: `${L.is0(uv) ? '' : '≈ '}${c.f.n(L.is0(uv) ? 90 : angle, 8)}°` });
    if (!L.is0(vv)) rows.push({ label: 'projection', math: w(v.map((x) => k(x, k(uv, vv, '/'), '*'))) });
    if (u.length === 3) rows.push({ label: 'cross', math: w([0, 1, 2].map((i) => { const [p, q] = [(i + 1) % 3, (i + 2) % 3]; return k(k(u[p]!, v[q]!, '*'), k(u[q]!, v[p]!, '*'), '-'); })) });
    return { label: 'dot', main: [line(c, L.toJ(uv))], kind: 'exact', rows, steps: [{ math: `${u.map((x, i) => `${par(c, x)} * ${par(c, v[i]!)}`).join(' + ')} = ${line(c, L.toJ(uv))}` }, { key: 'cosine', math: `cos ( θ ) = frac{ u "·" v }{ | u | | v | } = frac{ ${line(c, L.toJ(uv))} }{ ${line(c, L.root(uu))} * ${line(c, L.root(vv))} }` }].slice(0, L.is0(uu) || L.is0(vv) ? 1 : 2) as Answer['steps'] & object, ...(u.length === 2 ? { figure: arrows([{ x: L.toN(u[0]!), y: L.toN(u[1]!), name: 'u' }, { x: L.toN(v[0]!), y: L.toN(v[1]!), name: 'v' }]) } : {}) };
  },
};
/** Arrows from the origin, to the same scale on both axes. */
export function arrows(list: { x: number; y: number; name: string }[]): string {
  const most = Math.max(1e-9, ...list.flatMap((p) => [Math.abs(p.x), Math.abs(p.y)])), s = 105 / most, r = (n: number) => Math.round(n * 10) / 10;
  const one = (p: (typeof list)[number], i: number) => { const x = 200 + p.x * s, y = 130 - p.y * s, a = Math.atan2(y - 130, x - 200), h = (d: number) => `${r(x - 11 * Math.cos(a + d))} ${r(y - 11 * Math.sin(a + d))}`, ux = Math.cos(a), uy = Math.sin(a); return `<g class="arrow${i}"><path d="M200 130L${r(x)} ${r(y)}M${h(0.45)}L${r(x)} ${r(y)}L${h(-0.45)}"/><text x="${r(x + ux * 15)}" y="${r(y + uy * 15 + 5)}" text-anchor="middle">${p.name}</text></g>`; };
  return `<svg viewBox="0 0 400 260" role="img" aria-label="${list.map((p) => `${p.name} (${r(p.x)}; ${r(p.y)})`).join(', ')}" direction="ltr"><path class="thin" d="M70 130H330M200 6V254"/>${list.map(one).join('')}</svg>`;
}

export const complexNumbers: CasTool = {
  id: 'complex-numbers', category: 'algebra',
  fields: [{ id: 'expression', kind: 'expression', label: 'withI', value: '(2+3i)/(1-i)' }],
  examples: [{ expression: '(1+i)^8' }, { expression: 'sqrt(-4)' }, { expression: 'e^(i π)' }, { expression: '(2+3i)(1-i)' }, { expression: '|3+4i|' }],
  async compute(c) {
    const e = expression(c, 'expression');
    if (lettersOf(e).some((n) => n !== 'i')) throw new CalcError('letters', 'expression');
    const turn = (j: J): J => (j === 'i' ? 'ImaginaryUnit' : Array.isArray(j) ? ([j[0], ...(j.slice(1) as J[]).map(turn)] as J) : j), j = turn(toJson(e)), v = evaluate(j);
    if (!Number.isFinite(v.re + v.im)) throw new CalcError('domain', 'expression');
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-8 * (1 + Math.abs(b));
    let r = await c.ask('apply', { op: 'Simplify', e: j }).then((q) => c.ask('apply', { op: 'Expand', e: q }));
    // i^i or ln(−1) aren't answers: those are written out as a + b i.
    const buried = (q: J): boolean => (Array.isArray(q) ? !['Add', 'Subtract', 'Multiply', 'Divide', 'Negate', 'Rational', 'Complex'].includes(head(q)!) && (mentions(q, ['ImaginaryUnit', 'Complex']) || evaluate(q).im !== 0) ? true : args(q).some(buried) : false);
    if (buried(r)) { const part = (n: number): J | null => (Math.abs(n) < 1e-12 ? 0 : (round(n) ?? [1, 2, 3, 4, 6].flatMap((d): J[] => { const m = Math.round((n * d) ** 2); return m && m < 1e6 && Math.abs((n * d) ** 2 - m) < 1e-11 * m ? [['Multiply', ['Rational', Math.sign(n), d], ['Sqrt', m]]] : []; })[0] ?? null)), x = part(v.re), y = part(v.im); if (x !== null && y !== null) r = await c.ask('apply', { op: 'Simplify', e: ['Add', x, ['Multiply', y, 'ImaginaryUnit']] }); else r = 'x'; }
    const ok = (q: J) => { const z = evaluate(q); return near(z.re, v.re) && near(z.im, v.im); }, exact = ok(r) && !rough(r);
    if (!exact) r = Math.abs(v.im) < 1e-12 ? Number(v.re.toPrecision(12)) : ['Complex', Number(v.re.toPrecision(12)), Number(v.im.toPrecision(12))];
    const tryIt = async (op: string): Promise<J | null> => { const q = await c.ask('apply', { op, e: r }).catch(() => null), z = q === null ? null : evaluate(q), want = op === 'Abs' ? Math.hypot(v.re, v.im) : Math.atan2(v.im, v.re); return q !== null && z && near(z.re, want) && Math.abs(z.im) < 1e-9 && !rough(q) ? q : null; };
    const m = await tryIt('Abs'), a = v.re || v.im ? await tryIt('Argument') : null, size = Math.hypot(v.re, v.im), arg = Math.atan2(v.im, v.re), M = m !== null ? line(c, m) : `«${c.f.n(size)}»`, A = a !== null ? line(c, a) : `«${c.f.n(arg)}»`, clean = (n: number) => (Math.abs(n) < 1e-12 ? 0 : n);
    return {
      label: 'result', main: [line(c, r)], kind: exact ? 'exact' : 'near', check: { key: 'checkedValue' },
      ...(exact && /frac|sqrt|root|pi|\be\b/.test(line(c, r)) ? { decimal: `${c.f.n(clean(v.re), 8)} ${v.im < 0 ? '−' : '+'} ${c.f.n(Math.abs(clean(v.im)), 8)} i` } : {}),
      rows: [{ label: 'modulus', math: `${m !== null ? '' : '~ '}${M}` }, ...(size ? [{ label: 'argument' as const, math: `${a !== null ? '' : '~ '}${A}` }, { label: 'polar' as const, math: `${M} ( cos ( ${A} ) + i sin ( ${A} ) )` }] : []), { label: 'conjugate', math: line(c, real(['Imaginary', r]) === 0 ? r : ['Complex', exactOr(clean(v.re)), exactOr(clean(-v.im))]) }],
      figure: arrows([{ x: v.re, y: v.im, name: 'z' }]),
    };
    function exactOr(n: number): J { for (let d = 1; d <= 60; d++) if (Math.abs(n * d - Math.round(n * d)) < 1e-10) return d === 1 ? Math.round(n) : ['Rational', Math.round(n * d), d]; return Number(n.toPrecision(10)); }
  },
};
