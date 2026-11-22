import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { blankProject, validateProject } from '../src/core.mjs';

const require = createRequire(import.meta.url);
const root = await mkdtemp(join(tmpdir(), 'watson-chat-history-test-'));
const firstPath = join(root, 'first');
const secondPath = join(root, 'second');
const env = { ...process.env, TH_TEST_USERDATA: join(root, 'profile'), TH_TEST_DIR: firstPath };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TH_TEST_GUIDED_FILES;

const first = blankProject('Harbor chat history');
const second = blankProject('Separate navigation case');
const quote = 'The north gate closed at noon.';
const older = { title: 'Harbor closing notice', url: 'https://example.com/harbor', capturedAt: '2025-11-21T12:00:00.000Z', version: 'a'.repeat(64), text: quote };
const newer = { ...older, capturedAt: '2025-11-22T12:00:00.000Z', version: 'b'.repeat(64), text: 'A later edit refers to a different gate.' };
const source = { id: crypto.randomUUID(), title: older.title, kind: 'url', url: older.url, webCaptures: [older, newer], date: '', author: '', description: '' };
first.sources.push(source);
const firstQuestion = 'When was the north gate closed?';
const secondQuestion = 'What did the witness record?';
const renamed = 'North gate chronology';
const savedAnswer = 'The notice says the north gate closed at noon.';
const privateNotes = 'PRIVATE_CHAT_NOTES are scoped to the first private exchange.';
const currentNotes = 'The newly selected notes describe only an unrelated witness receipt.';

let app, page, panel;
const errors = [];
async function launch() {
  app = await electron.launch({
    executablePath: process.env.TH_PACKAGED_EXE || require('electron'),
    args: process.env.TH_PACKAGED_EXE ? [] : ['.'],
    env,
  });
  await app.evaluate(({ ipcMain }, fixture) => {
    globalThis.chatRequests = [];
    ipcMain.removeHandler('gumshoe:connections');
    ipcMain.handle('gumshoe:connections', () => ({
      ollama: { provider: 'ollama', model: 'fixture', port: 11434 },
      anthropic: { provider: 'anthropic', model: 'cloud-fixture', hasKey: true },
    }));
    ipcMain.removeHandler('evidence:link-preview');
    ipcMain.handle('evidence:link-preview', () => ({}));
    ipcMain.removeHandler('gumshoe:run');
    ipcMain.handle('gumshoe:run', (_, request) => {
      globalThis.chatRequests.push(request);
      const firstReply = request.question.includes(fixture.firstQuestion);
      return {
        summary: firstReply ? fixture.savedAnswer : 'The witness made a separate note.',
        citations: firstReply ? [{ sourceId: 'citation-fixture', quote: fixture.capture.text }] : [],
        sources: firstReply ? [{
          id: 'citation-fixture', projectSourceId: fixture.sourceId,
          title: fixture.capture.title, url: fixture.capture.url, capturedAt: fixture.capture.capturedAt, version: fixture.capture.version,
        }] : [],
        failures: [], followups: [], drafts: [], provider: request.provider, privateContext: firstReply || request.privateContext,
      };
    });
  }, { firstQuestion, savedAnswer, sourceId: source.id, capture: older });
  page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  await page.waitForSelector('html[data-startup-state=ready]');
  panel = page.locator('#gumshoe-panel');
}

async function openCase(directory, title) {
  await app.evaluate((_, selectedDirectory) => { process.env.TH_TEST_DIR = selectedDirectory; }, directory);
  if (!await page.locator('body').evaluate(node => node.classList.contains('case-desk-open'))) {
    await page.locator('#file-menu-button').click();
    await page.locator('[data-file=case-desk]').click();
    await page.waitForFunction(() => document.body.classList.contains('case-desk-open'));
  }
  await page.locator('[data-case-action=open]').click();
  await page.waitForFunction(value => document.querySelector('#project-title').textContent === value
    && !document.body.classList.contains('case-desk-open'), title);
}

async function openWatson() {
  if (!await panel.isVisible()) await page.locator('#gumshoe-toggle').click();
}

async function ask(question, answer, notes = currentNotes) {
  await panel.getByRole('tab', { name: 'Chat', exact: true }).click();
  await panel.locator('[data-open-context]').click();
  const paste = panel.locator('[data-attachments]');
  if (await paste.getAttribute('open') === null) await paste.locator('summary').click();
  await panel.getByLabel('Pasted notes').fill(notes);
  await panel.getByRole('button', { name: 'Close context', exact: true }).click();
  await panel.getByLabel('Research question').fill(question);
  await panel.getByRole('button', { name: 'Ask Watson', exact: true }).click();
  await panel.locator('[data-conversation]').getByText(answer, { exact: true }).waitFor();
}

async function openHistory() {
  const history = panel.locator('.watson-chat-history');
  await panel.getByRole('tab', { name: 'Chat History', exact: true }).click();
  await history.getByRole('searchbox', { name: 'Search chats', exact: true }).waitFor();
  return history;
}

const chatTitle = (history, title) => history.locator('[data-chat-title]').filter({ has: page.getByText(title, { exact: true }) });

async function chatAction(history, title, action) {
  await history.getByRole('button', { name: 'Actions for ' + title, exact: true }).click();
  await history.getByRole('group', { name: 'Chat actions' }).getByRole('button', { name: action, exact: true }).click();
}

try {
  await mkdir(firstPath);
  await mkdir(secondPath);
  await writeFile(join(firstPath, 'project.json'), JSON.stringify(validateProject(first)));
  await writeFile(join(secondPath, 'project.json'), JSON.stringify(validateProject(second)));
  await launch();
  await openCase(firstPath, first.title);
  await openWatson();
  const chatTab = panel.getByRole('tab', { name: 'Chat', exact: true });
  const historyTab = panel.getByRole('tab', { name: 'Chat History', exact: true });
  const draftQuestion = panel.getByLabel('Research question');
  const draftNotes = panel.locator('[name=gumshoe-notes]');
  await draftQuestion.fill('Unsent question');
  await draftNotes.evaluate(input => { input.value = 'Unsent evidence'; });
  await chatTab.focus();
  await chatTab.press('ArrowRight');
  assert.equal(await historyTab.getAttribute('aria-selected'), 'true');
  assert(await historyTab.locator('.gumshoe-tab-label').isVisible() || await historyTab.locator('.gumshoe-tab-tooltip').isVisible());
  assert.equal(await draftQuestion.isVisible(), false);
  await historyTab.press('ArrowLeft');
  assert.equal(await draftQuestion.inputValue(), 'Unsent question');
  assert.equal(await draftNotes.inputValue(), 'Unsent evidence');
  assert.equal(await panel.locator('.watson-chat-history').isVisible(), false);
  await draftNotes.evaluate(input => { input.value = ''; });
  await ask(firstQuestion, savedAnswer, privateNotes);
  let history = await openHistory();
  await chatTitle(history, firstQuestion).waitFor();
  await chatAction(history, firstQuestion, 'Rename');
  const renameDialog = page.getByRole('dialog', { name: 'Rename chat', exact: true });
  await renameDialog.getByLabel('Chat title').fill(renamed);
  await renameDialog.getByRole('button', { name: 'Save name', exact: true }).click();
  await chatTitle(history, renamed).waitFor();
  await chatTab.click();
  await panel.getByRole('button', { name: 'New chat', exact: true }).click();
  assert.equal(await chatTab.getAttribute('aria-selected'), 'true');
  assert(await panel.locator('[name=gumshoe-question]').evaluate(editor => document.activeElement === editor));
  assert.equal(await panel.locator('[data-conversation]').getByText(savedAnswer, { exact: true }).count(), 0);
  await ask(secondQuestion, 'The witness made a separate note.');
  assert.equal(await panel.locator('[data-conversation]').getByText(savedAnswer, { exact: true }).count(), 0);
  const requests = await app.evaluate(() => globalThis.chatRequests);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].question.includes(firstQuestion), false);
  assert.equal(requests[1].question.includes(savedAnswer), false);

  history = await openHistory();
  await history.getByRole('searchbox', { name: 'Search chats', exact: true }).fill('chronology');
  assert.equal(await chatTitle(history, secondQuestion).count(), 0);
  await history.getByRole('searchbox', { name: 'Search chats', exact: true }).clear();
  await chatAction(history, renamed, 'Archive');
  assert.equal(await chatTitle(history, renamed).count(), 0);
  await history.getByRole('button', { name: 'Archived', exact: true }).click();
  await chatTitle(history, renamed).waitFor();
  await chatTitle(history, renamed).click();
  await panel.locator('[data-conversation]').getByText(savedAnswer, { exact: true }).waitFor();
  assert.equal(await panel.getByRole('button', { name: 'Ask Watson', exact: true }).isDisabled(), true);
  history = await openHistory();
  await chatAction(history, renamed, 'Restore');
  await history.getByRole('button', { name: 'Active', exact: true }).click();
  await chatTitle(history, renamed).waitFor();

  await chatAction(history, secondQuestion, 'Delete chat');
  const deleteDialog = page.getByRole('dialog', { name: 'Delete chat', exact: true });
  await deleteDialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await chatTitle(history, secondQuestion).waitFor();
  await chatAction(history, secondQuestion, 'Delete chat');
  await deleteDialog.getByRole('button', { name: 'Delete chat', exact: true }).click();
  assert.equal(await chatTitle(history, secondQuestion).count(), 0);

  await chatTitle(history, renamed).click();
  const unsent = 'An unsent Harbor question';
  await draftQuestion.fill(unsent);
  await panel.locator('[data-open-context-picker]').click();
  await panel.getByRole('checkbox', { name: /Harbor closing notice/ }).check();
  await panel.getByRole('button', { name: 'Add selected', exact: true }).click();
  await page.keyboard.press('Control+Shift+w');
  await page.waitForFunction(() => document.activeElement?.matches('[name=gumshoe-question]'));
  assert.equal(await draftQuestion.inputValue(), unsent);
  assert.match(await panel.locator('[data-attachment-summary]').textContent(), /1 attached/);
  assert.equal(await app.evaluate(() => globalThis.chatRequests.length), 2);

  await openCase(secondPath, second.title);
  await openWatson();
  assert.equal(await draftQuestion.inputValue(), '');
  assert.match(await panel.locator('[data-attachment-summary]').textContent(), /0 attached/);
  history = await openHistory();
  assert.equal(await chatTitle(history, renamed).count(), 0);
  assert.equal(await panel.getByText(savedAnswer, { exact: true }).count(), 0);
  await ask('What was recorded for the other case?', 'The witness made a separate note.');
  history = await openHistory();
  await chatTitle(history, 'What was recorded for the other case?').waitFor();
  await openCase(firstPath, first.title);
  await page.keyboard.press('Control+Shift+w');
  await draftQuestion.waitFor();
  assert.equal(await draftQuestion.inputValue(), unsent);
  assert.match(await panel.locator('[data-attachment-summary]').textContent(), /1 attached/);
  assert.equal(await app.evaluate(() => globalThis.chatRequests.length), 3);
  await app.close();
  app = null;

  await launch();
  await openCase(firstPath, first.title);
  await openWatson();
  history = await openHistory();
  assert.equal(await chatTitle(history, secondQuestion).count(), 0);
  assert.equal(await chatTitle(history, 'What was recorded for the other case?').count(), 0);
  await chatTitle(history, renamed).click();
  const conversation = panel.locator('[data-conversation]');
  await conversation.getByText(savedAnswer, { exact: true }).waitFor();
  assert.deepEqual(await app.evaluate(() => globalThis.chatRequests), []);
  const citation = conversation.locator('.gumshoe-citation');
  await citation.locator('summary').click();
  await citation.getByText(quote, { exact: true }).waitFor();
  await citation.getByRole('button', { name: 'Open source', exact: true }).click();
  const preview = page.locator('#preview-panel');
  await preview.getByRole('heading', { name: source.title, exact: true }).waitFor();
  assert.equal(await preview.getByLabel('Captured version', { exact: true }).inputValue(), older.version);
  await preview.locator('mark').filter({ hasText: quote }).waitFor();
  await openWatson();
  await panel.getByRole('combobox', { name: 'Watson model', exact: true }).selectOption('anthropic');
  const includePrevious = panel.getByLabel('Include previous exchange with the selected model and context');
  assert.equal(await includePrevious.isChecked(), false);
  const continuation = 'What does the newly selected receipt say?';
  await ask(continuation, 'The witness made a separate note.');
  const [resumedRequest] = await app.evaluate(() => globalThis.chatRequests);
  assert.equal(resumedRequest.provider, 'anthropic');
  assert.equal(resumedRequest.question, continuation);
  assert.equal(JSON.stringify(resumedRequest).includes(privateNotes), false);
  assert.ok(resumedRequest.sources.some(entry => entry.text === currentNotes));

  const pendingQuestion = 'What would a cancelled reply say?';
  const interruptedText = 'A partial answer is still streaming.';
  const lateReply = 'A late reply must stay outside both conversations.';
  await app.evaluate(({ ipcMain }, { interruptedText, lateReply }) => {
    globalThis.chatCancellations = 0;
    ipcMain.removeHandler('gumshoe:cancel');
    ipcMain.handle('gumshoe:cancel', () => { globalThis.chatCancellations++; });
    ipcMain.removeHandler('gumshoe:run');
    ipcMain.handle('gumshoe:run', (event, request) => new Promise(resolve => {
      event.sender.send('gumshoe:progress', { stage: 'answer', text: interruptedText });
      globalThis.releaseLateChat = (reply = lateReply) => {
        event.sender.send('gumshoe:progress', { stage: 'answer', text: reply });
        resolve({ summary: reply, citations: [], sources: [], failures: [], followups: [], drafts: [],
          provider: request.provider, privateContext: true });
      };
    }));
  }, { interruptedText, lateReply });
  const runningDraft = 'This unsent follow-up should survive the reply.';
  const backgroundReply = 'Watson finished while the note was focused.';
  const newQuestion = panel.getByLabel('Research question');
  await newQuestion.fill('What should be checked next?');
  await panel.getByRole('button', { name: 'Ask Watson', exact: true }).click();
  await panel.locator('[data-stream-answer]').getByText(interruptedText, { exact: true }).waitFor();
  await page.keyboard.press('Control+Shift+w');
  await page.waitForFunction(() => document.activeElement?.matches('[name=gumshoe-question]'));
  await newQuestion.fill(runningDraft);
  await page.keyboard.press('Control+Shift+n');
  await page.waitForFunction(() => document.activeElement?.matches('#note-dock #notebook'));
  await app.evaluate((_, text) => globalThis.releaseLateChat(text), backgroundReply);
  await page.waitForFunction(text => document.querySelector('[data-conversation]').textContent.includes(text), backgroundReply);
  assert.equal(await page.evaluate(() => document.activeElement?.matches('#note-dock #notebook')), true);
  assert.equal(await app.evaluate(() => globalThis.chatCancellations), 0);
  await page.keyboard.press('Control+Shift+w');
  assert.equal(await newQuestion.inputValue(), runningDraft);

  await panel.getByLabel('Research question').fill(pendingQuestion);
  await panel.getByRole('button', { name: 'Ask Watson', exact: true }).click();
  await panel.locator('[data-stream-answer]').getByText(interruptedText, { exact: true }).waitFor();
  history = await openHistory();
  await history.getByRole('button', { name: 'New chat', exact: true }).click();
  assert.equal(await panel.locator('[data-pending]').isVisible(), false);
  await app.evaluate(() => globalThis.releaseLateChat());
  await page.waitForFunction(() => !document.querySelector('[data-gumshoe-mode=chat]').disabled);
  assert.equal(await app.evaluate(() => globalThis.chatCancellations), 1);
  assert.equal(await conversation.getByText(lateReply).count(), 0);
  history = await openHistory();
  await chatTitle(history, renamed).click();
  assert.equal(await conversation.getByText(pendingQuestion).count(), 0);
  assert.equal(await conversation.getByText(lateReply).count(), 0);
  assert.deepEqual(errors, []);
  console.log('PASS Watson chats support history actions, exact citations, private context isolation, and cancellation during a chat switch');
} finally {
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
