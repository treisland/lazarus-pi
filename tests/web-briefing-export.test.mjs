import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import media from '../electron/presentation-media.cjs';
import { createWebParityProvider } from '../scripts/web-parity-provider.mjs';

const origin = 'https://briefing.example.test';
const watson = 'watson_briefing_test_token_only_000000';
const research = 'research_briefing_test_token_only_000000';
const timestamp = '2025-02-11T16:00:00.000Z';
const briefing = {
  version:1, id:'briefing-test', title:'Harbor <briefing>', createdAt:timestamp, updatedAt:timestamp,
  question:'¿Qué cambió?', summary:'El horario cambió.', privateContext:true, citations:[], sources:[],
  cards:[
    {label:'Case briefing', text:'La reunión cambió.'},
    {label:'Watson findings', text:'Revisamos el horario.'},
    {label:'End of briefing', text:'Verifique la nueva fecha.'},
  ],
};
const input = {caseId:'case-test', briefing, format:'html'};
const marker = 'PRIVATE_FIXTURE_METADATA';

function makeAudio() {
  return execFileSync(media.ffmpegPath(), ['-nostdin','-hide_banner','-loglevel','error','-f','lavfi',
    '-i','sine=frequency=440:duration=0.25','-metadata','title=' + marker,'-c:a','libmp3lame','-f','mp3','pipe:1'],
  {windowsHide:true}).toString('base64');
}

async function setup(t, enabled = true) {
  const route = createWebParityProvider({env:{
    PARITY_WEB_ENABLED:'1', PARITY_WEB_AUDIENCE_MEDIA:enabled ? '1' : '', PARITY_WEB_ORIGIN:origin,
    PARITY_WEB_WATSON_ACCESS_TOKEN:watson, PARITY_WEB_RESEARCH_ACCESS_TOKEN:research,
  }});
  const server = createServer(route).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  const url = 'http://127.0.0.1:' + server.address().port + '/api/parity/';
  return {
    status:async () => (await fetch(url + 'status')).json(),
    post(value, token = watson) {
      return fetch(url + 'briefing-export', {method:'POST', body:JSON.stringify({input:value}), headers:{
        Origin:origin, Authorization:'Bearer ' + token, 'Content-Type':'application/json',
      }});
    },
  };
}

test('briefing export is opt-in, requires the Watson token and checks clip case and audio', async t => {
  const disabled = await setup(t, false);
  assert.equal((await disabled.status()).briefingExport, undefined);
  assert.equal((await disabled.post(input)).status, 503);
  const app = await setup(t);
  assert.equal((await app.status()).briefingExport, true);
  assert.equal((await app.post(input, research)).status, 401);
  assert.equal((await app.post({...input, format:'mp3'})).status, 400);
  const audio = makeAudio();
  const clips = briefing.cards.map(card => ({caseId:input.caseId, voice:'my-voice', text:card.text, audio}));
  assert.equal((await app.post({...input, clips:clips.map(clip => ({...clip, caseId:'different-case'}))})).status, 400);
  assert.equal((await app.post({...input, clips:[...clips].reverse()})).status, 400);
  assert.equal((await app.post({...input, soundtrack:'YWJjZA=='})).status, 400);
  assert.equal((await app.post({...input, format:'vtt', clips, soundtrack:audio})).status, 400);
});

test('exports private HTML, MP3 and multilingual VTT and strips optional soundtrack metadata', async t => {
  const app = await setup(t);
  const audio = makeAudio();
  assert(Buffer.from(audio,'base64').includes(marker));
  const clips = briefing.cards.map(card => ({caseId:input.caseId, voice:'my-voice', text:card.text, audio}));
  const onlyHtml = (await (await app.post(input)).json()).result;
  assert.doesNotMatch(Buffer.from(onlyHtml.data,'base64').toString(), /<audio/);
  const html = (await (await app.post({...input, clips, soundtrack:audio})).json()).result;
  assert.equal(html.mime, 'text/html');
  assert.equal(html.filename, 'Harbor briefing - briefing.html');
  const document = Buffer.from(html.data,'base64').toString();
  assert.match(document, /Content-Security-Policy/);
  assert.match(document, /Harbor &lt;briefing&gt;/);
  const embedded = [...document.matchAll(/src="data:audio\/mpeg;base64,([^"]+)"/g)];
  assert.equal(embedded.length, 2);
  for (const [,data] of embedded) assert(!Buffer.from(data,'base64').includes(marker));
  const vtt = (await (await app.post({...input, format:'vtt', clips})).json()).result;
  assert.equal(vtt.mime, 'text/vtt');
  assert.match(Buffer.from(vtt.data,'base64').toString(), /^WEBVTT\n[\s\S]*Revisamos el horario/);
  const mp3 = (await (await app.post({...input, format:'mp3', clips})).json()).result;
  assert.equal(mp3.mime, 'audio/mpeg');
  assert.equal(Buffer.from(mp3.data,'base64').subarray(0,3).toString(), 'ID3');
});
