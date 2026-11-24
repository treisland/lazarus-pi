import assert from 'node:assert/strict';
import {once} from 'node:events';
import {createServer} from 'node:http';
import test from 'node:test';
import {createWebParityProvider} from '../scripts/web-parity-provider.mjs';

const origin = 'https://example.test';
const token = 'watson_access_token_for_fixture_only';
const researchToken = 'research_access_token_for_fixture_only';
const env = {PARITY_WEB_ENABLED:'1', PARITY_WEB_ORIGIN:origin,
  PARITY_WEB_WATSON_ACCESS_TOKEN:token, PARITY_WEB_RESEARCH_ACCESS_TOKEN:researchToken};

async function serve(t, handler) {
  const server = createServer(handler).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  return 'http://127.0.0.1:' + server.address().port;
}

async function harness(t, configuration) {
  const handle = createWebParityProvider({env:configuration});
  const url = await serve(t, async (request, response) => {
    if (!await handle(request, response)) response.writeHead(404).end();
  });
  return {
    status: async () => (await fetch(url + '/api/parity/status')).json(),
    post: (operation, input, options = {}) => fetch(url + '/api/parity/' + operation, {
      method:'POST',
      headers:{Origin:origin, ...(options.token !== null && {Authorization:'Bearer ' + (options.token ?? token)}), 'Content-Type':'application/json', ...options.headers},
      body:JSON.stringify({input, connections:options.connections, project:options.project}),
    }),
  };
}

test('parity provider endpoints are optional and protected by origin and operator token', async t => {
  const disabled = await harness(t, {});
  assert.deepEqual(await disabled.status(), {available:false, requiresAccessToken:false,
    requiresWatsonAccessToken:false, requiresResearchAccessToken:false});
  assert.equal((await disabled.post('models', {})).status, 503);
  assert.throws(() => createWebParityProvider({env:{...env, PARITY_WEB_WATSON_ACCESS_TOKEN:'short'}}), /base64url/);
  assert.throws(() => createWebParityProvider({env:{...env, PARITY_WEB_RESEARCH_ACCESS_TOKEN:token}}), /distinct/);
  assert.throws(() => createWebParityProvider({env:{...env, PARITY_WEB_OLLAMA_URL:'http://localhost/private'}}), /origin/);

  const app = await harness(t, env);
  assert.deepEqual(await app.status(), {available:true, requiresAccessToken:true, requiresWatsonAccessToken:true,
    requiresResearchAccessToken:true, ollamaPort:11434});
  assert.equal((await app.post('models', {}, {headers:{Origin:'https://different.example'}})).status, 403);
  assert.equal((await app.post('models', {}, {headers:{Authorization:'Bearer wrong'}})).status, 401);
  assert.equal((await app.post('models', {}, {token:researchToken})).status, 401);
  assert.equal((await app.post('search', {}, {token})).status, 401);
  assert.equal((await app.post('test', {provider:'openai'}, {token:researchToken})).status, 401);
  assert.equal((await app.post('jobs', {task:'claims', output:['claims']}, {token:researchToken})).status, 401);
  assert.equal((await app.post('models', {}, {connections:{ollama:{key:'secret', ollamaBaseURL:'http://localhost'}}})).status, 400);
  const failure = await app.post('test', {provider:'openai'});
  assert.equal(failure.status, 502);
  assert(!JSON.stringify(await failure.json()).includes(token));
});

test('HTTPS relay tokens are optional and checked independently', async t => {
  for (const [watson, research] of [['', ''], [token, ''], ['', researchToken]]) {
    const app = await harness(t, {...env, PARITY_WEB_WATSON_ACCESS_TOKEN:watson, PARITY_WEB_RESEARCH_ACCESS_TOKEN:research});
    const {requiresWatsonAccessToken, requiresResearchAccessToken} = await app.status();
    assert.equal(requiresWatsonAccessToken, Boolean(watson));
    assert.equal(requiresResearchAccessToken, Boolean(research));
    for (const [provider, required] of [['openai', watson], ['brave', research]]) {
      const response = await app.post('test', {provider}, {token:null});
      assert.equal(response.status, required ? 401 : 502);
      if (!required) assert.match((await response.json()).error, /provider key/i);
    }
    assert.equal((await app.post('test', {provider:'openai'}, {token:null, headers:{Origin:'https://other.test'}})).status, 403);
    if (!watson) assert.deepEqual(await (await app.post('models', {}, {token:null})).json(), {result:[]});
  }
});

test('the shared model uses the configured service for chat, reviewable drafts, extraction and briefings', async t => {
  const transcript = 'The gate log records Maya at the east gate.';
  const seen = [];
  const provider = await serve(t, async (request, response) => {
    seen.push(request.url);
    response.setHeader('Content-Type','application/json');
    if (request.url === '/api/tags') {
      response.end(JSON.stringify({models:[{name:'fixture'}, {name:'remote:cloud'}]}));
      return;
    }
    assert.equal(request.url, '/api/chat');
    assert.equal(request.headers.authorization, undefined);
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const input = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    assert.equal(input.model, 'fixture');
    const prompt = input.messages.find(row => row.role === 'user').content;
    const system = input.messages.find(row => row.role === 'system').content;
    const citation = {sourceId:'S1', quote:transcript};
    const result = prompt === 'Set the value of ready to true.' ? {ready:true}
      : prompt.includes('"source"') ? {items:[{kind:'person', title:'Maya', passage:transcript, date:null}]}
      : system.startsWith('Structure an investigation briefing') ? {slides:Array.from({length:3}, () => ({
        headline:'East gate', context:'The gate log records Maya.', narration:transcript, citationIndex:0,
      }))}
      : system.startsWith('Check whether') ? {reviews:[{index:0,supported:true,reason:'Supported by gate log.'}]}
      : system.startsWith('You are the board planner') ? {cards:[{ref:'D1',type:'note'}],connections:[]}
      : prompt.includes('"mode":"investigate"') ? {summary:'The gate log reports Maya.', citations:[citation],
        drafts:[{kind:'evidence',title:'Gate entry',text:transcript,date:null,targetSourceId:null,citations:[citation]}]}
      : {summary:'Maya was reported at the east gate [S1].', citations:[citation], followups:[]};
    response.end(JSON.stringify({done_reason:'stop', message:{content:JSON.stringify(result)}}));
  });
  const app = await harness(t, {...env, PARITY_WEB_OLLAMA_URL:provider});
  const connections = {ollama:{model:'fixture', port:12345}};
  assert.deepEqual(await (await app.post('models', {port:1})).json(), {result:['fixture']});
  assert.deepEqual(await (await app.post('test', {provider:'ollama'}, {connections})).json(), {result:true});
  const extraction = await (await app.post('extract', {provider:'ollama', model:'fixture', text:transcript}, {connections})).json();
  assert.equal(extraction.result.items[0].title, 'Maya');
  assert.equal(extraction.result.items[0].passage, transcript);
  const runInput = {provider:'ollama', question:'Who was there?', mode:'chat', urls:[], firecrawl:false,
    sources:[{title:'Gate log', text:transcript}]};
  const chat = await app.post('run', runInput, {connections});
  assert.match(chat.headers.get('content-type'), /application\/x-ndjson/);
  const events = (await chat.text()).trim().split('\n').map(line => JSON.parse(line));
  assert(events.some(event => event.progress?.stage === 'collect'));
  assert.equal(events.at(-1).result.citations[0].quote, transcript);
  const draft = await app.post('run', {...runInput, mode:'investigate'}, {connections});
  const draftEvents = (await draft.text()).trim().split('\n').map(line => JSON.parse(line));
  assert(draftEvents.some(event => event.progress?.stage === 'organize'));
  assert.equal(draftEvents.at(-1).result.drafts[0].supported, true);
  assert.equal(draftEvents.at(-1).result.drafts[0].citations[0].quote, transcript);
  const briefing = await (await app.post('briefing', {provider:'ollama', model:'fixture', question:runInput.question,
    summary:'The gate log reports Maya.', citations:[{title:'Gate log', quote:transcript}]}, {connections})).json();
  assert.equal(briefing.result.length, 3);
  assert.equal(briefing.result[0].citationIndex, 0);
  assert.deepEqual(seen, ['/api/tags', ...Array(7).fill('/api/chat')]);
});

test('the desktop capture-only job collects a supplied excerpt without credentials', async t => {
  const app = await harness(t, env);
  const job = await app.post('jobs', {resources:[{id:'note',kind:'text',title:'Review excerpt',value:'A clip from the case notes.'}],
    provider:'',goal:'',instructions:'',task:'capture',output:['capture'],previous:[],targets:[]}, {token:researchToken});
  const events = (await job.text()).trim().split('\n').map(line => JSON.parse(line));
  assert(events.some(event => typeof event.progress === 'string'));
  assert.equal(events.at(-1).result.captures[0].text, 'A clip from the case notes.');
  assert.equal(events.at(-1).result.captures[0].private, true);
});

test('capture-only jobs retain source qualification rules with the bounded case subset', async t => {
  const app = await harness(t, env);
  const source = {id:'register',kind:'url',title:'Verified gate register',url:'https://example.org/register',
    fieldValues:{verification:['verified']},assessment:{sourceType:'official-record',rating:4,reason:'Original register'},
    webCaptures:[{url:'https://example.org/register',text:'No departures were logged.'}]};
  const recordFields = [{id:'verification', scope:'source', mode:'single', name:'Verification',
    semantic:'source-verification',options:[{id:'verified', name:'Verified', semantic:'verified'}]}];
  const job = await app.post('jobs', {resources:[{id:'linked',kind:'source',title:source.title,value:source.id}],
    provider:'',goal:'',instructions:'',task:'capture',output:['capture'],previous:[],targets:[],
    sourceRules:{verifiedOnly:true,minRating:4,approvedDomains:[]}},
  {token:researchToken, project:{sources:[source],recordFields}});
  const events = (await job.text()).trim().split('\n').map(line => JSON.parse(line));
  assert.equal(events.at(-1).result.qualifications.qualified, 1);
  assert.equal(events.at(-1).result.captures[0].text, source.webCaptures[0].text);
});
