import { describe, expect, it } from 'vitest';
import { casTools } from '../../../src/apps/abaco/cas';
import type { Ask } from '../../../src/apps/abaco/cas/client';
import { ops } from '../../../src/apps/abaco/cas/ops';
import type { Answer } from '../../../src/apps/abaco/cas/types';
import { CalcError } from '../../../src/apps/abaco/core/errors';
import { separators } from '../../../src/apps/abaco/core/number';
import { createFormat } from '../../../src/apps/abaco/format';
import { calcText } from '../../../src/apps/abaco/i18n';
import { casText } from '../../../src/apps/abaco/i18n/cas';
import { casIds } from '../../../src/apps/abaco/ids';
import { mathml } from '../../../src/apps/abaco/math';
import { localeIds } from '../../../src/i18n/locales';

const ask = (async (op: keyof typeof ops, arg: never) => ops[op](arg)) as unknown as Ask;
const run = (id: string, v: Record<string, string>, mode?: string, tag = 'en'): Promise<Answer> => {
  const t = casTools.find((x) => x.id === id)!, base = Object.fromEntries(t.fields.map((q) => [q.id, q.optional ? '' : q.value ?? '']));
  return t.compute({ mode: mode ?? t.modes?.[0]?.id ?? '', sep: separators(tag), f: createFormat(tag), ask, text: (k) => ({ ...base, ...v })[k] ?? '', l: (k) => casText.en.l[k] });
};
const plain = (a: Answer) => `${a.kind}: ${a.words ?? (a.main ?? []).join(' | ')}`.replace(/[«»"]/g, '').replace(/\s+/g, ' ');
const says = async (id: string, v: Record<string, string>, mode?: string) => { try { return plain(await run(id, v, mode)); } catch (e) { if (e instanceof CalcError) return `! ${e.problem}`; throw e; } };
const table = (id: string, field: string, rows: Record<string, string>, mode?: string) => it.each(Object.entries(rows))('%s', async (t, want) => expect(await says(id, { [field]: t }, mode)).toBe(want));

describe('equations', () => table('equation-solver', 'equation', {
  'x^2-5x+6=0': 'exact: x = 2 | x = 3', 't^2=9': 'exact: t = - 3 | t = 3', 'x^2+1=0': 'exact: noReal', 'x=x+1': 'exact: noReal', 'x+x=2x': 'exact: everyValue',
  // Squaring, or cancelling, brings in values that don't belong.
  'sqrt(x+3)=x-3': 'exact: x = 6', 'sqrt(x)=-1': 'exact: noReal', '(x^2-1)/(x-1)=2': 'exact: noReal',
  '2sin(x)=1': 'exact: x = frac{ pi }{ 6 } + 2 pi k | x = frac{ 5 pi }{ 6 } + 2 pi k', 'sin(x)=cos(x)': 'exact: x = frac{ pi }{ 4 } + pi k', 'sin(3x)=0': 'exact: x = frac{ pi }{ 3 } k', 'sec(x)=2': 'exact: x = frac{ pi }{ 3 } + 2 pi k | x = frac{ 5 pi }{ 3 } + 2 pi k', 'sin(x)=2': 'exact: noReal',
  'e^(2x)=5': 'exact: x = frac{ ln ( 5 ) }{ 2 }', 'e^x=-1': 'exact: noReal', 'x^7=x': 'exact: x = - 1 | x = 0 | x = 1', '0.1x=0.3': 'exact: x = 3',
  // No formula, or no way to rule out more: it says so.
  'x^5-x-1=0': 'near: x ~ 1.167303978', 'cos(x)=x': 'open: x ~ 0.7390851332', 'e^x=x+2': 'open: x ~ - 1.84140566 | x ~ 1.146193221', 'sqrt(x^2)=x': 'open: wholeStretch',
  'a x=b': 'exact: x = frac{ b }{ a }', 'x^2=': '! syntax', '2<x<3': '! relation', '3=4': '! letters',
}));
describe('inequalities', () => table('equation-solver', 'equation', {
  '(x-1)/(x+2)>=3': 'exact: x ∈ ivco{ - frac{ 7 }{ 2 } }{ - 2 }', 'x^2<4': 'exact: x ∈ ivoo{ - 2 }{ 2 }', 'x^2<=0': 'exact: x ∈ { 0 }', 'x^2<0': 'exact: noReal', 'x^2>=0': 'exact: everyValue', '(x-1)^2>0': 'exact: x ∈ ivoo{ - inf }{ 1 } union ivoo{ 1 }{ inf }', '(x-2)^2(x+1)<=0': 'exact: x ∈ ivoc{ - inf }{ - 1 } union { 2 }',
  '|x-1|>=2': 'exact: x ∈ ivoc{ - inf }{ - 1 } union ivco{ 3 }{ inf }', 'sqrt(x)<2': 'exact: x ∈ ivco{ 0 }{ 4 }', '(x-1)/(x-100)<0': 'exact: x ∈ ivoo{ 1 }{ 100 }', 'sin(x)>0': 'exact: x ∈ ivoo{ 0 }{ pi }', 'tan(x)>1': 'exact: x ∈ ivoo{ frac{ pi }{ 4 } }{ frac{ pi }{ 2 } }', 'e^x>2': 'exact: x ∈ ivoo{ ln ( 2 ) }{ inf }', '|x|<=x': 'open: notSettled', 'a x>1': '! letters',
}));
describe('systems', () => table('systems-of-equations', 'equations', {
  'x+y+z=6\nx-y+z=2\n2x+y-z=1': 'exact: x = 1 | y = 2 | z = 3', 'x+2y=4\n2x+4y=8': 'exact: x = 4 - 2 y', 'x+y=1\nx+y=3': 'exact: noSolution', 'x/2+y/3=1\nx-y=0.5': 'exact: x = frac{ 7 }{ 5 } | y = frac{ 9 }{ 10 }', 'x^2+y^2=25\nx-y=1': 'open: x = 4 y = 3 | x = - 3 y = - 4', 'x+y': '! relation',
}));
describe('expressions', () => {
  describe('simplify', () => table('simplify-expressions', 'expression', { '(x^2-1)/(x-1)': 'exact: x + 1', 'sin(x)^2+cos(x)^2': 'exact: 1', 'sqrt(x^2)': 'exact: | x |', 'sqrt(50)+sqrt(8)': 'exact: 7 sqrt{ 2 }' }, 'simplify'));
  describe('expand', () => table('simplify-expressions', 'expression', { '(a+b)^3': 'exact: { a }^{ 3 } + 3 { a }^{ 2 } b + 3 a { b }^{ 2 } + { b }^{ 3 }', '(x+2)^3': 'exact: { x }^{ 3 } + 6 { x }^{ 2 } + 12 x + 8' }, 'expand'));
  describe('factor', () => table('simplify-expressions', 'expression', { 'x^4-1': 'exact: ( x - 1 ) ( x + 1 ) ( { x }^{ 2 } + 1 )', '6x^2-5x-6': 'exact: ( 2 x - 3 ) ( 3 x + 2 )' }, 'factor'));
  describe('join', () => table('algebraic-fractions', 'expression', { '2/(x-1)-3/(x+2)': 'exact: frac{ 7 - x }{ ( x - 1 ) ( x + 2 ) }', 'sin(x)/x': '! relation' }, 'join'));
  describe('split', () => table('algebraic-fractions', 'expression', { '(3x+5)/(x^2+3x+2)': 'exact: frac{ 1 }{ x + 2 } + frac{ 2 }{ x + 1 }' }, 'split'));
  it('points out the values a cancelled factor didn’t allow', async () => expect((await run('simplify-expressions', { expression: '(x^2-1)/(x-1)' })).notes).toEqual([{ key: 'except', math: 'x "≠" «1»' }]));
  describe('complex', () => table('complex-numbers', 'expression', { '(2+3i)/(1-i)': 'exact: - frac{ 1 }{ 2 } + frac{ 5 }{ 2 } i', 'sqrt(-4)': 'exact: 2 i', 'e^(i π)': 'exact: - 1', 'ln(-1)': 'exact: pi i', '(1+i)^8': 'exact: 16', 'i^i': 'near: 0.2078795764', 'x+i': '! letters' }));
});
describe('matrices and vectors', () => {
  it.each([
    ['det', '2|1|3\n0|-1|4\n1|2|5', 'exact: - 19'], ['det', '1|2|3\n4|5|6\n7|8|9', 'exact: 0'], ['det', '1|2|3\n4|5|6', '! square'], ['inverse', '1|2\n3|4', 'exact: mat{ 2 }{ { - 2 } { 1 } { frac{ 3 }{ 2 } } { - frac{ 1 }{ 2 } } }'], ['inverse', '1|2\n2|4', '! singular'], ['eigen', '2|1\n1|2', 'exact: λ_{1} = 3 | λ_{2} = 1'], ['product', '1|2\n3|4', '! shape'], ['rows', '1|2|3\n4|5|6', 'exact: mat{ 3 }{ { 1 } { 0 } { - 1 } { 0 } { 1 } { 2 } }'], ['det', 'x|1\n1|2', '! number'],
  ])('%s %s', async (mode, a, want) => expect(await says('matrices', { a }, mode)).toBe(want));
  it('vectors', async () => {
    const a = await run('vectors', { u: '1|2|3', v: '4|5|6' }), row = (k: string) => a.rows!.find((r) => r.label === k);
    expect(plain(a)).toBe('exact: 32'); expect(row('cross')!.math).toBe('mat{ 3 }{ { - «3» } { «6» } { - «3» } }'); expect(row('angle')!.text).toBe('≈ 12.933154°');
    expect(await says('vectors', { u: '1|2', v: '1|2|3' })).toBe('! shape');
  });
});
describe('derivatives', () => table('derivative', 'function', {
  'x^2 sin(x)': 'exact: f′ ( x ) = { x }^{ 2 } cos ( x ) + 2 x sin ( x )', 'ln(x)/x': 'exact: f′ ( x ) = frac{ 1 - ln ( x ) }{ { x }^{ 2 } }', 'x^x': 'exact: f′ ( x ) = { x }^{ x } + { x }^{ x } ln ( x )', 'tan(x)': 'exact: f′ ( x ) = { sec ( x ) }^{ 2 }', 't^3': 'exact: f′ ( t ) = 3 { t }^{ 2 }', '1/0': '! domain',
}));
describe('integrals', () => {
  it.each([
    ['x^2', '0', '2', '= frac{ 8 }{ 3 }'], ['1/(x^2+1)', '-∞', '∞', '= pi'], ['1/sqrt(x)', '0', '1', '= 2'], ['|x|', '-1', '2', '= frac{ 5 }{ 2 }'], ['x', '2', '0', '= - 2'], ['x^x', '1', '2', '~ 2.050446235'],
    ['1/x', '-1', '1', 'exact: diverges'], ['1/x^2', '-1', '1', 'exact: diverges'], ['1/(x ln(x))', '2', '∞', 'exact: diverges'], ['sin(x)', '0', '∞', 'open: notSettled'], ['sin(x)/x', '0', '∞', 'open: notSettled'], ['sqrt(x)', '-1', '1', '! domain'],
  ])('%s from %s to %s', async (f, from, to, want) => expect(await says('integral', { function: f, from, to })).toMatch(new RegExp(`${want.replace(/[{}()^$.|?*+[\]\\]/g, '\\$&')}$`)));
  describe('indefinite', () => table('integral', 'function', { '1/(x^2-1)': 'exact: int frac{ 1 }{ { x }^{ 2 } - 1 } d x = frac{ ln ( | x - 1 | ) }{ 2 } - frac{ ln ( | x + 1 | ) }{ 2 } + C', 'x^x': 'open: noClosedForm' }, 'indefinite'));
});
describe('limits', () => it.each([
  ['sin(x)/x', '0', 'both', '= 1'], ['(1+1/x)^x', '∞', 'both', '= e'], ['1/x', '0', 'both', 'exact: noLimit'], ['1/x', '0', 'right', '= inf'], ['x ln(x)', '0', 'both', '= 0'], ['sin(1/x)', '0', 'both', 'open: noLimitFound'], ['x sin(1/x)', '0', 'both', '~ 0'], ['e^x/x^5', '∞', 'both', '= inf'], ['1/ln(x)', '0', 'right', '= 0'], ['ln(x)', '-1', 'both', '! domain'],
])('%s at %s, %s', async (f, at, side, want) => expect((await says('limit', { function: f, at, side })).endsWith(want)).toBe(true)));
describe('analysis, series and sums', () => {
  it('studies a function', async () => {
    const a = await run('function-analysis', { function: '(x^2+1)/(x-1)' }), row = (k: string) => a.rows!.find((r) => r.label === k)!, w = (k: string) => row(k).math!.replace(/[«»"]/g, '').replace(/\s+/g, ' ');
    expect(w('domain')).toBe('ivoo{ - inf }{ 1 } union ivoo{ 1 }{ inf }'); expect(w('maxima')).toBe('( 1 - sqrt{ 2 } ; 2 - 2 sqrt{ 2 } )'); expect(w('asymptotes')).toBe('x = 1 y = x + 1'); expect(row('roots').text).toBe('None');
  });
  describe('Taylor', () => table('taylor-series', 'function', { 'sin(x)': 'exact: sin ( x ) ≈ x - frac{ { x }^{ 3 } }{ 6 } + frac{ { x }^{ 5 } }{ 120 }', '1/x': '! domain' }));
  it.each([['n^2', '1', '10', '= 385'], ['1/n^2', '1', '∞', '= frac{ { pi }^{ 2 } }{ 6 }'], ['1/n^3', '1', '∞', '~ 1.202056903'], ['1/n', '1', '∞', 'exact: sumDiverges'], ['1/2^n', '0', '∞', '= 2'], ['n', '5', '1', '! order'], ['1/n', '0', '3', '! domain'], ['n', '1.5', '3', '! integer']])('sum of %s from %s to %s', async (term, from, to, want) => expect((await says('sums-and-sequences', { term, from, to })).endsWith(want)).toBe(true));
});
it('reads and writes the region’s decimals', async () => { const a = await run('equation-solver', { equation: 'x^2+0,5x-0,06=0' }, undefined, 'es-UY'); expect(a.decimal).toBe('−0,6; 0,1'); });
it('every example works and can be drawn', async () => {
  for (const t of casTools) for (const m of t.modes ?? [{ id: '' }]) for (const x of [{}, ...t.examples] as Record<string, string>[]) {
    let a: Answer;
    try { a = await run(t.id, x, m.id); } catch (e) { expect(e, `${t.id} ${m.id} ${JSON.stringify(x)}`).toBeInstanceOf(CalcError); expect(['shape', 'singular']).toContain((e as CalcError).problem); continue; }
    for (const q of [...(a.main ?? []), ...(a.steps ?? []).map((s) => s.math), ...(a.rows ?? []).flatMap((r) => r.math ?? [])]) expect(mathml(q), q).not.toMatch(/undefined|NaN|«|»/);
    if (a.kind === 'exact' && a.main) expect(a.main.join(), JSON.stringify(x)).not.toContain('~');
  }
}, 60_000);
it.each(localeIds)('texts in %s', (l) => {
  expect(casTools.map((t) => t.id)).toEqual([...casIds]);
  for (const part of ['ui', 'l', 'steps'] as const) {
    expect(Object.keys(casText[l][part]).sort()).toEqual(Object.keys(casText.en[part]).sort());
    for (const [k, v] of Object.entries(casText[l][part])) expect((v.match(/\{\w+\}/g) ?? []).sort(), k).toEqual(((casText.en[part] as Record<string, string>)[k]!.match(/\{\w+\}/g) ?? []).sort());
  }
  for (const id of casIds) expect(calcText[l].tools[id].about.length).toBeGreaterThan(10);
});
