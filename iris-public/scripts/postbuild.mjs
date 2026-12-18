// Runs after `astro build`: 404 pages where static hosts look for them,
// security headers with the exact hashes of our inline scripts, and checks.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const dist = 'dist';
const locales = ['en', 'zh-hans', 'hi', 'es', 'ar'];
for (const l of locales) {
  await rename(join(dist, l, '404', 'index.html'), join(dist, l, '404.html'));
  await rm(join(dist, l, '404'), { recursive: true, force: true });
}
const production = Boolean(process.env.PUBLIC_SITE_URL);
if (!production) await rm(join(dist, 'sitemap.xml'), { force: true });

export async function walk(dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(p)));
    else out.push(p);
  }
  return out;
}

const hashes = new Set();
for (const file of (await walk(dist)).filter((f) => f.endsWith('.html'))) {
  const html = await readFile(file, 'utf8');
  for (const [, attrs, body] of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    if (/\ssrc=|ld\+json/.test(attrs)) continue;
    hashes.add(`'sha256-${createHash('sha256').update(body).digest('base64')}'`);
  }
}
const csp = [
  "default-src 'self'",
  `script-src 'self' ${[...hashes].join(' ')}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

await mkdir(dist, { recursive: true });
await writeFile(
  join(dist, '_headers'),
  `/*
  Content-Security-Policy: ${csp}
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), browsing-topics=()
${production ? '' : '  X-Robots-Tag: noindex\n'}
/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=2592000
`,
);
console.log(`postbuild: ${production ? `production build for ${process.env.PUBLIC_SITE_URL}` : 'staging build (noindex). Set PUBLIC_SITE_URL for production.'}`);
