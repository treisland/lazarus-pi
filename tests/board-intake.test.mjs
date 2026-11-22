import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {createRequire} from 'node:module';
import {transferText,addIntakeBatch,safeLink,attachmentTransfer,videoLinkAttachment} from '../src/board-intake.mjs';import {blankProject,validateProject} from '../src/core.mjs';
const require=createRequire(import.meta.url),{Store}=require('../electron/storage.cjs'),{importEvidenceFiles}=require('../electron/evidence-import.cjs');
test('YouTube metadata requests use only a validated video ID, deduplicate, and retry failures',async()=>{
 const {youtubeTitles}=require('../electron/youtube-titles.cjs'),requests=[];
 const lookup=youtubeTitles({request:async(url,options)=>{
  requests.push(url);
  assert.equal(url.origin,'https://www.youtube.com');
  assert.equal(url.pathname,'/oembed');
  assert.equal(options.redirect,'error');
  return requests.length===1?new Response('Unavailable',{status:404}):Response.json({title:'  Evidence video  '});
 }});
 assert.equal(await lookup('https://example.com'),null);
 assert.equal(await lookup('abcdefghijk'),null);
 assert.deepEqual(await Promise.all([lookup('abcdefghijk'),lookup('abcdefghijk')]),['Evidence video','Evidence video']);
 assert.equal(await lookup('abcdefghijk'),'Evidence video');
 assert.equal(requests.length,2);
 assert.equal(requests[1].searchParams.get('url'),'https://www.youtube.com/watch?v=abcdefghijk');
});
test('local video streams honor byte ranges, HEAD and invalid ranges',async()=>{
 const {mediaResponse}=require('../electron/local-media.cjs'),dir=await fs.mkdtemp(path.join(os.tmpdir(),'th-video-range-')),file=path.join(dir,'range.webm');await fs.writeFile(file,'0123456789');try{
 const part=await mediaResponse(new Request('https://local/video',{headers:{Range:'bytes=2-5'}}),file,'video/webm');assert.equal(part.status,206);assert.equal(part.headers.get('Content-Range'),'bytes 2-5/10');assert.equal(await part.text(),'2345');
 const tail=await mediaResponse(new Request('https://local/video',{headers:{Range:'bytes=-3'}}),file,'video/webm');assert.equal(await tail.text(),'789');
 const head=await mediaResponse(new Request('https://local/video',{method:'HEAD'}),file,'video/webm');assert.equal(head.headers.get('Content-Length'),'10');assert.equal(await head.text(),'');
 for(const range of ['bytes=100-','bytes=9-2','bytes=0-1,5-6','bytes=-'])assert.equal((await mediaResponse(new Request('https://local/video',{headers:{Range:range}}),file,'video/webm')).status,416);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('links are saved without fetching and selected passages retain supplied origin',()=>{
 assert.equal(safeLink('javascript:alert(1)'),null);assert.equal(safeLink('https://user:password@example.com'),null);
 const p=blankProject(),board=p.boards[0].id;const links=transferText({text:'https://example.com/a\nhttps://example.com/b'});addIntakeBatch(p,board,{x:100,y:200},links);assert.equal(p.sources.length,2);assert(p.sources.every(s=>s.kind==='url'));assert.equal(p.cards[1].x,490);
 addIntakeBatch(p,board,{x:1,y:2},transferText({text:'A selected passage',uri:'https://example.com/a'}));assert.equal(p.sources.length,2);assert.equal(p.evidence.at(-1).type,'quote');assert.equal(p.evidence.at(-1).citations[0].sourceId,p.sources[0].id);validateProject(p);
 assert.throws(()=>transferText({text:'a'.repeat(20001)}));
});
test('card drops separate the YouTube start time and identify supported media',()=>{
 assert.deepEqual(videoLinkAttachment('https://youtu.be/abcdefghijk?t=12m43s'),{
  url:'https://www.youtube.com/watch?v=abcdefghijk',startTime:763
 });
 assert.equal(videoLinkAttachment('https://www.youtube.com/embed/abcdefghijk?start=50').startTime,50);
 assert.equal(videoLinkAttachment('https://www.youtube.com/watch?v=abcdefghijk&t=bad').startTime,undefined);
 assert.equal(videoLinkAttachment('https://www.youtube.com/watch?v=abcdefghijk#t=1h2m3s').startTime,3723);
 assert.deepEqual(attachmentTransfer({uri:'https://vimeo.com/123456789'}),{url:'https://vimeo.com/123456789'});
 assert.deepEqual(attachmentTransfer({text:'https://example.test/field.jpg?download=1'}),{
  imageUrl:'https://example.test/field.jpg?download=1',pageUrl:undefined,title:undefined
 });
 assert.equal(attachmentTransfer({text:'https://example.test/page'}),null);
 assert.equal(videoLinkAttachment('https://youtube.com.evil.test/watch?v=abcdefghijk'),null);
});
test('browser image import validates payloads and retains separate provenance for identical assets',async()=>{
 const {prepareAttachmentImage}=require('../electron/attachment-image.cjs');
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'th-attachment-intake-'));
 const store=new Store(),project=blankProject();
 // A one-pixel PNG is sufficient to prove preservation and format detection.
 const bytes=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aL2gAAAAASUVORK5CYII=','base64');
 const imageUrl='https://example.test/cdn/field.png',pageUrl='https://example.test/article';
 const fetcher=async(url,options)=>{
  assert.equal(url,imageUrl);assert.equal(options.image,true);
  return {body:bytes,type:'image/png',url};
 };
 try{
  const prepared=await prepareAttachmentImage({imageUrl,pageUrl,title:'  The  field  '},fetcher);
  assert.equal(prepared.item.name,'field.png');assert.equal(prepared.imageOrigin.title,'The field');
  await store.attach(dir,project.id);await store.save(project);
  const [first]=await importEvidenceFiles(store,project,[prepared.item],prepared);
  project.sources.push(first.source);validateProject(project);
  assert.equal(first.source.url,imageUrl);assert.equal(first.source.imagePageURL,pageUrl);
  assert.equal(first.source.fileName,'field.png');assert.equal(first.source.title,'The field');
  assert.deepEqual(await fs.readFile(path.join(dir,first.source.asset)),bytes);
  const original=await importEvidenceFiles(store,project,[prepared.item],prepared);
  assert.equal(original[0].source.id,first.source.id);
  const other=await prepareAttachmentImage({imageUrl,pageUrl:'https://example.test/another'},fetcher);
  const [duplicate]=await importEvidenceFiles(store,project,[other.item],other);
  assert.notEqual(duplicate.source.id,first.source.id);
  assert.equal(duplicate.source.asset,first.source.asset);
  await assert.rejects(()=>prepareAttachmentImage({imageUrl},async()=>({body:Buffer.from('<svg/>')})),/PNG, JPEG, GIF, or WebP/);
  await assert.rejects(()=>prepareAttachmentImage({imageUrl:'file:///local.png'},fetcher),/public HTTP/);
 }finally{await store.release();await fs.rm(dir,{recursive:true,force:true});}
});
test('partial file batches reuse content-identical assets and never approve media',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'th-intake-domain-')),store=new Store(),p=blankProject();try{await store.attach(dir,p.id);await store.save(p);const items=[{name:'first.txt',bytes:new TextEncoder().encode('Original source bytes')},{name:'duplicate.txt',bytes:new TextEncoder().encode('Original source bytes')},{name:'bad.exe',bytes:new Uint8Array([1,2])},{name:'missing.pdf',path:path.join(dir,'missing.pdf')}];const result=await importEvidenceFiles(store,p,items);assert.equal(result[0].source.id,result[1].source.id);assert(result[2].error);assert(result[3].error);assert.equal(await fs.readFile(path.join(dir,result[0].source.asset),'utf8'),'Original source bytes');addIntakeBatch(p,p.boards[0].id,{x:0,y:0},result.filter(r=>r.source).map(r=>({source:r.source})));assert.equal(p.sources.length,1);assert.equal(p.cards.length,2);assert(p.evidence.every(e=>!e.audienceMedia&&!e.audienceImage));validateProject(p);const again=await importEvidenceFiles(store,p,[items[0]]);assert.equal(again[0].source.id,p.sources[0].id);
 }finally{await store.release();await fs.rm(dir,{recursive:true,force:true});}
});
