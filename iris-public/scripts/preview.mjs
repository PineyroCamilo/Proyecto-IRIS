import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

assert(!process.env.PUBLIC_SITE_URL, 'Quitá PUBLIC_SITE_URL para publicar sin indexar.');
execFileSync(process.execPath, [process.env.npm_execpath, 'run', 'build'], { stdio: 'inherit' });
const read = name => readFileSync('dist/' + name, 'utf8');
assert.match(read('_headers'), /^  X-Robots-Tag: noindex$/m);
assert.match(read('robots.txt'), /^Disallow: \/$/m);
assert(!existsSync('dist/sitemap.xml'));
const files = readdirSync('dist', {recursive: true});
const html = files.filter(file => file.endsWith('.html'));
assert(html.includes('index.html') && html.includes('es/index.html'));
for (const page of html) assert(read(page).includes('noindex'), page);
for (const file of files) assert(!/\.(sql|md|ts|tsx|astro|map|env|zip)$|_worker\.js|\.dev\.vars/i.test(file), file);
console.log(html.length + ' páginas verificadas sin indexación');
