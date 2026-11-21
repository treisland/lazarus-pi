import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { addEvidence, addEvidenceRecord, blankProject, card, validateProject } from '../src/core.mjs';
import { statementDetails } from '../src/investigation-claims.mjs';
import { boardControl } from './startup-helper.mjs';

const require = createRequire(import.meta.url);
const root = await mkdtemp(join(tmpdir(), 'lazarus-person-statements-'));
const directory = join(root, 'case');
const filepath = join(directory, 'project.json');
const project = blankProject('Person provenance fixture');
const source = {
  id: crypto.randomUUID(), kind: 'reference', title: 'Harbor intake register',
  author: '', url: '', date: '', description: '',
  assessment: { sourceType: 'official-record', rating: 4, reason: 'Maintained by the dock office.' },
};
project.sources.push(source);
const person = addEvidence(project, { ...card('person', 120, 120), title: 'Alex Kim' });
const unrelated = addEvidence(project, { ...card('person', 680, 120), title: 'Robin Lee' });
const statement = addEvidenceRecord(project, {
  ...card('statement'), private: true, title: 'Dockworker interview', text: 'The dockworker said the light was on.',
  sourceId: source.id, attributes: { statement: statementDetails({ speaker: 'Dockworker' }) },
});
const quote = addEvidenceRecord(project, {
  ...card('quote'), title: 'Intake desk quotation', text: 'The intake desk opened before sunrise.',
  citations: [{ sourceId: source.id, locator: 'Intake page 3' }],
});
addEvidenceRecord(project, { ...card('note'), title: 'Unrelated case notes', text: 'This is an investigator note.' });
const env = { ...process.env, TH_TEST_DIR: directory, TH_TEST_USERDATA: join(root, 'profile') };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TH_TEST_GUIDED_FILES;

let app;
try {
  await mkdir(directory);
  await writeFile(filepath, JSON.stringify(validateProject(project)));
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
  await page.waitForFunction(title => document.querySelector('#project-title').textContent === title
    && !document.body.classList.contains('case-desk-open'), project.title);

  const openPerson = async placement => {
    await (await boardControl(page, '[data-panel=board]', 'navigation')).click();
    await page.locator('[data-card="' + placement.id + '"] h3').click();
    await (await boardControl(page, '[data-dossier-tab=details]', 'dossier')).click();
  };
  const statements = page.locator('#inspector .person-statements');
  const rows = kind => statements.locator('[data-person-material^="' + kind + ':"]');
  const readProject = async () => {
    assert.equal(await page.evaluate(() => window.flushProject()), true);
    return validateProject(JSON.parse(await readFile(filepath, 'utf8')));
  };
  const picker = page.locator('.person-statements-dialog');
  const link = async (kind, id, text) => {
    await statements.getByRole('button', { name: 'Link existing ' + kind, exact: true }).click();
    await picker.getByRole('searchbox').fill(text);
    await picker.getByRole('combobox').selectOption(id);
    await picker.getByRole('button', { name: 'Link ' + kind, exact: true }).click();
    await picker.waitFor({ state: 'detached' });
  };

  await openPerson(person);
  await statements.getByText('No statements linked to this person.', { exact: true }).waitFor();
  await statements.getByRole('button', { name: 'Link existing statement', exact: true }).click();
  await picker.getByRole('searchbox').fill('Unrelated case notes');
  assert.equal(await picker.getByRole('button', { name: 'Link statement', exact: true }).isDisabled(), true);
  await page.keyboard.press('Escape');
  await picker.waitFor({ state: 'detached' });

  await link('source', source.id, 'intake register');
  await link('statement', statement.id, 'dockworker');
  await link('statement', quote.id, 'intake desk');
  assert.equal(await rows('statement').count(), 2);
  assert.equal(await rows('source').count(), 1);
  await rows('statement').filter({ hasText: statement.title }).getByText(/Private/).waitFor();
  const saved = await readProject();
  assert.equal(saved.evidence.length, project.evidence.length);
  assert.equal(saved.sources.length, project.sources.length);
  assert.equal(saved.cards.length, project.cards.length);
  assert.deepEqual(saved.materialProviders, [
    { personId: person.evidenceId, kind: 'source', materialId: source.id },
    { personId: person.evidenceId, kind: 'statement', materialId: statement.id },
    { personId: person.evidenceId, kind: 'statement', materialId: quote.id },
  ]);
  assert.equal(saved.evidence.find(item => item.id === statement.id).private, true);
  assert.deepEqual(saved.evidence.find(item => item.id === quote.id).citations, quote.citations);
  await rows('source').getByText('Official record · Reliability 4/5', { exact: true }).waitFor();
  await rows('statement').filter({ hasText: quote.title })
    .getByRole('button', { name: 'Harbor intake register · Intake page 3', exact: true }).click();
  await page.locator('#preview-panel').getByText(source.title, { exact: true }).first().waitFor();
  await openPerson(person);
  await rows('statement').getByRole('button', { name: statement.title, exact: true }).click();
  await page.locator('#inspector').getByText('Witness statement · Private', { exact: true }).waitFor();
  await page.locator('#list-panel [data-select-evidence="' + person.evidenceId + '"]').click();
  await (await boardControl(page, '#evidence-dossier-tab-details', 'dossier')).click();
  const unlinkQuote = () => statements.getByRole('button', { name: 'Unlink ' + quote.title, exact: true });
  const staleUnlink = await unlinkQuote().elementHandle();

  await openPerson(unrelated);
  assert.equal(await rows('statement').count(), 0);
  assert.equal(await rows('source').count(), 0);
  await staleUnlink.evaluate(button => button.click());
  await openPerson(person);
  assert.equal(await rows('statement').count(), 2);
  await unlinkQuote().click();
  assert.equal(await rows('statement').count(), 1);
  const unlinked = await readProject();
  assert.equal(unlinked.materialProviders.some(item => item.materialId === quote.id), false);
  assert(unlinked.evidence.some(item => item.id === quote.id));
  assert(unlinked.sources.some(item => item.id === source.id));
  assert.deepEqual(errors, []);
  console.log('PASS Person Statements links and unlinks canonical material without changing the underlying evidence');
} finally {
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
