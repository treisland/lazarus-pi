import {enterInvestigation} from './startup-helper.mjs';
import {_electron as electron} from 'playwright';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {mediaFixtures} from './media-fixtures.mjs';

const require=createRequire(import.meta.url);
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-menu-'));
const media=await mediaFixtures(temp);
const projectDir=path.join(temp,'project');await fs.mkdir(projectDir);
const env={...process.env,TH_TEST_DIR:projectDir,TH_TEST_ASSET:media.image,TH_TEST_USERDATA:path.join(temp,'profile')};delete env.ELECTRON_RUN_AS_NODE;
const app=await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],cwd:process.cwd(),env});
const page=await app.firstWindow();const errors=[],passed=[];
page.on('pageerror',e=>errors.push(e.message));page.on('dialog',dialog=>dialog.accept());
const trigger=page.locator('#board-add:visible, #add-evidence:visible').last(),menu=page.locator('#add-card-popover');
const activeType=()=>page.evaluate(()=>document.activeElement?.dataset.addCard);
async function check(name,fn){await fn();passed.push(name);console.log('PASS '+name);}
try{
  await enterInvestigation(page);await page.locator('#file-menu-button').click();await page.locator('[data-file=sample]').click();await page.waitForFunction(()=>document.querySelector('#project-title').textContent==='The Harbor Archive');await page.waitForSelector('.evidence-card');
  await check('grouped menu exposes ten named SVG options and focuses Note',async()=>{
    await trigger.click();await page.getByRole('menuitem',{name:'Note',exact:true}).waitFor();
    assert.deepEqual(await page.getByRole('menuitem').allTextContents(),[
      'NoteCapture an observation↵','QuotePreserve someone’s words↵','QuestionTrack an open question↵',
      'PersonIdentify someone involved↵','OrganizationIdentify a group or institution↵','LocationIdentify a place↵','EventRecord what happened and when↵','SourceReference supporting material↵',
      'ImageAdd visual evidence↵','AudioAdd a recording↵']);
    assert.equal(await menu.getByRole('group').count(),3);assert.equal(await menu.locator('svg[aria-hidden=true]').count(),10);
    assert.equal(await activeType(),'note');assert.equal(await trigger.getAttribute('aria-expanded'),'true');
  });
  await check('arrow keys, Home/End, typeahead, Escape and Tab preserve evidence',async()=>{
    const positions=await page.locator('[data-card]').evaluateAll(cards=>cards.map(c=>c.getAttribute('style')));
    await page.keyboard.press('ArrowDown');assert.equal(await activeType(),'quote');
    await page.keyboard.press('End');assert.equal(await activeType(),'audio');
    await page.keyboard.press('Home');assert.equal(await activeType(),'note');
    await page.keyboard.type('per');assert.equal(await activeType(),'person');
    await page.keyboard.press('Escape');assert.equal(await menu.isVisible(),false);assert.equal(await trigger.evaluate(n=>n===document.activeElement),true);
    assert.deepEqual(await page.locator('[data-card]').evaluateAll(cards=>cards.map(c=>c.getAttribute('style'))),positions);
    await page.keyboard.press('ArrowUp');assert.equal(await activeType(),'audio');
    await page.keyboard.press('Tab');assert.equal(await menu.isVisible(),false);assert.equal(await page.locator('#connect').evaluate(n=>n===document.activeElement),true);
  });
  await check('pointer dismissal, trigger toggle, and keyboard activation',async()=>{
    await trigger.click();await trigger.click();assert.equal(await menu.isVisible(),false);
    await trigger.click();await page.locator('#viewport').click({position:{x:8,y:8}});assert.equal(await menu.isVisible(),false);
    await trigger.focus();await page.keyboard.press('Enter');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.querySelector('[data-field=type]')?.value==='quote');
    assert.equal(await page.locator('.evidence-card').count(),6);assert.equal(await menu.isVisible(),false);
    assert.equal(await page.locator('[data-field=title]').evaluate(n=>n===document.activeElement),true);
    await page.locator('#undo').click();assert.equal(await page.locator('.evidence-card').count(),5);
  });
  await fs.mkdir('test-results',{recursive:true});
  await check('light/dark menu and short-window scrolling remain usable',async()=>{
    await trigger.click();await page.waitForTimeout(180);await page.screenshot({path:'test-results/add-card-menu-light.png'});
    await page.keyboard.press('Escape');await page.locator('#workspace-view-menu summary').click();await page.locator('#theme').click();await trigger.click();await page.waitForTimeout(180);await page.screenshot({path:'test-results/add-card-menu-dark.png'});
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].setBounds({width:1100,height:700}));
    await page.waitForTimeout(150);await page.keyboard.press('End');
    const bounds=await menu.boundingBox(),audio=await page.getByRole('menuitem',{name:'Audio',exact:true}).boundingBox();
    const height=await page.evaluate(()=>innerHeight);
    assert(bounds.y>=0&&bounds.y+bounds.height<=height);assert(audio.y>=bounds.y&&audio.y+audio.height<=bounds.y+bounds.height);
    await page.screenshot({path:'test-results/add-card-menu-short-window.png'});await page.keyboard.press('Escape');
  });
  await check('each icon option creates its existing card type',async()=>{
    const labels={note:'Note',quote:'Quote',question:'Question',person:'Person',organization:'Organization',location:'Location',event:'Event',source:'Source',image:'Image',audio:'Audio'};
    for(const[type,label]of Object.entries(labels)){
      await app.evaluate((_,file)=>process.env.TH_TEST_ASSET=file,type==='audio'?media.audio:media.image);
      await trigger.click();await page.getByRole('menuitem',{name:label,exact:true}).click();
      if(type==='event'){
        await page.locator('#dialog-fields input[name=title]').fill('Observed event');
        await page.locator('#dialog-submit').click();
      }
      if(type==='source'){
        await page.locator('#input-dialog select[name=method]').selectOption('url');
        await page.locator('#dialog-submit').click();
        await page.getByLabel('Web URL',{exact:true}).fill('https://example.com/reference');
        await page.locator('#dialog-submit').click();
      }
      await page.waitForFunction(type=>document.querySelector('[data-field=type]')?.value===type,type);
      assert.equal(await page.locator('.evidence-card').count(),6);await page.locator('#undo').click();
      assert.equal(await page.locator('.evidence-card').count(),5);
    }
  });
  assert.deepEqual(errors,[]);
  await fs.writeFile('test-results/card-menu-report.json',JSON.stringify({passed,rendererErrors:errors},null,2));
}finally{await app.close();}
