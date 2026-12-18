import { localeIds, matchLocale, storageKey, type Locale } from '../i18n/locales';

// `/` never redirects because of the browser's language: it only highlights a
// suggestion. It goes straight to a language the visitor chose before.
export function initEntry(): void {
  if (!document.documentElement.hasAttribute('data-entry')) return;
  let saved: string | null = null;
  try { saved = localStorage.getItem(storageKey); } catch { /* ignore */ }
  const link = (id: Locale) => document.querySelector<HTMLAnchorElement>(`a[data-set-locale="${id}"]`);
  const known = localeIds.find((id) => id === saved);
  if (known) location.replace(link(known)!.href);
  else link(matchLocale(navigator.languages ?? [navigator.language]))?.setAttribute('data-suggested', '');
}
