import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { addEvidenceRecord, blankProject, card, validateProject } from '../src/core.mjs';

const require = createRequire(import.meta.url);
const root = await mkdtemp(join(tmpdir(), 'watson-extraction-test-'));
const directory = join(root, 'case');
const file = join(directory, 'project.json');
const env = { ...process.env, TH_TEST_USERDATA: join(root, 'profile'), TH_TEST_DIR: directory };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TH_TEST_GUIDED_FILES;

const project = blankProject('Watson extraction fixture');
const source = {
  id: crypto.randomUUID(), kind: 'url', url: 'https://example.com/gate-notice',
  title: 'Private Harbor field notes', gumshoeJobPrivate: true, author: '', date: '', description: '',
};
const selectedCapture = {
  url: source.url, title: source.title, version: 'a'.repeat(64), capturedAt: '2025-11-21T12:00:00.000Z',
  text: [
    'Maya Chen said, “The north gate was closed before noon.”',
    'Maya Chen works at Old Harbor Station.',
    'The hearing at Old Harbor Station took place on 2025-11-20.',
    'A later closure notice was posted on 2025-11-21.',
  ].join('\n'),
};
source.webCaptures = [
  selectedCapture,
  { ...selectedCapture, version: 'b'.repeat(64), capturedAt: '2025-11-22T12:00:00.000Z', text: 'LATEST_VERSION_CANARY should stay out of this request.' },
];
const metadataOnly = {
  id: crypto.randomUUID(), kind: 'reference', url: '', author: '', date: '',
  title: 'Unrelated case note', description: 'UNRELATED_SOURCE_CANARY should stay in the case.',
};
project.sources.push(source, metadataOnly);
const person = card('person');
person.title = 'Maya Chen';
person.text = 'Existing private evidence record.';
person.private = true;
person.attributes.entityKind = 'person';
const existing = addEvidenceRecord(project, person);
person.private = false;
person.text = 'Public evidence record with the same name.';
const publicMatch = addEvidenceRecord(project, person);

const proposals = [
  { kind: 'quote', title: 'The north gate was closed before noon', passage: 'The north gate was closed before noon.', date: null },
  { kind: 'person', title: 'Maya Chen', passage: 'Maya Chen works at Old Harbor Station.', date: null },
  { kind: 'location', title: 'Old Harbor Station', passage: 'Maya Chen works at Old Harbor Station.', date: null },
  { kind: 'event', title: 'The hearing at Old Harbor Station', passage: 'The hearing at Old Harbor Station took place on 2025-11-20.', date: '2025-11-20' },
  { kind: 'event', title: 'later closure notice', passage: 'A later closure notice was posted on 2025-11-21.', date: '2025-11-21' },
].map(proposal => {
  const start = selectedCapture.text.indexOf(proposal.passage);
  return { ...proposal, start, end: start + proposal.passage.length };
});
const [quote, personProposal, location, event, rejectedEvent] = proposals;
let app;
try {
  await mkdir(directory);
  await writeFile(file, JSON.stringify(validateProject(project)));
  app = await electron.launch({
    executablePath: process.env.TH_PACKAGED_EXE || require('electron'),
    args: process.env.TH_PACKAGED_EXE ? [] : ['.'],
    env,
  });
  await app.evaluate(({ ipcMain }, items) => {
    globalThis.extractionRequests = [];
    globalThis.extractionRequestIds = [];
    globalThis.canceledExtractionIds = [];
    globalThis.extractionCancelCalls = 0;
    globalThis.assistantCancelCalls = 0;
    let finishPending, signalCanceled;
    globalThis.extractionWasCanceled = new Promise(resolve => { signalCanceled = resolve; });
    ipcMain.removeHandler('gumshoe:extract-source-cancel');
    ipcMain.handle('gumshoe:extract-source-cancel', (_, requestId) => {
      globalThis.extractionCancelCalls += 1;
      globalThis.canceledExtractionIds.push(requestId);
      finishPending?.();
      finishPending = null;
      signalCanceled();
    });
    ipcMain.removeHandler('gumshoe:cancel');
    ipcMain.handle('gumshoe:cancel', () => { globalThis.assistantCancelCalls += 1; });
    ipcMain.removeHandler('gumshoe:connections');
    ipcMain.handle('gumshoe:connections', () => ({ ollama: { provider: 'ollama', model: 'fixture', port: 11434 } }));
    ipcMain.removeHandler('evidence:link-preview');
    ipcMain.handle('evidence:link-preview', () => ({}));
    ipcMain.removeHandler('gumshoe:extract-source');
    ipcMain.handle('gumshoe:extract-source', (_, input, requestId) => {
      globalThis.extractionRequests.push(input);
      globalThis.extractionRequestIds.push(requestId);
      if (globalThis.holdExtraction) return new Promise(resolve => {
        finishPending = () => resolve({ items, discarded: 0 });
      });
      return { items, discarded: 1 };
    });
  }, proposals);
  const page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.waitForSelector('html[data-startup-state=ready]');
  await page.locator('[data-case-action=open]').click();
  await page.waitForFunction(() => document.querySelector('#project-title').textContent === 'Watson extraction fixture'
    && !document.body.classList.contains('case-desk-open'));
  await page.locator('[data-panel=sources]').click();
  await page.locator('[data-inspect-source="' + source.id + '"]').dblclick();
  const preview = page.locator('#preview-panel');
  const versions = preview.getByLabel('Captured version', { exact: true });
  await versions.selectOption(selectedCapture.version);
  const enter = preview.getByRole('button', { name: 'Extract evidence with Watson', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Extract evidence with Watson', exact: true });
  const submit = dialog.getByRole('button', { name: 'Extract evidence', exact: true });
  const add = dialog.getByRole('button', { name: 'Add to Evidence', exact: true });
  const place = dialog.getByRole('checkbox', { name: 'Place on current board', exact: true });
  const choose = title => dialog.getByRole('checkbox', { name: 'Select ' + title, exact: true });
  const save = async () => {
    assert.equal(await page.evaluate(() => window.flushProject()), true);
    return validateProject(JSON.parse(await readFile(file, 'utf8')));
  };

  await enter.click();
  await dialog.getByText('Private case material', { exact: true }).waitFor();
  await dialog.getByRole('combobox', { name: 'Model' }).getByRole('option', { name: /fixture/ }).waitFor({ state: 'attached' });
  await dialog.getByText('View text Watson will receive', { exact: true }).click();
  await dialog.getByText(selectedCapture.text, { exact: true }).waitFor();
  assert.equal(await dialog.getByText(/LATEST_VERSION_CANARY|UNRELATED_SOURCE_CANARY/).count(), 0);
  assert.deepEqual(await app.evaluate(() => globalThis.extractionRequests), []);
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  assert.deepEqual(await app.evaluate(() => globalThis.extractionRequests), []);
  assert.equal(await enter.evaluate(button => button === document.activeElement), true);

  await enter.click();
  await submit.click();
  for (const category of ['Quotes', 'People', 'Locations', 'Events']) {
    await dialog.getByRole('heading', { name: category, exact: true }).waitFor();
  }
  await dialog.getByRole('status').filter({ hasText: '1 unsupported proposal was omitted.' }).waitFor();
  assert.deepEqual(await app.evaluate(() => globalThis.extractionRequests), [{ provider: 'ollama', model: 'fixture', text: selectedCapture.text }]);
  assert.equal(await add.isDisabled(), true);
  assert.equal(await place.isChecked(), false);
  for (const proposal of proposals) assert.equal(await choose(proposal.title).isChecked(), false);
  await dialog.getByRole('button', { name: quote.title, exact: true }).click();
  await dialog.getByText(quote.passage, { exact: true }).first().waitFor();
  await dialog.getByRole('button', { name: personProposal.title, exact: true }).click();
  const link = dialog.getByRole('combobox', { name: /Link to existing evidence/ });
  assert.equal(await link.locator('option:checked').textContent(), 'Create new evidence');
  assert.equal(await link.locator('option[value="' + publicMatch.id + '"]').count(), 0);
  await link.selectOption(existing.id);
  for (const proposal of [quote, personProposal, location, event]) await choose(proposal.title).check();
  await choose(rejectedEvent.title).check();
  await choose(rejectedEvent.title).uncheck();
  assert.equal(await choose(rejectedEvent.title).isChecked(), false);
  const before = await save();
  assert.deepEqual(before.evidence, project.evidence);
  assert.deepEqual(before.cards, []);
  await add.click();
  await dialog.getByRole('status').filter({ hasText: /3 added.*1 linked/ }).waitFor();
  assert.equal(await choose(rejectedEvent.title).isChecked(), false);
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });

  const accepted = await save();
  assert.equal(accepted.evidence.length, 5);
  assert.equal(accepted.cards.length, 0, 'Library-only is the default');
  assert.deepEqual(accepted.sources, project.sources);
  for (const proposal of [quote, personProposal, location, event]) {
    const evidence = accepted.evidence.find(item => proposal === personProposal ? item.id === existing.id : item.title === proposal.title);
    assert.ok(evidence);
    assert.equal(evidence.private, true);
    assert.ok(evidence.citations.some(citation => citation.sourceId === source.id && citation.captureVersion === selectedCapture.version
      && citation.locator === proposal.passage));
  }
  assert.equal(accepted.evidence.find(item => item.title === quote.title).type, 'quote');
  assert.equal(accepted.evidence.find(item => item.title === location.title).attributes.entityKind, 'location');
  assert.deepEqual(accepted.evidence.find(item => item.id === publicMatch.id), publicMatch);
  assert.equal(accepted.evidence.find(item => item.title === rejectedEvent.title), undefined);
  await page.keyboard.press('Control+z');
  const undone = await save();
  assert.deepEqual(undone.evidence, project.evidence);
  assert.deepEqual(undone.cards, []);

  await enter.click();
  await submit.click();
  await choose(event.title).check();
  await place.check();
  await add.click();
  await dialog.getByRole('status').filter({ hasText: /1 added.*1 placed on board/ }).waitFor();
  await dialog.getByRole('button', { name: 'Close', exact: true }).click();
  await dialog.waitFor({ state: 'hidden' });
  const placed = await save();
  const placedEvent = placed.evidence.find(item => item.title === event.title);
  assert.equal(placedEvent.type, 'event');
  assert.equal(placedEvent.attributes.dateStart, event.date);
  assert.equal(placedEvent.private, true);
  assert.deepEqual(placed.cards.map(item => [item.boardId, item.evidenceId]), [[project.boards[0].id, placedEvent.id]]);
  await page.keyboard.press('Control+z');
  const undonePlacement = await save();
  assert.deepEqual(undonePlacement.cards, []);
  assert.deepEqual(undonePlacement.evidence, project.evidence);

  await app.evaluate(() => { globalThis.holdExtraction = true; });
  await enter.click();
  await submit.click();
  await dialog.getByRole('status').filter({ hasText: 'Extracting evidence…' }).waitFor();
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  await app.evaluate(() => Promise.race([
    globalThis.extractionWasCanceled,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Extraction was not canceled')), 3000)),
  ]));
  assert.deepEqual(await app.evaluate(() => [globalThis.extractionCancelCalls, globalThis.assistantCancelCalls]), [1, 0]);
  const [cancelId, requestIds] = await app.evaluate(() => [globalThis.canceledExtractionIds[0], globalThis.extractionRequestIds]);
  assert.match(cancelId, /^[a-f0-9-]{36}$/);
  assert.equal(cancelId, requestIds.at(-1));
  assert.equal(new Set(requestIds).size, requestIds.length);
  assert.deepEqual((await save()).evidence, project.evidence);
  await page.locator('[data-panel=sources]').click();
  await page.locator('[data-inspect-source="' + metadataOnly.id + '"]').dblclick();
  await preview.getByRole('heading', { name: metadataOnly.title, exact: true }).waitFor();
  assert.equal(await enter.isDisabled(), true);
  assert.deepEqual(errors, []);
  console.log('PASS Watson extraction sends one consented capture, stages four proposal categories, applies private cited evidence, and undoes one batch');
} finally {
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
