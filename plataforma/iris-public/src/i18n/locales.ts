export const localeIds = ['en', 'zh-hans', 'hi', 'es', 'ar'] as const;
export type Locale = (typeof localeIds)[number];

export interface LocaleInfo {
  /** BCP 47 tag for `lang`, `hreflang` and Intl. */
  tag: string;
  dir: 'ltr' | 'rtl';
  /** Name in its own language. */
  name: string;
  og: string;
}

export const locales: Record<Locale, LocaleInfo> = {
  en: { tag: 'en', dir: 'ltr', name: 'English', og: 'en_US' },
  'zh-hans': { tag: 'zh-Hans', dir: 'ltr', name: '简体中文', og: 'zh_CN' },
  hi: { tag: 'hi', dir: 'ltr', name: 'हिन्दी', og: 'hi_IN' },
  es: { tag: 'es', dir: 'ltr', name: 'Español', og: 'es_UY' },
  ar: { tag: 'ar', dir: 'rtl', name: 'العربية', og: 'ar_AR' },
};

export const storageKey = 'iris:locale';

/** Best supported locale for a browser's language list, or English. */
export function matchLocale(languages: readonly string[]): Locale {
  for (const raw of languages) {
    const tag = raw.toLowerCase();
    if (tag.startsWith('zh')) {
      // Traditional Chinese readers still get Chinese rather than English.
      return 'zh-hans';
    }
    const base = tag.split('-')[0];
    const found = localeIds.find((id) => id === base);
    if (found) return found;
  }
  return 'en';
}
