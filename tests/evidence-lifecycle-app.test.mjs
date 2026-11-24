import {boardControl} from './startup-helper.mjs';
import {_electron as electron} from 'playwright';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
import {sampleProject,card,addEvidence,removeCard} from '../src/core.mjs';import {enterInvestigation} from './startup-helper.mjs';
const require=createRequire(import.meta.url),root=await fs.mkdtemp(path.join(os.tmpdir(),'th-lifecycle-ui-')),dir=path.join(root,'project');await fs.mkdir(path.join(dir,'assets'),{recursive:true});
const p=sampleProject();p.title='Lifecycle fixture';const c=card('note',80,80);c.title='Unused observation';addEvidence(p,c,p.boards[0].id);const unused=p.cards.at(-1).evidenceId;removeCard(p,c.id);const cited=card('source');cited.title='Unused cited source';cited.sourceId=p.sources[0].id;cited.citations=[{sourceId:cited.sourceId,locator:'Page 1'}];const citedPlacement=addEvidence(p,cited,p.boards[0].id);removeCard(p,citedPlacement.id);const citedId=citedPlacement.evidenceId;const copy={id:crypto.randomUUID(),title:'Unused image copy',kind:'image',asset:'assets/unused.png'};p.sources.push(copy);const original={id:crypto.randomUUID(),title:'Linked original inside assets',kind:'image',linked:true};p.sources.push(original);await fs.writeFile(path.join(dir,'assets/linked-original.png'),'keep original bytes');await fs.mkdir(path.join(root,'profile'),{recursive:true});await fs.writeFile(path.join(root,'profile','linked-sources.json'),JSON.stringify({[dir+'|'+original.id]:path.join(dir,'assets/linked-original.png')}));await fs.writeFile(path.join(dir,'assets/unused.png'),'unused fixture');await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(p));
const env={...process.env,TH_TEST_DIR:dir,TH_TEST_USERDATA:path.join(root,'profile')};delete env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],env,cwd:process.cwd()}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const saved=async()=>{await page.evaluate(()=>window.flushProject());return JSON.parse(await fs.readFile(path.join(dir,'project.json'),'utf8'));};
try{
 await page.evaluate(()=>{
   window.lifecycleAudioCues=[];
   window.Audio=class extends EventTarget{
     constructor(url){super();this.url=url;}
     play(){window.lifecycleAudioCues.push(new URL(this.url).pathname.split('/').at(-1));return Promise.resolve();}
     pause(){}
   };
 });
 const audioCues=()=>page.evaluate(()=>window.lifecycleAudioCues);
 await enterInvestigation(page);await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='Lifecycle fixture');await (await boardControl(page, '[data-panel=list]', "navigation")).click();
 // Project-wide scope is the canonical evidence registry, including unplaced records.
 await page.evaluate(()=>{const select=document.querySelector('[data-filter=scope]');if(select){select.value='project';select.dispatchEvent(new Event('change',{bubbles:true}));}});
 await page.getByText('Manage evidence',{exact:true}).click();await page.getByRole('button',{name:'Review unused evidence…',exact:true}).click();assert.equal(await page.locator('#lifecycle-review input:checked').count(),0);await page.getByRole('checkbox',{name:'Select all unused evidence'}).check();assert.equal(await page.locator('[data-cleanup-id]:checked').count(),2);const deletion=page.getByRole('dialog',{name:'Delete permanently',exact:true});await page.locator('[data-cleanup-apply]').click();await deletion.getByRole('button',{name:'Cancel'}).click();assert((await saved()).evidence.some(e=>e.id===unused));assert.deepEqual(await audioCues(),[]);await page.locator('[data-cleanup-apply]').click();await deletion.getByRole('button',{name:'Delete permanently',exact:true}).click();await page.waitForSelector('#lifecycle-review',{state:'detached'});const cleaned=await saved();assert.deepEqual(await audioCues(),['delete.wav']);assert(!cleaned.evidence.some(e=>[unused,citedId].includes(e.id)));assert(cleaned.sources.some(s=>s.id===cited.sourceId));assert(await page.locator('#undo').isDisabled());console.log('PASS unused evidence review protects references and supports cancellation and permanent deletion');
 const id=p.evidence[0].id;await page.locator('[data-select-evidence="'+id+'"]').click();await boardControl(page,'#inspector','dossier');await page.getByLabel('Record actions',{exact:true}).click();await page.getByRole('button',{name:'Archive evidence',exact:true}).click();assert((await saved()).evidence.find(e=>e.id===id).attributes.archived);assert.deepEqual(await audioCues(),['delete.wav','archive.wav']);await (await boardControl(page, '[data-panel=board]', "navigation")).click();for(const placement of p.cards.filter(c=>c.evidenceId===id))assert.equal(await page.locator('[data-card="'+placement.id+'"]').count(),0);for(const edge of p.connections.filter(edge=>p.cards.some(c=>c.evidenceId===id&&(c.id===edge.from||c.id===edge.to))))assert.equal(await page.locator('[data-connection="'+edge.id+'"]').count(),0);await (await boardControl(page, '[data-panel=list]', "navigation")).click();await page.locator('#evidence-filters').click();await page.locator('#evidence-archive-filter').selectOption('archived');await page.keyboard.press('Escape');assert.equal(await page.locator('[data-evidence-row]').count(),1);await page.locator('[data-select-evidence="'+id+'"]').click();await page.getByLabel('Record actions',{exact:true}).click();await page.getByRole('button',{name:'Restore evidence',exact:true}).click();await page.locator('#evidence-filters').click();await page.locator('#evidence-archive-filter').selectOption('all');await page.keyboard.press('Escape');assert(!(await saved()).evidence.find(e=>e.id===id).attributes.archived);console.log('PASS canonical evidence archive, active-board visibility, archived filter and restore');
 await page.getByLabel('Record actions',{exact:true}).click();
 assert.equal(await page.getByRole('button',{name:'Delete permanently…',exact:true}).count(),0);
 await page.getByRole('button',{name:'Archive evidence',exact:true}).click();
 await page.locator('#undo').click();
 assert(!(await saved()).evidence.find(e=>e.id===id).attributes.archived);
 await (await boardControl(page,'[data-panel=board]','navigation')).click();
 const edge=p.connections.find(edge=>edge.boardId===p.boards[0].id);
 await page.locator('#connections-layer [data-connection="'+edge.id+'"]').focus();
 await page.keyboard.press('Enter');
 await page.locator('#viewport').focus();
 await page.keyboard.press('Delete');
 await page.getByRole('dialog',{name:'Remove connections'}).getByRole('button',{name:'Remove connections'}).click();
 await page.locator('#connections-layer [data-connection="'+edge.id+'"]').waitFor({state:'detached'});
 assert(!(await saved()).connections.some(connection=>connection.id===edge.id));
 assert.equal((await audioCues()).at(-1),'connection-removed.wav');
 await page.keyboard.press('Control+z');
 assert((await saved()).connections.some(connection=>connection.id===edge.id));
 assert.equal((await audioCues()).at(-1),'undo.wav');
 await (await boardControl(page,'[data-panel=list]','navigation')).click();
 console.log('PASS connection removal and undo play separate cues');
 await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:0});});await page.getByText('Manage evidence',{exact:true}).click();await page.getByRole('button',{name:'Clean up copied media…',exact:true}).click();assert.equal(await page.locator('[data-cleanup-id="assets/linked-original.png"]').count(),0);await page.locator('[data-cleanup-id="assets/unused.png"]').check();await page.locator('[data-cleanup-apply]').click();await fs.access(path.join(dir,'assets/unused.png'));assert(await page.locator('#lifecycle-review').isVisible());await app.evaluate(({dialog})=>{dialog.showMessageBox=async()=>({response:1});});await page.locator('[data-cleanup-apply]').click();await page.waitForSelector('#lifecycle-review',{state:'detached'});await assert.rejects(fs.access(path.join(dir,'assets/unused.png')));assert(!(await saved()).sources.some(s=>s.id===copy.id));assert.equal(await fs.readFile(path.join(dir,'assets/linked-original.png'),'utf8'),'keep original bytes');assert(await page.locator('#undo').isDisabled());const recovery=JSON.parse(await fs.readFile(path.join(dir,'recovery.json'),'utf8'));assert(!recovery.sources.some(s=>s.id===copy.id));await page.reload();await enterInvestigation(page);assert(!(await saved()).sources.some(s=>s.id===copy.id));assert.deepEqual(errors,[]);console.log('PASS explicit native purge confirmation, cancellation, file deletion, history boundary and restart');
 await (await boardControl(page,'[data-panel=list]','navigation')).click();
 await page.locator('[data-select-evidence="'+id+'"]').click();
 await page.getByLabel('Record actions',{exact:true}).click();
 await page.getByRole('button',{name:'Archive evidence',exact:true}).click();
 await page.locator('#evidence-filters').click();
 await page.locator('#evidence-archive-filter').selectOption('archived');
 await page.keyboard.press('Escape');
 await page.locator('[data-select-evidence="'+id+'"]').click();
 await page.getByRole('checkbox',{name:'Select all visible evidence'}).check();
 const remove=page.locator('.evidence-bulk').getByRole('button',{name:'Delete permanently…',exact:true});
 await remove.click();
 await deletion.getByText(/board placements/).waitFor();
 await deletion.getByRole('button',{name:'Cancel'}).click();
 assert((await saved()).evidence.some(e=>e.id===id));
 await remove.click();
 await deletion.getByRole('button',{name:'Delete permanently',exact:true}).click();
 await page.locator('[data-select-evidence="'+id+'"]').waitFor({state:'detached'});
 assert(!(await saved()).evidence.some(e=>e.id===id));
 assert(await page.locator('#undo').isDisabled());
 console.log('PASS archived evidence deletion shows impact and cannot be undone');
}finally{const process=app.process();let timer;try{await Promise.race([app.close(),new Promise(resolve=>timer=setTimeout(()=>{process?.kill();resolve();},5000))]);}finally{clearTimeout(timer);}}
