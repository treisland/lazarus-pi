import {createReadStream} from 'node:fs';
import {realpath, stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {fileURLToPath} from 'node:url';
import {createWebWatsonHandler} from './web-watson-server.mjs';
import {createWebResearchHandler} from './web-research-server.mjs';

const port = Number(process.argv[2] ?? 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Use a port between 1 and 65535.');
const {WATSON_WEB_ENABLED, RESEARCH_WEB_ENABLED, WATSON_WEB_ACCESS_TOKEN, RESEARCH_WEB_ACCESS_TOKEN} = process.env;
if (WATSON_WEB_ENABLED === '1' && RESEARCH_WEB_ENABLED === '1' &&
    WATSON_WEB_ACCESS_TOKEN && WATSON_WEB_ACCESS_TOKEN === RESEARCH_WEB_ACCESS_TOKEN) {
  throw Error('Configure different access tokens for Watson and Research.');
}

const destination = fileURLToPath(new URL('../release/web', import.meta.url));
const root = await realpath(destination).catch(() => {
  throw Error('Build the web app first with npm run build:web.');
});
const watson = createWebWatsonHandler();
const research = createWebResearchHandler();
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.ico', 'image/x-icon'],
  ['.lpbundle', 'application/octet-stream'],
  ['.txt', 'text/plain; charset=utf-8']
]);

createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
  response.setHeader('Cache-Control', 'no-store');
  if (await watson(request, response)) return;
  if (await research(request, response)) return;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, {Allow: 'GET, HEAD'}).end();
    return;
  }

  let file, size, type;
  try {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    if (pathname.includes('\\') || pathname.includes('\0')) throw Error('Invalid path');
    const candidate = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    file = await realpath(candidate);
    if (!file.startsWith(root + path.sep)) throw Error('Invalid path');
    const info = await stat(file);
    type = types.get(path.extname(file));
    if (!info.isFile() || !type) throw Error('Unknown file');
    size = info.size;
  } catch {
    response.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8'}).end('Not found');
    return;
  }

  response.writeHead(200, {'Content-Length': size, 'Content-Type': type});
  if (request.method === 'HEAD') response.end();
  else await pipeline(createReadStream(file), response).catch(() => response.destroy());
}).listen(port, '127.0.0.1', () => console.log(`Lazarus PI web preview at http://127.0.0.1:${port}/`));
