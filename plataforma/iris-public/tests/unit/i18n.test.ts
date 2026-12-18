import { describe, expect, it } from 'vitest';
import { products } from '../../src/content/catalog';
import { dictionaries, fill, plural, productName } from '../../src/i18n';
import { localeIds, locales, matchLocale } from '../../src/i18n/locales';
import { matches, normalize } from '../../src/lib/filter';

type Leaf = [path: string, value: string];
function leaves(node: unknown, path = ''): Leaf[] {
  if (typeof node === 'string') return [[path, node]];
  return Object.entries(node as object).flatMap(([k, v]) => leaves(v, path ? `${path}.${k}` : k));
}
const isPlural = (p: string) => p.startsWith('productsPage.count.');
const en = new Map(leaves(dictionaries.en));
const others = localeIds.filter((l) => l !== 'en');

describe.each(localeIds)('dictionary %s', (id) => {
  const list = leaves(dictionaries[id]);
  it('has the same keys and list lengths as English', () => {
    expect(list.map(([p]) => p).filter((p) => !isPlural(p)).sort()).toEqual([...en.keys()].filter((p) => !isPlural(p)).sort());
  });
  it('has no empty or untrimmed strings', () => {
    expect(list.filter(([, v]) => v.trim() === '' || v !== v.trim())).toEqual([]);
  });
  it('keeps every placeholder', () => {
    const marks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
    expect(list.filter(([p, v]) => !isPlural(p) && marks(v) !== marks(en.get(p) ?? '')).map(([p]) => p)).toEqual([]);
  });
  it('declares every plural category its language uses', () => {
    const forms = dictionaries[id].productsPage.count;
    for (let n = 0; n <= 120; n++) expect(forms, `${n}`).toHaveProperty(new Intl.PluralRules(locales[id].tag).select(n));
  });
});

const script = { 'zh-hans': /\p{Script=Han}/u, hi: /\p{Script=Devanagari}/u, ar: /\p{Script=Arabic}/u, es: null, en: null } as const;
// Brand names are never translated; "Marketplace" and "Uruguay" are written the same in Spanish.
const same = new Set(['site.origin', 'legal.terms.sections.2.title', 'serviceNames.pineyro-marketplace']);

describe.each(others)('translation %s', (id) => {
  it('is not left in English', () => {
    const left = leaves(dictionaries[id]).filter(([p, v]) => !same.has(p) && (v === en.get(p) || (script[id] && !script[id].test(v)))).map(([p]) => p);
    expect(left).toEqual([]);
  });
});

it('covers every product in every language', () => {
  for (const id of localeIds) for (const p of products) {
    expect(dictionaries[id].products[p.slug].uses).toHaveLength(3);
    expect(productName(id, p)).toBeTruthy();
  }
});

it('formats plurals', () => {
  expect(plural('en', dictionaries.en.productsPage.count, 1)).toBe('1 product');
  expect(plural('es', dictionaries.es.productsPage.count, 14)).toBe('14 productos');
  expect(plural('ar', dictionaries.ar.productsPage.count, 2)).toBe('منتجان');
  expect(fill('{a} {b}', { a: 1 })).toBe('1 {b}');
});

it('matches browser languages', () => {
  expect(matchLocale(['fr-FR', 'es-UY'])).toBe('es');
  expect(matchLocale(['zh-CN'])).toBe('zh-hans');
  expect(matchLocale(['ar-EG', 'en'])).toBe('ar');
  expect(matchLocale(['pt-BR'])).toBe('en');
  expect(matchLocale([])).toBe('en');
});

describe('catalogue filter', () => {
  const entry = { search: normalize('Financiación Piñeyro Autos'), brand: 'pineyro-autos', type: 'service', status: 'online' };
  const none = { q: '', brand: '', type: '', status: '' };
  it('ignores accents, case and word order', () => {
    expect(matches(entry, { ...none, q: 'autos FINANCIACION' })).toBe(true);
    expect(matches(entry, { ...none, q: 'pineyro' })).toBe(true);
    expect(matches(entry, { ...none, q: 'photo' })).toBe(false);
  });
  it('combines filters', () => {
    expect(matches(entry, { ...none, brand: 'pineyro-autos', status: 'online' })).toBe(true);
    expect(matches(entry, { ...none, brand: 'pineyro-autos', status: 'planned' })).toBe(false);
  });
});

it('Spanish stays international: no voseo, no tuteo', () => {
  const found = leaves(dictionaries.es).filter(([, v]) => /(?<![\p{L}])(vos|tenés|podés|querés|sabés|hacés|entrás|elegí|probá|mirá|acá|ahí|tu|tus|te|contigo|tienes|puedes)(?![\p{L}])/iu.test(v)).map(([p]) => p);
  expect(found).toEqual([]);
});
