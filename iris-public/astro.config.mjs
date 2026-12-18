import { defineConfig } from 'astro/config';

// PUBLIC_SITE_URL is the only switch between staging and production.
// Without it the build is marked noindex and ships no canonical, hreflang or sitemap.
export default defineConfig({
  site: process.env.PUBLIC_SITE_URL || undefined,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory', inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
});
