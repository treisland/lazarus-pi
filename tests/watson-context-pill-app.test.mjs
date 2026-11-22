import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {_electron as electron} from 'playwright';
import {addEvidence, blankProject, card} from '../src/core.mjs';
import {createNote, updateNote} from '../src/notes-model.mjs';
import {boardControl, enterInvestigation} from './startup-helper.mjs';

const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'watson-context-pill-'));
const projectDir = path.join(dir, 'case');
await fs.mkdir(projectDir);
const project = blankProject('Watson context journey');
const subject = card('note', 100, 100);
subject.title = 'Subject on the board';
subject.text = 'The investigator marked the date on the map.';
addEvidence(project, subject, project.boards[0].id);
const other = card('note', 420, 100);
other.title = 'Evidence list record';
addEvidence(project, other, project.boards[0].id);
for (const host of ['first.example', 'second.example', 'third.example', 'fourth.example', 'fifth.example']) {
 project.sources.push({id: crypto.randomUUID(),kind:'url',title:'Field report',url:'https://'+host+'/report',description:'',date:'',author:''});
}
const note = createNote(project,{title:'Research notebook'});
updateNote(project,note.id,{text:'General notes. Selected Notebook excerpt. Other private detail.'});
await fs.writeFile(path.join(projectDir,'project.json'),JSON.stringify(project));
const env = {...process.env,TH_TEST_DIR:projectDir,TH_TEST_USERDATA:path.join(dir,'profile')};
delete env.ELECTRON_RUN_AS_NODE;
const require = createRequire(import.meta.url);
const app = await electron.launch({executablePath:process.env.TH_PACKAGED_EXE||require('electron'),args:process.env.TH_PACKAGED_EXE?[]:['.'],env,cwd:process.cwd()});
const page = await app.firstWindow();
page.setDefaultTimeout(9000);
const errors = [];
page.on('pageerror',error=>errors.push(error.message));
const watson = page.locator('#gumshoe-panel');
const question = watson.getByRole('textbox',{name:'Research question'});
const context = watson.locator('[data-open-context]');
const scope = watson.locator('[name=gumshoe-scope]');
const attachmentList = watson.locator('[data-attachments-list]');
const openPanel = async name => (await boardControl(page,'[data-panel='+name+']','navigation')).click();
async function waitForSummary(pattern){
 await page.waitForFunction(({source,flags})=>new RegExp(source,flags).test(document.querySelector('[data-attachment-summary]')?.textContent||''),{source:pattern.source,flags:pattern.flags});
}
async function toggleContext(){
 await context.click();
 await watson.locator('[data-context-popover]:popover-open').waitFor();
}

try {
 await enterInvestigation(page);
 await page.locator('#file-menu-button').click();
 await page.locator('[data-file=open]').click();
 const cardNode = page.locator('[data-card="'+subject.id+'"]');
 await cardNode.waitFor();
 await cardNode.locator('h3').click();
 await page.getByRole('button',{name:'Watson',exact:true}).click();
 await question.fill('Keep this draft unchanged.');
 await waitForSummary(/0 attached/);
 await toggleContext();
 assert.equal(await scope.inputValue(),'selected');
 await page.keyboard.press('Escape');
 await watson.locator('[data-context-popover]').waitFor({state:'hidden'});
 await watson.locator('[data-quick-attach]').getByText('Add selection to context',{exact:true}).click();
 await waitForSummary(/1 attached/);
 assert.equal(await question.inputValue(),'Keep this draft unchanged.');
 await toggleContext();
 await attachmentList.getByRole('button',{name:'Remove Subject on the board',exact:true}).click();
 await page.keyboard.press('Escape');
 await waitForSummary(/0 attached/);
 await openPanel('sources');
 for (const source of project.sources) {
  const tile = page.locator('[data-inspect-source="'+source.id+'"]');
  await tile.getByRole('checkbox').check();
 }
 await page.getByRole('button',{name:'Add 5 sources to Watson context',exact:true}).click();
 await waitForSummary(/5 attached/);
 assert.equal(await question.inputValue(),'Keep this draft unchanged.');
 assert.equal(await watson.locator('[data-context-popover]:popover-open').count(),0);
 await toggleContext();
 assert.match(await attachmentList.innerText(),/first\.example/);
 assert.match(await attachmentList.innerText(),/second\.example/);
 await scope.selectOption('board');
 await scope.selectOption('selected');
 await page.keyboard.press('Escape');
 await openPanel('notebook');
 await page.locator('#notebook-panel [data-open-note="'+note.id+'"]').click();
 const editor = page.locator('#notebook');
 await editor.waitFor();
 await editor.evaluate(element=>{
  const selection = 'Selected Notebook excerpt.';
  const offset = element.value.indexOf(selection);
  if(offset<0)throw Error('Expected the saved Notebook excerpt.');
  element.focus();
  element.setSelectionRange(offset,offset+selection.length);
  element.dispatchEvent(new Event('select',{bubbles:true}));
 });
 await page.getByRole('button',{name:'Add selection to Watson context',exact:true}).click();
 await waitForSummary(/6 attached/);
 await openPanel('board');
 await cardNode.locator('h3').click({button:'right'});
 await page.getByRole('menuitem',{name:'Add to Watson context',exact:true}).click();
 await waitForSummary(/7 attached/);
 await openPanel('list');
 await page.locator('#list-panel [data-select-evidence="'+project.cards[1].evidenceId+'"]').click();
 await page.locator('#list-panel').getByRole('button',{name:'Add to Watson context',exact:true}).click();
 await waitForSummary(/8 attached/);
 assert.equal(await question.inputValue(),'Keep this draft unchanged.');
 await toggleContext();
 const attached = await attachmentList.innerText();
 assert.match(attached,/Subject on the board/);
 assert.match(attached,/Research notebook/);
 assert.match(attached,/private/i);
 assert.deepEqual(errors,[]);
 console.log('PASS Sources batch, selected Notebook excerpt, Board and Evidence attachments, scope and draft preservation through one Watson context pill');
} catch(error) {
 if(errors.length)console.error('Renderer errors:',errors);
 throw error;
} finally {
 await app.close();
}
