import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {_electron as electron} from 'playwright';
import {blankProject,validateProject} from '../src/core.mjs';
import {boardControl,enterInvestigation} from './startup-helper.mjs';

const root=await fs.mkdtemp(path.join(os.tmpdir(),'watson-background-draft-'));
const dir=path.join(root,'case');
const cloneDir=path.join(root,'case-copy');
await Promise.all([fs.mkdir(dir),fs.mkdir(cloneDir)]);
const project=blankProject('Watson drafting journey');
const original=project.boards[0];
original.title='Harbor overview';
const other={id:crypto.randomUUID(),title:'Dock interviews',folderId:null,kind:'evidence'};
project.boards.push(other);
const capture={
 title:'Gate register',
 url:'https://example.com/register',
 text:'The register records that the east gate was locked at 21:32 on October 14.',
 capturedAt:'2026-10-15T12:00:00.000Z',
 version:'a'.repeat(64),
};
const source={id:crypto.randomUUID(),title:capture.title,url:capture.url,kind:'url',description:'Initial register description',date:'',author:'',webCaptures:[capture]};
project.sources.push(source);
await Promise.all([
 fs.writeFile(path.join(dir,'project.json'),JSON.stringify(validateProject(project))),
 fs.writeFile(path.join(cloneDir,'project.json'),JSON.stringify(validateProject({...project,title:'Separate copy of Harbor'}))),
]);
const env={...process.env,TH_TEST_DIR:dir,TH_TEST_USERDATA:path.join(root,'profile')};
delete env.ELECTRON_RUN_AS_NODE;
const require=createRequire(import.meta.url);
const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],env,cwd:process.cwd()});
const page=await app.firstWindow();
page.setDefaultTimeout(12000);
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
const watson=page.locator('#gumshoe-panel');
const toggle=page.locator('#gumshoe-toggle');
const review=page.locator('#watson-drafts-panel');
const draftResponse={
 provider:'ollama',model:'fixture',summary:'Two proposals from the harbor material.',
 sources:[{id:'S1',...capture,projectSourceId:source.id}],
 drafts:[
  {ref:'D1',title:'East gate closure',text:capture.text,kind:'evidence',date:null,citations:[{sourceId:'S1',quote:capture.text}],matched:true,supported:true},
  {ref:'D2',title:'Who carried the spare key?',text:'Check the register and interview the evening watch.',kind:'evidence',cardType:'question',humanReview:'open-question',date:null,citations:[],matched:true,supported:true},
 ],
 failures:[],citations:[],followups:[],connections:[],claims:[],privateContext:false,
};
async function openCase(directory,title){
 await app.evaluate((_,selectedDirectory)=>{process.env.TH_TEST_DIR=selectedDirectory;},directory);
 await page.locator('#file-menu-button').click();
 await page.locator('[data-file=open]').click();
 await page.waitForFunction(expected=>document.querySelector('#project-title')?.textContent===expected,title);
}
try{
 await app.evaluate(({ipcMain},response)=>{
  ipcMain.removeHandler('gumshoe:connections');
  ipcMain.handle('gumshoe:connections',()=>({ollama:{provider:'ollama',model:'fixture',port:11434}}));
  ipcMain.removeHandler('gumshoe:run');
  ipcMain.handle('gumshoe:run',()=>new Promise(resolve=>{globalThis.finishInvestigation=()=>resolve(response);}));
 },draftResponse);
 await enterInvestigation(page);
 await page.locator('#file-menu-button').click();
 await page.locator('[data-file=open]').click();
 await page.waitForFunction(()=>document.querySelector('#project-title')?.textContent==='Watson drafting journey');
 await toggle.click();
 await watson.locator('[data-open-context-picker]').click();
 const picker=watson.locator('[data-context-picker]');
 await picker.getByRole('checkbox',{name:/Gate register/}).check();
 await picker.getByRole('button',{name:'Add selected'}).click();
 await watson.getByRole('tab',{name:'Investigation',exact:true}).click();
 await watson.getByRole('button',{name:'Draft',exact:true}).click();
 await page.locator('#gumshoe-toggle[data-draft-state=running]').waitFor();
 assert.equal(await watson.getByRole('button',{name:'Draft',exact:true}).isDisabled(),true);
 await watson.locator('[data-draft-background]').waitFor();
 await watson.getByRole('button',{name:'Cancel draft',exact:true}).waitFor();
 await watson.getByRole('button',{name:'Close Watson',exact:true}).click();
 await (await boardControl(page,'[data-panel=sources]','navigation')).click();
 await page.locator('[data-inspect-source="'+source.id+'"]').click();
 const description=await boardControl(page,'#inspector [data-field=description]','dossier');
 await description.fill('Register description edited while Watson was drafting.');
 await description.blur();
 await (await boardControl(page,'[data-panel=board]','navigation')).click();
 await page.locator('#board-picker-trigger').click();
 await page.locator('#board-picker-results').getByRole('button',{name:other.title,exact:true}).click();
 await app.evaluate(()=>globalThis.finishInvestigation());
 await page.locator('#gumshoe-toggle[data-draft-state=ready]').waitFor();
 assert.equal(await watson.isVisible(),false);
 assert.equal(await page.locator('#board-select').inputValue(),other.id);
 await openCase(cloneDir,'Separate copy of Harbor');
 assert.equal(await toggle.getAttribute('data-draft-state'),null);
 await openCase(dir,project.title);
 await page.locator('#gumshoe-toggle[data-draft-state=ready]').waitFor();
 if(await page.locator('#board-select').inputValue()!==other.id){
  await page.locator('#board-picker-trigger').click();
  await page.locator('#board-picker-results').getByRole('button',{name:other.title,exact:true}).click();
 }
 await toggle.click();
 await watson.getByRole('button',{name:'Review draft',exact:true}).click();
 await review.getByRole('heading',{name:'Watson Drafts',exact:true}).waitFor();
 assert.match(await review.innerText(),/Harbor overview/);
 await review.getByRole('button',{name:'East gate closure',exact:true}).click();
 assert.match(await review.innerText(),/source.*chang/i);
 assert.equal(await review.getByRole('checkbox',{name:'East gate closure',exact:true}).isDisabled(),true);
 await review.getByRole('button',{name:'Who carried the spare key?',exact:true}).click();
 const question=review.getByRole('checkbox',{name:'Who carried the spare key?',exact:true});
 assert.equal(await question.isDisabled(),false);
 await review.getByText('Board preview and options',{exact:true}).click();
 await review.getByLabel('Destination').selectOption('current');
 await question.check();
 await review.getByRole('button',{name:'Apply selected changes',exact:true}).click();
 await review.getByText(/Selected drafts saved/).waitFor();
 assert.equal(await page.evaluate(()=>window.flushProject()),true);
 const saved=JSON.parse(await fs.readFile(path.join(dir,'project.json'),'utf8'));
 const added=saved.evidence.find(record=>record.title==='Who carried the spare key?');
 assert.equal(added?.status,'Open question');
 assert.equal(saved.cards.find(placement=>placement.evidenceId===added.id)?.boardId,original.id);
 assert.equal(saved.evidence.some(record=>record.title==='East gate closure'),false);
 assert.deepEqual(errors,[]);
 console.log('PASS a draft allows navigation, stays tied to its original board, and blocks only the proposal with a changed source');
}catch(error){
 if(errors.length)console.error('Renderer errors:',errors);
 throw error;
}finally{
 await app.close();
}
