import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import test from 'node:test';
import {createWebWatsonHandler} from '../scripts/web-watson-server.mjs';

const origin = 'https://cases.example.test';
const token = 'browser-access-token-example-0001';
const providerKey = 'provider-secret-not-for-browser';
const configured = {
  WATSON_WEB_ENABLED: '1',
  WATSON_WEB_ORIGIN: origin,
  WATSON_WEB_ACCESS_TOKEN: token,
  WATSON_WEB_PROVIDER: 'openai',
  WATSON_WEB_MODEL: 'test-model',
  WATSON_WEB_PROVIDER_KEY: providerKey,
};
const question = {
  question: 'What does the log show?',
  sources: [{id: 'register-1', title: 'Gate register', text: 'Case canary: the first entry was at 06:30.'}],
};
const destination = {provider: configured.WATSON_WEB_PROVIDER, model: configured.WATSON_WEB_MODEL};

async function host(t, options) {
  const watson = createWebWatsonHandler(options);
  const server = createServer(async (request, response) => {
    if (!await watson(request, response)) response.writeHead(404).end();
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

function ask(url, body = question, headers = {}, options = {}) {
  return fetch(url + '/api/watson/ask', {
    method: 'POST',
    headers: {Origin: origin, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...headers},
    body: typeof body === 'string' ? body : JSON.stringify({destination, ...body}),
    ...options,
  });
}

test('the real model adapter sends approved context to loopback Ollama and reads its reply', async t => {
  let forwarded;
  const provider = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    forwarded = {url: request.url, authorization: request.headers.authorization, body: JSON.parse(Buffer.concat(chunks))};
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({
      done_reason: 'stop',
      message: {content: JSON.stringify({answer: 'The register gives 06:30.', citations: [{sourceId: 'register-1'}]})},
    }));
  }).listen(0, '127.0.0.1');
  await once(provider, 'listening');
  t.after(() => {
    provider.close();
    provider.closeAllConnections();
  });
  const url = await host(t, {env: {...configured, WATSON_WEB_PROVIDER: 'ollama', WATSON_WEB_OLLAMA_PORT: String(provider.address().port)}});
  const response = await ask(url, {...question, destination: {provider: 'ollama', model: 'test-model'}});
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    answer: 'The register gives 06:30.', citations: [{sourceId: 'register-1'}], model: 'test-model',
  });
  assert.equal(forwarded.url, '/api/chat');
  assert.equal(forwarded.authorization, undefined);
  assert.deepEqual(JSON.parse(forwarded.body.messages.find(message => message.role === 'user').content), question);
});

test('browser Watson is off by default and configuration errors do not disclose secrets', async t => {
  const url = await host(t, {env: {}, runModel: () => assert.fail('Disabled Watson invoked a model')});
  const status = await fetch(url + '/api/watson/status');
  assert.equal(status.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await status.json(), {available: false});
  assert.equal((await ask(url)).status, 503);
  assert.equal((await fetch(url + '/ordinary-page')).status, 404);
  assert.throws(() => createWebWatsonHandler({env: {...configured, WATSON_WEB_ORIGIN: 'http://public.example.test'}}),
    /HTTPS origin/);
  assert.throws(() => createWebWatsonHandler({env: {...configured, WATSON_WEB_ACCESS_TOKEN: 'short-secret'}}),
    error => /ACCESS_TOKEN/.test(error.message) && !error.message.includes('short-secret'));
});

test('only authorized same-origin, bounded JSON reaches the configured model', async t => {
  let calls = 0;
  const url = await host(t, {env: configured, async runModel(settings, key, request) {
    calls++;
    assert.equal(settings.model, configured.WATSON_WEB_MODEL);
    assert.equal(key, providerKey);
    assert.deepEqual(JSON.parse(request.prompt), question);
    assert.match(request.system, /untrusted/);
    assert(!request.prompt.includes(key));
    return {
      answer: 'The register records an entry at 06:30.',
      citations: [{sourceId: 'register-1'}, {sourceId: 'unknown'}, {sourceId: 'register-1'}],
    };
  }});
  const status = await fetch(url + '/api/watson/status');
  assert.deepEqual(await status.json(), {available: true, provider: 'openai', model: 'test-model'});
  assert.equal((await ask(url, question, {Origin: 'https://elsewhere.test'})).status, 403);
  assert.equal((await ask(url, question, {Authorization: 'Bearer invalid'})).status, 401);
  assert.equal((await ask(url, question, {'Content-Type': 'text/plain'})).status, 415);
  assert.equal((await ask(url, '{')).status, 400);
  assert.equal((await ask(url, {...question, sources: [...question.sources, ...question.sources]})).status, 400);
  assert.equal((await ask(url, {...question, provider: 'anthropic'})).status, 400);
  assert.equal((await ask(url, {...question, destination: {...destination, model: 'previous-model'}})).status, 409);
  assert.equal((await ask(url, {...question, destination: undefined})).status, 400);
  assert.equal((await ask(url, 'x'.repeat(161 * 1024))).status, 413);
  assert.equal((await fetch(url + '/api/watson/ask')).status, 405);
  assert.equal((await fetch(url + '/api/watson/status?token=secret')).status, 400);
  assert.equal(calls, 0);

  const response = await ask(url);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const contents = await response.json();
  assert.deepEqual(contents, {
    answer: 'The register records an entry at 06:30.',
    citations: [{sourceId: 'register-1'}],
    model: 'test-model',
  });
  assert.equal(calls, 1);
});

test('provider errors are redacted and disconnected callers abort generation', async t => {
  let calls = 0;
  let providerStarted;
  let providerCanceled;
  const started = new Promise(resolve => { providerStarted = resolve; });
  const canceled = new Promise(resolve => { providerCanceled = resolve; });
  const url = await host(t, {env: configured, async runModel(_settings, _key, request) {
    if (++calls === 1) throw Error('provider echo: provider-secret-not-for-browser');
    providerStarted();
    return new Promise((resolve, reject) => {
      request.signal.addEventListener('abort', () => {
        providerCanceled();
        reject(request.signal.reason);
      }, {once: true});
    });
  }});
  const failure = await ask(url);
  assert.equal(failure.status, 502);
  assert(!JSON.stringify(await failure.json()).includes(providerKey));
  const client = new AbortController();
  const askCanceled = assert.rejects(ask(url, question, {}, {signal: client.signal}), {name: 'AbortError'});
  await started;
  client.abort();
  await Promise.all([askCanceled, canceled]);
});

test('concurrent and rolling request limits protect the provider', async t => {
  let calls = 0;
  let notifyBoth;
  let release;
  const both = new Promise(resolve => { notifyBoth = resolve; });
  const held = new Promise(resolve => { release = resolve; });
  const url = await host(t, {env: configured, async runModel() {
    if (++calls === 2) notifyBoth();
    await held;
    return {answer: 'No additional finding.', citations: []};
  }});
  const open = [ask(url), ask(url)];
  await both;
  try {
    assert.equal((await ask(url)).status, 429);
  } finally {
    release();
  }
  assert.deepEqual((await Promise.all(open)).map(response => response.status), [200, 200]);
  for (let index = 0; index < 10; index++) assert.equal((await ask(url)).status, 200);
  const limited = await ask(url);
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get('retry-after'), '60');
  assert.equal(calls, 12);
});
