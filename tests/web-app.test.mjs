import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {after, before, test} from 'node:test';
import {chromium, firefox, webkit} from 'playwright';
import {readWebBundle} from '../src/web-bundle.mjs';
import {boardControl} from './startup-helper.mjs';
import {clickSourceAction, inspectorTab, revealInspector} from './inspector-helper.mjs';

const browserTypes = {chromium, firefox, webkit};
const selected = (process.env.LAZARUS_WEB_BROWSERS || 'chromium').split(',').map(name => name.trim());
const marker = 'PRIVATE_BROWSER_CASE_CANARY';
const caseName = 'Browser investigation';
const noteText = `${marker} <img src="https://private.invalid/unintended-image">`;
const sourceText = `${marker} original local source bytes`;
const relationship = 'corroborates';
let preview;
let baseURL = process.env.LAZARUS_WEB_TEST_URL;

before(async () => {
  if (baseURL) return;
  const portFinder = createServer().listen(0, '127.0.0.1');
  await once(portFinder, 'listening');
  const {port} = portFinder.address();
  await new Promise((resolve, reject) => portFinder.close(error => error ? reject(error) : resolve()));
  baseURL = `http://127.0.0.1:${port}/`;
  preview = spawn(process.execPath, ['scripts/serve-web.mjs', String(port)], {stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true});
  await new Promise((resolve, reject) => {
    let stderr = '';
    preview.stderr.on('data', chunk => { stderr += chunk; });
    preview.on('error', reject);
    preview.on('exit', code => reject(Error('Web preview exited with code ' + code + '\n' + stderr)));
    preview.stdout.on('data', chunk => { if (chunk.toString().includes('web preview at')) resolve(); });
  });
});

after(async () => {
  if (preview && preview.exitCode === null && preview.signalCode === null) {
    const exited = once(preview, 'exit');
    preview.kill();
    await exited;
  }
});

function observe(context) {
  const errors = [];
  const requests = [];
  context.on('page', page => page.on('pageerror', error => errors.push(error.message)));
  context.on('request', request => requests.push({url: request.url(), method: request.method(), data: request.postData()}));
  const origin = new URL(baseURL).origin;
  return {
    blockExternal: () => context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort()),
    verify() {
      assert.deepEqual(errors, [], 'The served application raised an uncaught browser error.');
      for (const request of requests) {
        const url = new URL(request.url);
        if (url.protocol === 'blob:') continue;
        assert.equal(url.origin, origin, 'Unexpected external request: ' + request.url);
        assert.equal(request.method, 'GET');
        assert.equal(request.data, null);
        assert(!request.url.includes(marker), 'A case value appeared in a request URL.');
        assert(!request.url.includes('?'), 'Core workflows must request only static resources.');
      }
    }
  };
}

async function openDesk(page) {
  await page.goto(baseURL);
  await page.locator('html[data-startup-state=ready][data-platform=web]').waitFor();
  await page.locator('body.case-desk-open').waitFor();
}

async function waitForEditor(page, title) {
  await page.locator('body:not(.case-desk-open)').waitFor();
  await page.waitForFunction(value => document.querySelector('#project-title').textContent === value, title);
}

async function projectAction(page, action) {
  await page.locator('#file-menu-button').click();
  await page.locator('[data-file=' + action + ']').click();
}

async function submit(page) {
  await page.locator('#dialog-submit').click();
  const dialog = page.locator('#input-dialog');
  try {
    await dialog.waitFor({state: 'hidden'});
  } catch (error) {
    const detail = await dialog.evaluate(node => ({
      title: node.getAttribute('open') !== null ? node.querySelector('h2')?.textContent : '',
      invalid: [...node.querySelectorAll('input:invalid,select:invalid,textarea:invalid')].map(field => field.name),
      error: node.querySelector('[role=alert]:not([hidden])')?.textContent,
    }));
    throw new Error('Dialog stayed open: ' + JSON.stringify(detail), {cause: error});
  }
}

async function newCase(page) {
  await page.locator('[data-case-action=new]').first().click();
  await page.locator('#input-dialog [name=title]').fill(caseName);
  await submit(page);
  await waitForEditor(page, caseName);
}

async function reopen(page, title) {
  await page.getByRole('button', {name: 'Resume ' + title, exact: true}).click();
  await waitForEditor(page, title);
}

const cardTitle = (page, title) => page.locator('#cards-layer .evidence-card').getByRole('heading', {name: title, exact: true});

async function addCard(page, type, title) {
  await page.locator('#board-add:visible, #rail-add-evidence:visible, #add-evidence:visible').last().click();
  await page.getByRole('menuitem', {name: type, exact: true}).click();
  const field = await boardControl(page, '#inspector [data-field=title]', 'dossier');
  await field.fill(title);
  await field.blur();
  await cardTitle(page, title).waitFor();
}

async function rename(page, title) {
  await page.locator('#project-title').click();
  await page.locator('#input-dialog [name=title]').fill(title);
  await submit(page);
  await waitForEditor(page, title);
}

async function waitForSave(page) {
  await page.waitForFunction(() => /^Saved (locally|in this browser)$/.test(document.querySelector('#save-status').textContent));
}

async function downloadBundle(page) {
  await projectAction(page, 'export');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-file-choice=research]').click(),
  ]);
  assert.match(download.suggestedFilename(), /\.lpbundle$/);
  return readFile(await download.path());
}

async function uploadBundle(page, contents) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.locator('[data-case-action=import]').first().click(),
  ]);
  await chooser.setFiles({name: 'browser-backup.lpbundle', mimeType: 'application/octet-stream', buffer: contents});
}

for (const name of selected) {
  test(`${name}: served no-install journey, local recovery, and private bundle transfer`, {timeout: 120000}, async () => {
    assert(browserTypes[name], 'Unknown Playwright browser: ' + name);
    const browser = await browserTypes[name].launch();
    try {
      const context = await browser.newContext({acceptDownloads: true, viewport: {width: 1440, height: 900}});
      const monitor = observe(context);
      await monitor.blockExternal();
      const page = await context.newPage();
      page.setDefaultTimeout(10000);
      await openDesk(page);
      assert.equal(await page.evaluate(() => typeof window.require), 'undefined');
      await page.getByRole('button', {name: 'Explore sample case'}).click();
      await page.locator('body:not(.case-desk-open)').waitFor();
      assert.match(await page.locator('#project-title').textContent(), /^The Harbor Archive/);
      assert(await page.locator('.evidence-card').count() >= 5);
      await (await boardControl(page, '[data-panel=sources]', 'navigation')).click();
      await page.getByRole('button', {name: 'Synthetic calibration tone · not testimony', exact: true}).dblclick();
      if (await page.evaluate(() => typeof AudioContext !== 'undefined')) {
        await page.locator('.audio-waveform[data-waveform-decoded=true]').waitFor();
      } else {
        await page.getByText(/Waveform decoding is unavailable in this browser/).waitFor();
      }
      await rename(page, 'My Harbor sample');
      await waitForSave(page);
      await projectAction(page, 'case-desk');
      await page.locator('body.case-desk-open').waitFor();
      await newCase(page);
      const present = page.getByRole('button', {name: 'Present', exact: true});
      assert(await present.isHidden());
      await page.locator('[data-mode=story]').click();
      assert(await present.isVisible());
      assert(await present.isDisabled());
      await page.getByText('Add a step or save a board view to start your Story.').waitFor();
      await page.locator('[data-mode=research]').click();

      await addCard(page, 'Note', 'Observation');
      await addCard(page, 'Question', 'Open question about the observation');
      await inspectorTab(page, 'Connections');
      await page.locator('#inspector [data-action=connect-card]').click();
      await page.locator('#input-dialog [name=label]').fill(relationship);
      await submit(page);
      await page.locator('[data-connection]').first().waitFor();

      await addCard(page, 'Person', 'First witness');
      await addCard(page, 'Person', 'Second witness');
      await inspectorTab(page, 'Connections');
      await page.locator('#inspector [data-action=connect-card]').click();
      await page.locator('#input-dialog [name=to]').selectOption({label: 'First witness'});
      await page.locator('#input-dialog [name=label]').fill('Interviewed');
      await page.locator('#dialog-submit').click();
      await page.locator('#input-dialog [name=scope]').waitFor();
      await page.locator('#input-dialog [name=type]').fill('Interviewed');
      await page.locator('#input-dialog [name=scope]').selectOption('claim');
      await page.locator('#input-dialog [name=certainty]').selectOption('confirmed');
      await submit(page);

      await (await boardControl(page, '[data-panel=sources]', 'navigation')).click();
      const [sourceChooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        clickSourceAction(page, '#import-source'),
      ]);
      await sourceChooser.setFiles({name: 'original.txt', mimeType: 'text/plain', buffer: Buffer.from(sourceText)});
      await page.getByText(sourceText, {exact: true}).first().waitFor();
      await (await boardControl(page, '[data-panel=sources]', 'navigation')).click();
      await clickSourceAction(page, '#add-source');
      await page.locator('#input-dialog [name=title]').fill('Saved web reference');
      await page.locator('#input-dialog [name=url]').fill(`https://private.invalid/${marker}`);
      await submit(page);
      const sources = page.locator('#sources-panel');
      const savedReference = sources.getByRole('button', {name: 'Saved web reference', exact: true});
      await sources.getByRole('checkbox', {name: 'Select Saved web reference', exact: true}).check();
      const sourceActions = sources.locator('.evidence-bulk');
      await sourceActions.getByRole('button', {name: 'Archive', exact: true}).click();
      await savedReference.waitFor({state: 'hidden'});
      await sources.getByRole('button', {name: 'Archived', exact: true}).click();
      await sources.getByRole('checkbox', {name: 'Select Saved web reference', exact: true}).check();
      await sourceActions.getByRole('button', {name: 'Delete permanently…', exact: true}).click();
      await page.locator('#input-dialog').getByRole('button', {name: 'Cancel', exact: true}).click();
      await sourceActions.getByRole('button', {name: 'Restore', exact: true}).click();
      await sources.getByRole('button', {name: 'Sources', exact: true}).click();
      await savedReference.click();
      await savedReference.press('m');
      await page.getByRole('dialog', {name: 'Mark source', exact: true}).waitFor();
      await page.locator('#input-dialog [name=status]').selectOption('Documented');
      await submit(page);
      await savedReference.getByRole('button', {name: /Used by/}).waitFor();
      await (await boardControl(page, '[data-panel=board]', 'navigation')).click();
      const observation = page.getByRole('button', {name: 'Observation, note', exact: true});
      await page.locator('#board-options summary').click();
      await page.getByRole('button', {name: 'Card colors…', exact: true}).click();
      const colors = page.getByRole('dialog', {name: 'Board card colors'});
      await colors.getByLabel('Card color theme').selectOption('index-tabs');
      assert.equal(await observation.getAttribute('data-type-accent'), null);
      await colors.getByRole('button', {name: 'Apply theme', exact: true}).click();
      await observation.and(page.locator('[data-type-accent]')).waitFor();
      assert.equal(await observation.evaluate(node => getComputedStyle(node, '::before').pointerEvents), 'none');
      await page.locator('#viewport').press('Control+z');
      assert.equal(await observation.getAttribute('data-type-accent'), null);
      await page.locator('#viewport').press('Control+Shift+z');
      await observation.and(page.locator('[data-type-accent]')).waitFor();
      await observation.press('Enter');
      await inspectorTab(page, 'Appearance');
      await page.getByRole('button', {name: 'Use original appearance', exact: true}).click();
      assert.equal(await observation.getAttribute('data-type-accent'), null);
      await page.locator('#board-options summary').click();
      await page.getByRole('button', {name: 'Card colors…', exact: true}).click();
      await colors.getByText('Apply to all will replace 1 custom or original-appearance setting.').waitFor();
      await colors.getByRole('button', {name: 'Apply theme to all cards', exact: true}).click();
      await observation.and(page.locator('[data-type-accent]')).waitFor();
      await page.locator('#viewport').press('Control+z');
      assert.equal(await observation.getAttribute('data-type-accent'), null);
      await page.locator('#viewport').press('Control+Shift+z');
      await observation.and(page.locator('[data-type-accent]')).waitFor();
      const toggle = page.getByRole('switch', {name: 'Color by card type', exact: true});
      await page.locator('#board-options summary').click();
      assert.equal(await toggle.getAttribute('aria-checked'), 'true');
      await toggle.click();
      assert.equal(await page.locator('#board-toggle-card-colors').getAttribute('aria-checked'), 'false');
      assert.equal(await observation.getAttribute('data-type-accent'), null);
      if (!await toggle.isVisible()) await page.locator('#board-options summary').click();
      await toggle.click();
      await observation.and(page.locator('[data-type-accent]')).waitFor();
      if (await toggle.isVisible()) await page.locator('#board-options summary').click();
      await observation.press('Enter');
      await inspectorTab(page, 'Appearance');
      await page.getByRole('button', {name: 'Use original appearance', exact: true}).click();
      await page.getByRole('button', {name: 'Use board theme', exact: true}).click();
      await observation.and(page.locator('[data-type-accent]')).waitFor();
      const x = await observation.evaluate(node => parseFloat(node.style.left));
      await page.locator('#viewport').press('ArrowRight');
      assert.equal(await observation.evaluate(node => parseFloat(node.style.left)), x + 5);
      await inspectorTab(page, 'Details');
      await (await revealInspector(page, '#inspector [data-action=cite]')).click();
      await page.locator('#input-dialog [name=sourceId]').selectOption({label: 'original.txt'});
      await page.locator('#input-dialog [name=locator]').fill('Paragraph 1');
      await submit(page);
      await page.getByText(/original\.txt.*Paragraph 1/).first().waitFor();

      const canvas = page.locator('#viewport');
      await canvas.press('Shift+k');
      const find = page.getByRole('dialog', {name: 'Find in investigation'});
      await find.getByRole('searchbox').press('n');
      await find.getByRole('searchbox').press('Shift+Slash');
      assert.equal(await find.getByRole('searchbox').inputValue(), 'n?');
      await page.keyboard.press('Escape');
      await find.waitFor({state: 'hidden'});
      await canvas.press('Shift+p');
      const palette = page.getByRole('dialog', {name: 'Command palette'});
      await palette.getByRole('searchbox').waitFor();
      await page.keyboard.press('Escape');
      await palette.waitFor({state: 'hidden'});
      assert(await canvas.evaluate(node => document.activeElement === node));
      assert(await canvas.evaluate(node => [['n', true], ['k', false], ['s', false], ['0', false], ['f', true], ['p', true], ['w', true]].every(([key, shiftKey]) =>
        node.dispatchEvent(new KeyboardEvent('keydown', {key, ctrlKey: true, shiftKey, bubbles: true, cancelable: true})))));
      for(const key of ['Slash','Shift+Period']){
        await canvas.press(key);
        assert.equal(await page.locator('dialog[open]').count(),0);
      }
      await canvas.press('n');
      await page.locator('#note-dock').waitFor();
      await page.locator('#note-title').fill('Browser note');
      await page.locator('#notebook').fill(noteText);
      await page.getByRole('button', {name: 'Preview', exact: true}).click();
      await page.getByText(noteText, {exact: true}).waitFor();
      assert.equal(await page.locator('#note-dock img').count(), 0);
      await page.getByRole('button', {name: 'Write', exact: true}).click();
      await page.getByRole('button', {name: 'Save note', exact: true}).click();
      await page.getByRole('button', {name: 'Close note', exact: true}).click();
      await waitForSave(page);
      await (await boardControl(page, '[data-panel=notebook]', 'navigation')).click();
      const notebook = page.locator('#notebook-panel');
      const noteActions = notebook.locator('.note-editor-footer');
      const note = notebook.locator('#notebook');
      assert.equal(await note.inputValue(), noteText);
      assert(!(await note.isEditable()));
      await notebook.getByRole('button', {name: 'Edit note', exact: true}).press('Shift+Slash');
      const shortcuts = page.getByRole('dialog', {name: 'Keyboard shortcuts'});
      await shortcuts.waitFor();
      await page.keyboard.press('Escape');
      await shortcuts.waitFor({state: 'hidden'});
      const initialViewport = page.viewportSize();
      await page.setViewportSize({width: 430, height: 850});
      const readBounds = await noteActions.boundingBox();
      assert(readBounds.x+readBounds.width<=430&&readBounds.y+readBounds.height<=850);
      await notebook.getByRole('button', {name: 'Edit note', exact: true}).click();
      await note.fill('Browser edit that will be canceled\n'.repeat(75));
      await notebook.getByRole('button', {name: 'Preview', exact: true}).click();
      const noteBody = notebook.locator('.note-editor-body');
      const beforeScroll = await noteActions.boundingBox();
      assert(await noteBody.evaluate(body=>{body.scrollTop=body.scrollHeight;return body.scrollTop>0;}));
      assert.equal((await noteActions.boundingBox()).y,beforeScroll.y);
      await noteActions.getByRole('button', {name: 'Cancel', exact: true}).click();
      assert.equal(await note.inputValue(),noteText);
      assert(!(await note.isEditable()));
      await page.setViewportSize(initialViewport);
      await (await boardControl(page, '[data-panel=board]', 'navigation')).click();

      const stalePage = await context.newPage();
      stalePage.setDefaultTimeout(10000);
      await openDesk(stalePage);
      await reopen(stalePage, caseName);
      await rename(page, 'Latest browser save');
      await waitForSave(page);
      await rename(stalePage, 'Unsaved other tab');
      await stalePage.getByText(/This case changed in another tab/).waitFor();
      assert.match(await stalePage.locator('#save-status').textContent(), /unsaved|failed|could not/i);
      const backup = await downloadBundle(stalePage);
      const staleBackup = await readWebBundle(new Blob([backup]));
      assert.equal(staleBackup.project.title, 'Unsaved other tab');
      await stalePage.close({runBeforeUnload: false});

      await openDesk(page);
      await reopen(page, 'Latest browser save');
      assert.equal(await cardTitle(page, 'Observation').count(), 1);

      await page.evaluate(() => {
        IDBObjectStore.prototype.put = function () { throw new DOMException('Injected quota failure', 'QuotaExceededError'); };
      });
      await rename(page, 'Quota failure must stay unsaved');
      await page.getByText(/Browser storage is full/).waitFor();
      assert.match(await page.locator('#save-status').textContent(), /unsaved|failed|could not/i);
      const afterFailure = await context.newPage();
      await openDesk(afterFailure);
      await reopen(afterFailure, 'Latest browser save');
      await cardTitle(afterFailure, 'Observation').waitFor();
      await context.close();
      monitor.verify();

      const reloaded = await browser.newContext({acceptDownloads: true, viewport: {width: 1440, height: 900}});
      const importedMonitor = observe(reloaded);
      await importedMonitor.blockExternal();
      const restored = await reloaded.newPage();
      restored.setDefaultTimeout(10000);
      await openDesk(restored);
      assert.equal(await restored.locator('[data-case-recent]').count(), 0);
      await uploadBundle(restored, Buffer.from('{}'));
      await restored.getByText(/Choose a Lazarus PI version 1 project bundle/).waitFor();
      assert.equal(await restored.locator('[data-case-recent]').count(), 0);
      await uploadBundle(restored, backup);
      await waitForEditor(restored, 'Unsaved other tab');
      await cardTitle(restored, 'Observation').waitFor();
      const transferred = await readWebBundle(new Blob([await downloadBundle(restored)]));
      assert.deepEqual(transferred.project, staleBackup.project);
      assert.deepEqual(transferred.assets, staleBackup.assets);
      assert.equal(transferred.project.connections[0].label, relationship);
      assert.equal(transferred.project.relationshipClaims[0]?.type, 'Interviewed');
      assert.equal(transferred.project.relationshipClaims[0]?.certainty, 'confirmed');
      assert.equal(transferred.project.notes.find(note => note.title === 'Browser note')?.text, noteText);
      assert.equal(transferred.project.evidence.find(item => item.title === 'Saved web reference')?.markedEvidence, true);
      assert.equal(transferred.project.evidence.find(item => item.title === 'Observation')?.citations[0]?.locator, 'Paragraph 1');
      assert.equal(new TextDecoder().decode(transferred.assets[0]?.bytes), sourceText);
      importedMonitor.verify();
    } finally {
      await browser.close();
    }
  });
}
