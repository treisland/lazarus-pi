import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {_electron as electron} from 'playwright';
import {addEvidence, blankProject, card, validateProject} from '../src/core.mjs';
import {newConnection} from '../src/connectors.mjs';
import {enterInvestigation} from './startup-helper.mjs';

const require = createRequire(import.meta.url);
const {Store} = require('../electron/storage.cjs');
const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'ranked-board-'));
const dir = path.join(temp, 'project');
await fs.mkdir(dir);
const project = blankProject('U.S. government');
const board = project.boards[0];
board.title = project.title;
function section(id, title, x) {
 project.sections.push({id, title, boardId: board.id, x, y: 100, width: 400, height: 350, collapsed: true});
}
function person(title, group, x, y) {
 const item = card('person', x, y);
 item.title = title;
 item.sectionId = group;
 addEvidence(project, item, board.id);
 return item.id;
}
section('legislative', 'Legislative', 40);
section('executive', 'Executive', 500);
section('judicial', 'Judicial', 960);
section('house', 'House', 40);
section('senate', 'Senate', 480);
const chair = person('Committee Chair', 'senate', 100, 90);
const lead = person('Majority Leader', 'senate', 450, 90);
const senator = person('Senator Example', 'senate', 130, 420);
const aide = person('Agency Contact', 'executive', 440, 410);
project.connections.push(newConnection(board.id, senator, lead, {label: 'Reports to', hierarchy: true}));
project.connections.push(newConnection(board.id, senator, aide, {label: 'Consulted'}));
board.rankedNavigation = {
 tiers: [],
 groups: {
  house: {parent: 'legislative', tiers: []},
  senate: {parent: 'legislative', tiers: [
   {id: 'leaders', title: 'Leadership'}, {id: 'members', title: 'Members'}
  ]}
 },
 ranks: {[chair]: 'leaders', [lead]: 'leaders', [senator]: 'members'}
};
validateProject(project);
const store = new Store();
await store.attach(dir, project.id);
await store.save(project);
await store.release();

const env = {...process.env, TH_TEST_DIR: dir, TH_TEST_USERDATA: path.join(temp, 'profile')};
delete env.ELECTRON_RUN_AS_NODE;
const app = await electron.launch({executablePath: process.env.TH_PACKAGED_EXE || require('electron'), args: process.env.TH_PACKAGED_EXE ? [] : ['.'], env});
const page = await app.firstWindow();
const errors = [];
page.on('pageerror', error => errors.push(error.message));
const rail = page.locator('#ranked-navigation');
const status = rail.getByRole('status');
async function contains(locator, expected) {
 await locator.filter({hasText: expected}).waitFor();
}
async function press(key) {
 await page.keyboard.press(key);
}
async function submit() {
 await page.locator('#dialog-submit').click();
 await page.locator('#input-dialog').waitFor({state: 'hidden'});
}

try {
 await enterInvestigation(page);
 await page.locator('#file-menu-button').click();
 await page.locator('[data-file=open]').click();
 await page.waitForFunction(() => document.querySelector('#project-title').textContent === 'U.S. government');
 await page.evaluate(() => {
  const play = HTMLMediaElement.prototype.play;
  window.navigationPlayback = [];
  HTMLMediaElement.prototype.play = function () {
   const ready = play.call(this);
   if (this.src.includes('/assets/audio/navigation-')) {
    ready.then(() => window.navigationPlayback.push(this.src.split('/').at(-1)),
     error => window.navigationPlayback.push(error.message));
   }
   return ready;
  };
 });
 await page.locator('#ranked-browse').click();
 await contains(status, 'Legislative');
 await page.waitForFunction(() => window.navigationPlayback.includes('navigation-tick.wav'));
 await rail.getByRole('button', {name: 'Navigation sounds on'}).click();
 await rail.focus();
 await press('End');
 await contains(status, 'Judicial');
 await press('Home');
 await press('Enter');
 await contains(status, 'House');
 await press('ArrowRight');
 await press('Enter');
 await contains(rail.locator('strong').first(), 'U.S. government › Legislative › Senate');
 await contains(status, 'Card 1 of 2');
 await page.locator('[data-card="' + chair + '"].selected').waitFor();
 await press('ArrowRight');
 await contains(status, 'Card 2 of 2');
 await press('2');
 await contains(status, 'Rank 2 of 2');
 await press('ArrowUp');
 await contains(status, 'Reports to');
 await page.locator('[data-card="' + lead + '"].selected').waitFor();
 await press('ArrowDown');
 await press('Enter');
 await rail.getByRole('button', {name: 'Consulted → Agency Contact'}).click();
 await contains(status, 'Unranked · Agency Contact');
 await press('Backspace');
 await contains(status, 'Rank 2 of 2');
 await press('1');
 await page.locator('[data-card="' + lead + '"].selected').waitFor();
 async function filter(value) {
  await page.locator('#search').evaluate((input, query) => {
   input.value = query;
   input.dispatchEvent(new Event('input', {bubbles: true}));
  }, value);
 }
 await filter('Majority Leader');
 await rail.focus();
 assert.equal(await rail.getByRole('button', {name: '2 · Members (0)'}).isDisabled(), true);
 await press('ArrowDown');
 await contains(status, 'Card 1 of 1');
 await filter('');
 await rail.focus();
 await press('g');
 await contains(status, 'Senate');
 await press('g');
 await contains(status, 'Legislative');
 const audio = await page.evaluate(() => window.navigationPlayback);
 assert.deepEqual(audio, ['navigation-tick.wav']);
 await press('Escape');
 await rail.waitFor({state: 'hidden'});
 await page.evaluate(() => window.flushProject());
 const saved = JSON.parse(await fs.readFile(path.join(dir, 'project.json')));
 assert.deepEqual(saved.boards[0].rankedNavigation, board.rankedNavigation);
 assert.deepEqual(saved.sections, project.sections);

 await page.locator('#ranked-browse').click();
 await press('Enter');
 await press('ArrowRight');
 await press('Enter');
 await rail.getByRole('button', {name: 'Add rank', exact: true}).click();
 await page.getByRole('textbox', {name: 'Rank name'}).fill('Staff');
 await submit();
 await rail.getByRole('button', {name: '3 · Staff (0)'}).waitFor();
 await rail.getByRole('button', {name: 'Set card rank'}).click();
 const rank = page.getByRole('combobox', {name: 'Rank', exact: true});
 await rank.selectOption({label: 'Staff'});
 await submit();
 await rail.getByRole('button', {name: '3 · Staff (1)'}).waitFor();
 await rail.getByRole('button', {name: 'Edit ranks'}).click();
 await page.getByRole('textbox', {name: 'Name for Staff (clear to remove)'}).fill('Former staff');
 await page.getByRole('spinbutton', {name: 'Position for Staff'}).fill('1');
 await page.getByRole('spinbutton', {name: 'Position for Leadership'}).fill('2');
 await page.getByRole('spinbutton', {name: 'Position for Members'}).fill('3');
 await submit();
 await rail.getByRole('button', {name: '1 · Former staff (1)'}).waitFor();
 await press('g');
 await press('g');
 await press('End');
 await rail.getByRole('button', {name: 'Set group parent'}).click();
 await page.getByRole('combobox', {name: 'Parent group'}).selectOption('executive');
 await submit();
 await rail.getByRole('button', {name: 'Open group Executive'}).click();
 await rail.getByRole('button', {name: 'Open group Judicial'}).waitFor();
 await page.evaluate(() => window.flushProject());
 const edited = JSON.parse(await fs.readFile(path.join(dir, 'project.json')));
 assert.equal(edited.boards[0].rankedNavigation.groups.judicial.parent, 'executive');
 assert.deepEqual(errors, []);
 console.log('PASS nested group drill-down, rank ties and jumps, cross-group connections, return focus, audio, and persisted rank editing');
} finally {
 await app.close();
}
