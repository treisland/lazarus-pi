import {boardControl} from './startup-helper.mjs';
import {inspectorTab} from './inspector-helper.mjs';
import {_electron as electron} from 'playwright';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import {createRequire} from 'node:module';import {execFileSync} from 'node:child_process';import assert from 'node:assert/strict';import {blankProject,card,addEvidence,reuseEvidence} from '../src/core.mjs';import {mediaFixtures} from './media-fixtures.mjs';import {enterInvestigation} from './startup-helper.mjs';
const require=createRequire(import.meta.url),root=await fs.mkdtemp(path.join(os.tmpdir(),'th-library-')),dir=path.join(root,'project'),profile=path.join(root,'profile'),assets=path.join(dir,'assets');await fs.mkdir(assets,{recursive:true});await fs.mkdir(profile);const files=await mediaFixtures(assets);const video=path.join(assets,'video.webm'),text=path.join(assets,'notes.txt'),pdfFile=path.join(assets,'permit.pdf');await fs.writeFile(text,'Site visit observations\nNorth entrance faces the harbor.');execFileSync(require('../electron/presentation-media.cjs').ffmpegPath(),['-nostdin','-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=160x120:r=10:d=2','-c:v','libvpx',video],{windowsHide:true});
let pdf='%PDF-1.4\n',offsets=[0];const content='BT /F1 16 Tf 25 240 Td (Waterfront permit) Tj ET',objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Length '+content.length+' >>\nstream\n'+content+'\nendstream'];for(const [i,obj]of objects.entries()){offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+obj+'\nendobj\n';}const xref=Buffer.byteLength(pdf);pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';await fs.writeFile(pdfFile,pdf);
const p=blankProject('Source library testing'),board=p.boards[0].id,second={id:crypto.randomUUID(),title:'Timeline board',folderId:null};p.boards.push(second);const sources=[{title:'Loading dock image',kind:'image',asset:'assets/image.png',fileName:'image.png'},{title:'North entrance footage',kind:'video',asset:'assets/video.webm'},{title:'Witness interview',kind:'audio',asset:'assets/recording.wav'},{title:'Permit application',kind:'document',asset:'assets/permit.pdf'},{title:'Site notes',kind:'document',asset:'assets/notes.txt'},{title:'https://example.com/harbor/redevelopment?long=query',kind:'url',url:'https://example.com/harbor/redevelopment?long=query'},{title:'Linked map',kind:'image',linked:true},{title:'Missing council minutes',kind:'document',linked:true}].map(s=>({id:crypto.randomUUID(),url:'',description:'',author:'',date:'',...s}));p.sources.push(...sources);const evidence=card('image',100,100);evidence.title='Doorway detail';evidence.sourceId=sources[0].id;addEvidence(p,evidence,board);reuseEvidence(p,p.cards[0].evidenceId,second.id,100,100);await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(p));await fs.writeFile(path.join(profile,'linked-sources.json'),JSON.stringify({[dir+'|'+sources[6].id]:files.image}));const env={...process.env,TH_TEST_DIR:dir,TH_TEST_USERDATA:profile};delete env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],env,cwd:process.cwd()}),page=await app.firstWindow(),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().startsWith('http'))requests.push(r.url());});const tile=id=>page.locator('.source-tile[data-inspect-source="'+id+'"]'),save=async()=>{await page.evaluate(()=>window.flushProject());return JSON.parse(await fs.readFile(path.join(dir,'project.json'),'utf8'));};
try{
 await enterInvestigation(page);await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='Source library testing');await (await boardControl(page, '[data-panel=sources]', "navigation")).click();assert.equal(await page.locator('.source-tile').count(),8);assert((await tile(sources[5].id).locator('h3').innerText()).length<40);await tile(sources[0].id).scrollIntoViewIfNeeded();await page.waitForFunction(id=>document.querySelector('[data-source-thumb="'+id+'"] img')?.naturalWidth>0,sources[0].id);await tile(sources[3].id).scrollIntoViewIfNeeded();await page.waitForFunction(id=>document.querySelector('[data-source-thumb="'+id+'"] img')?.naturalWidth>0,sources[3].id);await tile(sources[2].id).scrollIntoViewIfNeeded();await page.waitForFunction(id=>document.querySelector('[data-source-thumb="'+id+'"] img')?.naturalWidth>0,sources[2].id);assert.equal(requests.length,0);assert(await page.locator('.source-grid').evaluate(n=>n.scrollWidth<=n.clientWidth+1));console.log('PASS wrapping mixed-source grid with decoded local image, PDF and waveform previews and readable URL title');
 const firstMenu=tile(sources[5].id).locator('.source-tile-menu');
 const secondMenu=tile(sources[0].id).locator('.source-tile-menu');
 await firstMenu.locator('summary').click();
 await secondMenu.locator('summary').click();
 await page.waitForFunction(()=>document.querySelectorAll('.source-tile-menu[open]').length===1);
 assert.equal(await firstMenu.getAttribute('open'),null);
 await page.locator('#file-menu-button').click();
 assert.equal(await secondMenu.getAttribute('open'),null);
 assert(await page.locator('#file-menu').isVisible());
 await firstMenu.locator('summary').press('Enter');
 await page.locator('#file-menu').waitFor({state:'hidden'});
 await firstMenu.locator('summary').press('Escape');
 assert.equal(await firstMenu.getAttribute('open'),null);
 await secondMenu.locator('summary').click();
 await page.locator('#source-search').click();
 assert.equal(await secondMenu.getAttribute('open'),null);
 console.log('PASS source menus are exclusive with each other and Project, and dismiss on Escape or outside click');

 await page.locator('[data-source-filter=image]').click();assert.equal(await page.locator('.source-tile').count(),2);await page.locator('#source-search').fill('dock');assert.equal(await page.locator('.source-tile').count(),1);await page.locator('#source-search').fill('');await page.locator('[data-source-filter=all]').click();const sourceFilters=page.locator('.source-library-controls .workspace-filter-trigger');await sourceFilters.focus();await page.keyboard.press('Enter');await page.locator('#source-filters:popover-open').waitFor();await page.keyboard.press('Tab');assert.equal(await page.getByLabel('Not on a board',{exact:true}).evaluate(control=>document.activeElement===control),true);await page.keyboard.press('Space');await page.keyboard.press('Escape');assert.equal(await sourceFilters.evaluate(control=>document.activeElement===control),true);assert.equal(await page.locator('.source-tile').count(),7);await page.getByRole('button',{name:'Remove filter Not on a board',exact:true}).click();assert.equal(await page.locator('.source-tile').count(),8);await page.getByRole('button',{name:'List',exact:true}).click();assert(await page.locator('.source-grid').evaluate(n=>n.classList.contains('source-list-view')));await tile(sources[0].id).click();assert.equal(await page.locator('#inspector [data-source-card]').evaluate(n=>n.classList.contains('primary')&&!n.classList.contains('secondary')),true);assert.equal(await tile(sources[0].id).getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#inspector [data-field=title]').inputValue(),sources[0].title);console.log('PASS search, type and usage filters, list view and synchronized source details');await (await boardControl(page, '[data-source-dossier-tab=details]', "dossier")).focus();await page.keyboard.press('ArrowRight');assert.equal(await page.locator('[data-source-dossier-tab=used]').getAttribute('aria-selected'),'true');assert.equal(await page.locator('#inspector [data-jump-card]').count(),2);await page.locator('#inspector [data-jump-card]').filter({hasText:'Timeline board'}).click();assert.equal(await page.locator('#board-select').inputValue(),second.id);await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await tile(sources[5].id).click();await (await boardControl(page, '[data-source-dossier-tab=details]', "dossier")).click();await app.evaluate(({clipboard})=>{globalThis.originalLibraryClipboardWrite=clipboard.writeText;globalThis.libraryCopiedText=null;clipboard.writeText=value=>{globalThis.libraryCopiedText=value;};});await page.getByRole('button',{name:'Copy URL',exact:true}).click();assert.equal(await app.evaluate(()=>globalThis.libraryCopiedText),sources[5].url);await app.evaluate(({clipboard})=>{clipboard.writeText=globalThis.originalLibraryClipboardWrite;});await (await boardControl(page, '#inspector [data-field=author]', "dossier")).fill('Harbor archive');await page.locator('#inspector [data-field=author]').blur();assert.equal((await save()).sources.find(s=>s.id===sources[5].id).author,'Harbor archive');await tile(sources[0].id).click();console.log('PASS keyboard source tabs, reused-appearance navigation, exact URL copy and metadata persistence');
 await page.locator('#source-board-destination').selectOption(second.id);await (await boardControl(page, '#inspector [data-source-card]', "dossier")).click();let saved=await save();assert.equal(saved.cards.at(-1).boardId,second.id);assert.equal(saved.evidence.at(-1).citations[0].sourceId,sources[0].id);await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await tile(sources[0].id).dblclick();await page.waitForFunction(()=>document.querySelector('#media-viewer .media-viewer-stage img')?.naturalWidth>0);await page.getByRole('button',{name:'Close viewer',exact:true}).click();console.log('PASS destination-aware Add to board and source double-click preview');await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await tile(sources[3].id).click();await (await boardControl(page, '#inspector [data-source-card]', "dossier")).click();saved=await save();const documentCard=saved.cards.at(-1);await page.waitForFunction(id=>document.querySelector('[data-card="'+id+'"] .source-image')?.naturalWidth>0,documentCard.id);await inspectorTab(page,'Connections');await (await boardControl(page, '[data-action=connect-card]', "dossier")).click();await page.locator('select[name=to]').selectOption(saved.cards.find(c=>c.boardId===second.id&&c.id!==documentCard.id).id);await page.locator('#dialog-submit').click();await page.waitForSelector('[data-action=endpoint-position]');await (await boardControl(page, '[data-action=endpoint-position][data-end=from]', "dossier")).click();await page.locator('input[name=x]').fill('30');await page.locator('input[name=y]').fill('65');await page.locator('#dialog-submit').click();await page.waitForSelector('.image-detail-pin');saved=await save();const documentConnection=saved.connections.at(-1);assert.deepEqual(documentConnection.fromDetail,{x:.3,y:.65});await page.locator('[data-card="'+documentCard.id+'"] h3').click();await inspectorTab(page,'Appearance');await (await boardControl(page, '[data-field=card-width]', "dossier")).fill('420');await page.locator('[data-field=card-width]').blur();await (await boardControl(page, '[data-field=card-height]', "dossier")).fill('430');await page.locator('[data-field=card-height]').blur();await page.locator('#connections-layer [data-connection="'+documentConnection.id+'"]').focus();await page.keyboard.press('Enter');const detail=await page.evaluate(({id,connectionId})=>{const img=document.querySelector('[data-card="'+id+'"] .source-image'),r=img.getBoundingClientRect(),fit=Math.min(r.width/img.naturalWidth,r.height/img.naturalHeight),w=img.naturalWidth*fit,h=img.naturalHeight*fit,endpoint=document.querySelector('[data-endpoint-connection="'+connectionId+'"][data-endpoint=from]').getBoundingClientRect();return {expectedX:r.x+(r.width-w)/2+w*.3,expectedY:r.y+(r.height-h)/2+h*.65,x:endpoint.x+endpoint.width/2,y:endpoint.y+endpoint.height/2};},{id:documentCard.id,connectionId:documentConnection.id});assert(Math.abs(detail.x-detail.expectedX)<2);assert(Math.abs(detail.y-detail.expectedY)<2);await (await boardControl(page, '[data-panel=sources]', "navigation")).click();console.log('PASS document detail pins follow actual PDF preview bounds after card resizing');
 await page.locator('.source-library-controls .workspace-filter-trigger').click();await page.getByLabel('Missing files',{exact:true}).check();await page.keyboard.press('Escape');await page.waitForFunction(()=>document.querySelectorAll('.source-tile').length===1);assert((await page.locator('.source-tile').innerText()).includes('Missing council minutes'));await tile(sources[7].id).locator('summary').click();await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},pdfFile);await tile(sources[7].id).getByRole('button',{name:'Locate / relink file',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.source-tile').length===0);await page.locator('.source-library-empty').getByRole('button',{name:'Clear filters',exact:true}).click();assert.equal(await page.locator('.source-tile').count(),8);console.log('PASS availability scan and missing-file relink refresh the library');
 const before=(await save()).cards.length;await page.evaluate(()=>{const input=document.createElement('input');input.id='library-native-file';input.type='file';document.body.append(input);});await page.locator('#library-native-file').setInputFiles(text);await page.evaluate(()=>{const data=new DataTransfer();data.items.add(document.querySelector('#library-native-file').files[0]);document.querySelector('#sources-panel').dispatchEvent(new DragEvent('drop',{bubbles:true,dataTransfer:data}));});await page.waitForFunction(()=>document.querySelector('#toast').textContent.startsWith('Added '));assert.equal((await save()).cards.length,before);assert.equal((await save()).sources.length,8);await page.reload();await enterInvestigation(page);await (await boardControl(page, '[data-panel=sources]', "navigation")).click();assert(await page.locator('.source-grid').evaluate(n=>n.classList.contains('source-list-view')));assert.deepEqual(errors,[]);await page.getByRole('button',{name:'Grid',exact:true}).click();await tile(sources[7].id).click();await page.locator('#workspace-view-menu summary').click();await page.locator('#theme').click();await page.waitForFunction(()=>document.querySelector('#inspector .source-thumbnail img')?.naturalWidth>0);await page.locator('#workspace-view-menu summary').click();await page.locator('#motion').click();await page.setViewportSize({width:1024,height:768});assert(await page.locator('.source-grid').evaluate(n=>n.scrollWidth<=n.clientWidth+1));assert(await page.locator('#inspector').evaluate(n=>{const r=n.getBoundingClientRect();return r.width>=280&&r.right<=innerWidth+1;}));await page.setViewportSize({width:1484,height:921});await fs.mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/source-library.png'});console.log('PASS source drops reuse canonical files without creating evidence and view preference survives restart');
 const newFiles=[path.join(root,'intake-first.txt'),path.join(root,'intake-second.txt')];
 await fs.writeFile(newFiles[0],'First intake fixture');
 await fs.writeFile(newFiles[1],'Second intake fixture');
 await page.getByLabel('Choose files for intake').setInputFiles(newFiles);
 await page.waitForFunction(()=>document.querySelector('[data-source-tab=intake]').textContent==='Intake (2)');
 assert.equal(await page.locator('.source-tile').count(),2);
 const queued=(await save()).sources.filter(source=>source.needsIntake);
 assert.equal(queued.length,2);
 assert.equal((await save()).cards.length,before);
 await tile(queued[0].id).locator('summary').click();
 await tile(queued[0].id).getByRole('button',{name:'Mark reviewed'}).click();
 assert.equal((await save()).sources.filter(source=>source.needsIntake).length,1);
 await page.locator('[data-source-tab=assets]').click();
 assert.equal(await tile(queued[0].id).count(),1);
 assert.equal(await tile(sources[5].id).count(),0);
 assert.deepEqual(errors,[]);
 console.log('PASS multiple-file intake persists review state and the Assets view keeps reviewed files available');
 const assetCount=(await save()).sources.length;
 await page.locator('[data-mode=story]').click();
 await page.locator('#story-reuse-asset').click();
 await page.locator('#input-dialog select[name=id]').selectOption(sources[0].id);
 await page.locator('#dialog-submit').click();
 await page.locator('#input-dialog').waitFor({state:'hidden'});
 await page.waitForFunction(()=>document.querySelector('#story-current-step').textContent==='Loading dock image');
 const withStoryAsset=await save();
 assert.equal(withStoryAsset.sources.length,assetCount);
 const step=withStoryAsset.views.find(item=>item.title==='Loading dock image');
 assert.equal(step.presenter.format,'image');
 assert.equal(step.cardIds.length,1);
 assert.equal(withStoryAsset.evidence.find(item=>item.id===withStoryAsset.cards.find(card=>card.id===step.cardIds[0]).evidenceId).sourceId,sources[0].id);
 console.log('PASS a Story step reuses the existing image source without copying its file');
 await page.locator('[data-mode=research]').click();
 await (await boardControl(page, '[data-panel=sources]', 'navigation')).click();
 await page.evaluate(()=>document.querySelector('[data-source-tab=sources]').click());
 await app.evaluate(({ipcMain,nativeImage})=>{
  ipcMain.removeHandler('source:capture');
  let calls=0;
  ipcMain.handle('source:capture',async (_event,{url,discover})=>{
   if(discover!==false)throw Error('Unexpected crawl request.');
   await new Promise(resolve=>setTimeout(resolve,1200));
   const refreshed=++calls>1;
   return {url,title:refreshed?'Harbor records updated':'Harbor records',capturedAt:refreshed?'2026-11-20T12:05:00.000Z':'2026-11-20T12:00:00.000Z',version:'a'.repeat(64),
    text:'Saved page context for Watson.',
    thumbnail:'data:image/jpeg;base64,'+nativeImage.createFromBitmap(Buffer.from([0,0,255,255]),{width:1,height:1}).toJPEG(75).toString('base64'),
    ...(refreshed?{thumbnail:undefined,thumbnailFallback:{mime:'image/gif',bytes:Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64')}}:{}),
    links:[]};
  });
 });
 const web=tile(sources[5].id);
 await web.locator('.source-tile-menu summary').click();
 assert.equal(await web.getByRole('button',{name:'Crawl related pages',exact:true}).count(),0);
 await web.locator('.source-tile-menu summary').click();
 const fetchAll=page.getByRole('button',{name:'Fetch all',exact:true});
 await fetchAll.click();
 await web.locator('[data-capture-state=fetching]').waitFor();
 await page.getByRole('button',{name:'Grid',exact:true}).click();
 await web.locator('[data-capture-state=ready]').waitFor();
 await web.scrollIntoViewIfNeeded();
 await page.waitForFunction(id=>document.querySelector('[data-source-thumb="'+id+'"] img')?.naturalWidth>0,sources[5].id);
 const captured=await save();
 assert.equal(captured.sources.length,assetCount);
 assert.equal(captured.sources.find(source=>source.id===sources[5].id).title,'Harbor records');
 assert.equal(captured.sources.find(source=>source.id===sources[5].id).webCaptures.at(-1).text,'Saved page context for Watson.');
 assert.equal((await fetchAll.isDisabled()),false);
 await fetchAll.click();
 await page.getByRole('button',{name:'Fetching sources…',exact:true}).waitFor();
 await web.locator('[data-capture-state=fetching]').waitFor();
 await web.locator('[data-capture-state=ready]').waitFor();
 assert.equal(await web.locator('time').getAttribute('datetime'),'2026-11-20T12:05:00.000Z');
 assert.equal(await web.locator('h3').textContent(),'Harbor records updated');
 const updatedCapture=(await save()).sources.find(source=>source.id===sources[5].id).webCaptures.at(-1);
 assert.notEqual(updatedCapture.thumbnail,captured.sources.find(source=>source.id===sources[5].id).webCaptures.at(-1).thumbnail);
 await page.getByText(/of .* processed/).waitFor();
 await web.dblclick();
 await page.locator('#asset-preview').getByText('Saved page context for Watson.').waitFor();
 assert.deepEqual(errors,[]);
 console.log('PASS Fetch all captures saved links without crawling and shows the received thumbnail');

}finally{await app.close();}
