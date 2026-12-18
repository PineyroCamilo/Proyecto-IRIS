import { localeIds, locales, type Locale } from '../i18n/locales';

/** Origin confirmed by the owner, or null while there is none (staging). */
export const siteUrl: string | null = (import.meta.env.PUBLIC_SITE_URL as string | undefined)?.replace(/\/+$/, '') || null;

export const absolute = (path: string): string | null => (siteUrl ? `${siteUrl}${path}` : null);

/** Reciprocal alternates for one page in every locale, plus x-default. */
export function alternates(path: string): { hreflang: string; href: string }[] {
  if (!siteUrl) return [];
  const list = localeIds.map((id: Locale) => ({ hreflang: locales[id].tag, href: `${siteUrl}/${id}/${path}` }));
  // The neutral entry page is the x-default of the home; inner pages fall back to English.
  list.push({ hreflang: 'x-default', href: path === '' ? `${siteUrl}/` : `${siteUrl}/en/${path}` });
  return list;
}
