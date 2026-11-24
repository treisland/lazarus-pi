import {createReadStream} from 'node:fs';
import {realpath, stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {fileURLToPath} from 'node:url';
import {createWebWatsonHandler} from './web-watson-server.mjs';
import {createWebResearchHandler} from './web-research-server.mjs';
import {createWebParityProvider} from './web-parity-provider.mjs';

const port = Number(process.argv[2] ?? 4173);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Use a port between 1 and 65535.');
const bind = process.env.LAZARUS_WEB_BIND || '127.0.0.1';
if (!['127.0.0.1','0.0.0.0'].includes(bind)) throw Error('Set LAZARUS_WEB_BIND to 127.0.0.1 or 0.0.0.0.');
const publicSite = process.env.LAZARUS_WEB_PUBLIC_SITE;
if (publicSite !== undefined) {
  const origin = 'https://' + publicSite;
  let site;
  try { site = new URL(origin); } catch { /* Invalid site is reported below. */ }
  if (!/^[a-z0-9.-]+(?::[0-9]+)?$/.test(publicSite) || site?.origin !== origin) {
    throw Error('Set LAZARUS_WEB_SITE to the public host name.');
  }
  for (const service of ['PARITY_WEB', 'WATSON_WEB', 'RESEARCH_WEB']) {
    if (process.env[service + '_ENABLED'] === '1' && process.env[service + '_ORIGIN'] !== origin) {
      throw Error('Set ' + service + '_ORIGIN to the exact public HTTPS origin.');
    }
  }
  if (process.env.PARITY_WEB_ENABLED === '1' &&
      (!process.env.PARITY_WEB_WATSON_ACCESS_TOKEN || !process.env.PARITY_WEB_RESEARCH_ACCESS_TOKEN)) {
    throw Error('Set both parity access tokens for the public HTTPS deployment.');
  }
}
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
const parity = createWebParityProvider();
const types = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.opus', 'audio/ogg'],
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
  if (await parity(request, response)) return;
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
}).listen(port, bind, () => console.log(`Lazarus PI web preview at http://${bind}:${port}/`));
