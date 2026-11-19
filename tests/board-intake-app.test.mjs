import {boardControl} from './startup-helper.mjs';
import {inspectorTab,clickSourceAction} from './inspector-helper.mjs';
import {_electron as electron} from 'playwright';import {createRequire} from 'node:module';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';import {execFileSync} from 'node:child_process';import {blankProject} from '../src/core.mjs';import {enterInvestigation} from './startup-helper.mjs';import {mediaFixtures} from './media-fixtures.mjs';
const require=createRequire(import.meta.url),temp=await fs.mkdtemp(path.join(os.tmpdir(),'th-intake-app-')),dir=path.join(temp,'project');await fs.mkdir(dir);const p=blankProject('Board intake');await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(p));const files=await mediaFixtures(temp);const video=path.join(temp,'clip.webm');execFileSync(require('../electron/presentation-media.cjs').ffmpegPath(),['-nostdin','-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=160x120:r=10:d=2','-c:v','libvpx',video],{windowsHide:true});const text=path.join(temp,'source.txt'),pdf=path.join(temp,'source.pdf'),bad=path.join(temp,'bad.exe');await fs.writeFile(text,'Original document');await fs.writeFile(pdf,'%PDF-1.4\n%%EOF');await fs.writeFile(bad,'not supported');
const env={...process.env,TH_TEST_DIR:dir,TH_TEST_USERDATA:path.join(temp,'profile')};delete env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],env,cwd:process.cwd()}),page=await app.firstWindow(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url());});
const save=async()=>{await page.evaluate(()=>window.flushProject());return JSON.parse(await fs.readFile(path.join(dir,'project.json'),'utf8'));};
const paste=async data=>page.evaluate(data=>{const dt=new DataTransfer();for(const [key,value]of Object.entries(data))dt.setData(key,value);const target=document.querySelector('#viewport');target.focus();target.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:dt}));},data);
async function waitCount(n){await page.waitForFunction(n=>document.querySelectorAll('.evidence-card').length===n,n);await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');}
try{
 await enterInvestigation(page);await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='Board intake');
 await app.evaluate(()=>{
  const original=globalThis.fetch;
  globalThis.youtubeRequests=[];
  globalThis.fetch=async(url,options)=>{
   if(String(url).startsWith('https://www.youtube.com/oembed?')){
    const id=new URL(new URL(url).searchParams.get('url')).searchParams.get('v');
    globalThis.youtubeRequests.push(id);
    if(id==='retryvideo1'&&!globalThis.allowYouTubeRetry)return new Response('',{status:404});
    if(id==='manualtitle')return new Promise(resolve=>{globalThis.finishYouTubeLookup=()=>resolve(Response.json({title:'Original uploader title'}));});
    return Response.json({title:id==='retryvideo1'?'Recovered video title':'Captured YouTube title'});
   }
   return original(url,options);
  };
 });
 await page.route('https://i.ytimg.com/**',route=>route.fulfill({contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=','base64')}));await paste({'text/plain':'https://example.com/research\nhttps://youtu.be/abcdefghijk'});await waitCount(2);await page.getByRole('heading',{name:'Captured YouTube title',exact:true}).waitFor();let saved=await save();assert.equal(saved.sources[1].title,'Captured YouTube title');assert.equal(saved.sources.length,2);assert(requests.every(url=>url.startsWith('https://i.ytimg.com/')));assert.equal(await page.locator('.evidence-card.selected').count(),2);assert(Math.abs(saved.cards[1].x-saved.cards[0].x-390)<1e-6);await page.locator('#undo').click();assert.equal(await page.locator('.evidence-card').count(),0);await page.locator('#redo').click();assert.equal(await page.locator('.evidence-card').count(),2);console.log('PASS URL paste, automatic YouTube title, grid placement, selection and single batch Undo/Redo');
 await paste({'text/plain':'Selected source passage','text/html':'<!--SourceURL: https://example.com/research --> <blockquote>Selected source passage</blockquote>'});await waitCount(3);saved=await save();assert.equal(saved.sources.length,2);assert.equal(saved.evidence.at(-1).type,'quote');assert(saved.evidence.at(-1).citations[0].sourceId);console.log('PASS selected text keeps source URL and reuses source records');
 await page.evaluate(()=>{const input=document.createElement('input');input.type='file';input.multiple=true;input.id='native-intake-fixture';document.body.append(input);});await page.locator('#native-intake-fixture').setInputFiles([files.image,files.audio,video,pdf,text,bad]);await page.evaluate(()=>{const dt=new DataTransfer();for(const file of document.querySelector('#native-intake-fixture').files)dt.items.add(file);const host=document.querySelector('#viewport'),r=host.getBoundingClientRect();host.dispatchEvent(new DragEvent('dragenter',{bubbles:true,dataTransfer:dt}));if(document.querySelector('.board-drop-hint').hidden)throw Error('No drop hint');host.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:dt,clientX:r.x+80,clientY:r.y+80}));});await waitCount(8);await page.waitForFunction(()=>document.querySelector('.evidence-card.image img')?.naturalWidth>0&&document.querySelector('.evidence-card video')?.readyState>=1,{},{timeout:5000});saved=await save();assert.equal(saved.sources.length,7);assert((await page.locator('#toast').innerText()).includes('bad.exe'));for(const s of saved.sources.filter(s=>s.asset))assert((await fs.stat(path.join(dir,s.asset))).size>0);assert(saved.evidence.every(e=>!e.audienceMedia&&!e.audienceImage));await page.locator('#undo').click();assert.equal(await page.locator('.evidence-card').count(),3);await page.locator('#redo').click();await waitCount(8);console.log('PASS native image/audio/video/PDF/text drops retain successes, original assets, one Undo and identify failed files');
 await page.evaluate(()=>{const bytes=Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII='),c=>c.charCodeAt(0)),dt=new DataTransfer();dt.items.add(new File([bytes],'clipboard.png',{type:'image/png'}));const host=document.querySelector('#viewport');host.focus();host.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:dt}));});await waitCount(9);await page.waitForFunction(()=>[...document.querySelectorAll('.evidence-card.image')].every(c=>c.querySelector('img')?.naturalWidth>0),{},{timeout:5000});saved=await save();assert.equal(saved.sources.length,7);console.log('PASS clipboard image bytes reuse an identical imported source while creating a separate card');
 await page.locator('#fit-board').count().then(async n=>{if(n)await page.locator('#fit-board').click();});const imageId=saved.cards.at(-1).id;await page.locator('[data-card="'+imageId+'"] h3').click();await inspectorTab(page,'Appearance');await (await boardControl(page, '[data-field=card-width]', "dossier")).fill('480');await page.locator('[data-field=card-width]').blur();await inspectorTab(page,'Appearance');await (await boardControl(page, '[data-field=card-height]', "dossier")).fill('400');await page.locator('[data-field=card-height]').blur();saved=await save();assert.equal(saved.cards.find(c=>c.id===imageId).width,480);assert.equal(saved.cards.find(c=>c.id===imageId).height,400);
 assert.equal(await page.locator('[data-resize]').count(),9);const grip=page.locator('[data-resize="'+imageId+'"]');await grip.focus();await page.keyboard.press('ArrowRight');saved=await save();assert.equal(saved.cards.find(c=>c.id===imageId).width,490);await page.locator('#undo').click();saved=await save();assert.equal(saved.cards.find(c=>c.id===imageId).width,480);await page.locator('#fit-selection').click();const handleRect=await grip.boundingBox();const original=await save();await page.mouse.move(handleRect.x+handleRect.width/2,handleRect.y+handleRect.height/2);await page.mouse.down();await page.mouse.move(handleRect.x+handleRect.width/2+40,handleRect.y+handleRect.height/2+30,{steps:4});await page.mouse.up();saved=await save();assert(saved.cards.find(c=>c.id===imageId).width>original.cards.find(c=>c.id===imageId).width);assert(saved.cards.find(c=>c.id===imageId).height>400);await page.locator('#undo').click();saved=await save();assert.equal(saved.cards.find(c=>c.id===imageId).height,400);console.log('PASS pointer and keyboard resizing, precise dimensions, persistence and Undo');
 await page.locator('#viewport').click({position:{x:5,y:5}});assert.equal(await page.evaluate(()=>document.activeElement.id),'viewport');await paste({'text/plain':'A private research note'});await waitCount(10);saved=await save();assert.equal(saved.evidence.at(-1).type,'note');assert.equal(saved.sources.length,7);console.log('PASS clicking the canvas establishes paste focus and plain text creates a note');
 await app.evaluate(()=>{const https=process.getBuiltinModule('node:https'),dns=process.getBuiltinModule('node:dns').promises,{PassThrough}=process.getBuiltinModule('node:stream'),{EventEmitter}=process.getBuiltinModule('node:events');globalThis.previewRequests=0;dns.lookup=async()=>[{address:'93.184.216.34',family:4}];https.get=(url,options,callback)=>{globalThis.previewRequests++;const req=new EventEmitter();req.setTimeout=()=>req;req.destroy=e=>{if(e)req.emit('error',e);};setImmediate(()=>{const res=new PassThrough();res.statusCode=200;res.headers={'content-type':'text/html'};callback(res);res.end('<html><title>Requested link title</title><body>Preview context</body></html>');});return req;};});await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await page.locator('[data-inspect-source="'+saved.sources[0].id+'"]').click();assert.equal(await app.evaluate(()=>globalThis.previewRequests),0);await page.locator('[data-fetch-link-preview]').click();await page.waitForFunction(()=>document.querySelector('[data-field=title]')?.value==='Requested link title');assert.equal(await app.evaluate(()=>globalThis.previewRequests),1);await (await boardControl(page, '[data-panel=board]', "navigation")).click();console.log('PASS link metadata fetch happens only after explicit request');
 const largeVideo=path.join(temp,'large-video.webm');await fs.copyFile(video,largeVideo);const padded=await fs.open(largeVideo,'r+');await padded.truncate(55*1024*1024);await padded.close();await page.locator('#native-intake-fixture').setInputFiles(largeVideo);await page.evaluate(()=>{const dt=new DataTransfer();dt.items.add(document.querySelector('#native-intake-fixture').files[0]);const host=document.querySelector('#viewport'),r=host.getBoundingClientRect();host.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:dt,clientX:r.x+100,clientY:r.y+100}));});await waitCount(11);saved=await save();const largeSource=saved.sources.find(s=>s.title==='large-video.webm'),largeCard=saved.cards.find(c=>saved.evidence.find(e=>e.id===c.evidenceId)?.sourceId===largeSource.id);await page.waitForFunction(id=>document.querySelector('[data-card="'+id+'"] video')?.readyState>=1,largeCard.id);const largePlayer=page.locator('[data-card="'+largeCard.id+'"] video');assert((await largePlayer.getAttribute('src')).startsWith('holmes-media://'));await largePlayer.evaluate(async v=>{v.muted=true;v.currentTime=.5;await v.play();});assert(await largePlayer.evaluate(v=>!v.paused&&v.currentTime>=.5));await largePlayer.evaluate(v=>v.pause());assert.equal((await fs.stat(path.join(dir,largeSource.asset))).size,55*1024*1024);await page.locator('[data-card="'+largeCard.id+'"] h3').click();await (await boardControl(page, '#inspector [data-view-media]', "dossier")).click();await page.waitForFunction(()=>document.querySelector('#media-viewer .media-viewer-stage video')?.readyState>=1);const thumb=page.locator('#media-viewer [data-media-source="'+largeSource.id+'"]');await thumb.scrollIntoViewIfNeeded();await thumb.locator('img').waitFor({timeout:8000});await page.getByRole('button',{name:'Close viewer',exact:true}).click();console.log('PASS video above 50 MB copies, streams, seeks and plays on board and in viewer with a thumbnail');
 const timedUrl='https://www.youtube.com/watch?v=abcdefghijk&t=42s';
 await (await boardControl(page,'[data-panel=sources]','navigation')).click();
 await clickSourceAction(page,'#add-source');
 await page.locator('#dialog-fields [name=url]').fill(timedUrl);
 await page.locator('#dialog-submit').click();
 await page.waitForFunction(()=>[...document.querySelectorAll('.source-tile h3')].filter(node=>node.textContent==='Captured YouTube title').length===2);
 saved=await save();
 const timestampedSource=saved.sources.find(source=>source.url===timedUrl);
 assert.equal(timestampedSource.title,'Captured YouTube title');
 assert.deepEqual(await app.evaluate(()=>globalThis.youtubeRequests),['abcdefghijk']);
 await page.locator('[data-inspect-source="'+timestampedSource.id+'"] summary').click();
 await page.locator('[data-inspect-source="'+timestampedSource.id+'"]').getByRole('button',{name:'Add to current board'}).click();
 await waitCount(12);
 assert.equal((await save()).evidence.at(-1).title,'Captured YouTube title');
 await paste({'text/plain':'https://youtu.be/manualtitle'});
 await waitCount(13);
 await page.locator('#fit-selection').click();
 saved=await save();
 const pendingCard=saved.cards.at(-1);
 const pendingNode=page.locator('[data-card="'+pendingCard.id+'"]');
 assert.equal(await pendingNode.locator('h3').innerText(),'YouTube video');
 await pendingNode.locator('h3').dblclick();
 await page.locator('#board-inline-editor input').fill('Analyst label');
 await page.locator('#board-inline-editor').getByRole('button',{name:'Save',exact:true}).click();
 await app.evaluate(()=>globalThis.finishYouTubeLookup());
 await page.waitForFunction(async id=>document.querySelector('[data-card="'+id+'"] footer')?.textContent.includes('Original uploader title'),pendingCard.id);
 assert.equal(await pendingNode.locator('h3').innerText(),'Analyst label');
 await page.evaluate(()=>{
  const dataTransfer=new DataTransfer(),host=document.querySelector('#viewport'),bounds=host.getBoundingClientRect();
  dataTransfer.setData('text/uri-list','https://youtu.be/retryvideo1');
  host.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer,clientX:bounds.left+100,clientY:bounds.top+100}));
 });
 await waitCount(14);
 await page.locator('#fit-selection').click();
 const retryCard=(await save()).cards.at(-1);
 const retryNode=page.locator('[data-card="'+retryCard.id+'"]');
 assert.equal(await retryNode.locator('h3').innerText(),'YouTube video');
 await app.evaluate(()=>globalThis.allowYouTubeRetry=true);
 await retryNode.locator('h3').click({button:'right'});
 await page.getByRole('menuitem',{name:'Fetch video title',exact:true}).click();
 await retryNode.getByRole('heading',{name:'Recovered video title'}).waitFor();
 console.log('PASS source creation reuses cached metadata, preserves timestamped URLs and manual titles, and supports retry');
 await app.evaluate(()=>{
  const https=process.getBuiltinModule('node:https'),{PassThrough}=process.getBuiltinModule('node:stream'),
   {EventEmitter}=process.getBuiltinModule('node:events');
  const original=https.get;
  globalThis.dropRequests=[];
  https.get=(url,options,callback)=>{
   if(url.hostname!=='board-preview.example')return original(url,options,callback);
   globalThis.dropRequests.push(url.pathname);
   const request=new EventEmitter();
   request.setTimeout=()=>request;
   request.destroy=error=>{if(error)request.emit('error',error);};
   setImmediate(()=>{
    const response=new PassThrough(),image=url.pathname==='/cover.png';
    response.statusCode=200;
    response.headers={'content-type':image?'image/png':'text/html'};
    callback(response);
    response.end(image?Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGMQSdmCFTEMLQkAJntLAZDpB+cAAAAASUVORK5CYII=','base64'):
     '<head><title>Fallback</title><meta content="Board article &amp; notes" property="og:title"><meta property="og:image" content="/cover.png"></head>');
   });
   return request;
  };
 });
 const dropLink=url=>page.evaluate(url=>{
  const dataTransfer=new DataTransfer(),host=document.querySelector('#viewport'),bounds=host.getBoundingClientRect();
  dataTransfer.setData('text/uri-list',url);
  dataTransfer.setData('text/plain','Read the article');
  dataTransfer.setData('text/html','<a href="'+url+'">Read the article</a>');
  host.dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer,clientX:bounds.left+155,clientY:bounds.top+155}));
 },url);
 const article='https://board-preview.example/article';
 await dropLink(article);
 await waitCount(15);
 await page.getByRole('heading',{name:'Board article & notes',exact:true}).waitFor();
 await page.waitForFunction(()=>document.querySelector('[data-link-thumbnail]')?.naturalWidth>0);
 assert.deepEqual(await app.evaluate(()=>globalThis.dropRequests),['/article','/cover.png']);
 await dropLink(article);
 await waitCount(16);
 assert.equal(await page.locator('[data-link-thumbnail]').count(),2);
 assert.deepEqual(await app.evaluate(()=>globalThis.dropRequests),['/article','/cover.png']);
 saved=await save();
 assert.equal(saved.sources.filter(source=>source.url===article).length,1);
 assert(saved.sources.find(source=>source.url===article).linkPreview.thumbnail);
 const previewCard=saved.cards.at(-1);
 assert.equal(previewCard.height,164);
 await page.locator('#fit-selection').click();
 const previewHeading=page.locator('[data-card="'+previewCard.id+'"] h3');
 await previewHeading.click({button:'right'});
 await page.getByRole('menuitem',{name:'Hide preview image',exact:true}).click();
 assert.equal(await page.locator('[data-link-thumbnail]').count(),1);
 await previewHeading.click({button:'right'});
 await page.getByRole('menuitem',{name:'Show preview image',exact:true}).click();
 assert.equal(await page.locator('[data-link-thumbnail]').count(),2);
 await page.locator('#file-menu-button').click();
 await page.locator('[data-file=auto-link-previews]').click();
 await dropLink('https://board-preview.example/disabled');
 await waitCount(17);
 assert.deepEqual(await app.evaluate(()=>globalThis.dropRequests),['/article','/cover.png']);
 await page.reload();
 await enterInvestigation(page);
 assert.equal((await save()).cards.find(c=>c.id===imageId).height,400);
 assert.equal(await page.locator('[data-link-thumbnail]').count(),2);
 assert.deepEqual(errors,[]);
 console.log('PASS drop previews fetch title and image, reuse a saved source, respect the preference and reload offline');
}finally{await app.close();}
