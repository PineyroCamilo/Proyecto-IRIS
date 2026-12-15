import { localeIds } from '../i18n/locales';
import { indexablePaths } from '../lib/routes';
import { alternates, siteUrl } from '../lib/seo';

// Without a confirmed origin there is nothing valid to list; postbuild removes the empty file.
export const GET = () => {
  const urls = siteUrl
    ? indexablePaths.flatMap((path) => {
        const links = alternates(path)
          .map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${a.href}"/>`)
          .join('\n');
        return localeIds.map((id) => `  <url>\n    <loc>${siteUrl}/${id}/${path}</loc>\n${links}\n  </url>`);
      })
    : [];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
};
