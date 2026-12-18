import { describe, expect, it } from 'vitest';
import { empireText } from '../../../src/apps/industrial-empire/i18n';
import { localeIds } from '../../../src/i18n/locales';

const leaves = (n: unknown, p = ''): [string, string][] => (typeof n === 'string' ? [[p, n]] : Object.entries(n as object).flatMap(([k, v]) => leaves(v, p ? `${p}.${k}` : k)));
const en = new Map(leaves(empireText.en));
const same = /^(units\.|b\.by1|goods\.(cable|motors)|ui\.income|orders\.line|ui\.ideas)/;
describe.each(localeIds)('Industrial Empire in %s', (id) => {
  const list = leaves(empireText[id]);
  it('has every phrase, with its values', () => { expect(list.map(([p]) => p).sort()).toEqual([...en.keys()].sort()); const marks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(); expect(list.filter(([p, v]) => marks(v) !== marks(en.get(p)!) || (!v.trim() && !/^tut\.lessons\.\d+\.m$/.test(p))).map(([p]) => p)).toEqual([]); });
  it('is translated', () => { if (id !== 'en') expect(list.filter(([p, v]) => !same.test(p) && v === en.get(p) && !/^[\d{}+\s%/a-z]*$/i.test(v)).map(([p]) => p)).toEqual([]); });
  it('names 24 places and never shows internal codes', () => { expect(empireText[id].places).toHaveLength(24); expect(JSON.stringify(empireText[id])).not.toMatch(/OP-0\d\d/); });
});
it('Spanish is international', () => { expect(leaves(empireText.es).filter(([, v]) => /(?<![\p{L}])(vos|tenés|podés|querés|acá|ahí|tu|tus|te|puedes|tienes|toca|pulsa)(?![\p{L}])/iu.test(v)).map(([p]) => p)).toEqual([]); });
