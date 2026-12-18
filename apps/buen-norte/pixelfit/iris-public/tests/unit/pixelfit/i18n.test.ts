import { describe, expect, it } from 'vitest';
import { PRESETS } from '../../../src/apps/pixelfit/config';
import { pixelfitText } from '../../../src/apps/pixelfit/i18n';
import { localeIds } from '../../../src/i18n/locales';

const leaves = (n: unknown, p = ''): [string, string][] => (typeof n === 'string' ? [[p, n]] : Object.entries(n as object).flatMap(([k, v]) => leaves(v, p ? `${p}.${k}` : k)));
const en = new Map(leaves(pixelfitText.en));
const script = { 'zh-hans': /\p{Script=Han}/u, hi: /\p{Script=Devanagari}/u, ar: /\p{Script=Arabic}/u } as Record<string, RegExp | undefined>;
// Words that Spanish writes the same way.
const same = new Set(['size.original', 'size.labels.pin', 'format.keep']);

describe.each(localeIds)('PixelFit in %s', (id) => {
  const list = leaves(pixelfitText[id]);
  it('is complete, tidy and keeps its placeholders', () => {
    expect(list.map(([p]) => p).sort()).toEqual([...en.keys()].sort());
    const marks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    expect(list.filter(([p, v]) => !v.trim() || v !== v.trim() || marks(v) !== marks(en.get(p)!))).toEqual([]);
  });
  it.skipIf(id === 'en')('is translated', () => {
    expect(list.filter(([p, v]) => !same.has(p) && (v === en.get(p) || (script[id] && !script[id].test(v)))).map(([p]) => p)).toEqual([]);
  });
  it('names every preset', () => {
    for (const p of PRESETS) expect(pixelfitText[id].size.labels[p.label]).toBeTruthy();
  });
});
