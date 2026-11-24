import {boardControl,waitForBoardMotion} from './startup-helper.mjs';
import {_electron as electron} from 'playwright';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {createRequire} from 'node:module';import assert from 'node:assert/strict';
import {blankProject,card,addEvidence,reuseEvidence,captureView} from '../src/core.mjs';import {newConnection} from '../src/connectors.mjs';import {enterInvestigation} from './startup-helper.mjs';import {revealInspector} from './inspector-helper.mjs';import {mediaFixtures} from './media-fixtures.mjs';
const require=createRequire(import.meta.url),root=await fs.mkdtemp(path.join(os.tmpdir(),'th-board-actions-')),dir=path.join(root,'project');await fs.mkdir(path.join(dir,'assets'),{recursive:true});const files=await mediaFixtures(path.join(dir,'assets')),p=blankProject('Direct board actions'),board=p.boards[0].id,source={id:crypto.randomUUID(),title:'Original photograph',kind:'image',asset:'assets/image.png',url:''};p.sources.push(source);
p.boards[0].connectionLegend=[{name:'Supports',color:'#247665',style:'clean'}];
const a=card('image',80,100);a.title='Warehouse photograph';a.color='#f2e0ae';a.width=380;a.height=330;a.sourceId=source.id;a.text='Original description';a.citations=[{sourceId:source.id,locator:'Original photograph'}];addEvidence(p,a,board);const b=card('note',260,190);b.title='Witness account';b.color='#c7ddeb';b.height=330;b.text='An account from the dock';addEvidence(p,b,board);const c=card('note',800,130);c.title='Station record';addEvidence(p,c,board);const other={id:crypto.randomUUID(),title:'Other board',folderId:null};p.boards.push(other);reuseEvidence(p,p.cards[0].evidenceId,other.id);const link=newConnection(board,a.id,c.id);link.label='supports';link.fromDetail={x:.65,y:.4};p.connections.push(link);p.cards[0].mediaFit={mode:'fill',x:.1,y:.7};p.views.push({id:crypto.randomUUID(),boardId:board,chapterId:p.chapters[0].id,title:'Saved stack',cardIds:[a.id,b.id,c.id],notes:'',reveal:false});captureView(p,p.views[0]);p.bookmarks=[{id:crypto.randomUUID(),title:'Dock bookmark',boardId:board,viewport:{x:60,y:80,zoom:.8},cardId:b.id}];const localSection={id:crypto.randomUUID(),boardId:board,title:'Dock interviews',x:1100,y:300,width:500,height:300,collapsed:false};
const remoteSection={...localSection,id:crypto.randomUUID(),boardId:other.id,collapsed:true};
p.sections.push(localSection,remoteSection);
p.cards.find(card=>card.id===b.id).sectionId=localSection.id;
await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(p));
const env={...process.env,TH_TEST_DIR:dir,TH_TEST_USERDATA:path.join(root,'profile')};delete env.ELECTRON_RUN_AS_NODE;const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],env,cwd:process.cwd()}),page=await app.firstWindow(),errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
const node=id=>page.locator('[data-card="'+id+'"]'),menu=page.locator('#board-context-menu'),inline=page.locator('#board-inline-editor'),save=async()=>{await page.evaluate(()=>window.flushProject());return JSON.parse(await fs.readFile(path.join(dir,'project.json'),'utf8'));};
const select=async(id,multi=false)=>{await node(id).focus();await page.keyboard.press(multi?'Shift+Enter':'Enter');};const context=async id=>{await node(id).focus();await page.keyboard.press('Shift+F10');await menu.waitFor({state:'visible'});};const action=async(group,name)=>{if(group)await menu.getByRole('menuitem',{name:group,exact:true}).click();await menu.getByRole('menuitem',{name,exact:true}).click();};
try{
 await enterInvestigation(page);await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='Direct board actions');await page.waitForFunction(()=>document.querySelector('.source-image')?.naturalWidth>0);await page.locator('#fit').click();await waitForBoardMotion(page);
 await node(a.id).locator('.source-image').dblclick({position:{x:12,y:12}});await page.waitForFunction(()=>document.querySelector('#media-viewer .media-viewer-stage img')?.naturalWidth>0);assert.equal((await save()).evidence.find(e=>e.id===p.cards[0].evidenceId).sourceId,source.id);await page.getByRole('button',{name:'Close viewer',exact:true}).click();
 await select(b.id);assert(await page.locator('#inspector [data-tag-entry]').isHidden());await revealInspector(page,'#inspector [data-tag-entry]');await select(a.id);assert(await page.locator('#inspector [data-tag-entry]').isVisible());await select(b.id);await node(b.id).locator('h3').click({button:'right'});await menu.getByRole('menuitem',{name:'Stacking',exact:true}).waitFor({state:'visible'});const topActions=await menu.locator(':scope > button, :scope > details > summary').allTextContents();for(const [before,after] of [['Show details','Edit content'],['Edit content','Fit selection'],['Fit selection','State'],['Stacking','Remove from board']])assert(topActions.indexOf(before)>=0&&topActions.indexOf(before)<topActions.indexOf(after));await page.keyboard.press('Escape');assert.equal(await node(b.id).evaluate(n=>n===document.activeElement),true);await node(b.id).getByRole('button',{name:'Actions for Witness account',exact:true}).click();await menu.getByRole('menuitem',{name:'Edit content',exact:true}).waitFor({state:'visible'});await page.keyboard.press('Escape');await node(b.id).locator('h3').dblclick();await inline.getByLabel('Card title',{exact:true}).fill('Changed witness title');await page.keyboard.press('Escape');assert.equal((await save()).evidence.find(e=>e.id===p.cards[1].evidenceId).title,b.title);await node(b.id).locator('h3').dblclick();await inline.getByLabel('Card title',{exact:true}).fill('Witness statement');await page.keyboard.press('Enter');assert.equal(await node(b.id).locator('h3').textContent(),'Witness statement');await page.locator('#undo').click();assert.equal(await node(b.id).locator('h3').textContent(),b.title);await page.locator('#redo').click();await node(b.id).locator('p').dblclick();await inline.getByLabel('Card content',{exact:true}).fill('A revised account\nwith two lines');await page.keyboard.press('Control+Enter');assert.equal((await save()).evidence.find(e=>e.id===p.cards[1].evidenceId).text,'A revised account\nwith two lines');
 console.log('PASS exact-field anchored title/content editing, Escape cancellation, one-edit Undo/Redo and keyboard save');await context(b.id);const rootBefore=await menu.boundingBox(),appearanceTrigger=menu.getByRole('menuitem',{name:'Appearance',exact:true});await appearanceTrigger.hover();const appearancePanel=menu.getByRole('menu',{name:'Appearance options',exact:true});await appearancePanel.waitFor({state:'visible'});const rightPanel=await appearancePanel.boundingBox(),rootAfter=await menu.boundingBox();assert(Math.abs(rootAfter.height-rootBefore.height)<1);assert(Math.abs(rootAfter.y-rootBefore.y)<1);assert(rightPanel.x>=rootAfter.x+rootAfter.width-2);assert(rightPanel.y>=8&&rightPanel.y+rightPanel.height<=await page.evaluate(()=>innerHeight)-7);await appearancePanel.getByRole('menuitem',{name:'Card color Gold',exact:true}).hover();assert(await appearancePanel.isVisible());await page.screenshot({path:'test-results/context-flyout-right.png'});await appearancePanel.getByRole('menuitem',{name:'Card color Gold',exact:true}).click();assert.equal((await save()).evidence.find(e=>e.id===p.cards[1].evidenceId).color,'#f2e0ae');await page.locator('#undo').click();
 if(await page.locator('#inspector').isVisible())await page.locator('#toggle-inspector').click();
 const beforeEdge=await node(c.id).boundingBox();
 const viewportRight=await page.locator('#viewport').evaluate(node=>node.getBoundingClientRect().right);
 await page.locator('#viewport').dispatchEvent('wheel',{deltaX:beforeEdge.x+beforeEdge.width-viewportRight+14});
 const edgeCard=await node(c.id).boundingBox();await page.mouse.click(edgeCard.x+edgeCard.width-24,edgeCard.y+edgeCard.height-35,{button:'right'});await menu.getByRole('menuitem',{name:'Stacking',exact:true}).focus();await page.keyboard.press('ArrowRight');const arrangePanel=menu.getByRole('menu',{name:'Stacking options',exact:true});await arrangePanel.waitFor({state:'visible'});const leftPanel=await arrangePanel.boundingBox(),edgeRoot=await menu.boundingBox();assert(leftPanel.x+leftPanel.width<=edgeRoot.x+2,JSON.stringify({leftPanel,edgeRoot,edgeCard,viewportRight}));assert(leftPanel.x>=8);assert(leftPanel.y>=8&&leftPanel.y+leftPanel.height<=await page.evaluate(()=>innerHeight)-7);assert(await menu.getByRole('menuitem',{name:'Stacking',exact:true}).evaluate(n=>getComputedStyle(n,'::after').content.includes('‹')));await page.screenshot({path:'test-results/context-flyout-left.png'});assert.equal(await arrangePanel.evaluate(n=>n.contains(document.activeElement)),true);await page.keyboard.press('ArrowLeft');assert(await arrangePanel.isHidden());assert.equal(await menu.getByRole('menuitem',{name:'Stacking',exact:true}).evaluate(n=>n===document.activeElement),true);await page.keyboard.press('ArrowRight');await page.keyboard.press('Escape');assert(await arrangePanel.isHidden());assert(await menu.isVisible());await page.keyboard.press('Escape');assert(await menu.isHidden());console.log('PASS lateral flyouts keep root geometry fixed, flip left at screen edge and preserve hover/keyboard navigation');
 await select(a.id);await page.locator('#fit-selection').click();await waitForBoardMotion(page);const buriedGrip=await node(a.id).locator('[data-resize]').boundingBox();await page.mouse.move(buriedGrip.x+buriedGrip.width/2,buriedGrip.y+buriedGrip.height/2);await page.mouse.down();await page.mouse.move(buriedGrip.x+buriedGrip.width/2+25,buriedGrip.y+buriedGrip.height/2+15,{steps:4});await page.mouse.up();assert((await save()).cards.find(c=>c.id===a.id).width>a.width);await page.locator('#undo').click();await page.locator('#fit').click();await waitForBoardMotion(page);console.log('PASS a buried selected card can resize through its top-layer handle without being raised');
 
 const linePoint=await page.locator('#connections-layer [data-connection="'+link.id+'"] .connection-hit').evaluate(n=>{const p=n.getPointAtLength(n.getTotalLength()*.8),s=new DOMPoint(p.x,p.y).matrixTransform(n.getScreenCTM());return {x:s.x,y:s.y};});await page.mouse.dblclick(linePoint.x,linePoint.y);await inline.getByLabel('Connection label',{exact:true}).fill('Edited directly');await page.keyboard.press('Enter');assert.equal((await save()).connections[0].label,'Edited directly');assert.equal((await save()).connections[0].bends,undefined);
 await page.locator('#connections-layer [data-connection="'+link.id+'"]').focus();await page.keyboard.press('Enter');await page.locator('#connections-layer [data-connection="'+link.id+'"]').focus();await page.keyboard.press('F2');await inline.getByLabel('Connection label',{exact:true}).fill('');await page.keyboard.press('Enter');assert.equal((await save()).connections[0].label,'');assert.equal((await save()).connections[0].bends,undefined);await page.mouse.click(linePoint.x,linePoint.y,{button:'right'});await action('Relationship type','Contradicts');assert.equal((await save()).connections[0].relationshipType,'contradicts');assert.equal((await save()).connections[0].label,'');await page.locator('#connections-layer [data-connection="'+link.id+'"]').focus();await page.keyboard.press('Shift+F10');await action('Line appearance','Dashed');assert.equal((await save()).connections[0].style,'dashed');
 await page.locator('#connections-layer [data-connection="'+link.id+'"]').focus();await page.keyboard.press('Shift+F10');await action(null,'Add bend here');assert.equal((await save()).connections[0].bends.length,1);await page.locator('#undo').click();
 console.log('PASS connection label/type/style stay independent; blank label is valid; Add bend moved to context menu');
 const coveredAnchor=page.locator('[data-anchor-card="'+a.id+'"][data-board-anchor="right"]');
 const connectionPins=page.locator('#cards-layer .card-pin-layer .connection-pin');
 assert.equal(await coveredAnchor.count(),0);
 assert.equal(await connectionPins.count(),1);
 await context(a.id);await action('Stacking','Bring to front');let saved=await save();assert.equal(saved.cards.find(c=>c.id===a.id).stackOrder,2);assert.equal(saved.cards.find(c=>c.boardId===other.id).stackOrder,undefined);const z=await node(a.id).evaluate(n=>getComputedStyle(n).zIndex);await select(b.id);assert.equal(await node(a.id).evaluate(n=>getComputedStyle(n).zIndex),z);assert.equal(saved.views[0].layout.find(c=>c.id===a.id).stackOrder,0);assert(await page.locator('#connection-controls-layer').evaluate(n=>Number(getComputedStyle(n).zIndex))>await page.locator('#cards-layer').evaluate(n=>Number(getComputedStyle(n).zIndex)));
 assert.equal(await coveredAnchor.count(),1);
 assert.equal(await connectionPins.count(),2);
 assert.equal(await coveredAnchor.evaluate(group=>getComputedStyle(group.parentElement).zIndex),z);
 assert(await connectionPins.evaluateAll(pins=>pins.every(pin=>pin.closest('.card-pin-layer'))));

 await select(a.id);await select(b.id,true);await (await boardControl(page, '#board-selection-actions', "navigation")).click();assert.match(await menu.locator(':scope>small').innerText(),/2 cards selected/);assert.equal(await menu.getByRole('menuitem',{name:'Edit content',exact:true}).count(),0);assert.equal(await menu.locator(':scope > button').first().textContent(),'Connect selected…');await action('Stacking','Send to back');saved=await save();const order=saved.cards.filter(c=>c.boardId===board).sort((a,b)=>a.stackOrder-b.stackOrder).map(c=>c.id);assert.deepEqual(order,[b.id,a.id,c.id]);await page.locator('#undo').click();
 const previewPixel=await page.evaluate(async p=>{const {boardThumbnail}=await import('./case-desk-preview.mjs'),image=new Image();image.src=boardThumbnail(p,p.boards[0].id,{viewport:{x:0,y:0,zoom:1},width:960,height:520});await image.decode();const canvas=document.createElement('canvas');canvas.width=480;canvas.height=260;const g=canvas.getContext('2d');g.drawImage(image,0,0);return [...g.getImageData(200,150,1,1).data].slice(0,3);},await save());assert.deepEqual(previewPixel,[242,224,174]);
 console.log('PASS placement-local stacking, multi-selection internal order, saved story independence and card-relative pin stacking');
 await page.locator('[data-mode=story]').click();await page.waitForFunction(()=>document.querySelectorAll('#story-stage .stage-card').length===3);assert.equal(await page.locator('#story-stage [data-stage-card="'+a.id+'"]').evaluate(n=>getComputedStyle(n).zIndex),'0');const exportFile=path.join(root,'stacking.html');await app.evaluate(({dialog},file)=>{dialog.showSaveDialog=async()=>({canceled:false,filePath:file});},exportFile);await (await boardControl(page, '[data-action=export-audience]', "dossier")).click();await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('Exported'));await app.evaluate(async({BrowserWindow},file)=>{globalThis.stackExportWindow=new BrowserWindow({show:false,webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});await globalThis.stackExportWindow.loadFile(file);},exportFile);const offline=app.windows().find(w=>w!==page);await offline.waitForSelector('[data-card]');assert.equal(await offline.locator('[data-card="'+a.id+'"]').evaluate(n=>getComputedStyle(n).zIndex),'0');assert.equal(await offline.locator('.offline-pin-layer').evaluate(n=>getComputedStyle(n).zIndex),'10001');await offline.close();await page.locator('[data-mode=research]').click();console.log('PASS story and standalone audience preserve saved stacking independently, with pin layers above every card');
 
 const beforeCamera=await page.locator('#world').getAttribute('style'),beforeFocus=await save();await page.locator('#fit-selection').click();await page.locator('#fit-selection').click();assert.notEqual(await page.locator('#world').getAttribute('style'),beforeCamera);assert.deepEqual(await save(),beforeFocus);await page.locator('#return-board-view').click();assert.equal(await page.locator('#world').getAttribute('style'),beforeCamera);await node(a.id).focus();await page.keyboard.press('f');await page.waitForFunction(()=>!document.querySelector('#return-board-view').disabled);await page.keyboard.press('r');assert.equal(await page.locator('#world').getAttribute('style'),beforeCamera);assert.deepEqual(await save(),beforeFocus);const collapsedMap=await page.locator('#board-minimap').boundingBox(),collapsedLegend=await page.locator('#connection-legend').boundingBox();assert(collapsedLegend.y+collapsedLegend.height<collapsedMap.y);await page.locator('#board-minimap>button').click();await page.waitForFunction(()=>document.querySelectorAll('#board-minimap .minimap-item').length===3);assert.equal(await page.locator('#board-minimap .minimap-viewport').count(),1);const openMap=await page.locator('#board-minimap').boundingBox(),openLegend=await page.locator('#connection-legend').boundingBox();assert(openLegend.y+openLegend.height<openMap.y);await page.locator('#board-minimap svg').click({position:{x:2,y:2}});assert.notEqual(await page.locator('#world').getAttribute('style'),beforeCamera);assert.deepEqual(await save(),beforeFocus);await page.locator('#return-board-view').click();await waitForBoardMotion(page);const mapView=page.locator('#board-minimap .minimap-viewport'),mapBox=await mapView.boundingBox(),mapBefore=await page.locator('#world').getAttribute('style');await page.mouse.move(mapBox.x+mapBox.width/2,mapBox.y+mapBox.height/2);await page.mouse.down();await page.mouse.move(mapBox.x+mapBox.width/2+12,mapBox.y+mapBox.height/2+8,{steps:4});await page.mouse.up();assert.notEqual(await page.locator('#world').getAttribute('style'),mapBefore);await page.locator('#return-board-view').click();assert.equal(await page.locator('#world').getAttribute('style'),mapBefore);
 await page.locator('#board-minimap svg').focus();await page.keyboard.press('ArrowRight');assert.notEqual(await page.locator('#world').getAttribute('style'),mapBefore);assert.deepEqual(await save(),beforeFocus);await page.locator('#return-board-view').click();assert.equal(await page.locator('#world').getAttribute('style'),mapBefore);await waitForBoardMotion(page);const cancelBox=await page.locator('#board-minimap .minimap-viewport').boundingBox();await page.mouse.move(cancelBox.x+cancelBox.width/2,cancelBox.y+cancelBox.height/2);await page.mouse.down();await page.mouse.move(cancelBox.x+cancelBox.width/2+9,cancelBox.y+cancelBox.height/2+7);await page.keyboard.press('Escape');await page.mouse.up();assert.equal(await page.locator('#world').getAttribute('style'),mapBefore);
 console.log('PASS Fit selection (F), Return view (R), and minimap navigation change camera without consuming content history');
 await select(a.id);await (await boardControl(page, '#board-selection-actions', "navigation")).click();await action('Source & media','Replace media…');await page.getByRole('dialog',{name:'Replace media for this evidence',exact:true}).waitFor();assert.match(await page.locator('#dialog-fields').innerText(),/2 boards/);await page.locator('#input-dialog [value=cancel]').click();assert.equal((await save()).evidence.find(e=>e.id===p.cards[0].evidenceId).sourceId,source.id);
 await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},files.audio);await (await boardControl(page, '#board-selection-actions', "navigation")).click();await action('Source & media','Replace media…');await page.locator('#dialog-submit').click();await page.waitForFunction(()=>document.querySelector('#inspector .media-replacement-review'));await page.waitForFunction(()=>document.querySelector('#inspector .source-thumbnail img')?.naturalWidth>0);saved=await save();const replaced=saved.evidence.find(e=>e.id===p.cards[0].evidenceId);assert.equal(replaced.type,'audio');assert.notEqual(replaced.sourceId,source.id);assert(saved.sources.some(s=>s.id===source.id&&s.asset===source.asset));assert.equal(saved.cards.find(c=>c.id===a.id).id,a.id);assert.equal(saved.connections[0].from,a.id);assert.equal(saved.connections[0].id,link.id);assert.equal(saved.connections[0].fromDetail,undefined);assert.equal(saved.cards.find(c=>c.id===a.id).mediaFit,undefined);assert.equal(replaced.audienceMedia,false);await page.locator('#undo').click();assert.equal((await save()).connections[0].fromDetail.x,.65);await page.locator('#redo').click();assert.equal((await save()).evidence.find(e=>e.id===p.cards[0].evidenceId).type,'audio');
 console.log('PASS replacement scope/cancel, retained original source and graph identity, review flags and one-step Undo/Redo');
 await page.route('https://i.ytimg.com/**',r=>r.fulfill({path:files.image}));const audioBeforeLink=(await save()).evidence.find(e=>e.id===p.cards[0].evidenceId).sourceId;await node(a.id).locator('audio').evaluate(async n=>{window.beforeMediaReplacementPlayer=n;n.muted=true;await n.play();});await (await boardControl(page, '#board-selection-actions', "navigation")).click();await action('Source & media','Replace media…');await page.locator('select[name=method]').selectOption('url');await page.locator('input[name=url]').fill('javascript:bad');await page.locator('#dialog-submit').click();assert.equal((await save()).evidence.find(e=>e.id===p.cards[0].evidenceId).sourceId,audioBeforeLink);assert.equal(await page.evaluate(()=>window.beforeMediaReplacementPlayer.paused),false);await (await boardControl(page, '#board-selection-actions', "navigation")).click();await action('Source & media','Replace media…');await page.locator('select[name=method]').selectOption('url');await page.locator('input[name=url]').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');await page.locator('#dialog-submit').click();await page.waitForSelector('[data-card="'+a.id+'"] .youtube-card-media');assert.equal(await page.evaluate(()=>window.beforeMediaReplacementPlayer.paused),true);assert.equal((await save()).connections[0].from,a.id);await page.locator('#undo').click();assert.equal((await save()).evidence.find(e=>e.id===p.cards[0].evidenceId).sourceId,audioBeforeLink);console.log('PASS YouTube replacement preserves identity and invalid URLs leave media unchanged');
 const largeVideo=path.join(root,'large-replacement.webm');require('node:child_process').execFileSync(require('../electron/presentation-media.cjs').ffmpegPath(),['-nostdin','-hide_banner','-loglevel','error','-f','lavfi','-i','color=c=blue:s=160x90:r=5:d=2','-c:v','libvpx',largeVideo],{windowsHide:true});await fs.truncate(largeVideo,52*1024*1024);await app.evaluate(({dialog},file)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[file]});},largeVideo);await (await boardControl(page, '#board-selection-actions', "navigation")).click();await action('Source & media','Replace media…');await page.locator('#dialog-submit').click();await page.waitForFunction(id=>document.querySelector('[data-card="'+id+'"] video')?.readyState>=1,a.id);assert((await node(a.id).locator('video').getAttribute('src')).startsWith('holmes-media:'));assert.equal((await save()).connections[0].from,a.id);await page.locator('#undo').click();assert.equal((await save()).evidence.find(e=>e.id===p.cards[0].evidenceId).sourceId,audioBeforeLink);console.log('PASS local video replacement above 50 MB uses the established streamed research-media path');
 await fs.mkdir('test-results',{recursive:true});await page.screenshot({path:'test-results/board-actions.png'});const session=await page.context().newCDPSession(page);await session.send('Emulation.setDeviceMetricsOverride',{width:580,height:760,deviceScaleFactor:1,mobile:false});await page.waitForFunction(()=>document.querySelector('#board-minimap>button').getAttribute('aria-expanded')==='false');assert(await page.locator('#board-minimap svg').isHidden());await page.reload();await enterInvestigation(page);saved=await save();assert.equal(saved.evidence.find(e=>e.id===p.cards[0].evidenceId).type,'audio');assert.equal(saved.cards.find(c=>c.id===a.id).stackOrder,2);await session.send('Emulation.clearDeviceMetricsOverride');await session.detach();await page.waitForFunction(()=>document.querySelector('#board-minimap>button').getAttribute('aria-expanded')==='true');assert.deepEqual(errors,[]);console.log('PASS stacking and replacement survive restart without renderer errors');
 await page.locator('#fit').click();await waitForBoardMotion(page);
 const inspection=page.locator('.board-inspection');
 const camera=()=>page.locator('#world').evaluate(world=>world.style.transform);
 const fitted=await camera();
 await node(b.id).focus();await page.keyboard.press('p');
 await inspection.getByRole('heading',{name:'Witness statement'}).waitFor();
 assert.match(await inspection.textContent(),/A revised account/);
 assert.equal(await camera(),fitted);
 await page.keyboard.press('Escape');
 assert(await inspection.isHidden());
 assert(await node(b.id).evaluate(card=>document.activeElement===card));
 await context(a.id);await action(null,'Browse connections');
 const destination=inspection.getByRole('button',{name:/Station record/});
 assert(await destination.evaluate(button=>document.activeElement===button));
 assert.equal(await page.locator('.board-destination-path').count(),1);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.keyboard.press('Enter');
 assert(await inspection.isHidden());
 assert(await node(c.id).evaluate(card=>document.activeElement===card&&card.classList.contains('board-destination')));
 assert.equal(await page.locator('#world').evaluate(world=>world.getAnimations().length),0);
 const jumped=await camera();
 await page.keyboard.press('Shift+f');
 assert.notEqual(await camera(),jumped);
 await page.keyboard.press('f');
 assert.notEqual(await camera(),fitted);
 await page.emulateMedia({reducedMotion:'no-preference'});
 await page.keyboard.press('Control+Shift+p');
 const palette=page.locator('#command-palette');
 await palette.getByRole('searchbox').fill('other board');
 await palette.getByRole('button',{name:'Other board',exact:true}).waitFor();
 await palette.getByRole('searchbox').fill('dock bookmark');
 await palette.getByRole('button',{name:'Dock bookmark',exact:true}).click();
 assert.equal(await camera(),'translate(60px, 80px) scale(0.8)');
 await page.keyboard.press('Control+k');
 const search=page.getByRole('dialog',{name:'Find in investigation'});
 await search.getByRole('searchbox').fill(c.title);
 await search.getByRole('button',{name:'Show on board',exact:true}).click();
 assert(await node(c.id).evaluate(card=>document.activeElement===card));
 await page.locator('#fit').click();await waitForBoardMotion(page);
 await context(a.id);await action(null,'Browse connections');
 const animationCounts=await inspection.getByRole('button',{name:/Station record/}).evaluate(button=>{
  button.click();
  const world=document.querySelector('#world');
  const before=world.getAnimations().length;
  document.querySelector('#viewport').dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,deltaY:30}));
  return [before,world.getAnimations().length];
 });
 assert.deepEqual(animationCounts,[1,0]);
 await page.locator('#fit').click();await waitForBoardMotion(page);
 console.log('PASS board fit modifiers, preview focus and content, connection traversal, reduced motion and palette board lookup');

 const world=page.locator('#world');
 const matrix=()=>world.evaluate(node=>{
  const m=new DOMMatrixReadOnly(node.style.transform);
  return {x:m.e,y:m.f,zoom:m.a};
 });
 const animateButton=selector=>page.locator(selector).evaluate(async control=>{
  control.click();
  await Promise.resolve();
  return document.querySelector('#world').getAnimations()[0]?.effect.getKeyframes().map(frame=>frame.transform);
 });
 await waitForBoardMotion(page);
 const fullBoard=await camera();
 const zoomIn=await animateButton('#zoom-in');
 assert.equal(zoomIn?.length,2);
 assert.notEqual(zoomIn[0],zoomIn[1]);
 await waitForBoardMotion(page);
 const zoomOut=await animateButton('#zoom-out');
 assert.equal(zoomOut?.length,2);
 await waitForBoardMotion(page);
 const beforeDoubleClick=await matrix();
 const emptyPoint=await page.locator('#viewport').evaluate(view=>{
  const rect=view.getBoundingClientRect();
  for(const x of [rect.left+15,rect.right-15,rect.left+rect.width/2]){
   for(const y of [rect.top+45,rect.bottom-75,rect.top+rect.height/2]){
    if(document.elementFromPoint(x,y)?.matches('#viewport,#world,#cards-layer,#sections-layer,#connections-layer,#connection-controls-layer,#junctions-layer')){
     view.addEventListener('dblclick',()=>{view.dataset.testZoomAnimated=String(document.querySelector('#world').getAnimations().some(animation=>animation.effect.getKeyframes()[0].transform));},{once:true});
     return {x,y,left:rect.left,top:rect.top};
    }
   }
  }
  throw new Error('No unoccupied board space');
 });
 await page.mouse.dblclick(emptyPoint.x,emptyPoint.y);
 assert.equal(await page.locator('#viewport').getAttribute('data-test-zoom-animated'),'true');
 const afterDoubleClick=await matrix();
 assert(afterDoubleClick.zoom>beforeDoubleClick.zoom);
 for(const axis of ['x','y']){
  const cursor=emptyPoint[axis]-emptyPoint[axis==='x'?'left':'top'];
  assert(Math.abs((cursor-beforeDoubleClick[axis])/beforeDoubleClick.zoom-(cursor-afterDoubleClick[axis])/afterDoubleClick.zoom)<.01);
 }
 await waitForBoardMotion(page);
 assert.equal((await animateButton('#fit'))?.length,2);
 assert.equal(await camera(),fullBoard);
 await waitForBoardMotion(page);
 await select(a.id);
 const beforeSelection=await camera();
 assert.equal((await animateButton('#fit-selection'))?.length,2);
 await waitForBoardMotion(page);
 assert.equal((await animateButton('#return-board-view'))?.length,2);
 assert.equal(await camera(),beforeSelection);
 await waitForBoardMotion(page);
 const pointerInterrupt=await page.locator('#zoom-in').evaluate(async control=>{
  const view=document.querySelector('#viewport'),world=document.querySelector('#world');
  control.click();
  await Promise.resolve();
  const animation=world.getAnimations()[0];
  animation.currentTime=animation.effect.getTiming().duration/2;
  const rendered=getComputedStyle(world).transform;
  // A disallowed mouse button exercises the interruption listener without starting a board gesture.
  view.dispatchEvent(new PointerEvent('pointerdown',{button:2,bubbles:true}));
  return [world.getAnimations().length,rendered,getComputedStyle(world).transform];
 });
 assert.equal(pointerInterrupt[0],0);
 assert.equal(pointerInterrupt[1],pointerInterrupt[2]);
 await waitForBoardMotion(page);
 await page.locator('#fit').click();await waitForBoardMotion(page);
 console.log('PASS animated zoom buttons, pointer-anchored empty-canvas double-click, Fit board, Fit selection, Return view and pointer interruption');

 await page.emulateMedia({reducedMotion:'reduce'});
 const beforeFit=await camera(),beforeFitSave=await save();
 const otherCardOpacity=await node(b.id).evaluate(card=>getComputedStyle(card).opacity);
 await context(a.id);await action(null,'Fit connected cards');
 assert.notEqual(await camera(),beforeFit);
 assert.deepEqual(await page.locator('#cards-layer .board-fit-card').evaluateAll(cards=>cards.map(card=>card.dataset.card).sort()),[a.id,c.id].sort());
 assert.equal(await page.locator('#connections-layer .board-fit-path').count(),1);
 assert.equal(await node(b.id).evaluate(card=>getComputedStyle(card).opacity),otherCardOpacity);
 assert(await page.locator('#cards-layer').evaluate(layer=>{
  const viewport=document.querySelector('#viewport').getBoundingClientRect();
  return [...layer.querySelectorAll('.board-fit-card')].every(card=>{
   const rect=card.getBoundingClientRect();
   return rect.left>=viewport.left&&rect.top>=viewport.top&&rect.right<=viewport.right&&rect.bottom<=viewport.bottom;
  });
 }));
 assert.deepEqual((await save()).cards,beforeFitSave.cards);
 await page.locator('#return-board-view').click();
 assert.equal(await camera(),beforeFit);
 assert.equal(await page.locator('.board-fit-path,.board-fit-card').count(),0);
 await context(b.id);
 assert.equal(await menu.getByRole('menuitem',{name:'Fit connected cards',exact:true}).getAttribute('aria-disabled'),'true');
 await page.keyboard.press('Escape');
 await select(a.id);
 await page.keyboard.press('Control+Shift+p');
 await palette.getByRole('searchbox').fill('fit connected cards');
 await palette.getByRole('button',{name:'Fit connected cards',exact:true}).click();
 assert.notEqual(await camera(),beforeFit);
 console.log('PASS fitting connected cards frames direct links, preserves unrelated cards and layout, and restores the camera');


 const previousCamera=await camera();
 await page.keyboard.press('Control+Shift+p');
 await palette.getByRole('searchbox').fill('dock interviews');
 assert.equal(await palette.getByRole('button',{name:/Dock interviews/}).count(),2);
 await palette.getByRole('searchbox').fill('other board dock interviews');
 await page.keyboard.press('Enter');
 const remoteHeading=page.locator('[data-select-section="'+remoteSection.id+'"]');
 assert(await remoteHeading.evaluate(node=>node===document.activeElement&&node.getAttribute('aria-pressed')==='true'));
 assert(await page.locator('[data-section="'+remoteSection.id+'"]').evaluate(node=>node.classList.contains('collapsed')&&node.getBoundingClientRect().width>0));
 assert.notEqual(await camera(),previousCamera);
 await page.keyboard.press('Alt+ArrowLeft');
 assert.equal(await camera(),previousCamera);
 assert.equal(await remoteHeading.count(),0);
 await page.keyboard.press('Alt+ArrowRight');
 assert(await remoteHeading.isVisible());
 assert.deepEqual((await save()).sections,beforeFitSave.sections);
 console.log('PASS section palette search disambiguates boards, focuses a collapsed section and supports Back and Forward');

 const historyButton=page.getByRole('button',{name:'Jump history',exact:true}),historyMenu=page.locator('#history-menu');
 await historyButton.click();
 const currentLocation=historyMenu.locator('[aria-current="location"]');
 assert.match(await currentLocation.textContent(),/Dock interviews.*Other board/);
 await page.keyboard.press('End');
 assert(await historyMenu.locator('button').last().evaluate(node=>node===document.activeElement));
 await page.keyboard.press('Escape');
 assert(await historyMenu.isHidden());
 assert(await historyButton.evaluate(node=>node===document.activeElement));
 await historyButton.click();
 await historyMenu.getByRole('button',{name:/Dock bookmark/}).click();
 assert(await historyMenu.isHidden());
 assert.equal(await camera(),'translate(60px, 80px) scale(0.8)');
 await historyButton.click();
 await historyMenu.getByRole('button',{name:/Dock interviews.*Other board/}).click();
 assert(await remoteHeading.isVisible());
 assert.deepEqual(errors,[]);
 console.log('PASS jump history names bookmarks and sections, supports keyboard dismissal and restores non-adjacent views');

 const breadcrumb=page.getByRole('navigation',{name:'Board location'});
 await historyButton.click();
 await historyMenu.getByRole('button',{name:/Dock bookmark/}).click();
 await breadcrumb.getByRole('button',{name:'Dock interviews',exact:true}).waitFor();
 assert.equal(await breadcrumb.locator('[aria-current="location"]').textContent(),'Witness statement');
 await breadcrumb.getByRole('button',{name:'Dock interviews',exact:true}).click();
 assert.equal(await breadcrumb.locator('[aria-current="location"]').textContent(),'Dock interviews');
 const sectionCamera=await camera();
 await breadcrumb.getByRole('button',{name:p.boards[0].title,exact:true}).click();
 assert.notEqual(await camera(),sectionCamera);
 await page.keyboard.press('Alt+ArrowLeft');
 assert.equal(await camera(),sectionCamera);
 assert.deepEqual(errors,[]);
 console.log('PASS board breadcrumb follows selection and navigates to the section and board framing');

 await select(a.id);
 await node(a.id).focus();
 await page.keyboard.press('Delete');
 const removal=page.getByRole('dialog',{name:'Remove from board',exact:true});
 await removal.getByText(/Warehouse photograph.*Board connections.*saved views/).waitFor();
 await page.keyboard.press('Escape');
 await removal.waitFor({state:'hidden'});
 assert((await save()).cards.some(card=>card.id===a.id));

 await select(a.id);
 await select(b.id,true);
 await context(a.id);
 await action(null,'Remove from board');
 await removal.getByText(/2 cards.*connections.*bookmarks.*saved views/).waitFor();
 await removal.getByRole('button',{name:'Remove from board',exact:true}).click();
 await node(a.id).waitFor({state:'detached'});
 const removed=await save();
 assert(!removed.cards.some(card=>[a.id,b.id].includes(card.id)));
 assert(removed.evidence.some(record=>record.id===p.cards[0].evidenceId));
 assert(!removed.connections.some(edge=>edge.id===link.id));
 assert.equal(removed.bookmarks[0].cardId,null);
 assert(removed.views[0].needsReview);
 await page.locator('#undo').click();
 const restored=await save();
 assert(restored.cards.some(card=>card.id===a.id)&&restored.cards.some(card=>card.id===b.id));
 assert(restored.connections.some(edge=>edge.id===link.id));
 assert.equal(restored.bookmarks[0].cardId,b.id);
 assert.deepEqual(errors,[]);
 console.log('PASS board removal confirms keyboard and bulk actions and restores references with one Undo');

}catch(error){console.log('RENDERER',errors);await page.screenshot({path:'test-results/board-actions-failure.png'});throw error;}finally{await app.close();}
