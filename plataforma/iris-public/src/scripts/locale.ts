import { storageKey } from '../i18n/locales';

/** Remembers a manual choice and carries filters and anchors to the other language. */
export function initLocaleLinks(): void {
  document.querySelectorAll<HTMLAnchorElement>('a[data-set-locale]').forEach((a) => {
    a.addEventListener('click', () => {
      try { localStorage.setItem(storageKey, a.dataset.setLocale ?? ''); } catch { /* storage may be blocked */ }
      // Origin and entry lists always go to a home page, where filters mean nothing.
      if (location.search && a.closest('.lang-list')) a.search = location.search;
    });
  });
}
