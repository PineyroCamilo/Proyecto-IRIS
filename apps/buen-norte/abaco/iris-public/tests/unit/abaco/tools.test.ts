import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { CalcError, type Problem } from '../../../src/apps/abaco/core/errors';
import { separators } from '../../../src/apps/abaco/core/number';
import { run } from '../../../src/apps/abaco/engine';
import { matches, starts } from '../../../src/apps/abaco/search';
import { createFormat, type Decimals } from '../../../src/apps/abaco/format';
import { calcText } from '../../../src/apps/abaco/i18n';
import { toolIds, type ToolId } from '../../../src/apps/abaco/ids';
import { mathml } from '../../../src/apps/abaco/math';
import { toolById, tools } from '../../../src/apps/abaco/tools';
import type { Values } from '../../../src/apps/abaco/tools/types';
import { localeIds, locales, type Locale } from '../../../src/i18n/locales';

const shifts = JSON.stringify([{ i: 0, start: '09:00', end: '17:30' }]);
const settings = (id: Locale, decimals: Decimals = 'auto', tag = locales[id].tag) => ({ tag, sep: separators(tag), decimals, l: calcText[id].l, u: calcText[id].units });
/** What the page starts with, as typed text. */
function defaults(id: ToolId, locale: Locale): Values {
  const plain = createFormat(locales[locale].tag).plain, tool = toolById(id), v: Values = {};
  for (const f of tool.fields) {
    const raw = tool.example?.[f.id] ?? f.value;
    if (f.kind === 'fraction') (raw as string).split(' ').forEach((x, i) => { v[f.id + 'wnd'[i]] = x; });
    else if (f.kind === 'date') v[f.id] = f.id === 'start' ? '2026-12-16' : '2027-03-26';
    else if (f.kind === 'shifts') { v.shifts = shifts; v.pause0 = '30'; } else if (raw !== undefined) v[f.id] = typeof raw === 'number' ? plain(raw) : raw;
  }
  return v;
}
const ask = (id: ToolId, mode: string, v: Values, locale: Locale = 'en', decimals: Decimals = 'auto', tag?: string) => run(toolById(id), mode, { ...defaults(id, locale), ...v }, settings(locale, decimals, tag));
const answer = (...a: Parameters<typeof ask>) => { const m = ask(...a).main; return `${m.approx ? '≈' : ''}${m.text}${m.unit ? ` ${m.unit}` : ''}`; };
const refuses = (id: ToolId, mode: string, v: Values, problem: Problem, field?: string) => { try { ask(id, mode, v); } catch (e) { expect([(e as CalcError).problem, (e as CalcError).field]).toEqual([problem, field]); return; } throw new Error(`expected ${problem}`); };

test('addresses and tools are the same list', () => expect(tools.map((t) => t.id)).toEqual([...toolIds]));

describe.each(localeIds)('%s', (id) => {
  test('every tool answers in every mode, with its working', () => {
    for (const t of tools) {
      if (t.id === 'calculator') continue;
      for (const m of t.modes?.map((x) => x.id) ?? ['']) {
        const r = ask(t.id as ToolId, m, {}, id), where = `${t.id} ${m}`;
        const all = [r.main, ...(r.rows ?? [])].map((x) => `${x.text}${x.unit ?? ''}`).join('|') + (r.steps ?? []).join('|') + (r.figure ?? '') + JSON.stringify(r.table ?? '');
        expect(all, where).not.toMatch(/NaN|Infinity|undefined|null|\[object/);
        // Figures always use 0-9, whatever the region.
        expect(all, where).not.toMatch(/[٠-٩०-९]/);
        if (t.category !== 'time' || t.id === 'durations') expect(r.steps?.length, where).toBeGreaterThan(0);
        for (const s of r.steps ?? []) expect(mathml(s), `${where}: ${s}`).not.toMatch(/[«»{}]|undefined/);
        if (t.formula) expect(t.formula[m] ?? t.formula[''], where).toBeTruthy();
      }
    }
  });
  test('texts are complete and translated', () => {
    const walk = (o: object, p = ''): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : walk(v as object, `${p}${k}.`)));
    const en = new Map(walk(calcText.en)), mine = walk(calcText[id]);
    const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    for (const [k, v] of mine) { expect(v.trim(), k).not.toBe(k.endsWith('listComma') ? 'x' : ''); expect(holes(v), k).toBe(holes(en.get(k)!)); }
    if (id === 'en') return;
    const same = mine.filter(([k, v]) => v === en.get(k) && !/listComma|^units\.|ui\.auto|matrices\.name|calc\.factorial|l\.(base|decimal|capital|whole)$/.test(k)).map(([k]) => k);
    expect(same).toEqual([]);
    if (id !== 'es') for (const [k, v] of mine) if (!/^units|listComma|title|ui\.back/.test(k)) expect(v, k).toMatch({ 'zh-hans': /[一-鿿]/, hi: /[ऀ-ॿ]/, ar: /[؀-ۿ]/ }[id as 'hi']);
    if (id === 'es') expect(JSON.stringify(calcText.es)).not.toMatch(/\b(vos|podés|tenés|querés|ingresá|elegí|calculá)\b/i);
  });
});

test('answers, as written for each region', () => {
  expect(answer('percentage', 'of', { percent: '7.5', whole: '1,250' })).toBe('93.75');
  expect(answer('percentage', 'of', { percent: '7,5', whole: '1.250' }, 'es')).toBe('93,75');
  expect(answer('percentage', 'what', { part: '1', whole: '3' })).toBe('≈33.33333333 %');
  expect(answer('percentage', 'what', { part: '1', whole: '3' }, 'en', 2)).toBe('≈33.33 %');
  expect(answer('percentage', 'of', { percent: '50', whole: '3' }, 'en', 0)).toBe('≈2');
  expect(answer('percentage-change', 'between', { from: '80', to: '100' })).toBe('+25 %');
  expect(answer('percentage-change', 'apply', { from: '200', change: '−15' })).toBe('170');
  expect(answer('discount', 'final', { price: '100', off: '20', extra: '10' })).toBe('72.00');
  expect(answer('discount', 'original', { last: '72', off: '28' }, 'es')).toBe('100,00');
  expect(answer('fractions', 'operate', { aw: '2', an: '1', ad: '3', op: 'subtract', bw: '', bn: '1', bd: '2' })).toBe('11/6');
  expect(answer('fractions', 'simplify', { an: '-6', ad: '8' })).toBe('−3/4');
  expect(answer('fractions', 'operate', { an: '1', ad: '2', bn: '1', bd: '2' })).toBe('1');
  expect(answer('rule-of-three', 'inverse', { a: '4', b: '6', c: '8' })).toBe('3');
  expect(answer('statistics', 'sample', { data: '1,5; 2,5; 3,5' }, 'es')).toBe('2,5');
  expect(answer('area', 'circle', { radius: '1', unit: 'm' })).toBe('≈3.141592654 m²');
  expect(answer('volume', 'box', { long: '10', wide: '10', height: '10' })).toBe('1,000 cm³');
  expect(ask('volume', 'box', { long: '10', wide: '10', height: '10' }).rows![0]!.text).toBe('1');
  expect(answer('pythagorean-theorem', 'leg', { c: '5', a: '3' })).toBe('4 cm');
  expect(answer('simple-interest', '', { amount: '1000', rate: '10', years: '73', in: 'days' })).toBe('1,020.00');
  expect(answer('loan-payment', '', { amount: '100000', rate: '6', years: '30' })).toBe('599.55');
  expect(answer('loan-payment', '', { amount: '1200', rate: '0', years: '12', in: 'months' })).toBe('100.00');
  expect(answer('tax', 'remove', { amount: '122', rate: '22' }, 'es')).toBe('100,00');
  expect(answer('temperature-converter', '', { value: '-40' })).toBe('−40 °F');
  expect(answer('length-converter', '', { value: '1', from: 'mi', to: 'm' }, 'es')).toBe('1609,344 m');
  expect(answer('energy-converter', '', { value: '1', from: 'eV', to: 'J' })).toBe('1.602176634 × 10⁻¹⁹ J');
  expect(answer('date-difference', 'between', { start: '2026-12-16', end: '2027-03-26' }, 'es')).toBe('100 días');
  expect(answer('date-difference', 'add', { start: '2024-01-31', months: '1', days: '' }, 'es')).toBe('jueves, 29 de febrero de 2024');
  expect(answer('durations', 'subtract', { ahours: '1', aminutes: '', bhours: '', bminutes: '90' })).toBe('− 30 minutes');
  expect(answer('work-hours', '', {})).toBe('8 hours');
  expect(answer('percentage', 'of', { percent: '10', whole: '1,234.5' }, 'es', 'auto', 'es-MX')).toBe('123.45');
});

test('refusals point at the right field', () => {
  refuses('percentage', 'what', { whole: '0' }, 'divZero', 'whole');
  refuses('percentage', 'of', { percent: 'abc' }, 'number', 'percent');
  refuses('percentage-change', 'between', { from: '0' }, 'divZero', 'from');
  refuses('discount', 'final', { off: '120' }, 'discount', 'off');
  refuses('discount', 'rate', { price: '10', last: '20' }, 'percent', 'last');
  refuses('fractions', 'operate', { bd: '0' }, 'divZero', 'bd');
  refuses('fractions', 'operate', { op: 'divide', bn: '0' }, 'divZero', 'bn');
  refuses('fractions', 'operate', { an: '1.5' }, 'integer', 'an');
  refuses('area', 'triangle3', { s1: '1', s2: '2', s3: '9' }, 'triangle');
  refuses('area', 'circle', { radius: '-1' }, 'negative', 'radius');
  refuses('area', 'polygon', { sides: '2' }, 'sides', 'sides');
  refuses('area', 'polygon', { sides: '5.5' }, 'integer', 'sides');
  refuses('area', 'sector', { angle: '400' }, 'angle', 'angle');
  refuses('pythagorean-theorem', 'leg', { c: '3', a: '5' }, 'hypotenuse', 'c');
  refuses('loan-payment', '', { years: '51' }, 'term', 'years');
  refuses('loan-payment', '', { years: '0' }, 'positive', 'years');
  refuses('tax', 'add', { rate: '' }, 'required', 'rate');
  refuses('compound-interest', '', { times: '1', years: '1.5', add: '10' }, 'periods', 'years');
  refuses('temperature-converter', '', { value: '-300' }, 'absolute', 'value');
  refuses('length-converter', '', { value: '-3' }, 'negative', 'value');
  refuses('statistics', 'sample', { data: '4' }, 'sample', 'data');
  refuses('date-difference', 'between', { end: '2027-02-30' }, 'date', 'end');
  refuses('work-hours', '', { pause0: '600' }, 'breakLong', 'pause0');
  refuses('percentage', 'of', { whole: '1e200' }, 'big', 'whole');
});

test('tools with rates start empty', () => { for (const t of tools) if (t.category === 'money') for (const f of t.fields) if (f.kind === 'number') expect(f.value, `${t.id}.${f.id}`).toBeUndefined(); });
test('search prefers the start of a word', () => expect([starts('iva', 'Derivadas cálculo'), starts('iva', 'Impuestos iva'), starts('calc der', 'Derivadas cálculo')]).toEqual([false, true, true]));
test('search forgives accents and Arabic letter variants', () => { expect([matches('area', 'Área'), matches('ÁREA', 'area'), matches('interes prest', 'Interés de préstamos'), matches('الاس', 'أُس الأس'), matches('zzz', 'area'), matches('कर', 'किताब')]).toEqual([true, true, true, true, false, false]); });
test('nobody evaluates text as code', () => {
  for (const f of ['core/expression.ts', 'engine.ts', 'ui/calculator.ts', 'ui/app.ts', 'math.ts']) expect(readFileSync(`src/apps/abaco/${f}`, 'utf8')).not.toMatch(/\beval\(|new Function|setTimeout\(['"`]/);
  expect(mathml('"<img onerror=1>" = «<b>»')).not.toMatch(/<(img|b)/);
});
