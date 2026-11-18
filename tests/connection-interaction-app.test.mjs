import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {_electron as electron} from 'playwright';
import {addEvidence, blankProject, card} from '../src/core.mjs';
import {addClaim, newClaim, placeClaim} from '../src/relationship-claims.mjs';
import {enterInvestigation} from './startup-helper.mjs';

const require = createRequire(import.meta.url);
const root = await fs.mkdtemp(path.join(os.tmpdir(), 'true-holmes-connection-interaction-'));
const dir = path.join(root, 'project');
await fs.mkdir(dir);
const seed = blankProject('Connection interaction regression');
const board = seed.boards[0].id;
const mom = addEvidence(seed, {...card('person',100,155),title:'Mom',width:220,height:160},board);
const son = addEvidence(seed, {...card('person',850,155),title:'Son',width:220,height:160},board);
const other = addEvidence(seed, {...card('person',480,480),title:'Other entity',width:220,height:160},board);
const claim = addClaim(seed,newClaim(mom.evidenceId,son.evidenceId,{
  type:'Parent of, per the household register',certainty:'confirmed'
}));
const edge = placeClaim(seed,claim.id,board);
edge.appearanceOverrides = {labelSize:24,labelItalic:true,labelBackground:'#174b3b',showLabel:true,showStatus:true};
await fs.writeFile(path.join(dir,'project.json'),JSON.stringify(seed));

const env = {...process.env,TH_TEST_DIR:dir,TH_TEST_USERDATA:path.join(root,'profile')};
delete env.ELECTRON_RUN_AS_NODE;
const packaged = process.env.TH_PACKAGED_EXE;
const app = await electron.launch({executablePath:packaged||require('electron'),args:packaged?[]:['.'],env,cwd:process.cwd()});
const page = await app.firstWindow();
const errors = [];
page.on('pageerror',error=>errors.push(error.message));
const evidence = process.env.TH_CONNECTION_BUG_EVIDENCE;
const baseline = process.env.TH_CONNECTION_BUG_BASELINE === '1';
const prefix = baseline?'before':'after';
const screenshot = async (name,clip) => {
  if (!evidence) return;
  await fs.mkdir(evidence,{recursive:true});
  await page.screenshot({path:path.join(evidence,prefix+'-'+name+'.png'),...(clip?{clip}:{})});
};
const center = locator => locator.evaluate(node=>{
  const box=node.getBoundingClientRect();
  return {x:box.x+box.width/2,y:box.y+box.height/2};
});
const saved = async () => {
  await page.evaluate(()=>window.flushProject());
  return JSON.parse(await fs.readFile(path.join(dir,'project.json'),'utf8'));
};
try {
  await enterInvestigation(page);
  await page.locator('#file-menu-button').click();
  await page.locator('[data-file=open]').click();
  const line = page.locator('[data-connection="'+edge.id+'"]');
  await line.waitFor();
  await page.locator('#fit').click();
  await page.evaluate(async()=>{
    await document.fonts.ready;
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  });
  const geometry = await line.evaluate(group=>{
    const box = element => {
      const {x,y,width,height} = element.getBBox();
      return {x,y,width,height};
    };
    return {text:box(group.querySelector('.connection-label')),background:box(group.querySelector('.connection-label-background'))};
  });
  const label = await line.locator('.connection-label').boundingBox();
  await screenshot('label',{x:Math.max(0,Math.floor(label.x)-25),y:Math.max(0,Math.floor(label.y)-22),width:Math.ceil(label.width)+50,height:Math.ceil(label.height)+44});
  const {text,background} = geometry;
  const contains = background.x<text.x&&background.y<text.y&&
    background.x+background.width>text.x+text.width&&background.y+background.height>text.y+text.height;

  await line.press('Enter');
  const endpoint = page.locator('[data-endpoint-connection="'+edge.id+'"][data-endpoint=from]');
  const oldPoint = await center(endpoint);
  await page.mouse.click(oldPoint.x,oldPoint.y);
  const boardVisibleAfterClick = await page.locator('#viewport').isVisible();
  await screenshot('point-click');
  let actualAnchor;
  let claimUnchanged;
  if (baseline) {
    assert.equal(contains,false);
    assert.equal(boardVisibleAfterClick,false);
  } else {
    assert.equal(contains,true);
    assert.equal(boardVisibleAfterClick,true);
    const moveTo = async (id,side) => {
      const from = await center(endpoint);
      const target = await page.locator('[data-card="'+id+'"]').evaluate((node,side)=>{
        const box=node.getBoundingClientRect();
        return side==='left'?{x:box.left,y:box.y+box.height/2}:{x:box.x+box.width/2,y:box.top};
      },side);
      await page.mouse.move(from.x,from.y);
      await page.mouse.down();
      await page.mouse.move(target.x,target.y,{steps:8});
      await page.mouse.up();
    };
    await moveTo(other.id,'left');
    let project = await saved();
    assert.equal(project.connections[0].from,mom.id);
    assert.equal(project.connections[0].fromAnchor,'right');
    await moveTo(mom.id,'top');
    project = await saved();
    actualAnchor=project.connections[0].fromAnchor;
    claimUnchanged=JSON.stringify(project.relationshipClaims)===JSON.stringify(seed.relationshipClaims);
    assert.equal(actualAnchor,'top');
    assert.equal(claimUnchanged,true);
    assert.equal(await page.locator('#viewport').isVisible(),true);
    await screenshot('point-moved');
  }
  const result={geometry,contains,boardVisibleAfterClick,actualAnchor,claimUnchanged};
  if(evidence)await fs.writeFile(path.join(evidence,prefix+'-measurements.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result));
  assert.deepEqual(errors,[]);
} finally {
  await app.close();
}
