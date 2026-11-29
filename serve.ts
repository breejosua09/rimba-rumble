// Rimba Rumble — tiny static server for local play-testing.
// Serves game/ at the root (so game/index.html opens at /) on port 8080,
// or $PORT when set. No directory listings, no caching surprises.

import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(join(fileURLToPath(new URL('.', import.meta.url)), 'game'));
const PORT = Number.parseInt(process.env.PORT || '8080', 10) || 8080;

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
};

const server = createServer((request, response) => {
  const url = new URL(request.url || '/', 'http://localhost');
  const cleaned = decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const target = resolve(join(ROOT, cleaned === '' ? 'index.html' : cleaned));
  if (!target.startsWith(ROOT) || !existsSync(target) || !statSync(target).isFile()) {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('not found\n');
    return;
  }
  response.writeHead(200, {
    'content-type': TYPES[extname(target).toLowerCase()] || 'application/octet-stream',
    'cache-control': 'no-store',
  });
  createReadStream(target).pipe(response);
});

server.listen(PORT, () => {
  console.log(`Rimba Rumble at http://localhost:${PORT}/`);
});
