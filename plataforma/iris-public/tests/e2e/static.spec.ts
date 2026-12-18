import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { localeIds, locales } from '../../src/i18n/locales';
import { products } from '../../src/content/catalog';

const origin = 'https://iris.example';
const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
const paths = ['', 'brands/', 'brands/open-patio/', 'brands/buen-norte/', 'brands/pineyro-autos/', 'products/', ...products.map((p) => `products/${p.slug}/`), 'about/', 'contact/', 'privacy/', 'terms/', 'accessibility/'];

test('every route exists in five languages with correct metadata', async ({ request }) => {
  test.setTimeout(120_000);
  const titles = new Set<string>(), descriptions = new Set<string>();
  for (const id of localeIds) for (const path of paths) {
    const url = `/${id}/${path}`;
    const res = await request.get(url);
    expect(res.status(), url).toBe(200);
    const html = await res.text();
    expect(html, url).toContain(`<html lang="${locales[id].tag}" dir="${locales[id].dir}"`);
    expect(html, url).toContain(`<link rel="canonical" href="${origin}${url}">`);
    for (const other of localeIds) expect(html, url).toContain(`hreflang="${locales[other].tag}" href="${origin}/${other}/${path}"`);
    expect(html, url).toContain(`hreflang="x-default" href="${origin}/${path === '' ? '' : `en/${path}`}"`);
    expect(html.match(/<h1[\s>]/g), url).toHaveLength(1);
    expect(html.includes('name="robots" content="noindex"'), url).toBe(['privacy/', 'terms/', 'accessibility/'].includes(path));
    const title = html.match(/<title>([^<]+)/)![1]!;
    expect(titles.has(`${id}:${title}`), `duplicate title ${title}`).toBe(false);
    titles.add(`${id}:${title}`);
    descriptions.add(`${id}:${html.match(/name="description" content="([^"]+)/)![1]}`);
  }
  expect(titles.size).toBe(localeIds.length * paths.length);
  expect(descriptions.size).toBe(titles.size);
});

test('internal links, anchors and files all resolve', async ({ request }) => {
  test.setTimeout(120_000);
  const urls = new Set<string>(), external = new Set<string>();
  for (const f of walk('dist').filter((x) => x.endsWith('.html'))) {
    for (const [, u] of readFileSync(f, 'utf8').matchAll(/\s(?:href|src|action)="([^"]+)"/g)) {
      if (u!.startsWith('/')) urls.add(u!.split('#')[0]!);
      else if (!u!.startsWith('#')) external.add(new URL(u!).origin);
    }
  }
  expect([...external].sort()).toEqual([origin, 'https://pineyroautos.com']);
  for (const u of urls) expect((await request.get(u)).status(), u).toBe(200);
});

test('sitemap and robots', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)/g)].map((m) => m[1]!);
  expect(locs).toHaveLength(localeIds.length * (paths.length - 3));
  expect(xml).not.toContain('/privacy/');
  expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${origin}/sitemap.xml`);
});

test('missing pages answer 404 in the language of the path', async ({ request }) => {
  for (const id of localeIds) {
    const res = await request.get(`/${id}/products/nothing-here/`);
    expect(res.status()).toBe(404);
    expect(await res.text()).toContain(`<html lang="${locales[id].tag}"`);
  }
  expect((await request.get('/nothing')).status()).toBe(404);
});

test('nothing private reaches the public build', () => {
  const banned = /\/api\/|\bD1\b|control[- ]center|wrangler|CF_ACCESS|adsense|admob|googleapis|google-analytics|gtag|refresh_token|monetiza|publicidad web|proyecto libertad|liberty|USD|(?:OP|BN|PA)-00\d|iris\.pineyroautos|@gmail|wa\.me/i;
  for (const f of walk('dist').filter((x) => /\.(html|js|css|xml|txt|svg)$|_headers$/.test(x) && !x.includes('licenses'))) {
    expect(readFileSync(f, 'utf8').match(banned)?.[0], f).toBeUndefined();
  }
  expect(walk('dist').filter((x) => /\.(sql|env|map|vars|md|ts)$|brands\.jpeg|control-center/.test(x))).toEqual([]);
});

test('a tool that isn’t launched is absent from production', async ({ request }) => {
  for (const p of ['pixelfit/', 'abaco/', 'abaco/percentage/', 'abaco/graph/', 'abaco/algebra/', 'abaco/geometry/', 'abaco/data/', 'abaco/integral/']) expect((await request.get(`/es/apps/${p}`)).status()).toBe(404);
  expect(walk('dist').filter((f) => /apps[\\/]|shots[\\/]|_astro[\\/](pixelfit|shell|graph|tool|math|geometry|data|cas|worker|ops)/i.test(f))).toEqual([]);
  for (const p of ['pixelfit', 'abaco']) expect(await (await request.get(`/es/products/${p}/`)).text()).toContain('Planificado');
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('/apps/');
});
