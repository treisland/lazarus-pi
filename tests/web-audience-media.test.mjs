import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import test from 'node:test';
import { encodeWav } from '../src/audio-model.mjs';
import { createWebParityProvider } from '../scripts/web-parity-provider.mjs';
import media from '../electron/presentation-media.cjs';

const origin = 'https://example.test';
const watson = 'watson_media_test_token_only_000000';
const research = 'research_media_test_token_only_000000';
const env = {
  PARITY_WEB_ENABLED:'1', PARITY_WEB_AUDIENCE_MEDIA:'1', PARITY_WEB_ORIGIN:origin,
  PARITY_WEB_WATSON_ACCESS_TOKEN:watson, PARITY_WEB_RESEARCH_ACCESS_TOKEN:research,
};

async function setup(t, overrides = {}, audienceMediaOptions = {}) {
  const tempRoot = await mkdtemp(join(tmpdir(), 'lazarus-media-test-'));
  t.after(() => rm(tempRoot, {recursive:true, force:true}));
  const handler = createWebParityProvider({env:{...env, ...overrides}, audienceMediaOptions:{tempRoot, ...audienceMediaOptions}});
  const server = createServer(async (request, response) => {
    if (!await handler(request, response)) response.writeHead(404).end();
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = 'http://127.0.0.1:' + server.address().port + '/api/parity/';
  return {
    tempRoot,
    status: async () => (await fetch(url + 'status')).json(),
    upload(bytes, {kind = 'audio', extension = '.wav', hash, signal, headers} = {}) {
      return fetch(url + 'audience-media', {method:'POST', signal, body:bytes, headers:{
        Origin:origin, Authorization:'Bearer ' + research, 'Content-Type':'application/octet-stream',
        'X-Lazarus-Media-Kind':kind, 'X-Lazarus-Media-Extension':extension, 'X-Lazarus-Media-Start':'0',
        'X-Lazarus-Media-End':'0.25', 'X-Lazarus-Media-Hash':hash ?? createHash('sha256').update(bytes).digest('hex'), ...headers,
      }});
    },
  };
}

const pcm = () => encodeWav([new Float32Array(8000)], 8000);

test('server media is opt-in, lane protected, and checks type, range, size and source hash', async t => {
  const disabled = await setup(t, {PARITY_WEB_AUDIENCE_MEDIA:''});
  assert.equal((await disabled.status()).audienceMedia, undefined);
  assert.equal((await disabled.upload(pcm())).status, 503);
  const app = await setup(t);
  assert.equal((await app.status()).audienceMedia, true);
  assert.equal((await app.upload(pcm(), {headers:{Authorization:'Bearer ' + watson}})).status, 401);
  assert.equal((await app.upload(pcm(), {headers:{Origin:'https://other.example'}})).status, 403);
  assert.equal((await app.upload(pcm(), {headers:{'Content-Type':'application/json'}})).status, 415);
  assert.equal((await app.upload(pcm(), {extension:'.txt'})).status, 400);
  assert.equal((await app.upload(pcm(), {headers:{'X-Lazarus-Media-End':'301'}})).status, 400);
  const mismatch = await app.upload(pcm(), {hash:'0'.repeat(64)});
  assert.equal(mismatch.status, 400);
  assert.match((await mismatch.json()).error, /changed/);
  assert.deepEqual(await readdir(app.tempRoot), []);
});

test('the shared FFmpeg renderer returns only re-encoded bounded clips and cleans uploads', async t => {
  const app = await setup(t);
  const privateMarker = 'PRIVATE_FIXTURE_METADATA';
  for (const {kind, extension, fixture, codec, mime} of [
    {kind:'audio',extension:'.wav',fixture:'sine=frequency=440:duration=1',codec:['-c:a','pcm_s16le'],mime:'audio/wav'},
    {kind:'video',extension:'.webm',fixture:'color=c=red:s=160x120:r=10:d=1',codec:['-c:v','libvpx'],mime:'video/webm'},
  ]) {
    const file = join(app.tempRoot, 'fixture' + extension);
    execFileSync(media.ffmpegPath(), ['-nostdin','-hide_banner','-loglevel','error','-f','lavfi','-i',fixture,
      '-metadata','title=' + privateMarker,...codec,file], {windowsHide:true});
    const original = await readFile(file);
    assert(original.includes(Buffer.from(privateMarker)));
    const response = await app.upload(original, {kind,extension});
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), mime);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('x-lazarus-media-duration'), '0.25');
    const prepared = Buffer.from(await response.arrayBuffer());
    assert(!prepared.includes(Buffer.from(privateMarker)));
    assert(!prepared.equals(original));
    await rm(file);
    assert.deepEqual(await readdir(app.tempRoot), []);
  }
});

test('disconnect aborts active media preparation and removes its approved upload', async t => {
  let started, stopped;
  const running = new Promise(resolve => { started = resolve; });
  const aborted = new Promise(resolve => { stopped = resolve; });
  const app = await setup(t, {}, {render: async ({signal}) => {
    started();
    await once(signal, 'abort');
    stopped();
    signal.throwIfAborted();
  }});
  const cancel = new AbortController();
  const result = assert.rejects(app.upload(pcm(), {signal:cancel.signal}), /abort/i);
  await running;
  cancel.abort();
  await result;
  await aborted;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (!(await readdir(app.tempRoot)).length) break;
    await delay(10);
  }
  assert.deepEqual(await readdir(app.tempRoot), []);
});
