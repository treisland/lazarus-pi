import {boardControl,openEvidencePlacement,waitForBoardMotion} from './startup-helper.mjs';
import {revealInspector} from './inspector-helper.mjs';
import {inspectorAction,inspectorTab,clickSourceAction,connectionStyle} from './inspector-helper.mjs';
import {enterInvestigation,openSampleInvestigation} from './startup-helper.mjs';
import {_electron as electron} from 'playwright';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-foundations-')),dir=path.join(temp,'project');await fs.mkdir(dir);
const png=path.join(temp,'image.png'),txt=path.join(temp,'notes.txt'),pdfFile=path.join(temp,'record.pdf'),wav=path.join(temp,'recording.wav');
await fs.writeFile(png,Buffer.concat([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=','base64'),Buffer.from('PRIVATE_ORIGINAL_METADATA')]));
await fs.writeFile(txt,'Archive note\nThe harbor gate closed at 9:32.\nThe second entry needs checking.');
function makePDF(){
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>',null,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>',null,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 for(const [i,text]of [[3,'First page archive content.'],[5,'Second page source content.']]){const stream='BT /F1 18 Tf 60 700 Td ('+text+') Tj ET';objects[i]='<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream';}
 let output='%PDF-1.4\n',offsets=[0];objects.forEach((o,i)=>{offsets.push(Buffer.byteLength(output));output+=(i+1)+' 0 obj\n'+o+'\nendobj\n';});const offset=Buffer.byteLength(output);output+='xref\n0 8\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF';return output;
}
await fs.writeFile(pdfFile,makePDF());
const audio=Buffer.alloc(44+16000*2);audio.write('RIFF',0);audio.writeUInt32LE(audio.length-8,4);audio.write('WAVEfmt ',8);audio.writeUInt32LE(16,16);audio.writeUInt16LE(1,20);audio.writeUInt16LE(1,22);audio.writeUInt32LE(16000,24);audio.writeUInt32LE(32000,28);audio.writeUInt16LE(2,32);audio.writeUInt16LE(16,34);audio.write('data',36);audio.writeUInt32LE(audio.length-44,40);await fs.writeFile(wav,audio);
const env={...process.env,TH_TEST_DIR:dir,TH_TEST_ASSET:png,TH_TEST_USERDATA:path.join(temp,'profile')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],cwd:process.cwd(),env});
await fs.mkdir('test-results',{recursive:true});
const page=await app.firstWindow(),errors=[],passed=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
async function save(){await page.evaluate(()=>window.flushProject());return JSON.parse(await fs.readFile(path.join(dir,'project.json')));}
async function setAsset(file){await app.evaluate((_,file)=>process.env.TH_TEST_ASSET=file,file);}
async function submit(){await page.locator('#dialog-submit').click();await page.locator('#input-dialog').waitFor({state:'hidden'});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));}
async function add(type){await page.locator('#rail-add-evidence:visible, #board-add:visible, #add-evidence:visible').last().click();await page.locator('[data-add-card="'+type+'"]').click();if(type==='event'){await page.locator('#dialog-fields input[name=title]').fill('New event');await submit();}await page.waitForFunction(t=>document.querySelector('[data-field=type]')?.value===t,type);}
async function selectText(selector,needle){await page.locator(selector).evaluate((node,needle)=>{const index=node.textContent.indexOf(needle);if(index<0)throw Error('Text not found');const range=document.createRange();range.setStart(node.firstChild,index);range.setEnd(node.firstChild,index+needle.length);const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);},needle);}
async function check(name,fn){await fn();passed.push(name);console.log('PASS '+name);}
try{
 await enterInvestigation(page);await openSampleInvestigation(page);await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='The Harbor Archive');await page.waitForSelector('.evidence-card');await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');
 let p=await save(),originalBoard=p.boards[0].id,personId=p.cards[0].id,personEvidence=p.cards[0].evidenceId,comparisonBoard;
 await check('reuse canonical evidence across boards without sharing placement geometry',async()=>{
 await page.locator('[data-card="'+personId+'"]').click();await (await boardControl(page, '[data-field=title]', "dossier")).fill('Shared witness');await page.locator('[data-field=title]').blur();
 await (await boardControl(page, '#new-board', "navigation")).click();await page.locator('input[name=title]').fill('Comparison board');await submit();
 p=await save();comparisonBoard=p.boards[1].id;assert.equal(await page.locator('.evidence-card').count(),0);
 await page.locator('#board-select').selectOption(originalBoard);
 await (await boardControl(page, '#reuse-evidence', "navigation")).click();const tile=page.locator('[data-tray-evidence="'+personEvidence+'"]');
 await tile.locator('summary').click();
 await tile.getByRole('button',{name:'Place on another board…',exact:true}).click();
 await page.locator('select[name=boardId]').selectOption(comparisonBoard);await submit();
 await page.locator('[data-tray-close]').click();
 await page.waitForSelector('.evidence-card');await (await boardControl(page, '[data-field=text]', "dossier")).fill('Updated from the comparison board.');await page.locator('[data-field=text]').blur();
 p=await save();assert.equal(p.evidence.length,5);assert.equal(p.cards.length,6);const other=p.cards.find(c=>c.boardId===comparisonBoard);const original=p.cards.find(c=>c.id===personId);assert.notEqual(original.x,other.x);
 await (await boardControl(page, '#board-select', "navigation")).selectOption(originalBoard);assert.equal(await page.locator('[data-card="'+personId+'"] h3').textContent(),'Shared witness');assert((await page.locator('[data-card="'+personId+'"] p').textContent()).includes('Updated from'));
 });
 await check('remove a placement preserves shared evidence and Undo restores its references',async()=>{
 await (await boardControl(page, '[data-panel=list]', "navigation")).click();await openEvidencePlacement(page,personId);await inspectorAction(page,'delete');
 p=await save();assert(p.evidence.some(e=>e.id===personEvidence));assert(p.cards.some(c=>c.evidenceId===personEvidence&&c.boardId===comparisonBoard));assert(!p.cards.some(c=>c.id===personId));
 await page.locator('#undo').click();p=await save();assert(p.cards.some(c=>c.id===personId));assert(p.connections.some(c=>c.from===personId));
 });
 await check('saved layouts survive board moves and frame changes persist independently',async()=>{
 p=await save();const old=p.views[0].layout.find(c=>c.id===personId).x;
 await (await boardControl(page, '[data-panel=list]', "navigation")).click();await openEvidencePlacement(page,personId);await page.locator('#viewport').focus();await page.keyboard.press('ArrowRight');p=await save();
 assert.notEqual(p.cards.find(c=>c.id===personId).x,old);assert.equal(p.views[0].layout.find(c=>c.id===personId).x,old);
 await page.locator('[data-mode=story]').click();await (await boardControl(page, '[data-action=frame-layout]', "dossier")).click();await (await boardControl(page, '[data-field=frame-width]', "dossier")).fill('1100');await page.locator('[data-field=frame-width]').blur();
 await (await boardControl(page, '[data-field=view-transition]', "dossier")).selectOption('cut');p=await save();assert.equal(p.views[0].frame.width,1100);assert.equal(p.views[0].transition,'cut');
 await (await boardControl(page, '[data-action=refresh-layout]', "dossier")).click();p=await save();assert.equal(p.views[0].layout.find(c=>c.id===personId).x,p.cards.find(c=>c.id===personId).x);
 });
 await check('approved audience images are reencoded and originals/private data are excluded',async()=>{
 await page.locator('[data-mode=research]').click();await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await clickSourceAction(page,'#import-source');await page.waitForSelector('#asset-preview img');
 await page.locator('[data-source-card]').click();await page.waitForFunction(()=>document.querySelector('[data-field=type]')?.value==='image');
 const imagePlacement=(await save()).cards.at(-1);
 await page.locator('[data-mode=story]').click();await (await boardControl(page, '#save-view', "navigation")).click();await page.locator('input[name=title]').fill('Image view');await submit();p=await save();const view=p.views.at(-1);
 let data=await page.evaluate(async p=>window.desktop.prepareView({project:p,viewId:p.views.at(-1).id}),p);assert(!data.cards[0].image);
 await page.locator('[data-mode=research]').click();await (await boardControl(page, '[data-panel=list]', "navigation")).click();await openEvidencePlacement(page,imagePlacement.id);await (await revealInspector(page,'[data-field=audienceImage]' )).check();await page.waitForFunction(()=>{const n=document.querySelector('[data-field=audienceImage]');return n?.checked&&!n.disabled;});p=await save();
 data=await page.evaluate(async p=>window.desktop.prepareView({project:p,viewId:p.views.at(-1).id}),p);
 assert(data.cards[0].image?.startsWith('data:image/png;base64,'),data.cards[0].imageError);assert(!Buffer.from(data.cards[0].image.split(',')[1],'base64').includes(Buffer.from('PRIVATE_ORIGINAL_METADATA')));assert(!JSON.stringify(data).includes('assets/'));assert(!data.notes);assert(!data.sources);
 const assetFile=path.join(dir,p.sources.find(s=>s.kind==='image').asset);await fs.appendFile(assetFile,'CHANGED');const changed=await page.evaluate(async p=>window.desktop.prepareView({project:p,viewId:p.views.at(-1).id}),p);assert.equal(changed.cards[0].imageApproved,false);assert(!changed.cards[0].image);await fs.writeFile(assetFile,(await fs.readFile(assetFile)).subarray(0,-7));
 await page.locator('[data-mode=story]').click();await page.locator('#view-strip [data-view="'+(p.views.length-1)+'"]').click();await page.waitForSelector('#story-stage img');await page.screenshot({path:'test-results/story-approved-image.png'});
 await page.locator('#present').click();await page.waitForTimeout(300);const audience=app.windows().find(w=>w!==page);await audience.waitForSelector('.stage-image');assert.equal(await audience.evaluate(()=>typeof window.desktop),'undefined');
 const stage=audience.locator('#audience-stage');await stage.hover();await audience.mouse.wheel(0,-250);const explored=await audience.locator('.stage-scene').getAttribute('style');await audience.locator('#audience-reset').click();assert.notEqual(await audience.locator('.stage-scene').getAttribute('style'),explored);await page.locator('[data-mode=research]').click();await (await boardControl(page, '[data-panel=list]', "navigation")).click();await openEvidencePlacement(page,imagePlacement.id);await (await revealInspector(page,'[data-field=private]' )).check();await audience.waitForFunction(()=>document.querySelectorAll('.stage-card').length===0);await (await revealInspector(page,'[data-field=private]' )).uncheck();await page.evaluate(()=>window.desktop.stopPresentation());
 });
 await check('plain text excerpts retain citations and source navigation returns to the board',async()=>{
 await setAsset(txt);await page.locator('[data-mode=research]').click();await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await clickSourceAction(page,'#import-source');await page.waitForSelector('.source-reader .document-text');
 await selectText('.source-reader .document-text','The harbor gate closed at 9:32.');await page.getByRole('button',{name:'Create cited excerpt from selection',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-field=type]')?.value==='quote');
 p=await save();const e=p.evidence.at(-1);assert.equal(e.text,'The harbor gate closed at 9:32.');assert.equal(e.citations.length,1);
 const placement=p.cards.at(-1).id;await (await revealInspector(page,'[data-open-citation]')).click();await page.waitForSelector('.source-reader .document-text');await page.locator('#history-back').click();assert.equal(await page.locator('.evidence-card.selected').getAttribute('data-card'),placement);
 await (await revealInspector(page,'[data-open-citation]')).click();await page.locator('[data-source-backlink="'+placement+'"]').click();assert.equal(await page.locator('.evidence-card.selected').getAttribute('data-card'),placement);
 });
 await check('local PDF pages render and excerpts reopen the cited page',async()=>{
 await setAsset(pdfFile);await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await clickSourceAction(page,'#import-source');
 await page.waitForFunction(()=>document.querySelector('.pdf-text')?.textContent.includes('First page'),{timeout:20000});
 await page.getByRole('button',{name:'Next page →',exact:true}).click();await page.waitForFunction(()=>document.querySelector('.pdf-text')?.textContent.includes('Second page'));
 await page.screenshot({path:'test-results/source-pdf.png'});await selectText('.pdf-text','Second page source content.');await page.getByRole('button',{name:'Create cited excerpt from selection',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-field=type]')?.value==='quote');
 p=await save();const e=p.evidence.at(-1);assert.equal(e.citations[0].page,2);assert.equal(e.citations[0].locator,'Page 2');
 await (await revealInspector(page,'[data-open-citation]')).click();await page.waitForFunction(()=>document.querySelector('.pdf-text')?.textContent.includes('Second page'));
 });
 await check('audio ranges become timestamped evidence without duplicating the recording',async()=>{
 await setAsset(wav);await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await clickSourceAction(page,'#import-source');await page.waitForFunction(()=>document.querySelector('.source-reader audio')?.duration>0);
 const inputs=page.locator('.audio-range input');await inputs.nth(0).fill('0.2');await inputs.nth(1).fill('0.7');await page.getByRole('button',{name:'Create audio excerpt',exact:true}).click();
 await page.waitForFunction(()=>document.querySelector('[data-field=type]')?.value==='audio');p=await save();const e=p.evidence.at(-1);assert.equal(e.attributes.audioStart,.2);assert.equal(e.attributes.audioEnd,.7);assert.equal(e.citations[0].start,.2);
 await (await boardControl(page,'[data-preview]','dossier')).click();await page.waitForFunction(()=>document.querySelector('.source-reader audio')?.duration>0);assert.equal(await inputs.nth(0).inputValue(),'0.2');assert.equal(await inputs.nth(1).inputValue(),'0.7');
 });
 await check('folders, event ranges and private notebook excerpts are usable',async()=>{
 await (await boardControl(page, '#new-folder', "navigation")).click();await page.locator('input[name=title]').fill('Archive research');await submit();
 await (await boardControl(page, '#board-settings', "navigation")).click();await page.locator('select[name=folderId]').selectOption({label:'Archive research'});await submit();p=await save();assert(p.boards.find(b=>b.id===originalBoard).folderId);
 await add('event');await (await boardControl(page, '[data-field=title]', "dossier")).fill('Harbor visit');await page.locator('[data-field=title]').blur();
 await page.locator('#cards-layer [data-edit-event]').click();await page.locator('input[name=dateStart]').fill('1908-10-14');await page.locator('input[name=dateEnd]').fill('1908-10-15');await page.locator('select[name=datePrecision]').selectOption('approximate');await submit();
 await (await boardControl(page, '[data-panel=timeline]', "navigation")).click();assert((await page.locator('.timeline-event').innerText()).includes('Oct 14, 1908'));assert((await page.locator('.timeline-event').innerText()).includes('approximate'));
 await (await boardControl(page, '[data-panel=notebook]', "navigation")).click();await page.getByRole('button',{name:'Edit note',exact:true}).click();await page.locator('#notebook').fill('Private idea to investigate.');await page.getByRole('button',{name:'Save note',exact:true}).click();await page.locator('#notebook').evaluate(n=>n.setSelectionRange(0,n.value.length));await page.locator('#note-to-card').click();p=await save();assert.equal(p.evidence.at(-1).private,true);
 });
 await check('folder navigation, rename and removal preserve boards and descendants',async()=>{
 p=await save();const folder=p.folders.find(f=>f.title==='Archive research'),board=p.boards.find(b=>b.folderId===folder.id);await (await boardControl(page,'[data-folder="'+folder.id+'"]>summary','navigation')).click();await (await boardControl(page,'[data-folder-board="'+board.id+'"]','navigation')).click();assert.equal(await page.locator('#board-select').inputValue(),board.id);
 await (await boardControl(page,'[aria-label="Edit folder Archive research"]','navigation')).click();await page.locator('input[name=title]').fill('Reviewed archive');await submit();
 await (await boardControl(page, '#new-folder', "navigation")).click();await page.locator('input[name=title]').fill('Nested records');await page.locator('select[name=parentId]').selectOption(folder.id);await submit();
 await (await boardControl(page,'[aria-label="Edit folder Reviewed archive"]','navigation')).click();await page.locator('select[name=operation]').selectOption('delete');await submit();p=await save();assert(!p.folders.some(f=>f.id===folder.id));assert.equal(p.folders.find(f=>f.title==='Nested records').parentId,null);assert.equal(p.boards.find(b=>b.id===board.id).folderId,null);
 });
 await check('drag-to-connect and manual bends persist on the active board',async()=>{
 await (await boardControl(page, '[data-panel=list]', "navigation")).click();await openEvidencePlacement(page,personId);await page.locator('#fit').click();await waitForBoardMotion(page);p=await save();const count=p.connections.length,other=p.cards[2].id;
 const from=await page.locator('[data-pin-card="'+personId+'"][data-pin=right]').boundingBox(),to=await page.locator('[data-pin-card="'+other+'"][data-pin=left]').boundingBox();
 await page.mouse.move(from.x+6,from.y+6);await page.mouse.down();await page.mouse.move(to.x+6,to.y+6,{steps:6});await page.mouse.up();
 await boardControl(page,'#inspector','dossier');await page.waitForSelector('[data-field=fromAnchor]');await connectionStyle(page,'elbow');await (await boardControl(page, '[data-action=bend]', "dossier")).click();await page.locator('input[name=x]').fill('600');await page.locator('input[name=y]').fill('350');await submit();p=await save();assert.equal(p.connections.length,count+1);assert.deepEqual(p.connections.at(-1).bend,{x:600,y:350});assert.equal(p.connections.at(-1).style,'elbow');
 });
 await check('visual evidence tray previews, filters, places at the pointer and undoes a batch',async()=>{
 const before=await save();
 const camera=()=>page.locator('#world').evaluate(node=>node.style.transform);
 const initial=await camera();
 const toggle=page.getByRole('button',{name:'Evidence tray',exact:true});
 await toggle.click();
 assert.equal(await toggle.getAttribute('aria-expanded'),'true');
 const tray=page.getByRole('region',{name:'Evidence tray'});
 const search=tray.getByRole('searchbox');
 const image=before.evidence.find(item=>item.type==='image'&&item.sourceId);
 await search.fill(image.title);
 const tile=tray.locator('[data-tray-evidence="'+image.id+'"]');
 const preview=tile.locator('.tray-preview');
 await tile.locator('img').waitFor({timeout:10000});
 const standardHeight=(await preview.boundingBox()).height;
 await tray.getByLabel('Preview size').selectOption('large');
 assert((await preview.boundingBox()).height>standardHeight);
 const assertPreviewFillsFrame=()=>tile.locator('img').evaluate(image=>{
  const frame=image.parentElement;
  return getComputedStyle(image).objectFit==='contain'&&image.offsetHeight>=frame.clientHeight-8&&image.offsetWidth>=frame.clientWidth-8;
 });
 assert(await assertPreviewFillsFrame());
 await tray.getByLabel('Layout').selectOption('rows');
 assert.equal(await tray.getAttribute('data-layout'),'rows');
 assert(await assertPreviewFillsFrame());
 await tray.getByLabel('Preview size').selectOption('small');
 assert(await assertPreviewFillsFrame());
 await tray.getByLabel('Preview size').selectOption('large');
 await tray.getByLabel('Layout').selectOption('grid');
 const canvas=await page.locator('#viewport').boundingBox();
 await tile.dragTo(page.locator('#viewport'),{sourcePosition:{x:45,y:30},targetPosition:{x:canvas.width-95,y:95}});
 await page.waitForFunction(count=>document.querySelectorAll('#cards-layer [data-card]').length>=count,
  before.cards.filter(card=>card.boardId===originalBoard).length+1);
 let after=await save();
 assert.equal(after.evidence.length,before.evidence.length);
 assert.equal(after.cards.at(-1).evidenceId,image.id);
 assert.deepEqual(after.cards.at(-1).mediaFit,{mode:'fit',x:.5,y:.5});
 assert.equal(after.cards.at(-1).height-92,after.cards.at(-1).width-24);
 const originalImage=before.cards.find(card=>card.evidenceId===image.id);
 assert.deepEqual(after.cards.find(card=>card.id===originalImage.id),originalImage);
 assert(await page.locator('#viewport .board-drop-hint').isHidden());
 assert.equal(await camera(),initial);
 await search.fill('');
 await page.screenshot({path:'test-results/evidence-tray.png'});
 const options=tray.locator('.tray-tile input[type=checkbox]');
 await options.nth(0).check();await options.nth(1).check();
 await tray.getByRole('button',{name:'Add selected (2)'}).click();
 after=await save();assert.equal(after.cards.length,before.cards.length+3);
 await toggle.click();
 assert.equal(await toggle.getAttribute('aria-expanded'),'false');
 await tray.waitFor({state:'hidden'});
 assert.equal(await camera(),initial);
 await page.locator('#undo').click();
 assert.equal((await save()).cards.length,before.cards.length+1);
 await page.locator('#board-select').selectOption(comparisonBoard);
 await (await boardControl(page,'#reuse-evidence','navigation')).click();
 assert.equal(await tray.getByLabel('Preview size').inputValue(),'large');
 await tray.getByRole('button',{name:'Filters',exact:true}).click();
 await tray.getByLabel('Not on this board').check();
 await tray.getByLabel('Evidence type').selectOption('image');
 await tray.getByLabel('Evidence type').press('Escape');
 await search.fill(image.title);
 await tile.getByRole('button',{name:/Add to board/}).press('Enter');
 await tile.waitFor({state:'detached'});
 const buttonPlaced=await save();
 assert.equal(buttonPlaced.cards.at(-1).boardId,comparisonBoard);
 assert.equal(buttonPlaced.cards.at(-1).evidenceId,image.id);
 await tray.getByRole('button',{name:'Remove filter Not on this board',exact:true}).click();
 await tile.getByRole('button',{name:/Show on board/}).press('Enter');
 assert(await page.locator('[data-card="'+buttonPlaced.cards.at(-1).id+'"]').evaluate(node=>node.classList.contains('selected')));
 await tray.getByRole('button',{name:'Collapse'}).click();
 });
 assert.deepEqual(errors,[]);await fs.mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/foundations-board.png'});await fs.writeFile('test-results/foundations-report.json',JSON.stringify({passed,rendererErrors:errors,projectDir:dir},null,2));console.log('PASS all '+passed.length+' foundation journeys.');
}finally{await page.evaluate(()=>window.desktop.stopPresentation()).catch(()=>{});await app.close();}
