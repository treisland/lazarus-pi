import {_electron as electron} from 'playwright';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {addEvidence, blankProject, card, validateProject} from '../src/core.mjs';
import {newConnection} from '../src/connectors.mjs';
import {enterInvestigation} from './startup-helper.mjs';

const root = await fs.mkdtemp(path.join(os.tmpdir(), 'th-bulk-'));
const dir = path.join(root, 'project');
await fs.mkdir(path.join(dir, 'assets'), {recursive: true});
const project = blankProject('Bulk connection test');
const boardId = project.boards[0].id;
const section = (title, x) => ({id: crypto.randomUUID(), boardId, title, x, y: 85, width: 410, height: 850, collapsed: false});
const crew = section('Field crew', 0);
const supervisors = section('Supervisors', 680);
project.sections.push(crew, supervisors);
function person(title, x, y, sectionId) {
  const item = card('person', x, y);
  item.title = title;
  item.sectionId = sectionId;
  addEvidence(project, item, boardId);
  return item.id;
}
const staff = ['Avery', 'Jordan', 'Sam'].map((name, i) => person(name, 40, 165+i*240, crew.id));
const morgan = person('Morgan', 720, 330, supervisors.id);
const roster = {id: crypto.randomUUID(), title: 'Staffing roster', kind: 'reference', url: ''};
project.sources.push(roster);
const existing = newConnection(boardId, staff[0], morgan, {label:'Employee of', arrow:true});
project.connections.push(existing);
const file = path.join(dir, 'project.json');
await fs.writeFile(file, JSON.stringify(validateProject(project)));

const require = createRequire(import.meta.url);
const env = {...process.env, TH_TEST_DIR:dir, TH_TEST_USERDATA:path.join(root, 'profile')};
delete env.ELECTRON_RUN_AS_NODE;
const app = await electron.launch({executablePath:require('electron'), args:['.'], env, cwd:process.cwd()});
const page = await app.firstWindow();
page.setDefaultTimeout(7000);
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const save = async () => {
  await page.evaluate(() => window.flushProject());
  return JSON.parse(await fs.readFile(file, 'utf8'));
};
const heading = id => page.locator('[data-select-section="'+id+'"]');
const cardNode = id => page.locator('[data-card="'+id+'"]');
const dialog = page.locator('.bulk-relationship-dialog');
const choose = name => dialog.locator('[name="'+name+'"]');

try {
  await enterInvestigation(page);
  await page.locator('#file-menu-button').click();
  await page.locator('[data-file=open]').click();
  await page.waitForFunction(() => document.querySelector('#project-title').textContent === 'Bulk connection test');
  await page.locator('#fit').click();
  await page.locator('#viewport').dispatchEvent('wheel', {deltaY:-125});

  await page.locator('[data-section-connect="'+crew.id+'"]').dragTo(heading(supervisors.id));
  await dialog.waitFor();
  assert.match(await dialog.locator('[data-summary]').textContent(), /2 new · 1 already exist/);
  await choose('cancel').click();
  await dialog.waitFor({state:'detached'});

  await heading(crew.id).click({modifiers:['Control']});
  await heading(supervisors.id).focus();
  await page.keyboard.press('Space');
  assert.match(await page.locator('#bulk-selection-tools').innerText(), /2 sections selected/);
  await page.keyboard.press('Shift+F10');
  await page.locator('#bulk-selection-menu [data-bulk-action=connect]').click();
  await dialog.waitFor();
  assert.match(await dialog.locator('[data-summary]').textContent(), /2 new · 1 already exist/);
  await choose('swap').click();
  assert.match(await dialog.locator('[data-sides]').textContent(), /Morgan → Avery/);
  await choose('swap').click();
  await choose('makeClaim').check();
  await choose('statement').fill('The field crew worked for Morgan.');
  await choose('sourceId').selectOption(roster.id);
  await choose('locator').fill('Roster page 1');
  await dialog.getByRole('button', {name:'Save', exact:true}).click();
  await page.getByText('Relationship claim', {exact:true}).waitFor();
  let saved = await save();
  assert.equal(saved.connections.length, 3);
  assert.equal(saved.bulkRelationshipClaims.length, 1);
  assert.equal(saved.bulkRelationshipClaims[0].links.length, 3);
  assert.equal(saved.bulkRelationshipClaims[0].sourceId, roster.id);
  const branch = page.locator('[data-bulk-trunk]');
  await branch.focus();
  await page.keyboard.press('Enter');
  await page.locator('#inspector').getByText('2 connections', {exact:true}).waitFor();
  await page.locator('#inspector').getByRole('button', {name:'Jordan → Morgan'}).click();
  await page.locator('#inspector').getByRole('button', {name:'The field crew worked for Morgan.'}).waitFor();
  await page.keyboard.press('Control+z');
  saved = await save();
  assert.deepEqual(saved.connections.map(edge => edge.id), [existing.id]);
  assert.equal(saved.bulkRelationshipClaims, undefined);
  await page.keyboard.press('Control+Shift+z');
  assert.equal((await save()).connections.length, 3);

  await cardNode(staff[0]).focus();
  await page.keyboard.press('Space');
  await cardNode(staff[1]).focus();
  await page.keyboard.press('Space');
  await cardNode(staff[2]).focus();
  await page.keyboard.press('Space');
  await page.keyboard.press('c');
  await choose('type').selectOption('1');
  assert.equal(await dialog.locator('[data-pairs] input').count(), 3);
  await dialog.getByText('Avery ↔ Sam', {exact:true}).check();
  await dialog.getByRole('button', {name:'Save',exact:true}).click();
  await dialog.waitFor({state:'detached'});
  saved = await save();
  assert.deepEqual(saved.connections.filter(edge => edge.label === 'Roomed with').map(edge => [edge.from,edge.to,edge.arrow]),
    [[staff[0],staff[2],false]]);

  await heading(crew.id).focus();
  await page.keyboard.press('Space');
  await page.locator('#bulk-selection-tools [data-bulk-action=claim]').click();
  await choose('statement').fill('The crew stayed at the same property.');
  await dialog.getByRole('button', {name:'Save',exact:true}).click();
  await page.getByText('The crew stayed at the same property.', {exact:true}).waitFor();
  saved = await save();
  assert.equal(saved.connections.length, 4);
  assert.equal(saved.bulkRelationshipClaims.at(-1).label, 'Group claim');
  assert.deepEqual(saved.bulkRelationshipClaims.at(-1).links, []);
  assert.deepEqual(saved.bulkRelationshipClaims.at(-1).subjects, ['Avery','Jordan','Sam']);
  await page.reload();
  await enterInvestigation(page);
  await page.waitForFunction(() => document.querySelector('#project-title').textContent === 'Bulk connection test');
  await page.locator('#bulk-selection-tools [data-bulk-action=claims]').click();
  await page.getByRole('button', {name:'The crew stayed at the same property.'}).click();
  await page.getByRole('button', {name:'Edit claim…'}).click();
  await page.locator('#input-dialog [name=certainty]').selectOption('confirmed');
  await page.locator('#dialog-submit').click();
  await page.locator('#inspector').getByText('confirmed', {exact:true}).waitFor();
  assert.equal((await save()).bulkRelationshipClaims.at(-1).certainty, 'confirmed');
  await page.locator('[data-panel=relationships]').click();
  await page.locator('#relationships-panel').getByText('Bulk claims · 2', {exact:true}).click();
  await page.locator('#relationships-panel').getByRole('button', {name:/The crew stayed at the same property/}).click();
  await page.locator('#inspector').getByText('Relationship claim', {exact:true}).waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS section and keyboard selection, preview and swap, duplicate reuse, claim, branches, undo/redo and manual rooming');
} finally {
  await app.close();
  await fs.rm(root, {recursive:true,force:true});
}
