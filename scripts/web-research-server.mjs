import {createHash, createHmac, timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
import {z} from 'zod';
import {boundedJson} from '../electron/gumshoe-model.mjs';
import {discoverySchema, searchWatson, supportsSearchOptions} from '../electron/gumshoe-search.mjs';
import researchFetch from '../electron/research-fetch.cjs';
import {canonicalURL, validPublicURL} from '../src/research-watches.mjs';

const statusPath = '/api/research/status';
const searchPath = '/api/research/search';
const capturePath = '/api/research/capture';
const tokenPattern = /^[A-Za-z0-9_-]{32,256}$/;
const maxRequestBytes = 12 * 1024;
const captureTicketLifetime = 10 * 60 * 1000;
const searchSchema = discoverySchema.extend({backend: z.enum(['brave', 'firecrawl'])}).strict();
const captureSchema = z.strictObject({
  url: z.string().min(1).max(4000),
  ticket: z.string().regex(/^\d{1,16}\.[A-Za-z0-9_-]{43}$/),
});

function configure(env) {
  if (env.RESEARCH_WEB_ENABLED !== '1') return null;
  const origin = env.RESEARCH_WEB_ORIGIN;
  let parsed;
  try { parsed = new URL(origin); } catch { throw Error('Set RESEARCH_WEB_ORIGIN to the site origin.'); }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if (parsed.origin !== origin || (parsed.protocol !== 'https:' && !(loopback && parsed.protocol === 'http:'))) {
    throw Error('RESEARCH_WEB_ORIGIN must be an HTTPS origin or an HTTP loopback origin, with no trailing slash.');
  }
  const token = env.RESEARCH_WEB_ACCESS_TOKEN;
  if (!tokenPattern.test(token ?? '')) throw Error('RESEARCH_WEB_ACCESS_TOKEN must contain 32–256 base64url characters.');
  const keys = new Map([
    ['brave', env.RESEARCH_WEB_BRAVE_KEY?.trim()],
    ['firecrawl', env.RESEARCH_WEB_FIRECRAWL_KEY?.trim()],
  ].filter(([, key]) => key));
  if (!keys.size) throw Error('Set RESEARCH_WEB_BRAVE_KEY or RESEARCH_WEB_FIRECRAWL_KEY.');
  return {origin, token: Buffer.from(token), keys};
}

function equal(left, right) {
  return left.length === right.length && timingSafeEqual(left, right);
}

function authorized(authorization, expected) {
  if (typeof authorization !== 'string' || !authorization.startsWith('Bearer ')) return false;
  const token = authorization.slice(7);
  return tokenPattern.test(token) && equal(Buffer.from(token), expected);
}

function reply(response, status, data, headers = {}) {
  if (response.destroyed) return;
  response.writeHead(status, {
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    ...headers,
  }).end(JSON.stringify(data));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    const finish = (failure, result) => {
      clearTimeout(timer);
      request.off('data', onData);
      request.off('end', onEnd);
      request.off('error', onClose);
      request.off('close', onClose);
      if (failure) {
        request.pause();
        reject(failure);
      } else resolve(result);
    };
    const onData = chunk => {
      size += chunk.length;
      if (size > maxRequestBytes) finish({status: 413, message: 'The Research request is too large.'});
      else chunks.push(chunk);
    };
    const onEnd = () => {
      try { finish(null, JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { finish({status: 400, message: 'Send a valid JSON Research request.'}); }
    };
    const onClose = () => finish({status: 400, message: 'The Research request ended early.'});
    const timer = setTimeout(() => finish({status: 408, message: 'The Research request timed out.'}), 10000);
    request.on('data', onData);
    request.once('end', onEnd);
    request.once('error', onClose);
    request.once('close', onClose);
  });
}

function isResearchURL(value) {
  if (!validPublicURL(value)) return false;
  const url = new URL(value);
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  return !url.port && !isIP(host) && host.includes('.') &&
    !/\.(?:local|localhost|internal|lan|home|onion|test|example|invalid|arpa)$/i.test(host);
}

function signature(config, url, expires) {
  return createHmac('sha256', config.keys.get('firecrawl'))
    .update(JSON.stringify(['browser-research-capture-v1', config.origin, url, expires]))
    .digest();
}

function issueTicket(config, url) {
  const expires = String(Date.now() + captureTicketLifetime);
  return expires + '.' + signature(config, url, expires).toString('base64url');
}

function validTicket(config, url, ticket) {
  const [expires, supplied] = ticket.split('.');
  const remaining = Number(expires) - Date.now();
  return remaining > 0 && remaining <= captureTicketLifetime &&
    equal(Buffer.from(supplied, 'base64url'), signature(config, url, expires));
}

async function captureArticle(url, key, signal, request, checkPublicHost) {
  const budget = {deadline: Date.now() + 35000};
  const destination = canonicalURL(url);
  await checkPublicHost(destination, {budget});
  signal.throwIfAborted();
  const response = await request('https://api.firecrawl.dev/v2/scrape', {
    method: 'POST', redirect: 'error', signal,
    headers: {Authorization: 'Bearer ' + key, 'Content-Type': 'application/json'},
    body: JSON.stringify({url: destination, formats: ['markdown'], onlyMainContent: true, timeout: 25000}),
  });
  if (!response.ok) throw Error('Unable to capture article.');
  const {data} = await boundedJson(response, 2 * 1024 * 1024);
  const text = typeof data?.markdown === 'string' ? data.markdown.trim().slice(0, 10000) : '';
  if (!text) throw Error('No readable text.');
  const reported = [data?.metadata?.url, data?.metadata?.sourceURL].filter(value => typeof value === 'string' && value);
  const effective = canonicalURL(reported[0] || destination);
  for (const address of new Set(reported.map(canonicalURL))) {
    if (address.length > 3000 || !isResearchURL(address)) throw Error('The provider returned an invalid source address.');
    signal.throwIfAborted();
    if (address !== destination) await checkPublicHost(address, {budget});
  }
  signal.throwIfAborted();
  const host = new URL(effective).hostname;
  return {
    url: effective,
    title: typeof data?.metadata?.title === 'string' ? data.metadata.title.trim().slice(0, 200) || host : host,
    text, capturedAt: new Date().toISOString(), version: createHash('sha256').update(text).digest('hex'),
  };
}

export function createWebResearchHandler({
  env = process.env,
  request = fetch,
  checkPublicHost = researchFetch.resolvePublic,
} = {}) {
  const config = configure(env);
  let active = 0;
  let starts = [];
  return async (incoming, response) => {
    const path = incoming.url?.split('?')[0];
    if (path !== statusPath && path !== searchPath && path !== capturePath) return false;
    const reject = (status, error, headers) => {
      reply(response, status, {error}, {Connection: 'close', ...headers});
      return true;
    };
    if (incoming.url !== path) return reject(400, 'Research routes do not accept query parameters.');
    if (path === statusPath) {
      if (incoming.method !== 'GET') return reject(405, 'Use GET for Research status.', {Allow: 'GET'});
      reply(response, 200, {
        available: Boolean(config), providers: config ? [...config.keys.keys()] : [],
        capture: config?.keys.has('firecrawl') ?? false,
      });
      return true;
    }
    if (incoming.method !== 'POST') return reject(405, 'Use POST for Research requests.', {Allow: 'POST'});
    if (!config) return reject(503, 'Research is disabled on this host.');
    if (incoming.headers.origin !== config.origin) return reject(403, 'Open Research from the configured site.');
    if (!authorized(incoming.headers.authorization, config.token)) {
      return reject(401, 'Enter a valid Research access token.', {'WWW-Authenticate': 'Bearer'});
    }
    if (incoming.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
      return reject(415, 'Use application/json for Research requests.');
    }
    if (Number(incoming.headers['content-length']) > maxRequestBytes) return reject(413, 'The Research request is too large.');
    if (active >= 2) return reject(429, 'Research is busy. Wait and try again.', {'Retry-After': '5'});
    active++;
    try {
      let body;
      try { body = await readBody(incoming); } catch (error) { return reject(error.status, error.message); }
      const searching = path === searchPath;
      const parsed = (searching ? searchSchema : captureSchema).safeParse(body);
      if (!parsed.success) return reject(400, 'Check the Research request fields.');
      const data = parsed.data;
      const backend = searching ? data.backend : 'firecrawl';
      if (!config.keys.has(backend)) return reject(409, 'The selected Research provider is unavailable.');
      if (searching && !supportsSearchOptions(backend, data.mode, data.freshness)) {
        return reject(400, 'The selected provider does not support these search options.');
      }
      if (!searching && (!isResearchURL(data.url) || !validTicket(config, data.url, data.ticket))) {
        return reject(403, 'Search again and choose one of the current results to capture.');
      }
      starts = starts.filter(time => Date.now() - time < 60000);
      if (starts.length >= 12) return reject(429, 'Research reached its request limit. Wait and try again.', {'Retry-After': '60'});
      const cancel = new AbortController();
      const disconnected = () => cancel.abort();
      response.once('close', disconnected);
      const deadline = AbortSignal.timeout(searching ? 20000 : 35000);
      const signal = AbortSignal.any([deadline, cancel.signal]);
      try {
        if (response.destroyed) return true;
        starts.push(Date.now());
        if (searching) {
          const connections = {get: provider => ({key: config.keys.get(provider)})};
          const result = await searchWatson(data, connections, signal, request);
          const results = result.results.filter(hit => isResearchURL(hit.url)).map(hit => {
            const url = canonicalURL(hit.url);
            return {...hit, url, ...(config.keys.has('firecrawl') && url.length <= 3000 && {captureTicket: issueTicket(config, url)})};
          });
          reply(response, 200, {...result, results});
        } else {
          reply(response, 200, await captureArticle(data.url, config.keys.get('firecrawl'), signal, request, checkPublicHost));
        }
      } catch {
        if (!cancel.signal.aborted) reply(response, deadline.aborted ? 504 : 502, {
          error: deadline.aborted ? 'Research timed out. Try again.' : 'The Research provider could not complete this request.',
        });
      } finally {
        response.off('close', disconnected);
      }
      return true;
    } finally {
      active--;
    }
  };
}
