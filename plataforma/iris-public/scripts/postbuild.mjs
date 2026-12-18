// Runs after `astro build`: 404 pages where static hosts look for them,
// security headers with the exact hashes of our inline scripts, and checks.
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { lines } from './redirects.mjs';

const dist = 'dist';
const locales = ['en', 'zh-hans', 'hi', 'es', 'ar'];
for (const l of locales) {
  await rename(join(dist, l, '404', 'index.html'), join(dist, l, '404.html'));
  await rm(join(dist, l, '404'), { recursive: true, force: true });
}
const production = Boolean(process.env.PUBLIC_SITE_URL);
if (!production) await rm(join(dist, 'sitemap.xml'), { force: true });

// Astro bundles the styles and scripts of every route it finds, even one that
// produces no pages (a tool that isn't launched). What no page uses is removed.
const files = (await readdir(dist, { recursive: true })).map(String);
const pages = (await Promise.all(files.filter((f) => f.endsWith('.html')).map((f) => readFile(join(dist, f), 'utf8')))).join('\n');
// Modules used by other modules stay: a page reaches them through the first.
const assets = new Set(files.filter((f) => /^_astro[\\/].+\.(js|css)$/.test(f)));
for (let text = pages; text;) {
  const used = [...assets].filter((f) => text.includes(f.split(/[\\/]/).pop()));
  used.forEach((f) => assets.delete(f));
  text = (await Promise.all(used.map((f) => readFile(join(dist, f), 'utf8')))).join('\n');
}
for (const f of assets) await rm(join(dist, f));
// Pictures of a tool travel only with the pages that show it.
for (const f of files.filter((f) => /^shots[\\/]/.test(f) && f.includes('.'))) if (!pages.includes(f.replaceAll('\\', '/'))) await rm(join(dist, f));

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
// Tools edit private files, so their pages get a second policy: the browser
// itself blocks any attempt to send data. Both policies apply at once.
const csp = [
  "default-src 'self'",
  `script-src 'self' ${[...hashes].join(' ')}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "worker-src 'self' blob:",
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
${locales.map((l) => `/${l}/apps/*\n  Content-Security-Policy: connect-src 'none'`).join('\n')}

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=2592000
`,
);
await writeFile(join(dist, '_redirects'), `${lines((to) => existsSync(join(dist, 'es', to.replace(':splat', '')))).join('\n')}\n`);
console.log(`postbuild: ${production ? `production build for ${process.env.PUBLIC_SITE_URL}` : 'staging build (noindex). Set PUBLIC_SITE_URL for production.'}`);
