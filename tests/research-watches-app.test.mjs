import {boardControl} from './startup-helper.mjs';
import {inspectorAction} from './inspector-helper.mjs';
import {enterInvestigation} from './startup-helper.mjs';
import {jobsState,newJob,validateJobs} from '../src/gumshoe-jobs-model.mjs';
import {_electron as electron} from 'playwright';import {createRequire} from 'node:module';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),temp=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-watch-')),projectDir=path.join(temp,'project');await fs.mkdir(projectDir);const env={...process.env,TH_TEST_DIR:projectDir,TH_TEST_USERDATA:path.join(temp,'profile')};delete env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],cwd:process.cwd(),env});const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
try{await enterInvestigation(page);await page.locator('#file-menu-button').click();await page.locator('[data-file=sample]').click();await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='The Harbor Archive');await page.waitForSelector('.evidence-card');await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');
 // Test-only transport injection: production IPC, public-URL validation, parsing and scheduling remain active.
 await app.evaluate(()=>{const https=process.getBuiltinModule('node:https'),dns=process.getBuiltinModule('node:dns').promises,{PassThrough}=process.getBuiltinModule('node:stream'),{EventEmitter}=process.getBuiltinModule('node:events');dns.lookup=async()=>[{address:'93.184.216.34',family:4}];global.watchFixture={quarter:'Q3',status:200,hold:false,held:[]};https.get=(url,opts,callback)=>{const req=new EventEmitter();req.setTimeout=()=>req;req.destroy=e=>req.emit('error',e);const send=()=>{const res=new PassThrough();res.statusCode=global.watchFixture.status;res.headers={'content-type':url.pathname.includes('feed')?'application/rss+xml':'text/html'};callback(res);res.end(url.pathname.includes('feed')?'<rss><channel><item><title>Acme launch</title><link>https://public.example/item</link><description>Acme launch Q3</description></item></channel></rss>':'<html><title>Acme launch</title><p>Acme launch '+global.watchFixture.quarter+'</p></html>');req.emit('close');};if(global.watchFixture.hold)global.watchFixture.held.push(send);else setTimeout(send,10);return req;};});
 await (await boardControl(page, '[data-panel=research]', "navigation")).click();await page.locator('[data-watch-action=create]').click();await page.locator('input[name=title]').fill('Production watch');await page.locator('textarea[name=urls]').fill('https://public.example/feed');await page.locator('input[name=keywords]').fill('Acme');await page.locator('#dialog-submit').click();await page.waitForSelector('.watch-tile');assert.equal(await page.locator('.watch-tile').count(),1);
 await page.locator('[data-watch-run]').click();await page.waitForSelector('.finding-tile');assert.equal(await page.locator('.finding-tile').count(),1);await page.waitForTimeout(1100);await page.locator('[data-watch-run]').click();await page.waitForFunction(()=>!document.querySelector('[data-watch-run]').disabled);assert.equal(await page.locator('.finding-tile').count(),1);console.log('PASS production IPC feed parsing and repeat-run deduplication');
 const alerts=page.locator('#research-panel'),findingsSearch=alerts.getByRole('searchbox',{name:'Relevance search'});
 await findingsSearch.fill('no matching finding');
 await alerts.getByText('No findings match this view.',{exact:true}).waitFor();
 assert.equal(await findingsSearch.evaluate(node=>document.activeElement===node),true);
 await alerts.getByRole('button',{name:'Show all project findings',exact:true}).click();
 assert.equal(await page.locator('.finding-tile').count(),1);
 await alerts.locator('.workspace-filter-trigger').click();
 await alerts.getByLabel('Watch scope',{exact:true}).selectOption('board');
 await page.keyboard.press('Escape');
 await alerts.getByRole('button',{name:'Remove filter State · All states',exact:true}).click();
 assert.equal(await alerts.getByLabel('Review state',{exact:true}).inputValue(),'new');
 console.log('PASS research alert filters preserve focus and recover from zero matches');
 await page.locator('[data-finding-approve]').click();await page.locator('textarea[name=text]').fill('Reviewed Acme launch excerpt');await page.locator('#dialog-submit').click();await page.locator('#board-panel').waitFor();await boardControl(page,'#inspector','dossier');await page.waitForSelector('[data-field=title]');assert.equal(await page.locator('[data-field=title]').inputValue(),'Acme launch');await page.locator('#viewport').focus();await page.keyboard.press('Control+z');await (await boardControl(page, '[data-panel=research]', "navigation")).click();assert.match(await page.locator('.finding-tile .watch-status').innerText(),/new/);await page.locator('#viewport').focus().catch(()=>{});await page.keyboard.press('Control+Shift+z');await (await boardControl(page, '[data-panel=research]', "navigation")).click();await page.locator('[data-watch-filter=state]').selectOption('approved');assert.match(await page.locator('.finding-tile .watch-status').innerText(),/approved/);await page.locator('[data-watch-filter=state]').selectOption('new');console.log('PASS reviewed approval creates cited evidence with undo/redo');
 await page.locator('[data-watch-filter=state]').selectOption('approved');await page.locator('[data-finding-approve]').click();await page.waitForSelector('[data-action=delete]',{state:'attached'});await inspectorAction(page,'delete');await (await boardControl(page, '[data-panel=research]', "navigation")).click();await page.locator('[data-watch-filter=state]').selectOption('approved');await page.locator('[data-finding-approve]').click();await page.waitForSelector('#input-dialog[open]');await page.locator('#dialog-submit').click();await page.locator('#board-panel').waitFor();await boardControl(page,'#inspector','dossier');await page.waitForSelector('[data-field=title]');assert.equal(await page.locator('[data-field=title]').inputValue(),'Acme launch');await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');let restored=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));assert.equal(restored.evidence.filter(e=>e.title==='Acme launch').length,1);assert.equal(restored.sources.filter(s=>s.title==='Acme launch').length,1);await (await boardControl(page, '[data-panel=research]', "navigation")).click();await page.locator('[data-watch-filter=state]').selectOption('new');console.log('PASS approved findings restore a removed sole appearance without duplicate evidence or sources');
 await page.locator('[data-watch-edit]').click();await page.locator('select[name=kind]').selectOption('page');await page.locator('textarea[name=urls]').fill('https://public.example/page');await page.locator('#dialog-submit').click();await page.waitForTimeout(1100);await page.locator('[data-watch-run]').click();await page.waitForFunction(()=>!document.querySelector('[data-watch-run]').disabled);await app.evaluate(()=>{global.watchFixture.quarter='Q4';});await page.waitForTimeout(1100);await page.locator('[data-watch-run]').click();await page.waitForFunction(()=>document.querySelector('.finding-tile details'));await page.locator('.finding-tile details summary').click();assert.match(await page.locator('.finding-tile details').innerText(),/Q3/);assert.match(await page.locator('.finding-tile details').innerText(),/Q4/);console.log('PASS selected-page old/new changes remain inspectable');
 await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');const beforeStale=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));await app.evaluate(()=>{global.watchFixture.hold=true;global.watchFixture.quarter='Q5';});await page.waitForTimeout(1100);await page.locator('[data-watch-run]').click();await page.waitForFunction(()=>document.querySelector('[data-watch-run]').disabled);assert.equal(await app.evaluate(()=>global.watchFixture.held.length),1);await page.locator('[data-watch-edit]').click();await page.locator('textarea[name=urls]').fill('https://public.example/new-page');await page.locator('input[name=title]').fill('Edited configuration');await page.locator('#dialog-submit').click();await page.waitForFunction(()=>document.querySelector('.watch-tile strong')?.textContent==='Edited configuration');await app.evaluate(()=>{global.watchFixture.hold=false;global.watchFixture.held.splice(0).forEach(send=>send());});await page.waitForFunction(()=>!document.querySelector('[data-watch-run]').disabled);await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');const afterStale=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));assert.equal(afterStale.research.findings.length,beforeStale.research.findings.length);assert.equal(afterStale.research.runs.length,beforeStale.research.runs.length);assert.deepEqual(afterStale.research.watches[0].urls,['https://public.example/new-page']);console.log('PASS editing an in-flight watch discards old configuration results');
 await app.evaluate(()=>{global.watchFixture.hold=true;global.watchFixture.quarter='Q6';});await page.waitForTimeout(1100);await page.locator('[data-watch-run]').click();await page.waitForFunction(()=>document.querySelector('[data-watch-run]').disabled);await (await boardControl(page, '[data-tag-manage]', "navigation")).click();await page.locator('[data-tag-new]').click();await page.locator('[data-tag-name]').fill('Unsaved editing must survive');await app.evaluate(()=>{global.watchFixture.hold=false;global.watchFixture.held.splice(0).forEach(send=>send());});await page.waitForFunction(()=>!document.querySelector('[data-watch-run]').disabled);assert.equal(await page.locator('[data-tag-name]').inputValue(),'Unsaved editing must survive');await page.locator('[data-tag-close]').click();console.log('PASS background research results preserve unrelated modal edits');
 await page.evaluate(()=>{
  const play=HTMLMediaElement.prototype.play;
  window.attentionCues=0;
  HTMLMediaElement.prototype.play=function(...args){
   if(this.src.endsWith('/attention.wav'))window.attentionCues++;
   return play.apply(this,args);
  };
 });
 const bell=page.locator('#workspace-alerts-button');
 assert.match(await bell.getAttribute('aria-label'),/none need attention/);
 await page.locator('[data-watch-pause]').click();assert.equal(await page.locator('[data-watch-run]').isDisabled(),true);await page.locator('[data-watch-pause]').click();await app.evaluate(()=>{global.watchFixture.status=429;});await page.waitForTimeout(1100);await page.locator('[data-watch-run]').click();await page.waitForFunction(()=>document.querySelector('.watch-status').textContent.includes('Rate limited'));assert(await page.locator('.finding-tile').count()>0);console.log('PASS pause/resume and rate-limit errors retain findings');
 assert.match(await bell.getAttribute('aria-label'),/1 alert needs attention/);
 assert.equal(await page.evaluate(()=>window.attentionCues),1);
 await (await boardControl(page,'[data-panel=board]','navigation')).click();
 await page.locator('#focus-workspace').click();
 assert(await bell.isHidden());
 await page.keyboard.press('Control+Shift+P');
 const palette=page.getByRole('dialog',{name:'Command palette'});
 await palette.getByRole('searchbox').fill('Show alerts');
 await palette.getByRole('button',{name:'Show alerts',exact:true}).click();
 const popover=page.locator('#workspace-alerts');
 await popover.getByRole('button',{name:'Open watch'}).click();
 assert.equal(await page.locator('.watch-tile').evaluate(tile=>document.activeElement===tile),true);
 await bell.click();
 await popover.getByRole('button',{name:/Dismiss Edited configuration/}).click();
 assert.match(await bell.getAttribute('aria-label'),/none need attention/);
 await page.keyboard.press('Escape');
 assert.equal(await page.evaluate(()=>window.attentionCues),1);
 console.log('PASS actionable watch alert, exact destination, dismissal, and one attention cue');
 await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');const saved=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));assert(saved.research.findings.length>=3);assert(saved.evidence.some(e=>e.text==='Reviewed Acme launch excerpt'));await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await (await boardControl(page, '[data-panel=research]', "navigation")).click();await page.waitForSelector('.watch-tile');assert.equal(await page.locator('.watch-tile').count(),1);assert.match(await bell.getAttribute('aria-label'),/none need attention/);assert.deepEqual(errors,[]);await fs.mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/research-watches.png'});console.log('PASS watch history/findings persist through save/reopen without renderer errors');
 const jobs=jobsState(saved);
 for(const title of ['Harbor filings','License register']){
  const job=newJob({title,goal:'Track filings',task:'evidence',provider:'ollama',model:'fixture',
   schedule:{kind:'manual'},output:['evidence'],resources:[{kind:'text',title:'Fixture',value:'Fixture excerpt'}]});
  job.runs.push({at:new Date().toISOString(),status:'failed',summary:'Could not analyze',
   errors:[{resource:'Model analysis',message:'Check the saved model connection and try analysis again.'}]});
  jobs.jobs.push(job);
 }
 validateJobs(saved);
 await fs.writeFile(path.join(projectDir,'project.json'),JSON.stringify(saved));
 await page.locator('#file-menu-button').click();
 await page.locator('[data-file=open]').click();
 await page.waitForFunction(()=>document.querySelector('#workspace-alerts-button').getAttribute('aria-label').includes('1 alert needs attention'));
 await bell.click();
 await popover.getByText('2 Watson jobs need a connection').waitFor();
 await popover.getByRole('button',{name:'Open jobs'}).click();
 assert.equal(await page.locator('.research-queue-row.is-selected .watson-job-name button').innerText(),'Harbor filings');
 assert.equal(await page.locator('.research-queue-row.is-selected .watson-job-name button').evaluate(button=>document.activeElement===button),true);
 assert.equal(await page.evaluate(()=>window.attentionCues),1);
 console.log('PASS grouped saved Watson failures open the exact job without replaying the attention cue');
}finally{await app.close();}
