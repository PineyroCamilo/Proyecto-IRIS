// Addresses that changed. The only place that still knows the old names.
export const locales = ['en', 'zh-hans', 'hi', 'es', 'ar'];
const moved = ['calcatlas', 'mathora'].flatMap((old) => [[`products/${old}/`, 'products/abaco/'], [`apps/${old}/*`, 'apps/abaco/:splat']]);

/** Lines for Cloudflare's `_redirects`; `keep` drops the ones that lead nowhere. */
export const lines = (keep = () => true) => locales.flatMap((l) => moved.filter(([, to]) => keep(to)).map(([a, b]) => `/${l}/${a} /${l}/${b} 301`));

export function redirect(pathname) {
  for (const l of locales) for (const [a, b] of moved) {
    const from = `/${l}/${a.replace('*', '')}`;
    if (a.endsWith('*') ? pathname.startsWith(from) : pathname === from) return `/${l}/${b.replace(':splat', pathname.slice(from.length))}`;
  }
  return null;
}
