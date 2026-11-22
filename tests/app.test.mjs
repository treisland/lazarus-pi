import {boardControl,openEvidencePlacement} from './startup-helper.mjs';
import {revealInspector} from './inspector-helper.mjs';
import {inspectorAction,inspectorTab,clickSourceAction,connectionStyle} from './inspector-helper.mjs';
import {enterInvestigation} from './startup-helper.mjs';
import {_electron as electron} from 'playwright';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const root=process.cwd(),temp=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-app-'));
const projectDir=path.join(temp,'project');await fs.mkdir(projectDir);
await fs.mkdir('test-results',{recursive:true});
const fixture=path.join(temp,'fixture.png');await fs.writeFile(fixture,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aXioAAAAASUVORK5CYII=','base64'));
const env={...process.env,TH_TEST_DIR:projectDir,TH_TEST_ASSET:fixture,TH_TEST_USERDATA:path.join(temp,'profile'),TH_TEST_EXPORT:path.join(temp,'export.lpbundle')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],cwd:root,env,timeout:30000});
const page=await app.firstWindow();const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('dialog',d=>d.accept());
const checks=[];async function check(name,fn){await fn();checks.push(name);console.log('PASS '+name);}
try{
 await enterInvestigation(page);await page.locator('#file-menu-button').click();await page.locator('[data-file=sample]').click();await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='The Harbor Archive');await page.waitForSelector('.evidence-card');await page.waitForTimeout(300);
 const menuHasOwnLeftAlignedRow=()=>page.locator('#workspace-commands').evaluate(menu=>{
  const row=menu.getBoundingClientRect();
  const first=menu.firstElementChild.getBoundingClientRect();
  const brand=menu.parentElement.querySelector('.brand').getBoundingClientRect();
  return first.left<=12&&row.width>=innerWidth-20&&row.bottom<=brand.top;
 });
 await check('editor starts with sample evidence and attached connections',async()=>{assert.equal(await page.locator('.evidence-card').count(),5);assert.equal(await page.locator('[data-connection]').count(),3);assert.equal(await page.evaluate(()=>typeof window.require),'undefined');});
 await check('board selection and pointer-centered wheel zoom',async()=>{
  const board=page.locator('#viewport'),selected=page.locator('#cards-layer .evidence-card.selected');
  await board.focus();
  await page.keyboard.press('Control+a');
  assert.equal(await selected.count(),5);
  await page.keyboard.press('Escape');
  await page.locator('#board-options summary').click();
  await page.locator('#select-all-board').click();
  assert.equal(await selected.count(),5);
  await page.keyboard.press('Escape');
  await page.locator('[data-toggle-section]').first().click();
  await page.locator('#board-options summary').click();
  await page.locator('#select-all-board').click();
  assert.equal(await selected.count(),await page.locator('#cards-layer .evidence-card').count());
  await page.keyboard.press('Escape');
  await page.locator('[data-toggle-section]').first().click();
  const wheel=deltaY=>board.evaluate((node,delta)=>{
   const box=node.getBoundingClientRect();
   const event=new WheelEvent('wheel',{deltaY:delta,clientX:box.left+box.width*.4,clientY:box.top+box.height*.4,bubbles:true,cancelable:true});
   const x=event.clientX-box.left,y=event.clientY-box.top;
   const camera=()=>{
    const m=new DOMMatrix(getComputedStyle(node.querySelector('#world')).transform);
    return {zoom:m.a,x:(x-m.e)/m.a,y:(y-m.f)/m.a};
   };
   const before=camera();
   node.dispatchEvent(event);
   return {before,after:camera()};
  },deltaY);
  const closer=await wheel(-60),farther=await wheel(60);
  assert(closer.after.zoom>closer.before.zoom&&farther.after.zoom<farther.before.zoom);
  for(const {before,after} of [closer,farther]){
   assert(Math.abs(before.x-after.x)<.01&&Math.abs(before.y-after.y)<.01);
  }
 });
 await check('interface zoom scales the editor and preserves the board camera',async()=>{
  const modifier=process.platform==='darwin'?'Meta':'Control';
  const camera=()=>page.evaluate(()=>{
   const board=document.querySelector('#viewport').getBoundingClientRect();
   const matrix=new DOMMatrix(getComputedStyle(document.querySelector('#world')).transform);
   return {x:(board.width/2-matrix.e)/matrix.a,y:(board.height/2-matrix.f)/matrix.a,scale:matrix.a,dpr:devicePixelRatio};
  });
  const before=await camera();
  const view=page.locator('#workspace-view-menu');
  const zoomMenu=page.locator('.topbar > #interface-zoom-menu');
  await zoomMenu.locator('summary').click();
  assert.equal(await zoomMenu.getByRole('button',{name:'100%',exact:true}).getAttribute('aria-pressed'),'true');
  await zoomMenu.getByRole('button',{name:'125%',exact:true}).click();
  const waitForZoom=percent=>page.waitForFunction(value=>localStorage.getItem('th-interface-zoom')===value,String(percent));
  await waitForZoom(125);
  const after=await camera();
  assert(Math.abs(after.dpr/before.dpr-1.25)<.01);
  assert.equal(after.scale,before.scale);
  assert(Math.abs(after.x-before.x)<1&&Math.abs(after.y-before.y)<1);
  await view.locator(':scope > summary').click();
  assert.equal(await view.getByRole('button',{name:'Dark mode',exact:true}).getAttribute('aria-pressed'),'false');
  assert(await view.getByRole('button',{name:'Reduce motion',exact:true}).isVisible());
  const viewFont = locator => locator.evaluate(node => getComputedStyle(node).fontSize);
  const commandFont = await viewFont(view.getByRole('button',{name:'Toggle navigation',exact:true}));
  for(const name of ['Dark mode','Appearance…','Reduce motion']){
   assert.equal(await viewFont(view.getByRole('button',{name,exact:true})),commandFont);
  }
  await view.getByRole('button',{name:'Appearance…',exact:true}).click();
  const settings=page.locator('#workspace-appearance-dialog');
  assert.equal(await settings.getByRole('combobox',{name:'Interface zoom',exact:true}).inputValue(),'125');
  await page.keyboard.press(modifier+'+-');
  await waitForZoom(110);
  assert.equal(await settings.getByRole('combobox',{name:'Interface zoom',exact:true}).inputValue(),'110');
  await page.keyboard.press(modifier+'+0');
  await waitForZoom(100);
  await settings.getByRole('button',{name:'Cancel'}).click();
 });
 await check('editor Settings and Help dialogs return focus to their menus',async()=>{
  const caseMenu=page.locator('#workspace-commands summary').getByText('Case',{exact:true});
  await caseMenu.click();
  await page.getByRole('button',{name:'Settings…',exact:true}).click();
  const settings=page.getByRole('dialog',{name:'Settings',exact:true});
  await settings.getByRole('button',{name:'Reset workspace layout'}).waitFor();
  await settings.getByRole('button',{name:'Appearance and interface zoom…'}).click();
  await page.getByRole('dialog',{name:'Workspace appearance'}).getByRole('button',{name:'Cancel'}).click();
  await page.keyboard.press('Escape');
  assert.equal(await caseMenu.evaluate(node=>node===document.activeElement),true);
  const help=page.locator('#help-menu-button');
  await help.click();
  await page.getByRole('button',{name:'Use cases',exact:true}).click();
  await page.getByRole('dialog',{name:'Use cases'}).getByRole('heading',{name:'Collect sources'}).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await help.evaluate(node=>node===document.activeElement),true);
 });
 await check('Watson guide opens offline from Help and the assistant',async()=>{
  const guide=page.getByRole('dialog',{name:'Getting started with Watson'});
  await page.locator('#help-menu-button').click();
  await page.getByRole('button',{name:'Watson guide',exact:true}).click();
  await guide.getByRole('heading',{name:'Ask your first question'}).waitFor();
  await guide.getByRole('button',{name:'Open Watson settings…'}).click();
  const settings=page.getByRole('dialog',{name:'Watson settings'});
  await settings.getByRole('button',{name:'Done'}).click();
  await guide.getByRole('button',{name:'Close'}).click();
  await page.locator('#gumshoe-toggle').click();
  const guideButton=page.locator('#watson-guide-button');
  await guideButton.click();
  await guide.getByRole('heading',{name:'Choose a workflow'}).waitFor();
  await page.keyboard.press('Escape');
  assert.equal(await guideButton.evaluate(node=>node===document.activeElement),true);
  await page.getByRole('button',{name:'Close Watson',exact:true}).click();
 });
 await check('workspace commands and palette share keyboard actions',async()=>{
  assert(await menuHasOwnLeftAlignedRow());
  const bar=page.getByRole('navigation',{name:'Workspace commands'});
  for(const label of ['Case','Edit','View','Board','Research','Story'])assert(await bar.getByText(label,{exact:true}).isVisible());
  await page.keyboard.press('Control+Shift+p');
  const palette=page.getByRole('dialog',{name:'Command palette'});
  await palette.getByRole('searchbox').fill('toggle minimap');
  await page.keyboard.press('ArrowDown');
  assert(await palette.getByRole('button',{name:'Toggle minimap',exact:true}).evaluate(button=>button===document.activeElement));
  await page.keyboard.press('Enter');
  const minimap=page.locator('#board-minimap > button');
  assert.equal(await minimap.getAttribute('aria-expanded'),'true');
  await minimap.click();
  await bar.getByText('Help',{exact:true}).click();
  await page.getByRole('button',{name:'Keyboard shortcuts',exact:true}).click();
  const shortcuts=page.getByRole('dialog',{name:'Keyboard shortcuts'});
  assert.match(await shortcuts.innerText(),/Ctrl\+Shift\+P/);
  await shortcuts.getByRole('button',{name:'Close'}).click();
 });
 await check('save, rename, and autosave local project',async()=>{await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');const p=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));assert.equal(p.title,'The Harbor Archive');await page.locator('#project-title').click();await page.locator('#input-dialog input[name=title]').fill('Local alpha test');await page.locator('#dialog-submit').click();await page.waitForTimeout(1000);assert.equal(JSON.parse(await fs.readFile(path.join(projectDir,'project.json'))).title,'Local alpha test');});
 await check('collapse and expand section keeps connections',async()=>{await page.locator('[data-toggle-section]').first().click();assert.equal(await page.locator('.evidence-card').count(),3);await page.locator('[data-toggle-section]').first().click();assert.equal(await page.locator('.evidence-card').count(),5);});
 await check('sections support explicit membership, group dragging, resizing and undo',async()=>{
 const save=async()=>{await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');return JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));};
 let before=await save();const id=before.sections[0].id;
 await page.locator('[data-select-section="'+id+'"]').click();
 await boardControl(page,'#inspector','dossier');
 const member=before.cards.find(c=>c.sectionId===id),other=before.cards.find(c=>!c.sectionId);
 await page.locator('[data-section-member="'+other.id+'"]').check();let p=await save();assert.equal(p.cards.find(c=>c.id===other.id).sectionId,id);
 await page.locator('[data-section-member="'+other.id+'"]').uncheck();p=await save();assert.equal(p.cards.find(c=>c.id===other.id).sectionId,null);
 const title=page.locator('[data-select-section="'+id+'"]');await title.scrollIntoViewIfNeeded();const box=await title.boundingBox();before=await save();
 await page.mouse.move(box.x+35,box.y+12);await page.mouse.down();await page.mouse.move(box.x+95,box.y+52,{steps:5});await page.mouse.up();p=await save();
 const dx=p.sections[0].x-before.sections[0].x,dy=p.sections[0].y-before.sections[0].y;assert(dx>0);assert(dy>0);assert.equal(p.cards.find(c=>c.id===member.id).x-before.cards.find(c=>c.id===member.id).x,dx);
 await page.locator('#viewport').focus();await page.keyboard.press('Control+z');p=await save();assert.equal(p.sections[0].x,before.sections[0].x);
 await page.locator('[data-select-section="'+id+'"]').click();await (await boardControl(page, '[data-action=fit-section]', "dossier")).click();await page.waitForTimeout(250);
 const handle=page.locator('[data-section-resize="'+id+'"]');await handle.scrollIntoViewIfNeeded();const h=await handle.boundingBox();before=await save();await page.mouse.move(h.x+10,h.y+10);await page.mouse.down();await page.mouse.move(h.x+55,h.y+40,{steps:5});await page.mouse.up();p=await save();assert(p.sections[0].width>before.sections[0].width);
 await page.locator('#viewport').focus();await page.keyboard.press('Control+z');
 await page.keyboard.press('Escape');before=await save();await (await boardControl(page, '#add-section', "navigation")).click();await page.locator('input[name=title]').fill('Empty section');await page.locator('#dialog-submit').click();p=await save();const empty=p.sections.at(-1);assert(p.cards.every(c=>c.sectionId!==empty.id));assert(empty.x>Math.max(...before.cards.map(c=>c.x+c.width),...before.sections.map(c=>c.x+c.width)));
 await inspectorAction(page,'delete');await page.locator('#fit').click();
 });
 await check('card attributes, keyboard movement, Undo and duplication',async()=>{const node=page.locator('.evidence-card').first();await node.click();const field=await boardControl(page,'[data-field=title]','dossier');await field.fill('Reviewed witness');await field.blur();assert.equal(await node.locator('h3').textContent(),'Reviewed witness');await page.locator('#viewport').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('Control+z');await page.keyboard.press('Control+d');assert.equal(await page.locator('.evidence-card').count(),6);await page.keyboard.press('Control+z');assert.equal(await page.locator('.evidence-card').count(),5);});
 await check('private notebook formatting, checklists and stable evidence links',async()=>{
 await (await boardControl(page, '[data-panel=notebook]', "navigation")).click();await page.locator('#notebook').fill('## Findings\n- [ ] Check the log\n**Interpretation** <img src=x onerror=evil()>');await page.locator('#notebook').blur();
 await page.getByRole('button',{name:'Preview',exact:true}).click();assert.equal(await page.locator('.notebook-preview h2').textContent(),'Findings');assert.equal(await page.locator('.notebook-preview img').count(),0);
 await page.locator('.notebook-task input').check();await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');let p=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));assert(p.notebook.includes('- [x] Check the log'));
 await page.getByRole('button',{name:'Write',exact:true}).click();await page.locator('#notebook').evaluate(n=>{n.focus();const a=n.value.indexOf('Interpretation');n.setSelectionRange(a,a+'Interpretation'.length);});await page.getByRole('button',{name:'Link evidence',exact:true}).click();await page.locator('#dialog-submit').click();await page.getByRole('button',{name:'Preview',exact:true}).click();assert.equal(await page.locator('.notebook-evidence-link').textContent(),'Interpretation');await page.locator('.notebook-evidence-link').click();await page.waitForSelector('.evidence-card.selected');
 await (await boardControl(page, '[data-panel=notebook]', "navigation")).click();await page.getByRole('button',{name:'Write',exact:true}).click();assert((await page.locator('#notebook').inputValue()).includes('[['));
 });
 await check('board bookmarks persist and restore research locations',async()=>{
 await (await boardControl(page, '[data-panel=board]', "navigation")).click();await page.locator('.evidence-card').first().click();await (await boardControl(page, '[aria-label="Bookmark current board view"]', 'navigation')).click();await page.locator('input[name=title]').fill('Witness context');await page.locator('#dialog-submit').click();await page.keyboard.press('Control+s');await page.waitForFunction(()=>document.querySelector('#save-status').textContent==='Saved locally');const p=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));assert.equal(p.bookmarks[0].title,'Witness context');assert(p.bookmarks[0].cardId);
 await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await (await boardControl(page, '[data-bookmark]', "navigation")).click();await page.waitForSelector('.evidence-card.selected');assert.equal(await page.locator('#board-panel').evaluate(n=>!n.classList.contains('hidden')),true);
 await (await boardControl(page,'[aria-label="Rename bookmark Witness context"]','navigation')).click();await page.locator('input[name=title]').fill('Reviewed witness');await page.locator('#dialog-submit').click();await page.waitForFunction(()=>document.querySelector('[data-bookmark]')?.textContent==='Reviewed witness');
 });
 await check('source citation inspector and notebook persist',async()=>{await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await page.getByRole('button',{name:'Harbor oral history',exact:true}).click();assert.equal(await page.locator('[data-field=title]').inputValue(),'Harbor oral history');await (await boardControl(page, '[data-panel=notebook]', "navigation")).click();await page.locator('#notebook').fill('PRIVATE_NOTEBOOK_CANARY');await page.locator('#notebook').blur();await page.keyboard.press('Control+s');await page.waitForTimeout(400);assert.equal(JSON.parse(await fs.readFile(path.join(projectDir,'project.json'))).notebook,'PRIVATE_NOTEBOOK_CANARY');});
 await check('connection edits and source-backed relationships',async()=>{await (await boardControl(page, '[data-panel=relationships]', "navigation")).click();await page.locator('.legacy-connectors > summary').click();await page.locator('[data-inspect-connection]').first().click();await (await boardControl(page, '[data-field=label]', "dossier")).fill('corroborates');await page.locator('[data-field=label]').blur();await connectionStyle(page,'yarn');assert.equal(await page.locator('[data-field=style]').inputValue(),'yarn');await (await boardControl(page, '[data-panel=board]', "navigation")).click();await page.locator('#fit').click();await page.waitForTimeout(300);await page.screenshot({path:'test-results/'+(process.env.TH_PACKAGED_EXE?'packaged-':'')+'research-light.png'});});
 await check('chapters, view notes and separate audience privacy',async()=>{await page.locator('[data-mode=story]').click();await page.locator('#presenter-notes').fill('PRIVATE_PRESENTER_CANARY');await page.locator('#presenter-notes').blur();await page.locator('#present').click();await page.waitForTimeout(600);const windows=app.windows();assert.equal(windows.length,2);const audience=windows.find(w=>w!==page);await audience.waitForSelector('.stage-card');const body=await audience.locator('body').innerText();assert(!body.includes('PRIVATE_'));assert(!body.includes('Research next steps'));assert.equal(await audience.evaluate(()=>typeof window.desktop),'undefined');await page.locator('#reveal-next').click();await page.locator('#workspace-view-menu summary').click();await page.locator('#theme').click();await page.waitForTimeout(300);await page.screenshot({path:'test-results/'+(process.env.TH_PACKAGED_EXE?'packaged-':'')+'story-dark.png'});await audience.screenshot({path:'test-results/'+(process.env.TH_PACKAGED_EXE?'packaged-':'')+'audience.png'});await page.evaluate(()=>window.desktop.stopPresentation());});
 await check('portable research bundle and save/reopen',async()=>{await page.locator('#file-menu-button').click();await page.locator('[data-file=export]').click();await page.waitForTimeout(400);const bundle=JSON.parse(await fs.readFile(env.TH_TEST_EXPORT));assert.equal(bundle.project.notebook,'PRIVATE_NOTEBOOK_CANARY');await page.locator('#file-menu-button').click();await page.locator('[data-file=open]').click();await page.waitForTimeout(400);assert.equal(await page.locator('#project-title').textContent(),'Local alpha test');});
 await check('copied images, linked sources, missing-file feedback and relinking',async()=>{
 await page.locator('[data-mode=research]').click();await (await boardControl(page, '[data-panel=sources]', "navigation")).click();
 await clickSourceAction(page,'#import-source');await page.waitForSelector('#asset-preview img');
 assert.equal(await page.locator('#asset-preview img').evaluate(n=>n.complete&&n.naturalWidth>0),true);
 const saved=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));assert(saved.sources.some(s=>s.asset));
 await (await boardControl(page, '[data-panel=sources]', "navigation")).click();await clickSourceAction(page,'#link-source');await page.waitForSelector('[data-relink]');
 await fs.rename(fixture,fixture+'.moved');await (await boardControl(page,'[data-preview]','dossier')).click();await page.waitForFunction(()=>document.querySelector('#asset-preview').textContent.includes('missing'));
 await fs.rename(fixture+'.moved',fixture);await page.locator('[data-relink]').click();
 await (await boardControl(page,'[data-preview]','dossier')).click();await page.waitForSelector('#asset-preview img');
 await page.locator('#file-menu-button').click();await page.locator('[data-file=export]').click();await page.waitForTimeout(400);
 const b=JSON.parse(await fs.readFile(env.TH_TEST_EXPORT));assert.equal(b.assets.length,2);assert(b.project.sources.every(s=>!s.linked));
 });
 await check('new card, citation and keyboard-friendly connection creation',async()=>{
 await page.locator('#board-add:visible, #add-evidence:visible').last().click();await page.getByRole('menuitem',{name:'Question',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-field=title]')?.value==='Open question');
 await (await boardControl(page, '[data-field=title]', "dossier")).fill('What else needs checking?');await page.locator('[data-field=title]').blur();
 await (await revealInspector(page,'[data-action=cite]')).click();await page.locator('input[name=locator]').fill('Page 9');await page.locator('#dialog-submit').click();await page.waitForSelector('.citation');assert.equal(await page.locator('.citation').count(),1);
 await inspectorTab(page,'Connections');await (await boardControl(page, '[data-action=connect-card]', "dossier")).click();await page.locator('input[name=label]').fill('asks about');await page.locator('#dialog-submit').click();
 assert.equal(await page.locator('[data-field=label]').inputValue(),'asks about');
 await page.keyboard.press('Control+s');await page.waitForTimeout(400);
 });
 await check('drag/resize preserve connector identity and reduced motion',async()=>{
 await (await boardControl(page, '[data-panel=list]', "navigation")).click();const original=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));await openEvidencePlacement(page,original.cards[0].id);await page.locator('#fit').click();
 const card=page.locator('.evidence-card').first();const box=await card.boundingBox();await page.mouse.move(box.x+40,box.y+30);await page.mouse.down();await page.mouse.move(box.x+70,box.y+50,{steps:4});await page.mouse.up();await page.keyboard.press('Control+s');await page.waitForTimeout(300);
 const moved=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));assert.notEqual(moved.cards[0].x,original.cards[0].x);assert.deepEqual(moved.connections.map(c=>[c.id,c.from,c.to]),original.connections.map(c=>[c.id,c.from,c.to]));
 const handle=await page.locator('.evidence-card.selected .resize-handle').boundingBox();await page.mouse.move(handle.x+5,handle.y+5);await page.mouse.down();await page.mouse.move(handle.x+35,handle.y+25,{steps:4});await page.mouse.up();await page.keyboard.press('Control+s');await page.waitForTimeout(300);const resized=JSON.parse(await fs.readFile(path.join(projectDir,'project.json')));assert(resized.cards[0].width>moved.cards[0].width);
 await page.locator('#workspace-view-menu summary').click();await page.locator('#motion').click();assert.equal(await page.locator('body').evaluate(n=>n.classList.contains('reduced')),true);
 });
 await check('bundle imports into an isolated project and restores collected assets',async()=>{
 await app.evaluate(({app})=>{process.env.TH_TEST_BUNDLE=process.env.TH_TEST_EXPORT;});
 await page.locator('#file-menu-button').click();await page.locator('[data-file=import]').click();await page.waitForTimeout(500);await (await boardControl(page, '[data-panel=sources]', "navigation")).click();
 assert.equal(await page.locator('.source-tile').count(),4);
 await page.locator('.source-tile').filter({hasText:'fixture.png'}).first().click();await (await boardControl(page,'[data-preview]','dossier')).click();await page.waitForSelector('#asset-preview img');
 });
 await check('interface zoom is restored in the Case Desk',async()=>{
  await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setSize(1050,700));
  const unscaled=await page.evaluate(()=>devicePixelRatio);
  await page.locator('#interface-zoom-menu > summary').click();
  await page.locator('#interface-zoom-menu').getByRole('button',{name:'150%',exact:true}).click();
  await page.waitForFunction(()=>localStorage.getItem('th-interface-zoom')==='150');
  assert(await menuHasOwnLeftAlignedRow());
  assert(await page.locator('#file-menu-button').evaluate(button=>button.getBoundingClientRect().right<=innerWidth));
  const view=page.locator('#workspace-view-menu');
  const compact=page.locator('#workspace-view-menu #interface-zoom-menu');
  await view.locator(':scope > summary').click();
  await compact.getByText('Interface zoom',{exact:true}).click();
  assert.equal(await compact.getByRole('button',{name:'150%',exact:true}).getAttribute('aria-pressed'),'true');
  await page.keyboard.press('Escape');
  assert.equal(await compact.getAttribute('open'),null);
  assert.notEqual(await view.getAttribute('open'),null);
  await page.reload();
  await page.waitForFunction(baseline=>Math.abs(devicePixelRatio/baseline-1.5)<.01,unscaled);
  await page.locator('.case-desk-appearance').click();
  assert.equal(await page.locator('#workspace-appearance-dialog select').inputValue(),'150');
 });
 assert.deepEqual(errors,[]);
 await fs.writeFile('test-results/'+(process.env.TH_PACKAGED_EXE?'packaged-':'')+'app-report.json',JSON.stringify({passed:checks,rendererErrors:errors,projectDir,finishedAt:new Date().toISOString()},null,2));console.log('PASS all '+checks.length+' local Electron journeys.');
}finally{await page.evaluate(()=>window.desktop.stopPresentation()).catch(()=>{});await app.close();}
