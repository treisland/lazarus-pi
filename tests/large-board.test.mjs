import {boardControl} from './startup-helper.mjs';
import {enterInvestigation} from './startup-helper.mjs';
import {_electron as electron} from 'playwright';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {blankProject,card,addEvidence,validateProject} from '../src/core.mjs';
import {newConnection} from '../src/connectors.mjs';
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'th-large-board-')),dir=path.join(temp,'project');await fs.mkdir(dir);const project=blankProject('Large fictional investigation');
for(let i=0;i<400;i++){const c=card(i%5===0?'person':'note',80+(i%20)*310,80+Math.floor(i/20)*260);c.title='Research item '+(i+1);c.text='Synthetic capacity fixture. No real claim.';addEvidence(project,c);}
for(let i=0;i<200;i++)project.connections.push(newConnection(project.boards[0].id,project.cards[i].id,project.cards[(i+21)%400].id));validateProject(project);await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(project));
const require=createRequire(import.meta.url),env={...process.env,TH_TEST_DIR:dir,TH_TEST_USERDATA:path.join(temp,'profile')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],cwd:process.cwd(),env});const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
try{await enterInvestigation(page);await page.waitForSelector('.evidence-card');const started=performance.now();await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await page.waitForFunction(()=>document.querySelectorAll('.evidence-card').length===400);const loadMs=performance.now()-started;
 const redraw=performance.now();await page.locator('#workspace-view-menu summary').click();await page.locator('#theme').click();await page.locator('#fit').click();await (await boardControl(page, '#search', "filters")).fill('Research item 400');await page.waitForFunction(()=>document.querySelectorAll('.evidence-card').length===1);const filterMs=performance.now()-redraw;await (await boardControl(page, '#search', "filters")).fill('');await page.waitForFunction(()=>document.querySelectorAll('.evidence-card').length===400);
 const mapStarted=performance.now();await page.locator('#board-minimap>button').click();await page.waitForFunction(()=>document.querySelectorAll('#board-minimap .minimap-item').length===400);const view=await page.locator('#board-minimap .minimap-viewport').boundingBox();await page.mouse.move(view.x+view.width/2,view.y+view.height/2);await page.mouse.down();await page.mouse.move(view.x+view.width/2+20,view.y+view.height/2+12,{steps:12});await page.mouse.up();const minimapMs=performance.now()-mapStarted;assert(minimapMs<5000,'Dense minimap interaction exceeded responsiveness gate');
 assert(loadMs<15000,'400-card load exceeded local capacity gate');assert(filterMs<10000,'Redraw/filter exceeded responsiveness gate');assert.deepEqual(errors,[]);await fs.mkdir('test-results',{recursive:true});await fs.writeFile('test-results/large-board'+(process.env.TH_PACKAGED_EXE?'-packaged':'')+'.json',JSON.stringify({cards:400,connections:200,loadMs,filterMs,minimapMs,rendererErrors:errors},null,2));console.log('PASS 400-card / 200-connection editor load, redraw and filtering '+JSON.stringify({loadMs:Math.round(loadMs),filterMs:Math.round(filterMs),minimapMs:Math.round(minimapMs)}));
}finally{await app.close();}
