import {boardControl} from './startup-helper.mjs';
import {revealInspector,bringCardToFront} from './inspector-helper.mjs';
import {inspectorTab,clickSourceAction} from './inspector-helper.mjs';
import {enterInvestigation} from './startup-helper.mjs';
import {_electron as electron} from 'playwright';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {mediaFixtures} from './media-fixtures.mjs';
const require=createRequire(import.meta.url),temp=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-media-')),profile=path.join(temp,'profile'),destination=path.join(temp,'saved-project');
const files=await mediaFixtures(temp);
const env={...process.env,TH_TEST_USERDATA:profile};delete env.ELECTRON_RUN_AS_NODE;delete env.TH_TEST_DIR;delete env.TH_TEST_ASSET;
const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],cwd:process.cwd(),env});
await app.evaluate(({app},folder)=>{const original=app.getPath.bind(app);app.getPath=name=>name==='documents'?folder:original(name);},path.join(temp,'documents'));
const page=await app.firstWindow(),errors=[],passed=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
await app.evaluate(({dialog})=>{globalThis.dialogRequests=[];globalThis.dialogResponses=[];dialog.showOpenDialog=async(_,options)=>{globalThis.dialogRequests.push(options);return globalThis.dialogResponses.shift()||{canceled:true,filePaths:[]};};});
const choose=async file=>app.evaluate((_,file)=>globalThis.dialogResponses.push(file?{canceled:false,filePaths:[file]}:{canceled:true,filePaths:[]}),file);
const calls=()=>app.evaluate(()=>globalThis.dialogRequests);
const draft=async()=>{await page.evaluate(()=>window.flushProject());const pointer=JSON.parse(await fs.readFile(path.join(profile,'last-draft.json')));return {dir:pointer.path,project:JSON.parse(await fs.readFile(path.join(pointer.path,'project.json')))};};
async function check(name,fn){await fn();passed.push(name);console.log('PASS '+name);}
try{
 await enterInvestigation(page);await page.waitForSelector('.evidence-card');
 await check('unsaved import opens only the file picker and cancellation changes nothing',async()=>{
  const before=await draft(),pointerBefore=JSON.parse(await fs.readFile(path.join(profile,'last-draft.json')));
  await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await choose(null);await clickSourceAction(page,'#import-source');await page.waitForTimeout(100);
  assert.equal(await page.locator('.source-tile').count(),before.project.sources.length);assert.deepEqual((await calls()).map(x=>x.properties),[['openFile']]);const after=await draft();assert.deepEqual(JSON.parse(await fs.readFile(path.join(profile,'last-draft.json'))),pointerBefore);assert.equal(after.dir,before.dir);assert.deepEqual(after.project,before.project);
  await choose(files.image);await clickSourceAction(page,'#import-source');await page.waitForSelector('#asset-preview img');assert.equal(await page.locator('#asset-preview img').evaluate(n=>n.complete&&n.naturalWidth>0),true);
  assert((await calls()).every(c=>c.properties.includes('openFile')));assert.equal(await page.locator('#save-status').textContent(),'Saved draft locally');
 });
 await check('image evidence displays its actual image and survives draft reload',async()=>{
  await page.getByRole('button',{name:'Create image evidence',exact:true}).click();await page.waitForFunction(()=>{const images=document.querySelectorAll('.evidence-card.image img');return images.length===2&&images[1].naturalWidth>0;});
  assert.equal(await page.locator('.evidence-card.image img').last().evaluate(n=>n.complete&&n.naturalWidth>0),true);
  const before=(await draft()).project.id;await page.reload();await enterInvestigation(page);await page.waitForSelector('.evidence-card.image img');assert.equal((await draft()).project.id,before);
  assert.equal(await page.locator('.evidence-card.image img').last().evaluate(n=>n.complete&&n.naturalWidth>0),true);
 });
 await check('Audio card choice picks a recording and playback survives card selection',async()=>{
  await choose(files.audio);await page.locator('#board-add:visible, #add-evidence:visible').last().click();await page.getByRole('menuitem',{name:'Audio',exact:true}).click();
  await page.waitForFunction(()=>!window.beforeReopenCard?.isConnected&&document.querySelector('.evidence-card.audio audio')?.duration>0);
  const requests=await calls();assert.deepEqual(requests.at(-1).filters[0].extensions,['mp3','wav','ogg','m4a']);
  await page.locator('.evidence-card.audio audio').evaluate(async n=>{window.retainedAudio=n;n.muted=true;await n.play();});
  const person=await page.locator('.evidence-card.person').first().getAttribute('data-card');await (await boardControl(page, '[data-panel=list]', "navigation")).click();await page.locator('[data-jump-card="'+person+'"]').click();assert.equal(await page.locator('.evidence-card.audio audio').evaluate(n=>n===window.retainedAudio&&!n.paused),true);
  await page.locator('.evidence-card.audio audio').evaluate(n=>n.pause());
 });
 await check('citation and other required-field dialogs cancel with empty inputs',async()=>{
  await (await revealInspector(page,'[data-action=cite]')).click();assert.equal(await page.locator('input[name=locator]').inputValue(),'');await page.locator('#dialog-submit').click();assert.equal(await page.locator('#input-dialog').evaluate(n=>n.open),true);
  await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.locator('#input-dialog').waitFor({state:'hidden'});
  await (await boardControl(page, '#new-folder', "navigation")).click();await page.getByRole('button',{name:'Cancel',exact:true}).click();await page.locator('#input-dialog').waitFor({state:'hidden'});
 });
 // Use an unclaimed record; entity endpoints must stay entities while their shared claims exist.
 await check('older empty media cards can attach media directly on the board',async()=>{
  const id=await page.locator('.evidence-card.question').first().getAttribute('data-card');await (await boardControl(page, '[data-panel=list]', "navigation")).click();await page.locator('[data-jump-card="'+id+'"]').click();await (await boardControl(page, '[data-field=text]', "dossier")).fill('');await page.locator('[data-field=text]').blur();await inspectorTab(page,'Appearance');await (await revealInspector(page,'[data-field=card-height]')).fill('330');await page.locator('[data-field=card-height]').blur();await (await boardControl(page, '[data-field=type]', "dossier")).selectOption('image');
  await bringCardToFront(page,id);await choose(files.image);await page.locator('[data-attach-media="'+id+'"]').click();await page.waitForSelector('[data-card="'+id+'"] img');
  assert.equal(await page.locator('[data-card="'+id+'"] img').evaluate(n=>n.complete&&n.naturalWidth>0),true);await inspectorTab(page,'Details');
 });
 await check('audio excerpt cards play only their saved range on the board',async()=>{
  const id=await page.locator('.evidence-card.audio').first().getAttribute('data-card');await (await boardControl(page, '[data-panel=list]', "navigation")).click();await page.locator('[data-jump-card="'+id+'"]').click();await (await boardControl(page,'[data-preview]','dossier')).click();await page.waitForFunction(()=>document.querySelector('.source-reader audio')?.duration>0);
  const ranges=page.locator('.audio-range input');await ranges.nth(0).fill('0.2');await ranges.nth(1).fill('0.7');const sourceCount=(await draft()).project.sources.length;
  await page.getByRole('button',{name:'Create audio excerpt',exact:true}).click();await page.waitForFunction(()=>{const players=document.querySelectorAll('.evidence-card.audio audio');return players.length===2&&players[1].duration>0;});
  const excerpt=page.locator('.evidence-card.audio audio').last();await excerpt.evaluate(async n=>{n.muted=true;await n.play();});await page.waitForFunction(()=>{const n=document.querySelectorAll('.evidence-card.audio audio')[1];return n.paused&&n.currentTime>=.7;});assert.equal((await draft()).project.sources.length,sourceCount);
 });
 await check('draft Save cancellation retains media; explicit Save relocates and reopens it',async()=>{
  await page.keyboard.press('Control+s');await page.getByRole('dialog',{name:'Save investigation',exact:true}).waitFor();await page.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal(await page.locator('#save-status').textContent(),'Saved draft locally');
  await choose(temp);await page.keyboard.press('Control+s');await page.getByLabel('Investigation folder name',{exact:true}).fill(path.basename(destination));await page.getByRole('button',{name:'Choose location…',exact:true}).click();await page.getByRole('button',{name:'Create folder & save',exact:true}).click();await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');
  const project=JSON.parse(await fs.readFile(path.join(destination,'project.json')));for(const s of project.sources.filter(s=>s.asset))await fs.stat(path.join(destination,s.asset));
  await assert.rejects(fs.stat(path.join(profile,'last-draft.json')),/ENOENT/);
  await page.evaluate(()=>window.beforeReopenCard=document.querySelector('.evidence-card'));await choose(destination);await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await page.locator('[data-file-choice=folder]').click();await page.waitForFunction(()=>!window.beforeReopenCard?.isConnected&&document.querySelector('.evidence-card.audio audio')?.duration>0);
  await page.waitForFunction(()=>{const images=[...document.querySelectorAll('.evidence-card.image img')];return images.length===3&&images.every(n=>n.complete&&n.naturalWidth>0);});assert.equal(await page.locator('.evidence-card.image img').count(),3);
 });
 assert.deepEqual(errors,[]);await fs.mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/media-cards.png'});await fs.writeFile('test-results/media-regression-report.json',JSON.stringify({passed,rendererErrors:errors},null,2));
}finally{await app.close();}
