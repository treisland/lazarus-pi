import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {captureSourcePage} from '../electron/source-capture.cjs';
import {gumshoeContext} from '../src/gumshoe-context.mjs';
import {acceptGumshoeClaim} from '../src/gumshoe-claims.mjs';
import {sampleProject,reuseEvidence,blankProject,card,addEvidence} from '../src/core.mjs';
import {sourceBacklinks} from '../src/source-links.mjs';
test('source backlinks retain all appearances while deduplicating canonical evidence and include cited relationships',()=>{const p=sampleProject(),e=p.evidence[0],sourceId=e.citations[0].sourceId;p.boards.push({id:'other-board',title:'Other',folderId:null});reuseEvidence(p,e.id,'other-board');const links=sourceBacklinks(p,sourceId);assert.equal(links.evidence.find(item=>item.id===e.id).placements.length,2);assert.equal(links.evidence.filter(item=>item.id===e.id).length,1);assert(links.connections.some(c=>c.label==='contradicts'));assert.deepEqual(sourceBacklinks(p,'missing'),{evidence:[],connections:[]});});

test('web captures discover only related same-origin pages and fall back to another publisher image', async () => {
  const calls = [];
  const url = 'https://example.com/start';
  const capture = await captureSourcePage(url, {
    discover: true, decodeThumbnail: bytes => bytes[0] === 2 ? 'thumbnail' : undefined,
    fetcher: async (value, options) => {
      calls.push([value, Boolean(options.image)]);
      return options.image ? {body:Buffer.from([value.endsWith('/harbor.jpg') ? 2 : 1])} : {url, body:`<head><title>Harbor archive</title>
        <meta property="og:image:secure_url" content="https://cdn.example/unreadable">
        <meta property="og:image" content="/harbor.jpg"></head><body><main>A readable passage from the archive.
        <a href="/permits#one">Permit</a><a href="/permits#two">Duplicate</a>
        <a href="https://outside.example/permits">Outside</a><a href="/map.pdf">PDF</a></main></body>`};
    },
  });
  assert.deepEqual(capture.links, ['https://example.com/permits']);
  assert.equal(capture.title, 'Harbor archive');
  assert.match(capture.text, /^A readable passage/);
  assert.equal(capture.thumbnail, 'thumbnail');
  assert.deepEqual(calls, [[url,false],['https://cdn.example/unreadable',true],['https://example.com/harbor.jpg',true]]);
});

test('article-only capture stays on the requested origin and skips thumbnail loading', async () => {
  const url = 'https://example.com/notice', origin = new URL(url).origin;
  const article = 'The review period starts next Monday.';
  const calls = [];
  const snapshot = await captureSourcePage(url, {
    origin, discover: false, textOnly: true,
    decodeThumbnail: () => assert.fail('Text capture should not decode a thumbnail'),
    fetcher: async (target, options) => {
      calls.push([target, options.allowedOrigin]);
      return { url, body: '<head><meta property="og:image" content="https://images.example.com/notice.png">'
        + '<script>const example = "<article>Example template</article>";</script></head>'
        + '<body><article>' + article + '</article></body>' };
    },
  });
  assert.equal(snapshot.text, article);
  assert.equal(snapshot.thumbnail, undefined);
  assert.deepEqual(calls, [[url, origin]]);
});

test('a captured source is supplied to Watson without refetching its URL and claims retain the cited version', () => {
  const p = blankProject('Saved source context');
  const source = {id:crypto.randomUUID(), kind:'url', title:'Archive', url:'https://example.com/archive'};
  const text = 'The port opened at nine in the morning.';
  const version = createHash('sha256').update(text).digest('hex');
  source.webCaptures = [{url:source.url,title:source.title,text,version,capturedAt:'2026-11-19T00:00:00.000Z'}];
  p.sources.push(source);
  const item = card('source',100,100);
  item.sourceId = source.id;
  const placement = addEvidence(p,item,p.boards[0].id);
  const context = gumshoeContext({project:p,boardId:p.boards[0].id,selectedKind:'card',selection:[placement.id]},'selected',[],{explicitContext:true});
  const snapshot = context.sources.find(record=>record.projectSourceId===source.id);
  assert.equal(snapshot?.text,text);
  assert.deepEqual(context.urls,[]);
  const accepted = acceptGumshoeClaim(p,{title:'Opening time',kind:'claim',supported:true,rationale:'The archive gives a time.',gaps:[],
    links:[{sourceId:'S1',role:'supports',quote:text}]},[{...snapshot,id:'S1',version}]);
  assert.equal(accepted.project.investigationClaims[0].evidence[0].citation.captureVersion,version);
});
