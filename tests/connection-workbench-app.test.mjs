import {boardControl} from './startup-helper.mjs';
import {_electron as electron} from 'playwright';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {ensureNotes} from '../src/notes-model.mjs';
import {sampleProject} from '../src/core.mjs';
import {initializeConnectionSettings,inheritConnection,overrideConnection} from '../src/connection-settings.mjs';
import {enterInvestigation} from './startup-helper.mjs';
const require=createRequire(import.meta.url),root=await fs.mkdtemp(path.join(os.tmpdir(),'th-workbench-')),dir=path.join(root,'project');await fs.mkdir(dir);
const p=sampleProject();p.title='Connection workbench';ensureNotes(p);initializeConnectionSettings(p);for(const c of p.connections)inheritConnection(p,c);overrideConnection(p,p.connections[0],'color','#bd4545');
await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(p));const env={...process.env,TH_TEST_DIR:dir,TH_TEST_USERDATA:path.join(root,'profile')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],env,cwd:process.cwd()}),page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
const save=async()=>{await page.evaluate(()=>window.flushProject());return JSON.parse(await fs.readFile(path.join(dir,'project.json'),'utf8'));};
const dialog=page.locator('#connection-defaults-dialog'),prop=(key,v,scope=dialog)=>scope.locator('[data-connection-prop="'+key+'"][data-connection-value="'+v+'"]');
const open=async()=>{await page.locator('#board-options summary').click();await page.locator('#connection-defaults').click();await dialog.waitFor({state:'visible'});};
const expand=async name=>{const section=dialog.locator('[data-section="'+name+'"]');if(!await section.getAttribute('open').then(v=>v!==null))await section.locator('summary').click();};
try{
 await enterInvestigation(page);await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='Connection workbench');await page.locator('#fit').click();
 const initial=await save();await open();assert(Number(await dialog.locator('.connection-label-background').getAttribute('width'))>50);await expand('Pins');await prop('pinStyle','metal').click();await prop('pinSize','large').click();await prop('pinVisibility','always').click();await expand('Legend');await dialog.getByLabel('Legend meaning').fill('Draft meaning');await dialog.getByRole('button',{name:'Add legend entry',exact:true}).click();await dialog.getByText('More actions',{exact:true}).click();await dialog.getByLabel('Use for new boards',{exact:true}).check();assert((await page.locator('#connection-legend').innerText()).includes('Draft meaning'));assert.deepEqual(await save(),initial);assert.equal(await page.evaluate(()=>localStorage.getItem('th-new-connection-defaults')),null);await page.keyboard.press('Escape');assert.deepEqual(await save(),initial);assert.equal(await page.locator('#connection-legend').isVisible(),false);assert.equal(await page.evaluate(()=>localStorage.getItem('th-new-connection-defaults')),null);
 console.log('PASS live pin/legend draft and future-board checkbox never mutate saved data on Escape');
 await open();assert(await dialog.locator('[data-section=Pins]').getAttribute('open')!==null);await prop('pinStyle','metal').click();await prop('pinSize','large').click();await prop('pinVisibility','always').click();await expand('Line');await dialog.getByLabel('Color hex',{exact:true}).fill('invalid');await dialog.getByLabel('Color hex',{exact:true}).press('Tab');assert.equal(await dialog.getByLabel('Color hex',{exact:true}).evaluate(n=>n.validity.valid),false);assert.deepEqual(await save(),initial);await dialog.getByLabel('Color hex',{exact:true}).fill('#D4B46A');await dialog.getByLabel('Color hex',{exact:true}).press('Tab');assert.equal(await dialog.locator('.connection-live-preview path').first().getAttribute('stroke'),'#d4b46a');
 await fs.mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/connection-workbench-defaults.png'});await dialog.getByRole('button',{name:'Apply defaults',exact:true}).click();let saved=await save();assert.equal(saved.connections[0].color,'#bd4545');assert(saved.connections.every(c=>c.pinSize==='large'&&c.pinStyle==='metal'));assert(await page.locator('#connection-controls-layer .pin-head').first().evaluate(n=>Number(n.getAttribute('r'))>7));assert.equal(await page.locator('#cards-layer [data-pin-visibility=always]').count(),p.cards.length);
 await page.locator('#undo').click();const undone=await save();assert.deepEqual(undone.connections,initial.connections);assert.deepEqual(undone.boards,initial.boards);await page.locator('#redo').click();assert.equal((await save()).connections[0].pinSize,'large');
 console.log('PASS remembered groups, invalid hex rejection, complete preview, single-Undo Apply, pin sizing and visible targets');
 await open();await dialog.getByText('More actions',{exact:true}).click();await dialog.getByRole('button',{name:'Replace custom styles on this board…',exact:true}).click();assert.equal(await dialog.getByRole('button',{name:'Replace overrides and apply'}).isVisible(),true);await dialog.getByRole('button',{name:'Keep overrides',exact:true}).click();await dialog.getByRole('button',{name:'Cancel',exact:true}).click();assert.equal((await save()).connections[0].color,'#bd4545');
 await page.locator('#connections-layer [data-connection="'+p.connections[0].id+'"]').focus();await page.keyboard.press('Enter');const ring=page.locator('.endpoint-selection-ring').first();assert.equal(await ring.getAttribute('fill'),'none');const hit=page.locator('.endpoint-handle').first();assert.equal(await hit.evaluate(n=>getComputedStyle(n).fill),'rgba(0, 0, 0, 0)');assert(await page.locator('#connection-controls-layer').evaluate(n=>Number(getComputedStyle(n).zIndex))>await page.locator('#cards-layer').evaluate(n=>Number(getComputedStyle(n).zIndex)));
 await boardControl(page,'#inspector','dossier');
 const appearance=page.locator('#inspector .connection-appearance');
 await appearance.locator('.connection-property:has([data-connection-prop=color])').getByRole('button',{name:'Recent #d4b46a',exact:true}).waitFor({state:'visible'});
 await prop('pinVisibility','connected',appearance).click();
 assert.equal((await save()).connections[0].pinVisibility,'connected');
 assert.equal(await page.locator('[data-card="'+p.connections[0].from+'"]').getAttribute('data-pin-visibility'),'connected');
 await appearance.locator('.connection-property:has([data-connection-prop=color]) .connection-property-title button').click();
 assert.equal((await save()).connections[0].color,'#d4b46a');
 assert.equal((await save()).connections[0].pinVisibility,'connected');
 await page.locator('#undo').click();
 for(const [key,value] of [['width',6],['arrow',true],['style','elbow'],['showLabel',false]]){
  await prop(key,String(value),appearance).click();
  assert.equal((await save()).connections[0][key],value);
 }
 console.log('PASS selected connection appearance supports recent colors, overrides and per-property reset');
 await page.locator('#workspace-view-menu summary').click();await page.locator('#appearance-settings').click();const themeDialog=page.locator('#workspace-appearance-dialog');await themeDialog.locator('[data-appearance-key="theme:gilded-noir"]').click();await themeDialog.locator('[data-appearance-key="mode:dark"]').click();await themeDialog.locator('[data-appearance-key="accent:gold"]').click();await themeDialog.getByRole('button',{name:'Apply',exact:true}).click();await open();await expand('Pins');await page.screenshot({path:'test-results/connection-workbench-noir.png'});await dialog.getByRole('button',{name:'Cancel',exact:true}).click();await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1100,760));await open();await expand('Labels');const footer=await dialog.locator('footer').boundingBox(),bounds=await page.evaluate(()=>({width:innerWidth,height:innerHeight}));assert(footer.x>=0&&footer.y+footer.height<=bounds.height);await dialog.getByRole('button',{name:'Cancel',exact:true}).click();assert.deepEqual(errors,[]);
 console.log('PASS narrow-window action footer remains visible and no renderer errors');
}finally{await app.close();}
