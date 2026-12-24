/** Serve site/dist the way GitHub Pages does: under the project path, with 404.html for unknown addresses. */
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, sep } from 'node:path';
import { REPOSITORY } from './catalog.mjs';
import { siteBase } from './repo.mjs';

const dist = join(REPOSITORY, 'site', 'dist');
const base = siteBase(REPOSITORY);
const port = Number(process.env.PORT ?? 4173);
const TYPES = /** @type {Record<string, string>} */ ({
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
});

if (!existsSync(join(dist, 'index.html'))) {
  console.error('✘ site/dist is empty. Run npm run build first.');
  process.exit(1);
}

createServer((request, response) => {
  const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
  if (path === '/') return response.writeHead(302, { location: base }).end();
  let file = path.startsWith(base) ? normalize(join(dist, path.slice(base.length))) : '';
  if (!file.startsWith(dist + sep) && file !== dist + sep && file !== dist) file = '';
  if (file && existsSync(file) && statSync(file).isDirectory()) {
    if (!path.endsWith('/')) return response.writeHead(301, { location: `${path}/` }).end();
    file = join(file, 'index.html');
  }
  if (!file || !existsSync(file)) {
    return response.writeHead(404, { 'content-type': TYPES['.html'] }).end(readFileSync(join(dist, '404.html')));
  }
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}${base}`));
