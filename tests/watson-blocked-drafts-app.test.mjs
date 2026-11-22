import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { addEvidence, blankProject, card, validateProject } from '../src/core.mjs';
import { eventAttributes } from '../src/timeline-events.mjs';
import { boardControl } from './startup-helper.mjs';

const require = createRequire(import.meta.url);
const root = await mkdtemp(join(tmpdir(), 'watson-blocked-drafts-test-'));
const firstPath = join(root, 'first');
const secondPath = join(root, 'second');
const env = { ...process.env, TH_TEST_USERDATA: join(root, 'profile'), TH_TEST_DIR: firstPath };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TH_TEST_GUIDED_FILES;

const project = blankProject('Blocked draft fixture');
const isolated = blankProject('Other investigation for drafts');
const board = project.boards[0];
const secondBoard = { id: crypto.randomUUID(), title: 'Second board in the same case', folderId: null };
project.boards.push(secondBoard);
// A copied case can contain the same board ID and still be a different case.
isolated.boards[0].id = board.id;
const previousDate = '2026-09-01';
const replacementDate = '2026-09-11';
const event = card('event', 100, 100);
event.title = 'Dock briefing';
event.text = 'The existing timeline states the original schedule.';
event.attributes = eventAttributes({ dateStart: previousDate });
const placement = addEvidence(project, event, board.id);
const targetId = placement.evidenceId;
const eventPassage = 'A resupply boat reached the harbor around dusk.';
const correctionPassage = 'The dock briefing was moved to ' + replacementDate + '.';
const pageCapture = {
  title: 'Captured harbor bulletin',
  url: 'https://example.com/harbor-bulletin',
  text: 'The bulletin covers harbor operations. It was sent to staff. It lists several updates. The bulletin continues below.\n\n'
    + eventPassage + '\n\n' + correctionPassage,
  capturedAt: '2026-09-12T12:00:00.000Z',
  version: 'a'.repeat(64),
};
const sourceRecord = {
  id: crypto.randomUUID(), kind: 'url', title: pageCapture.title,
  url: pageCapture.url, author: '', date: '', description: '', webCaptures: [pageCapture],
};
project.sources.push(sourceRecord);

const unmatched = { code: 'unmatched-citation', message: 'A citation could not be matched to the source.' };
const unsupportedDate = { code: 'unsupported-date', message: 'The source does not confirm the proposed date.' };
const unavailableTarget = { code: 'unavailable-target', message: 'The proposed timeline target is unavailable.' };
const draft = (ref, title, args = {}) => ({
  ref, title, text: title + ' needs more review.', kind: 'evidence', date: null,
  citations: [], matched: false, supported: false, reason: unmatched.message, reviewIssues: [unmatched],
  ...args,
});
const drafts = [
  draft('D1', 'Resupply arrival draft', {
    kind: 'event', date: '2026-09-09', reason: unsupportedDate.message, reviewIssues: [unsupportedDate, unmatched],
  }),
  draft('D2', 'Missing delivery confirmation'),
  draft('D3', 'Incomplete duplicate entry'),
  draft('D4', 'Correct the dock briefing date', {
    kind: 'event', date: replacementDate, targetEvidenceId: crypto.randomUUID(), previousDate: '',
    reason: unavailableTarget.message, reviewIssues: [unavailableTarget],
  }),
  draft('D5', 'A late review item'),
];
const response = {
  provider: 'ollama', model: 'fixture', summary: 'Five draft items need review.',
  drafts, sources: [{ ...pageCapture, id: 'S1', projectSourceId: sourceRecord.id }],
  failures: [], citations: [], followups: [], connections: [], claims: [], privateContext: false,
};

let app;
try {
  await mkdir(firstPath);
  await mkdir(secondPath);
  await writeFile(join(firstPath, 'project.json'), JSON.stringify(validateProject(project)));
  await writeFile(join(secondPath, 'project.json'), JSON.stringify(validateProject(isolated)));
  app = await electron.launch({
    executablePath: process.env.TH_PACKAGED_EXE || require('electron'),
    args: process.env.TH_PACKAGED_EXE ? [] : ['.'],
    env,
  });
  await app.evaluate(({ ipcMain }, run) => {
    ipcMain.removeHandler('gumshoe:connections');
    ipcMain.handle('gumshoe:connections', () => ({ ollama: { provider: 'ollama', model: 'fixture', port: 11434 } }));
    ipcMain.removeHandler('evidence:link-preview');
    ipcMain.handle('evidence:link-preview', () => ({}));
    ipcMain.removeHandler('gumshoe:run');
    ipcMain.handle('gumshoe:run', () => run);
  }, response);
  const page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.waitForSelector('html[data-startup-state=ready]');
  const openCase = async (directory, title) => {
    await app.evaluate((_, location) => { process.env.TH_TEST_DIR = location; }, directory);
    if (!await page.locator('body').evaluate(node => node.classList.contains('case-desk-open'))) {
      await page.locator('#file-menu-button').click();
      await page.locator('[data-file=case-desk]').click();
      await page.waitForFunction(() => document.body.classList.contains('case-desk-open'));
    }
    await page.locator('[data-case-action=open]').click();
    await page.waitForFunction(value => document.querySelector('#project-title').textContent === value
      && !document.body.classList.contains('case-desk-open'), title);
  };
  const saved = async (directory = firstPath) => {
    assert.equal(await page.evaluate(() => window.flushProject()), true);
    return validateProject(JSON.parse(await readFile(join(directory, 'project.json'), 'utf8')));
  };
  await openCase(firstPath, project.title);
  await (await boardControl(page, '[data-panel=list]', 'navigation')).click();
  const evidenceList = page.locator('#list-panel');
  const unreviewedFilter = evidenceList.locator('[data-evidence-focus=quick-unreviewed]');
  await unreviewedFilter.click();
  await (await boardControl(page, '[data-panel=board]', 'navigation')).click();
  await page.locator('#gumshoe-toggle').click();
  const panel = page.locator('#gumshoe-panel');
  await panel.locator('[data-open-context-picker]').click();
  const picker = panel.locator('[data-context-picker]');
  await picker.getByRole('searchbox', { name: 'Search the case' }).fill(sourceRecord.title);
  await picker.getByRole('checkbox', { name: new RegExp(sourceRecord.title) }).check();
  await picker.getByRole('button', { name: 'Add selected' }).click();
  const generateDrafts = async () => {
    await panel.getByRole('tab', { name: 'Investigation', exact: true }).click();
    await panel.getByLabel('What should Watson focus on? (optional)', { exact: true }).fill('What does the bulletin establish about the harbor?');
    await panel.getByRole('button', { name: 'Draft', exact: true }).click();
    await panel.getByRole('button', { name: 'Review results', exact: true }).click();
  };
  await generateDrafts();
  const review = page.locator('#watson-drafts-panel');
  await review.getByRole('heading', { name: 'Watson Drafts', exact: true }).waitFor();
  const draftCheckbox = title => review.getByRole('checkbox', { name: title, exact: true });
  const focusDraft = title => review.getByRole('button', { name: title, exact: true });
  const editDraft = async title => {
    await focusDraft(title).click();
    const editor = review.locator('.watson-draft-review');
    await editor.getByLabel('Draft title', { exact: true }).waitFor();
    return editor;
  };
  const choosePassage = async (editor, text) => {
    const source = review.locator('.watson-drafts-source');
    await source.getByLabel('Find text in sources', { exact: true }).fill(text);
    await source.getByRole('button', { name: 'Find passage', exact: true }).click();
    const select = source.getByRole('combobox', { name: 'Selected replacement passage', exact: true });
    const option = select.locator('option').filter({ hasText: text });
    await select.selectOption(await option.getAttribute('value'));
    assert.equal(await source.locator('blockquote').innerText(), text);
    const editBox = await editor.boundingBox();
    const sourceBox = await source.boundingBox();
    assert(sourceBox.x >= editBox.x + editBox.width - 2, 'Source passage should appear beside the draft at desktop width');
  };
  const reviewedEvent = 'Resupply reached the harbor';
  const question = 'Which delivery records confirm the visit?';
  const apply = review.getByRole('button', { name: 'Apply selected changes', exact: true });
  const back = review.locator('.watson-drafts-back');
  for (const item of drafts) assert.equal(await draftCheckbox(item.title).isDisabled(), true);
  await focusDraft(drafts[0].title).focus();
  await page.keyboard.press('Enter');
  assert.equal(await focusDraft(drafts[0].title).getAttribute('aria-current'), 'true');
  await review.getByText(unsupportedDate.message, { exact: true }).first().waitFor();
  await review.getByText(unmatched.message, { exact: true }).first().waitFor();
  assert.equal(await apply.isDisabled(), true);
  assert.deepEqual((await saved()).evidence, project.evidence);

  const supersededEdit = await editDraft(drafts[1].title);
  const staleStage = await supersededEdit.getByRole('button', { name: 'Stage as open question', exact: true }).elementHandle();
  const eventEdit = await editDraft(drafts[0].title);
  await eventEdit.getByLabel('Draft title', { exact: true }).fill(reviewedEvent);
  await eventEdit.getByLabel('Draft text', { exact: true }).fill(eventPassage);
  const eventSave = eventEdit.getByRole('button', { name: 'Mark ready to add', exact: true });
  assert.equal(await eventSave.isDisabled(), true);
  await choosePassage(eventEdit, eventPassage);
  await eventEdit.getByLabel('Event date', { exact: true }).clear();
  await eventSave.click();
  await review.getByText(/Ready to add/).first().waitFor();
  await staleStage.evaluate(button => button.click());
  assert.equal(await draftCheckbox(drafts[1].title).isDisabled(), true);
  assert.deepEqual((await saved()).evidence, project.evidence);

  const questionEdit = await editDraft(drafts[1].title);
  await questionEdit.getByLabel('Draft title', { exact: true }).fill(question);
  await questionEdit.getByLabel('Draft text', { exact: true }).fill('Find the missing delivery records before drawing a conclusion.');
  await questionEdit.getByRole('button', { name: 'Stage as open question', exact: true }).click();
  await draftCheckbox(question).waitFor();
  await focusDraft(question).click();
  assert.equal(await focusDraft(question).getAttribute('aria-current'), 'true');
  assert.equal(await review.getByRole('region', { name: 'Draft details', exact: true }).getByRole('heading', { name: question, exact: true }).count(), 1);
  const duplicateEdit = await editDraft(drafts[2].title);
  await duplicateEdit.getByRole('button', { name: 'Dismiss draft', exact: true }).click();
  await draftCheckbox(drafts[2].title).waitFor({ state: 'detached' });
  assert.deepEqual((await saved()).evidence, project.evidence);

  await focusDraft(question).click();
  await draftCheckbox(reviewedEvent).check();
  assert.equal(await focusDraft(question).getAttribute('aria-current'), 'true');
  await draftCheckbox(question).uncheck();
  await back.click();
  await panel.getByRole('tabpanel', { name: 'Investigation' }).waitFor();
  await panel.getByRole('button', { name: 'Review results', exact: true }).click();
  assert.equal(await draftCheckbox(reviewedEvent).isChecked(), true);
  assert.equal(await draftCheckbox(question).isChecked(), false);
  assert.equal(await focusDraft(question).getAttribute('aria-current'), 'true');
  await apply.click();
  await draftCheckbox(reviewedEvent).waitFor({ state: 'detached' });
  await draftCheckbox(question).waitFor();
  assert.equal(await draftCheckbox(drafts[3].title).isDisabled(), true);
  const afterFirst = await saved();
  const acceptedEvent = afterFirst.evidence.find(item => item.title === reviewedEvent);
  assert.equal(acceptedEvent.type, 'event');
  assert.equal(acceptedEvent.attributes.dateStart || '', '');
  assert.equal(acceptedEvent.attributes.datePrecision, 'unknown');
  assert.deepEqual(acceptedEvent.citations, [{ sourceId: sourceRecord.id, captureVersion: pageCapture.version, locator: eventPassage }]);
  assert.equal(afterFirst.evidence.some(item => item.title === question), false);
  assert.equal(afterFirst.evidence.some(item => item.title === drafts[2].title), false);

  const correctionEdit = await editDraft(drafts[3].title);
  await correctionEdit.getByRole('combobox', { name: 'Save as', exact: true }).selectOption(targetId);
  await correctionEdit.getByLabel('Event date', { exact: true }).fill(replacementDate);
  await choosePassage(correctionEdit, correctionPassage);
  await correctionEdit.getByRole('button', { name: 'Mark ready to add', exact: true }).click();
  await draftCheckbox(question).check();
  await draftCheckbox(drafts[3].title).check();
  await apply.click();
  await draftCheckbox(question).waitFor({ state: 'detached' });
  const afterSecond = await saved();
  const corrected = afterSecond.evidence.find(item => item.id === targetId);
  assert.equal(corrected.title, event.title);
  assert.equal(corrected.attributes.dateStart, replacementDate);
  assert.deepEqual(corrected.citations, [{ sourceId: sourceRecord.id, captureVersion: pageCapture.version, locator: correctionPassage }]);
  assert.equal(afterSecond.evidence.some(item => item.title === drafts[3].title), false, 'Correction must update the existing event');
  const openQuestion = afterSecond.evidence.find(item => item.title === question);
  assert.equal(openQuestion.type, 'question');
  assert.equal(openQuestion.status, 'Open question');
  assert.deepEqual(openQuestion.citations, []);

  const appliedQuestion = review.getByRole('button', { name: 'View question · '+question, exact: true });
  assert.equal(await appliedQuestion.innerText(), question);
  await appliedQuestion.click();
  await review.waitFor({ state: 'hidden' });
  const questionRow = evidenceList.locator('[data-select-evidence="'+openQuestion.id+'"]');
  await questionRow.waitFor();
  assert.equal(await questionRow.getAttribute('aria-pressed'), 'true');
  assert.equal(await questionRow.evaluate(element => element === document.activeElement), true);
  assert.equal(await unreviewedFilter.getAttribute('aria-pressed'), 'true');
  await evidenceList.getByText('Opened from Watson. This record is outside the current Evidence filters.').waitFor();
  assert.equal(await page.locator('#inspector [data-field=title]').inputValue(), question);
  await page.locator('#history-back').click();
  await appliedQuestion.waitFor();
  await page.keyboard.press('Alt+ArrowRight');
  await questionRow.waitFor();
  assert.equal(await unreviewedFilter.getAttribute('aria-pressed'), 'true');

  const reopenDrafts = async () => {
    if (!await panel.isVisible()) await page.locator('#gumshoe-toggle').click();
    await panel.getByRole('tab', { name: 'Investigation', exact: true }).click();
    await panel.getByRole('button', { name: 'Review results', exact: true }).click();
    await review.waitFor();
  };
  await reopenDrafts();
  const lateEdit = await editDraft(drafts[4].title);
  await lateEdit.getByRole('button', { name: 'Stage as open question', exact: true }).click();
  await draftCheckbox(drafts[4].title).check();
  assert.equal(await apply.isEnabled(), true);
  const staleBoardApply = await apply.elementHandle();
  const boardPicker = await boardControl(page, '#board-select', 'navigation');
  await boardPicker.selectOption(secondBoard.id, { force: true });
  await review.waitFor({ state: 'hidden' });
  await staleBoardApply.evaluate(button => button.click());
  assert.deepEqual((await saved()).evidence, afterSecond.evidence);

  await boardPicker.selectOption(board.id, { force: true });
  if (!await panel.isVisible()) await page.locator('#gumshoe-toggle').click();
  await generateDrafts();
  const otherLateEdit = await editDraft(drafts[4].title);
  await otherLateEdit.getByRole('button', { name: 'Stage as open question', exact: true }).click();
  await draftCheckbox(drafts[4].title).check();
  assert.equal(await apply.isEnabled(), true);
  const staleApply = await apply.elementHandle();
  await openCase(secondPath, isolated.title);
  await staleApply.evaluate(button => button.click());
  const other = await saved(secondPath);
  assert.deepEqual(other.evidence, []);
  assert.deepEqual(other.cards, []);
  const original = validateProject(JSON.parse(await readFile(join(firstPath, 'project.json'), 'utf8')));
  assert.deepEqual(original.evidence, afterSecond.evidence);
  assert.deepEqual(errors, []);
  console.log('PASS Watson blocked drafts expose reasons, preserve exact citations, stage unknown dates and open questions separately, and isolate stale review');
} finally {
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
