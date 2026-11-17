import {enterInvestigation} from './startup-helper.mjs';
import {_electron as electron} from 'playwright';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),temp=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-connectors-')),dir=path.join(temp,'project');await fs.mkdir(dir);const fixture=path.join(temp,'image.png');await fs.writeFile(fixture,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=','base64'));
const env={...process.env,TH_TEST_DIR:dir,TH_TEST_ASSET:fixture,TH_TEST_USERDATA:path.join(temp,'profile')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],cwd:process.cwd(),env});const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
const save=async()=>{await page.evaluate(()=>window.flushProject());return JSON.parse(await fs.readFile(path.join(dir,'project.json')));};
const submit=async()=>{await page.locator('#dialog-submit').click();await page.locator('#input-dialog').waitFor({state:'hidden'});await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));};
const inspect=async id=>{await page.locator('[data-panel=list]').click();await page.locator('[data-inspect-connection="'+id+'"]').click();};
try{
 await enterInvestigation(page);await page.waitForSelector('.evidence-card');await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');let p=await save();const c=p.connections[0];
 await inspect(c.id);await page.locator('[data-field=to]').selectOption('');p=await save();assert.equal(p.connections[0].to,null);assert(p.connections[0].toPoint);
 await page.locator('[data-action=endpoint-position][data-end=to]').click();await page.locator('input[name=x]').fill('700');await page.locator('input[name=y]').fill('500');await submit();p=await save();assert.deepEqual(p.connections[0].toPoint,{x:700,y:500});
 await page.locator('[data-action=endpoint-junction][data-end=to]').click();p=await save();assert.equal(p.junctions.length,1);assert.equal(p.connections.length,4);const j=p.junctions[0];
 await page.locator('[data-panel=board]').click();await page.locator('[data-junction="'+j.id+'"]').focus();await page.keyboard.press('Enter');await page.locator('[data-field=title]').fill('Shared lead');await page.locator('[data-field=title]').blur();
 await page.locator('[data-field=junction-x]').fill('650');await page.locator('[data-field=junction-x]').blur();await page.locator('[data-action=connect-junction]').click();await page.locator('select[name=to]').selectOption(p.cards[2].id);await submit();p=await save();assert.equal(p.connections.length,5);assert.equal(p.connections.at(-1).from,j.id);assert.equal(p.junctions[0].x,650);
 console.log('PASS keyboard free endpoints, coordinate editing and shared junction branching persist');
 await page.locator('[data-junction="'+j.id+'"]').focus();await page.keyboard.press('Enter');await page.locator('[data-action=delete]').click();p=await save();assert.equal(p.junctions.length,0);assert(p.connections.some(c=>c.from===null));await page.locator('#viewport').focus();await page.keyboard.press('Control+z');p=await save();assert.equal(p.junctions.length,1);
 console.log('PASS deleting a junction preserves detached lines and Undo restores the network');
 await page.locator('#add-evidence').click();await page.getByRole('menuitem',{name:'Image',exact:true}).click();await page.waitForSelector('.card-media img');p=await save();const image=p.cards.at(-1);await page.locator('[data-action=connect-card]').click();await page.locator('select[name=to]').selectOption(p.cards[2].id);await submit();p=await save();const imageLink=p.connections.at(-1);await page.locator('[data-action=endpoint-position][data-end=from]').click();await page.locator('input[name=x]').fill('30');await page.locator('input[name=y]').fill('65');await submit();p=await save();assert.deepEqual(p.connections.at(-1).fromDetail,{x:.3,y:.65});await page.locator('[data-field=fromAnchor]').selectOption('top');p=await save();assert.equal(p.connections.at(-1).fromDetail,undefined);
 console.log('PASS image detail pins are editable and selecting an edge pin clears detail coordinates');
 await page.locator('[data-panel=board]').click();await page.locator('#fit').click();await page.waitForTimeout(250);const pin=page.locator('[data-card="'+image.id+'"] [data-pin=right]');const from=await pin.boundingBox(),viewport=await page.locator('#viewport').boundingBox();await page.mouse.move(from.x+from.width/2,from.y+from.height/2);await page.mouse.down();await page.mouse.move(viewport.x+viewport.width-15,viewport.y+15,{steps:6});await page.mouse.up();p=await save();assert.equal(p.connections.at(-1).from,image.id);assert.equal(p.connections.at(-1).to,null);assert(p.connections.at(-1).toPoint);
 console.log('PASS pin drag into open board creates a free endpoint');
 const free=p.connections.at(-1),handle=page.locator('[data-endpoint-connection="'+free.id+'"][data-endpoint=to]');const hb=await handle.boundingBox(),target=await page.locator('[data-card="'+p.cards[2].id+'"]').boundingBox();await page.mouse.move(hb.x+hb.width/2,hb.y+hb.height/2);await page.mouse.down();await page.mouse.move(target.x+35,target.y+30,{steps:6});await page.mouse.up();p=await save();assert.equal(p.connections.at(-1).to,p.cards[2].id);assert.equal(p.connections.at(-1).toPoint,undefined);
 const point=page.locator('[data-junction="'+j.id+'"] .junction-dot'),jb=await point.boundingBox(),oldX=p.junctions[0].x;await page.mouse.move(jb.x+jb.width/2,jb.y+jb.height/2);await page.mouse.down();await page.mouse.move(jb.x+jb.width/2+25,jb.y+jb.height/2+15,{steps:4});await page.mouse.up();p=await save();assert(p.junctions[0].x>oldX);
 console.log('PASS endpoint handles reattach and dragging shared points updates network geometry');

 await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await page.waitForTimeout(300);p=await save();assert.equal(p.junctions[0].title,'Shared lead');assert.equal(p.connections.at(-1).to,p.cards[2].id);assert.deepEqual(errors,[]);
 await fs.mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/connectors.png'});console.log('PASS save/reopen restores the connector network without renderer errors');
}finally{await app.close();}
