// Minimal static server with the same behaviour as Cloudflare Pages for what
// this site needs: directory index, nearest 404.html with status 404, _headers, _redirects.
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { createGzip } from 'node:zlib';
import { redirect } from './redirects.mjs';

const root = resolve(process.argv[2] ?? 'dist');
const port = Number(process.env.PORT ?? 4321);
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
const isFile = async (p) => { try { return (await stat(p)).isFile(); } catch { return false; } };

const moved = await isFile(join(root, '_redirects'));
const rules = [];
try {
  let current = null;
  for (const line of (await readFile(join(root, '_headers'), 'utf8')).split('\n')) {
    if (/^\S/.test(line)) rules.push((current = { path: line.trim().replace(/\*$/, ''), headers: [] }));
    else if (line.trim() && current) { const i = line.indexOf(':'); current.headers.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]); }
  }
} catch { /* no _headers file */ }

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  let path;
  try { path = normalize(decodeURIComponent(url.pathname)); } catch { res.writeHead(400).end(); return; }
  const to = moved ? redirect(url.pathname) : null;
  if (to) { res.writeHead(301, { Location: to }).end(); return; }
  for (const r of rules) if (url.pathname.startsWith(r.path)) for (const [k, v] of r.headers) res.appendHeader(k, v);
  let file = join(root, path), status = 200;
  if (!file.startsWith(root + sep) && file !== root + sep && file !== root) { res.writeHead(403).end(); return; }
  if (path.endsWith('/')) file = join(file, 'index.html');
  else if (!(await isFile(file)) && (await isFile(join(file, 'index.html')))) { res.writeHead(308, { Location: `${url.pathname}/${url.search}` }).end(); return; }
  if (!(await isFile(file)) || /_(headers|redirects)$/.test(file)) {
    status = 404;
    let dir = path;
    do { dir = dir.replace(/[^/]*\/?$/, ''); file = join(root, dir, '404.html'); } while (!(await isFile(file)) && dir.length > 1);
    if (!(await isFile(file))) { res.writeHead(404).end('Not found'); return; }
  }
  const type = types[extname(file)] ?? 'application/octet-stream';
  const zip = /text|javascript|xml|svg/.test(type) && /gzip/.test(String(req.headers['accept-encoding'] ?? ''));
  res.writeHead(status, { 'Content-Type': type, ...(zip ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}) });
  const body = createReadStream(file);
  (zip ? body.pipe(createGzip()) : body).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`IRIS: http://localhost:${port}/`));
