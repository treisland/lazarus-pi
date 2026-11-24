import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createRequire} from 'node:module';
import {_electron as electron} from 'playwright';
import {blankProject} from '../src/core.mjs';
import {boardControl, enterInvestigation, waitForBoardMotion} from './startup-helper.mjs';

const temp=await mkdtemp(join(tmpdir(),'lazarus-board-source-'));
const dir=join(temp,'project');
await mkdir(dir);
await writeFile(join(dir,'project.json'),JSON.stringify(blankProject('Board source picker')));
const text=join(temp,'board-reference.txt');
await writeFile(text,'Original source document');
const env={...process.env,TH_TEST_DIR:dir,TH_TEST_USERDATA:join(temp,'profile')};
delete env.ELECTRON_RUN_AS_NODE;
const require=createRequire(import.meta.url);
const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],env});
const page=await app.firstWindow(),errors=[];
page.on('pageerror',error=>errors.push(error.message));
const save=async()=>{
 await page.evaluate(()=>window.flushProject());
 return JSON.parse(await readFile(join(dir,'project.json'),'utf8'));
};
const waitCount=count=>page.waitForFunction(count=>document.querySelectorAll('.evidence-card').length===count,count);
try{
 await enterInvestigation(page);
 await page.locator('#file-menu-button').click();
 await page.locator('[data-file=open]').click();
 await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='Board source picker');
 const sourceDialog=page.locator('#input-dialog');
 const startSource=async()=>{
  await page.locator('#board-add').click();
  await page.getByRole('menuitem',{name:'Source',exact:true}).click();
  await sourceDialog.locator('select[name=method]').waitFor();
 };
 const beforePicker=await save();
 await startSource();
 await sourceDialog.getByRole('button',{name:'Cancel',exact:true}).click();
 assert.equal((await save()).cards.length,beforePicker.cards.length);
 await startSource();
 await sourceDialog.locator('select[name=method]').selectOption('url');
 await page.locator('#dialog-submit').click();
 await sourceDialog.getByLabel('Web URL').fill('https://example.com/board-first');
 await sourceDialog.getByLabel('Source title (optional)',{exact:true}).fill('Board-first reference');
 await sourceDialog.getByRole('button',{name:'Use source'}).click();
 await waitCount(beforePicker.cards.length+1);
 let afterPicker=await save();
 const reference=afterPicker.sources.find(s=>s.title==='Board-first reference');
 assert(reference);
 assert(afterPicker.evidence.some(e=>e.sourceId===reference.id&&e.citations.some(c=>c.sourceId===reference.id)));
 await (await boardControl(page,'[data-panel=sources]','navigation')).click();
 await page.locator('[data-inspect-source="'+reference.id+'"]').waitFor();
 await (await boardControl(page,'[data-panel=board]','navigation')).click();

 await startSource();
 await sourceDialog.locator('select[name=method]').selectOption('existing');
 await page.locator('#dialog-submit').click();
 await sourceDialog.getByLabel('Search sources').fill('Board-first reference');
 await sourceDialog.locator('select[name=id]').selectOption(reference.id);
 await sourceDialog.getByRole('button',{name:'Use source'}).click();
 await waitCount(beforePicker.cards.length+2);
 afterPicker=await save();
 assert.equal(afterPicker.evidence.filter(e=>e.sourceId===reference.id).length,2);
 assert.equal(afterPicker.sources.filter(s=>s.url===reference.url).length,1);

 await app.evaluate((_,file)=>process.env.TH_TEST_ASSET=file,text);
 await startSource();
 await sourceDialog.locator('select[name=method]').selectOption('file');
 await page.locator('#dialog-submit').click();
 await waitCount(beforePicker.cards.length+3);
 afterPicker=await save();
 const importedRecord=afterPicker.evidence.find(e=>e.id===afterPicker.cards.at(-1).evidenceId);
 assert(afterPicker.sources.find(s=>s.id===importedRecord.sourceId)?.asset);

 await page.locator('#board-add').click();
 await page.getByRole('menuitem',{name:'Note',exact:true}).click();
 const titleField=await boardControl(page,'#inspector [data-field=title]','dossier');
 await titleField.fill('Legacy card');
 await titleField.blur();
 await (await boardControl(page,'#inspector [data-field=type]','dossier')).selectOption('source');
 const legacy=await save();
 const legacyCard=legacy.cards.at(-1);
 const link=await boardControl(page,'#inspector [data-action=link-source-card]','dossier');
 await link.click();
 await sourceDialog.locator('select[name=method]').selectOption('existing');
 await page.locator('#dialog-submit').click();
 await sourceDialog.locator('select[name=id]').selectOption(reference.id);
 await sourceDialog.getByRole('button',{name:'Use source'}).click();
 await page.locator('#inspector [data-action=link-source-card]').waitFor({state:'detached'});
 const repaired=await save();
 assert.deepEqual(repaired.cards.at(-1),legacyCard);
 assert(repaired.evidence.some(e=>e.id===legacyCard.evidenceId&&e.title==='Legacy card'&&e.sourceId===reference.id));
 assert.deepEqual(errors,[]);
 console.log('PASS Source picker cancellation, URL and file registration, existing-source reuse, and in-place repair');
 const camera=()=>page.locator('#world').evaluate(world=>world.style.transform);
 const boardBounds=async()=>page.locator('#viewport').boundingBox();
 const assertFramed=async()=>{
  const bounds=await boardBounds();
  const selected=await page.locator('.evidence-card.selected').all();
  for(const card of selected){
   const box=await card.boundingBox();
   assert(box.x>=bounds.x-1&&box.y>=bounds.y-1);
   assert(box.x+box.width<=bounds.x+bounds.width+1&&box.y+box.height<=bounds.y+bounds.height+1);
  }
  return selected.length;
 };
 const addNote=async()=>{
  await page.locator('#board-add').click();
  await page.getByRole('menuitem',{name:'Note',exact:true}).click();
  await page.waitForFunction(()=>document.activeElement?.matches('#inspector [data-field=title]'));
  await waitForBoardMotion(page);
 };
 const zoom=()=>page.locator('#world').evaluate(world=>new DOMMatrixReadOnly(world.style.transform).a);
 for(let i=0;i<16;i++)await page.locator('#zoom-out').click();
 await waitForBoardMotion(page);
 const wideCamera=await camera(),wideZoom=await zoom();
 assert(wideZoom<0.5);
 await addNote();
 assert(await zoom()>wideZoom,'Fit Selection should zoom in on a new card even if it was already visible');
 assert.equal(await assertFramed(),1);
 await page.locator('#return-board-view').click();
 await waitForBoardMotion(page);
 assert.equal(await camera(),wideCamera);

 const minimap=page.locator('#board-minimap');
 if(await minimap.locator('svg').isHidden())await minimap.getByRole('button').click();
 await minimap.locator('svg').evaluate(map=>{
  for(let i=0;i<60;i++)map.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
 });
 const offscreenCamera=await camera();
 assert.notEqual(offscreenCamera,wideCamera);
 await addNote();
 assert.notEqual(await camera(),offscreenCamera);
 assert.equal(await assertFramed(),1);
 await page.locator('#return-board-view').click();
 await waitForBoardMotion(page);
 assert.equal(await camera(),offscreenCamera);

 await page.locator('#viewport').evaluate(host=>{
  const data=new DataTransfer();
  data.setData('text/plain','https://example.com/first-batch\nhttps://example.com/second-batch');
  host.focus();
  host.dispatchEvent(new ClipboardEvent('paste',{bubbles:true,clipboardData:data}));
 });
 await page.waitForFunction(()=>document.querySelectorAll('.evidence-card.selected').length===2);
 await waitForBoardMotion(page);
 assert.equal(await assertFramed(),2);
 assert.deepEqual(errors,[]);
 console.log('PASS new cards fit from wide and offscreen views, Return view restores the camera, and batches frame together');
}finally{await app.close();}
