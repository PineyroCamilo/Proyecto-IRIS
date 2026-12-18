// dist/ -> dist-local/: the same site with relative links, so it opens by
// double-clicking index.html, without a server. Never deploy this copy.
import { cp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { rolldown } from 'rolldown'; // comes with Astro's own bundler

const out = 'dist-local';
await rm(out, { recursive: true, force: true });
await cp('dist', out, { recursive: true });
for (const f of ['_headers', 'robots.txt', 'sitemap.xml']) await rm(join(out, f), { force: true });

async function walk(dir) {
  const list = [];
  for (const e of await readdir(dir, { withFileTypes: true })) list.push(...(e.isDirectory() ? await walk(join(dir, e.name)) : [join(dir, e.name)]));
  return list;
}
const files = await walk(out);
for (const file of files.filter((f) => /\.(html|css)$/.test(f))) {
  const up = relative(dirname(file), out).replaceAll('\\', '/') || '.';
  let text = await readFile(file, 'utf8');
  const local = (url) => {
    const [, path, tail] = url.match(/^\/([^?#]*)(.*)$/);
    return `${up}/${path === '' || path.endsWith('/') ? `${path}index.html` : path}${tail}`;
  };
  if (file.endsWith('.css')) text = text.replace(/url\((\/[^)]+)\)/g, (_, u) => `url(${local(u)})`);
  else {
    text = text.replace(/\b(href|src|srcset|action)="(\/(?!\/)[^"]*)"/g, (_, a, u) => `${a}="${local(u)}"`);
    // Browsers refuse module scripts and CORS fonts over file://.
    const inline = [];
    for (const [tag, src] of text.matchAll(/<script type="module" src="([^"]+)"><\/script>/g)) inline.push([tag, src]);
    for (const [tag, src] of inline) text = text.replace(tag, () => '').replace('</body>', () => `<script src="${src}"></script></body>`);
    text = text.replace(/<link rel="modulepreload"[^>]*>/g, '').replace(/\scrossorigin(?=[\s>])/g, '');
  }
  await writeFile(file, text);
}
for (const file of files.filter((f) => f.endsWith('.js'))) {
  let code = await readFile(file, 'utf8');
  // Pages opened from a folder can't load modules, so shared parts go inside.
  if (/\b(?:import|export)\b\s*[{*"']/.test(code)) {
    const bundle = await rolldown({ input: join('dist', relative(out, file)), logLevel: 'silent' });
    code = (await bundle.generate({ format: 'iife', name: 'm', minify: true })).output[0].code;
  }
  await writeFile(file, `(function(){${code}\n})();`);
}
console.log('dist-local/index.html is ready to open.');
