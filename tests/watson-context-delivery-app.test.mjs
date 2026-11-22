import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright';
import { addEvidence, blankProject, card } from '../src/core.mjs';
import { createNote, updateNote } from '../src/notes-model.mjs';
import { boardControl, enterInvestigation } from './startup-helper.mjs';

const requests = [];
const server = createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json');
  if (request.url === '/api/tags') return response.end(JSON.stringify({ models: [{ name: 'context-verifier' }] }));
  if (request.url !== '/api/chat') {
    response.statusCode = 404;
    return response.end('{}');
  }
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const input = JSON.parse(Buffer.concat(chunks));
  requests.push(input);
  const result = { summary: 'Reviewed the selected case context.', citations: [], followups: [] };
  return response.end(JSON.stringify({ message: { content: JSON.stringify(result) } }));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'watson-context-delivery-'));
const caseDirectory = path.join(directory, 'case');
await fs.mkdir(caseDirectory);
const project = blankProject('Verify Watson provider context');
const privateCard = card('note');
privateCard.title = 'Private board record';
privateCard.text = 'LEAVE_PRIVATE_CARD_OUT';
privateCard.private = true;
addEvidence(project, privateCard, project.boards[0].id);
const note = createNote(project, { title: 'Notebook excerpt fixture' });
updateNote(project, note.id, { text: 'SEND_SELECTED_PASSAGE. LEAVE_REST_OF_NOTE_OUT.' });
await fs.writeFile(path.join(caseDirectory, 'project.json'), JSON.stringify(project));
const env = { ...process.env, TH_TEST_DIR: caseDirectory, TH_TEST_USERDATA: path.join(directory, 'profile') };
delete env.ELECTRON_RUN_AS_NODE;
const require = createRequire(import.meta.url);
const app = await electron.launch({ executablePath: process.env.TH_PACKAGED_EXE||require('electron'), args: process.env.TH_PACKAGED_EXE?[]:['.'], env, cwd: process.cwd() });
const page = await app.firstWindow();
page.setDefaultTimeout(10000);
const panel = page.locator('#gumshoe-panel');
const errors = [];
page.on('pageerror', error => errors.push(error.message));

try {
  await enterInvestigation(page);
  await page.locator('#file-menu-button').click();
  await page.locator('[data-file=open]').click();
  await page.locator('[data-card="' + privateCard.id + '"]').waitFor();
  await page.getByRole('button', { name: 'Watson', exact: true }).click();
  await panel.getByRole('button', { name: 'Watson settings' }).click();
  await panel.locator('[name=gumshoe-settings-provider]').selectOption('ollama');
  await panel.getByLabel('Ollama port').fill(String(server.address().port));
  await panel.getByRole('button', { name: 'Refresh installed models' }).click();
  await panel.getByText('1 installed models found.').waitFor();
  await panel.getByRole('button', { name: 'Save connection' }).click();
  await panel.getByText('Connection saved.', { exact: true }).waitFor();
  await panel.getByRole('button', { name: 'Done' }).click();

  await (await boardControl(page, '[data-panel=notebook]', 'navigation')).click();
  await page.getByRole('button', { name: /Notebook excerpt fixture/ }).click();
  const editor = page.locator('#notebook');
  await page.waitForFunction(() => document.querySelector('#notebook')?.value.startsWith('SEND_SELECTED_PASSAGE.'));
  await editor.evaluate(element => {
    element.focus();
    element.setSelectionRange(0, 'SEND_SELECTED_PASSAGE.'.length);
    element.dispatchEvent(new Event('select', { bubbles: true }));
  });
  await page.getByRole('button', { name: 'Add selection to Watson context' }).click();
  await panel.getByText(/Private material included/).waitFor();
  assert.equal(requests.length, 0);
  await panel.locator('[data-open-context]').click();
  await panel.locator('[name=gumshoe-scope]').selectOption('case');
  await panel.getByText(/[1-9][0-9]* private records excluded/).waitFor();
  await panel.getByRole('button', { name: 'Close context', exact: true }).click();
  const question = panel.getByRole('textbox', { name: 'Research question' });
  await question.fill('What does the excerpt say?');
  await question.press('End');
  await question.press('Enter');
  assert.equal(await question.inputValue(), 'What does the excerpt say?\n');
  assert.equal(requests.length, 0);
  await question.press('Shift+Enter');
  await panel.getByText('Reviewed the selected case context.').waitFor();
  assert.equal(requests.length, 1);
  const sent = JSON.stringify(requests[0].messages);
  assert.match(sent, /SEND_SELECTED_PASSAGE/);
  assert.doesNotMatch(sent, /LEAVE_REST_OF_NOTE_OUT|LEAVE_PRIVATE_CARD_OUT/);
  assert.deepEqual(errors, []);
  console.log('PASS explicit notebook selection and wider-scope privacy verified in the Ollama request');
} catch (error) {
  console.error('Renderer errors:', errors, 'Context details:', await panel.locator('[data-evidence-health]').textContent());
  throw error;
} finally {
  await app.close();
  await new Promise(resolve => server.close(resolve));
}
