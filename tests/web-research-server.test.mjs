import assert from 'node:assert/strict';
import {createHash, createHmac} from 'node:crypto';
import {once} from 'node:events';
import {createServer} from 'node:http';
import test from 'node:test';
import {createWebResearchHandler} from '../scripts/web-research-server.mjs';

const origin = 'https://cases.example.com';
const token = 'browser-research-access-token-0001';
const braveKey = 'test-brave-provider-key';
const firecrawlKey = 'test-firecrawl-provider-key';
const env = {
  RESEARCH_WEB_ENABLED: '1',
  RESEARCH_WEB_ORIGIN: origin,
  RESEARCH_WEB_ACCESS_TOKEN: token,
  RESEARCH_WEB_BRAVE_KEY: braveKey,
  RESEARCH_WEB_FIRECRAWL_KEY: firecrawlKey,
};
const query = {backend: 'brave', query: 'harbor archive', limit: 8, mode: 'news', freshness: 'day', domain: 'example.com'};
const article = 'https://example.com/log';

async function host(t, options) {
  const handler = createWebResearchHandler(options);
  const server = createServer(async (request, response) => {
    if (!await handler(request, response)) response.writeHead(404).end();
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    const closed = once(server, 'close');
    server.close();
    server.closeAllConnections();
    await closed;
  });
  return 'http://127.0.0.1:' + server.address().port;
}

function post(url, route, data, headers = {}, options = {}) {
  return fetch(url + '/api/research/' + route, {
    method: 'POST',
    headers: {Origin: origin, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...headers},
    body: typeof data === 'string' ? data : JSON.stringify(data), ...options,
  });
}

const result = (url = article) => ({url, title: 'Harbor archive', description: 'From the harbor register.', age: '2026-01-01'});

test('disabled status and invalid configuration keep Research separate from static editing', async t => {
  const url = await host(t, {env: {}, request: () => assert.fail('Disabled Research reached a provider')});
  const status = await fetch(url + '/api/research/status');
  assert.equal(status.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await status.json(), {available: false, providers: [], capture: false});
  assert.equal((await post(url, 'search', query)).status, 503);
  assert.equal((await fetch(url + '/elsewhere')).status, 404);
  assert.throws(() => createWebResearchHandler({env: {...env, RESEARCH_WEB_ORIGIN: 'http://remote.example.com'}}), /HTTPS origin/);
  assert.throws(() => createWebResearchHandler({env: {...env, RESEARCH_WEB_ACCESS_TOKEN: 'short-secret'}}), error =>
    /ACCESS_TOKEN/.test(error.message) && !error.message.includes('short-secret'));
});

test('search validates input and uses only fixed endpoints and server-held keys', async t => {
  const calls = [];
  const url = await host(t, {env, request: async (destination, options) => {
    calls.push({destination, options});
    if (destination.hostname === 'api.firecrawl.dev') return Response.json({data: {web: [result()]}});
    return Response.json({results: [result(), result('https://sub.example.com/log'), result('https://example.com.evil.com/log')]});
  }});
  const status = await (await fetch(url + '/api/research/status')).json();
  assert.deepEqual(status, {available: true, providers: ['brave', 'firecrawl'], capture: true});
  assert.equal((await post(url, 'search', query, {Origin: 'https://other.example.com'})).status, 403);
  assert.equal((await post(url, 'search', query, {Authorization: 'Bearer ' + 'x'.repeat(32)})).status, 401);
  assert.equal((await post(url, 'search', query, {'Content-Type': 'text/plain'})).status, 415);
  assert.equal((await post(url, 'search', 'x'.repeat(12500))).status, 413);
  assert.equal((await post(url, 'search', {...query, backend: 'model'})).status, 400);
  assert.equal((await post(url, 'search', {...query, freshness: 'hour'})).status, 400);
  assert.equal((await post(url, 'search', {...query, endpoint: 'https://external.example.com'})).status, 400);
  assert.equal(calls.length, 0);
  const brave = await (await post(url, 'search', query)).json();
  assert.deepEqual(brave.results.map(hit => hit.url), [article, 'https://sub.example.com/log']);
  assert.match(brave.results[0].captureTicket, /^\d+\.[A-Za-z0-9_-]{43}$/);
  assert.equal(calls[0].destination.origin, 'https://api.search.brave.com');
  assert.equal(calls[0].destination.pathname, '/res/v1/news/search');
  assert.equal(calls[0].destination.searchParams.get('q'), 'harbor archive site:example.com');
  assert.equal(calls[0].destination.searchParams.get('freshness'), 'pd');
  assert.equal(calls[0].options.headers['X-Subscription-Token'], braveKey);
  assert.equal(calls[0].options.redirect, 'error');
  const firecrawl = await (await post(url, 'search', {...query, backend: 'firecrawl', mode: 'web', freshness: 'hour'})).json();
  assert.equal(firecrawl.results.length, 1);
  assert.equal(calls[1].destination.href, 'https://api.firecrawl.dev/v2/search');
  assert.equal(calls[1].options.headers.Authorization, 'Bearer ' + firecrawlKey);
  assert.equal(JSON.parse(calls[1].options.body).tbs, 'qdr:h');
  assert(!JSON.stringify([status, brave, firecrawl]).includes(braveKey));
  assert(!JSON.stringify([status, brave, firecrawl]).includes(firecrawlKey));
});

test('only a signed recent public result can be captured through fixed Firecrawl', async t => {
  const calls = [];
  const resolved = [];
  let effective = 'https://example.com/updated-log#fragment';
  const url = await host(t, {env, checkPublicHost: async value => { resolved.push(value); }, request: async (destination, options) => {
    if (destination instanceof URL) {
      return Response.json({web: {results: [
        result(article + '?utm_source=tracker#headline'), result('http://127.0.0.1/hidden'), result('https://demo.local/hidden'),
        result('https://[fd00::1]/hidden'), result('https://example.com:9443/hidden'),
        result('https://domain.example/hidden'), result('https://example.com/?access_token=private'),
      ]}});
    }
    calls.push({destination, options});
    return Response.json({data: {markdown: ' Reviewed article text ', metadata: {title: 'Updated log', sourceURL: article, url: effective}}});
  }});
  const hits = (await (await post(url, 'search', {...query, domain: '', mode: 'web'})).json()).results;
  assert.deepEqual(hits.map(hit => hit.url), [article]);
  const ticket = hits[0].captureTicket;
  assert.equal((await post(url, 'capture', {url: 'https://example.com/other', ticket})).status, 403);
  assert.equal((await post(url, 'capture', {url: 'http://127.0.0.1/', ticket})).status, 403);
  const expires = String(Date.now() + 5000);
  const forged = createHmac('sha256', token)
    .update(JSON.stringify(['browser-research-capture-v1', origin, article, expires])).digest('base64url');
  assert.equal((await post(url, 'capture', {url: article, ticket: expires + '.' + forged})).status, 403);
  const prior = String(Date.now() - 5000);
  const expired = createHmac('sha256', firecrawlKey)
    .update(JSON.stringify(['browser-research-capture-v1', origin, article, prior])).digest('base64url');
  assert.equal((await post(url, 'capture', {url: article, ticket: prior + '.' + expired})).status, 403);
  assert.equal(calls.length, 0);
  const captured = await (await post(url, 'capture', {url: article, ticket})).json();
  assert.equal(captured.url, 'https://example.com/updated-log');
  assert.equal(captured.title, 'Updated log');
  assert.equal(captured.text, 'Reviewed article text');
  assert.equal(captured.version, createHash('sha256').update(captured.text).digest('hex'));
  assert(Number.isFinite(Date.parse(captured.capturedAt)));
  assert.deepEqual(resolved, [article, 'https://example.com/updated-log']);
  assert.equal(calls[0].destination, 'https://api.firecrawl.dev/v2/scrape');
  assert.equal(calls[0].options.redirect, 'error');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer ' + firecrawlKey);
  assert.deepEqual(JSON.parse(calls[0].options.body), {url: article, formats: ['markdown'], onlyMainContent: true, timeout: 25000});
  effective = 'http://192.168.0.1/';
  assert.equal((await post(url, 'capture', {url: article, ticket})).status, 502);
  assert(!resolved.includes(effective));
});

test('provider errors are redacted and disconnect aborts the provider request', async t => {
  let resolveStarted, resolveAborted;
  const started = new Promise(resolve => { resolveStarted = resolve; });
  const aborted = new Promise(resolve => { resolveAborted = resolve; });
  const url = await host(t, {env, request(_destination, options) {
    if (new URL(_destination).searchParams.get('q').startsWith('fail')) throw Error(braveKey);
    resolveStarted();
    return new Promise((_, reject) => options.signal.addEventListener('abort', () => {
      resolveAborted();
      reject(options.signal.reason);
    }, {once: true}));
  }});
  const failed = await post(url, 'search', {...query, query: 'fail'});
  assert.equal(failed.status, 502);
  assert(!(await failed.text()).includes(braveKey));
  const controller = new AbortController();
  const pending = post(url, 'search', query, {}, {signal: controller.signal});
  await started;
  controller.abort();
  await assert.rejects(pending, {name: 'AbortError'});
  await aborted;
});

test('provider concurrency and rolling request limits are enforced together', async t => {
  let calls = 0;
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let ready;
  const readyForLimit = new Promise(resolve => { ready = resolve; });
  const url = await host(t, {env, async request() {
    calls++;
    if (calls === 2) ready();
    await gate;
    return Response.json({results: []});
  }});
  try {
    const pending = [post(url, 'search', query), post(url, 'search', query)];
    await readyForLimit;
    const busy = await post(url, 'search', query);
    assert.equal(busy.status, 429);
    assert.equal(busy.headers.get('retry-after'), '5');
    release();
    assert.deepEqual((await Promise.all(pending)).map(response => response.status), [200, 200]);
    for (let index = 0; index < 10; index++) assert.equal((await post(url, 'search', query)).status, 200);
    const limit = await post(url, 'search', query);
    assert.equal(limit.status, 429);
    assert.equal(limit.headers.get('retry-after'), '60');
    assert.equal(calls, 12);
  } finally {
    release();
  }
});
