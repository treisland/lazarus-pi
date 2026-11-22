import assert from 'node:assert/strict';
import test from 'node:test';
import {createBrowserProviderClient} from '../src/web-provider-settings.mjs';

function profile() {
  const records = new Map();
  return {
    getItem(key) { return records.get(key) ?? null; },
    setItem(key, value) { records.set(key, value); },
    removeItem(key) { records.delete(key); },
  };
}

test('personal provider settings persist in one browser profile without exposing raw keys to settings', async () => {
  const storage = profile();
  const client = createBrowserProviderClient({storage});
  await client.saveGumshoeConnection({provider: 'openai', model: 'test-model', key: 'FIRST_PROFILE_KEY'});
  await client.saveGumshoeConnection({provider: 'brave', key: 'BRAVE_KEY'});
  const reopened = createBrowserProviderClient({storage});
  assert.deepEqual(await reopened.gumshoeConnections(), {
    openai: {provider: 'openai', model: 'test-model', hasKey: true},
    brave: {provider: 'brave', hasKey: true},
  });
  assert.deepEqual(await createBrowserProviderClient({storage: profile()}).gumshoeConnections(), {});
  await reopened.saveGumshoeConnection({provider: 'openai', model: 'updated-model'});
  assert.equal((await reopened.gumshoeConnections()).openai.hasKey, true);
  await reopened.saveGumshoeConnection({provider: 'openai', model: 'updated-model', removeKey: true});
  assert.equal((await reopened.gumshoeConnections()).openai.hasKey, false);
  await assert.rejects(reopened.saveGumshoeConnection({provider: 'ollama', model: 'fixture', port: 65536}), /valid Ollama port/);
  await assert.rejects(reopened.saveGumshoeConnection({provider: 'brave', key: 'bad\nkey'}), /valid API key/);
});

test('the shared transport sends only the selected provider record and reads progress from NDJSON', async () => {
  let submitted;
  const client = createBrowserProviderClient({
    storage: profile(),
    async fetcher(url, request) {
      assert.equal(url, '/api/parity/run');
      assert.equal(request.redirect, 'error');
      assert.equal(request.headers.Authorization, undefined);
      submitted = JSON.parse(request.body);
      const encoder = new TextEncoder();
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(encoder.encode('{"progr'));
          controller.enqueue(encoder.encode('ess":{"message":"Reviewing"}}\n{"result":{"answer":"Ready"}}\n'));
          controller.close();
        },
      });
      return new Response(body, {headers: {'Content-Type': 'application/x-ndjson'}});
    },
  });
  await client.saveGumshoeConnection({provider: 'openai', model: 'test-model', key: 'APPROVED_KEY'});
  await client.saveGumshoeConnection({provider: 'brave', key: 'UNRELATED_KEY'});
  const progress = [];
  assert.deepEqual(await client.request('run', {question: 'Question'}, {
    providers: ['openai'], onProgress: update => progress.push(update),
  }), {answer: 'Ready'});
  assert.deepEqual(progress, [{message: 'Reviewing'}]);
  assert.deepEqual(submitted, {input: {question: 'Question'}, connections: {openai: {model: 'test-model', key: 'APPROVED_KEY'}}});
});

test('service discovery handles a static origin and denied credentials point to browser access settings', async () => {
  const client = createBrowserProviderClient({
    storage: profile(),
    async fetcher(url) {
      return url.endsWith('/status') ? new Response('<html></html>') : new Response('{}', {status: 401});
    },
  });
  assert.deepEqual(await client.status(), {available: false});
  await assert.rejects(client.request('test', {provider: 'openai'}), /Browser service access/);
});

test('operator credentials survive reload in one tab and remain isolated by request lane', async () => {
  const watson = 'watson-test-token-only-000000000001', research = 'research-test-token-only-000000000002';
  const calls = [], storage = profile(), session = profile();
  const fetcher = async (url, request) => {
    calls.push([url, request.headers.Authorization, request.headers['X-Lazarus-Watson-Token']]);
    return Response.json({result: true});
  };
  const client = createBrowserProviderClient({storage, session, fetcher});
  client.setAccessToken('watson', watson);
  assert.throws(() => client.setAccessToken('research', watson), /different access tokens/);
  client.setAccessToken('research', research);
  await client.gumshoeModels();
  await client.testGumshoe('firecrawl');
  await client.request('attachment-image', {});
  await client.request('jobs', {task: 'capture', output: ['capture']});
  await client.request('jobs', {task: 'capture', output: ['capture'], discovery: {backend: 'model'}});
  await client.request('jobs', {task: 'review', output: ['capture', 'claim']});
  const refreshed = createBrowserProviderClient({storage, session, fetcher});
  await refreshed.request('search', {});
  await refreshed.gumshoeModels();
  refreshed.setAccessToken('research', '');
  await createBrowserProviderClient({storage, session, fetcher}).request('search', {});
  await createBrowserProviderClient({storage, session: profile(), fetcher}).gumshoeModels();
  assert.deepEqual(calls, [
    ['/api/parity/models', 'Bearer ' + watson, undefined],
    ['/api/parity/test', 'Bearer ' + research, undefined],
    ['/api/parity/attachment-image', 'Bearer ' + research, undefined],
    ['/api/parity/jobs', 'Bearer ' + research, undefined],
    ['/api/parity/jobs', 'Bearer ' + research, watson],
    ['/api/parity/jobs', 'Bearer ' + research, watson],
    ['/api/parity/search', 'Bearer ' + research, undefined],
    ['/api/parity/models', 'Bearer ' + watson, undefined],
    ['/api/parity/search', undefined, undefined],
    ['/api/parity/models', undefined, undefined],
  ]);
});

test('scheduled job permissions can detect provider and access-token changes without exposing them', async () => {
  const storage = profile();
  const client = createBrowserProviderClient({storage});
  const initial = client.webJobConnectionStamp();
  client.setAccessToken('research', 'research-test-token-only-000000000002');
  const withAccess = client.webJobConnectionStamp();
  assert.equal(typeof initial, 'number');
  assert.notEqual(withAccess, initial);
  assert.equal(client.webJobConnectionStamp(), withAccess);
  await createBrowserProviderClient({storage}).saveGumshoeConnection({provider:'firecrawl', key:'TEST_PROFILE_KEY'});
  assert.notEqual(client.webJobConnectionStamp(), withAccess);
});
