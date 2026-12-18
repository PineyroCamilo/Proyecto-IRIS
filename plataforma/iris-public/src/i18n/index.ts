import { brands, type BrandId, type Product } from '../content/catalog';
import { ar } from './ar';
import { en } from './en';
import { es } from './es';
import { hi } from './hi';
import { locales, localeIds, type Locale } from './locales';
import type { Dictionary, PluralForms } from './types';
import { zhHans } from './zh-hans';

export const dictionaries: Record<Locale, Dictionary> = { en, 'zh-hans': zhHans, hi, es, ar };

export const t = (locale: Locale): Dictionary => dictionaries[locale];

export const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));

export function plural(locale: Locale, forms: PluralForms, n: number): string {
  const tag = locales[locale].tag;
  const form = forms[new Intl.PluralRules(tag).select(n)] ?? forms.other;
  return fill(form, { n: new Intl.NumberFormat(tag).format(n) });
}

/** `/es/products/` from ('es', 'products/'). */
export const href = (locale: Locale, path = ''): string => `/${locale}/${path}`;

export const brandHref = (locale: Locale, brand: BrandId): string => href(locale, `brands/${brand}/`);
export const productHref = (locale: Locale, product: Product): string => href(locale, `products/${product.slug}/`);

export function productName(locale: Locale, product: Product): string {
  if (product.name) return product.name;
  const names: Record<string, string | undefined> = dictionaries[locale].serviceNames;
  return names[product.slug] ?? product.slug;
}

export const brandName = (brand: BrandId): string => brands[brand].name;

export const localePaths = () => localeIds.map((locale) => ({ params: { locale }, props: { locale } }));
