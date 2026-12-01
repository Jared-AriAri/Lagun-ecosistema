import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import search from '../api/search.mjs';

const root = fileURLToPath(new URL('../dist/lagun/browser/', import.meta.url));
const index = resolve(root, 'index.html');
const port = Number(process.env.PWA_PORT ?? 4201);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const server = createServer(async (request, response) => {
  let url;
  let pathname;
  try {
    url = new URL(request.url, 'http://localhost');
    pathname = decodeURIComponent(url.pathname);
  } catch {
    response.writeHead(400).end();
    return;
  }

  if (pathname === '/api/search') {
    if (request.method !== 'GET') {
      response.writeHead(405, { Allow: 'GET' }).end();
      return;
    }
    const result = await search.fetch(new Request(url));
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(await result.text());
    return;
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  const requested = resolve(root, '.' + pathname);
  if (requested !== resolve(root) && !requested.startsWith(resolve(root) + sep)) {
    response.writeHead(404).end();
    return;
  }
  let file = requested;
  let info = await stat(file).catch(() => null);
  if (!info?.isFile() && !extname(pathname) && pathname !== '/api' && !pathname.startsWith('/api/')) {
    file = index;
    info = await stat(file).catch(() => null);
  }
  if (!info?.isFile()) {
    response.writeHead(404).end();
    return;
  }

  response.writeHead(200, {
    'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
  });
  if (request.method === 'HEAD') {
    response.end();
    return;
  }
  createReadStream(file).on('error', () => response.destroy()).pipe(response);
});

server.listen(port, 'localhost', () => console.log('LAGUN PWA en http://localhost:' + port));
