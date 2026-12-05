// Serve dist/ locally the way GitHub Pages will: under the baseUrl from
// app.json (e.g. http://localhost:8090/ip-toolkit-app/). localhost counts as
// a secure origin, so the service worker and "offline" can be tested here.
//
//   npm run build:web && npm run serve:web
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');
const base = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo.experiments?.baseUrl ?? '';
const port = Number(process.env.PORT ?? 8090);

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.css': 'text/css',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.svg': 'image/svg+xml',
};

createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === base) {
    res.writeHead(301, { Location: base + '/' }).end();
    return;
  }
  if (!url.pathname.startsWith(base + '/')) {
    res.writeHead(404).end('Not under ' + base + '/');
    return;
  }
  let path = decodeURIComponent(url.pathname.slice(base.length + 1)) || 'index.html';
  let file = normalize(join(dist, path));
  if (!file.startsWith(dist)) return res.writeHead(403).end();
  let status = 200;
  if (!existsSync(file) || statSync(file).isDirectory()) {
    file = join(dist, '404.html');
    status = 404;
  }
  res.writeHead(status, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(port, () => console.log(`Serving dist/ at http://localhost:${port}${base}/`));
