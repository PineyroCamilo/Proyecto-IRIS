import { defineConfig } from 'astro/config';
import { redirect } from './scripts/redirects.mjs';

// In production the host reads `_redirects`; this does the same in `npm run dev`.
const movedAddresses = {
  name: 'moved-addresses',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((req, res, next) => {
        const to = redirect(new URL(req.url ?? '/', 'http://x').pathname);
        if (to) res.writeHead(301, { Location: to }).end(); else next();
      });
    },
  },
};

// PUBLIC_SITE_URL is the only switch between staging and production.
// Without it the build is marked noindex and ships no canonical, hreflang or sitemap.
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || undefined,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  integrations: [movedAddresses],
  devToolbar: { enabled: false },
});
