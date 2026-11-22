import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { addEvidence, blankProject, card, reuseEvidence, validateProject } from '../src/core.mjs';
import { assignTags, createTag } from '../src/tags.mjs';
import { boardControl } from './startup-helper.mjs';
import { revealInspector } from './inspector-helper.mjs';

const require = createRequire(import.meta.url);
const root = await mkdtemp(join(tmpdir(), 'card-tags-test-'));
const directory = join(root, 'case');
const file = join(directory, 'project.json');
const env = { ...process.env, TH_TEST_USERDATA: join(root, 'profile'), TH_TEST_DIR: directory };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TH_TEST_GUIDED_FILES;

const project = blankProject('Scoped tag fixture');
const firstBoard = project.boards[0];
firstBoard.title = 'Review board';
const secondBoard = { id: crypto.randomUUID(), title: 'Complete chronology', folderId: null };
project.boards.push(secondBoard);
const source = title => ({ id: crypto.randomUUID(), kind: 'reference', url: '', title, description: '', author: '', date: '' });
const correspondence = source('Witness correspondence');
const register = source('Independent register');
project.sources.push(correspondence, register);
const record = card('person', 100, 100);
record.title = 'Maya Chen';
record.attributes.entityKind = 'person';
record.sourceId = register.id;
const first = addEvidence(project, record, firstBoard.id);
const second = reuseEvidence(project, first.evidenceId, secondBoard.id, 200, 150);
const peer = card('note', 440, 100);
peer.title = 'Other witness';
const another = addEvidence(project, peer, firstBoard.id);
const edgeId = crypto.randomUUID();
project.connections.push({id:edgeId,boardId:firstBoard.id,from:first.id,to:another.id,fromAnchor:'right',toAnchor:'left',
  label:'Related',color:'#247665',style:'thread',width:3,arrow:true,notes:'',citations:[]});
const tag = createTag(project, 'Witness');
assignTags(project, [another.evidenceId], tag.id);

let app;
try {
  await mkdir(directory);
  await writeFile(file, JSON.stringify(validateProject(project)));
  app = await electron.launch({
    executablePath: process.env.TH_PACKAGED_EXE || require('electron'),
    args: process.env.TH_PACKAGED_EXE ? [] : ['.'],
    env,
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.waitForSelector('html[data-startup-state=ready]');
  await page.locator('[data-case-action=open]').click();
  await page.waitForFunction(() => document.querySelector('#project-title').textContent === 'Scoped tag fixture'
    && !document.body.classList.contains('case-desk-open'));

  const boardCard = id => page.locator('#cards-layer [data-card="' + id + '"]');
  const tagEditor = (scope) => page.locator('#inspector [data-tag-scope="' + scope + '"]');
  const save = async () => {
    assert.equal(await page.evaluate(() => window.flushProject()), true);
    return validateProject(JSON.parse(await readFile(file, 'utf8')));
  };
  const enterTag = async (selector, value) => {
    const field = await revealInspector(page, selector);
    await field.fill(value);
    await field.press('Enter');
  };
  const visibleBoard = () => page.locator('#cards-layer [data-card]');
  const switchBoard = async (board) => {
    await (await boardControl(page, '#board-select', 'navigation')).selectOption(board.id);
    await page.waitForFunction(id => document.querySelector('#board-select').value === id, board.id);
  };
  const filterPanel = page.locator('#tag-filters');
  const openFilters = async () => {
    if (!await page.locator('#board-filters-panel').isVisible()) await page.locator('#board-filters').click();
    const disclosure=filterPanel.locator('[data-filter-tags]');
    if (await disclosure.getAttribute('open') === null) await disclosure.locator('summary').click();
  };

  await boardCard(first.id).click();
  await enterTag('[data-tag-entry]', 'Witness');
  await enterTag('[data-card-tag-entry]', 'Witness');
  await tagEditor('evidence').getByRole('heading', { name: 'Case tags', exact: true }).waitFor();
  await tagEditor('card').getByRole('heading', { name: 'Tags on this card', exact: true }).waitFor();
  assert.equal(await boardCard(first.id).getByRole('group', { name: 'Case tags' }).innerText(), 'Witness');
  assert.equal(await boardCard(first.id).getByRole('group', { name: 'Tags on this card' }).innerText(), 'Witness');
  const initial = await save();
  const cardTag = initial.cardTags.find(entry => entry.name === 'Witness');
  assert.ok(cardTag && cardTag.id !== tag.id);
  assert.deepEqual(initial.evidence.find(item => item.id === first.evidenceId).tagIds, [tag.id]);
  assert.deepEqual(initial.cards.find(item => item.id === first.id).cardTagIds, [cardTag.id]);
  assert.equal(initial.cards.find(item => item.id === second.id).cardTagIds?.length || 0, 0);

  await openFilters();
  assert.equal(await filterPanel.locator('[data-tag-filter=scope]').count(),0);
  const caseFilter = filterPanel.locator('[data-filter-tag-id="' + tag.id + '"]');
  const cardFilter = filterPanel.locator('[data-filter-tag-id="' + cardTag.id + '"]');
  await filterPanel.getByRole('searchbox',{name:'Find a tag'}).fill('no matching tags');
  await filterPanel.getByText('No matching tags.',{exact:true}).waitFor();
  await filterPanel.getByRole('searchbox',{name:'Find a tag'}).fill('Witness');
  const camera=await page.locator('#world').evaluate(world=>world.style.transform);
  await caseFilter.check();
  assert.equal(await visibleBoard().count(), 2);
  const edge = page.locator('#connections-layer [data-connection="' + edgeId + '"]');
  await edge.waitFor();
  await cardFilter.check();
  assert.equal(await visibleBoard().count(), 1);
  assert.equal(await edge.count(), 0);
  await boardCard(first.id).waitFor();
  await filterPanel.getByRole('button',{name:'Exclude',exact:true}).click();
  await cardFilter.check();
  assert.equal(await visibleBoard().count(), 0);
  await page.locator('#board-filter-empty').waitFor();
  await filterPanel.getByRole('button',{name:'Remove filter Exclude card tag · Witness'}).click();
  assert.equal(await page.locator('#world').evaluate(world=>world.style.transform),camera);
  assert.equal(await visibleBoard().count(), 1);

  await page.locator('[data-panel=list]').click();
  assert.equal(await page.getByRole('combobox',{name:'Evidence scope'}).inputValue(),'project');
  assert.equal(await cardFilter.count(), 0);
  await page.locator('#list-panel [data-select-evidence="' + first.evidenceId + '"]').first().click();
  await tagEditor('evidence').getByRole('heading', { name: 'Case tags', exact: true }).waitFor();
  assert.equal(await tagEditor('card').count(), 0);

  await page.locator('[data-panel=board]').click();
  await openFilters();
  await filterPanel.locator('[data-tag-filter=type]').selectOption('person');
  assert.equal(await page.locator('#board-panel').isVisible(),true);
  assert.equal(await page.locator('#list-panel').isVisible(),false);
  assert.equal(await page.locator('#board-select').inputValue(),firstBoard.id);
  assert.deepEqual(await visibleBoard().evaluateAll(cards=>cards.map(card=>card.dataset.card)),[first.id]);
  assert.equal(await edge.count(), 0);
  await filterPanel.locator('[data-tags-clear]').click();
  await edge.waitFor();
  await switchBoard(secondBoard);
  assert.equal(await visibleBoard().count(), 1);
  assert.equal(await boardCard(second.id).getByRole('group', { name: 'Case tags' }).innerText(), 'Witness');
  assert.equal(await boardCard(second.id).getByRole('group', { name: 'Tags on this card' }).count(), 0);
  assert.equal(await cardFilter.count(), 0);

  await page.locator('[data-panel=sources]').click();
  const sourceTile = id => page.locator('#sources-panel [data-inspect-source="' + id + '"]');
  await sourceTile(correspondence.id).click();
  await enterTag('[data-tag-entry]', 'Witness');
  await tagEditor('source').getByRole('heading', { name: 'Case tags', exact: true }).waitFor();
  assert.equal(await tagEditor('card').count(), 0);
  await sourceTile(correspondence.id).getByRole('group', { name: 'Case tags' }).waitFor();
  const sourceTags = page.getByRole('combobox', { name: 'Filter sources by case tag', exact: true });
  await page.locator('#sources-panel .workspace-filter-trigger').click();
  await sourceTags.selectOption(tag.id);
  assert.equal(await sourceTile(register.id).count(), 0);
  assert.equal(await sourceTile(correspondence.id).count(), 1);
  await sourceTags.selectOption('');
  await page.keyboard.press('Escape');
  assert.equal(await sourceTile(register.id).count(), 1);

  await (await boardControl(page, '[data-tag-manage]', 'navigation')).click();
  const manager = page.getByRole('dialog', { name: 'Tag manager', exact: true });
  await manager.locator('[data-tag-edit="' + tag.id + '"]').click();
  await manager.getByRole('heading', { name: 'Associated evidence · 2', exact: true }).waitFor();
  await manager.getByRole('heading', { name: 'Associated sources · 1', exact: true }).waitFor();
  await manager.getByRole('button', { name: 'Card-only tags', exact: true }).click();
  await manager.locator('[data-tag-edit="' + cardTag.id + '"]').click();
  await manager.getByRole('heading', { name: 'Cards · 1', exact: true }).waitFor();
  await manager.getByRole('button', { name: 'Maya Chen · Review board', exact: true }).click();
  await boardCard(first.id).waitFor();
  await tagEditor('card').getByRole('button', { name: 'Remove Witness from this card', exact: true }).click();
  const removed = await save();
  assert.equal(removed.cards.find(item => item.id === first.id).cardTagIds?.length || 0, 0);
  assert.deepEqual(removed.evidence.find(item => item.id === first.evidenceId).tagIds, [tag.id]);
  await page.locator('#viewport').focus();
  await page.keyboard.press('Control+z');
  const restored = await save();
  assert.deepEqual(restored.cards.find(item => item.id === first.id).cardTagIds, [cardTag.id]);
  assert.deepEqual(restored.sources.find(item => item.id === correspondence.id).tagIds, [tag.id]);
  assert.equal(restored.sources.find(item => item.id === register.id).tagIds?.length || 0, 0);
  assert.deepEqual(errors, []);
  console.log('PASS Case tags and card-only tags keep distinct scopes across appearances, Sources, filters, management, and Undo');
} finally {
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
