import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { blankProject, validateProject } from '../src/core.mjs';
import { jobsState, newJob, recordJobRun } from '../src/gumshoe-jobs-model.mjs';

const require = createRequire(import.meta.url);
const root = await mkdtemp(join(tmpdir(), 'research-watson-test-'));
const directory = join(root, 'case');
const env = { ...process.env, TH_TEST_USERDATA: join(root, 'profile'), TH_TEST_DIR: directory };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TH_TEST_GUIDED_FILES;

const project = blankProject('Exact capture review');
const job = newJob({
  title: 'Council notice', goal: 'Track changes to the hearing date.', task: 'capture', output: ['capture'], schedule: { kind: 'manual' },
  resources: [{ kind: 'text', title: 'Council notice', value: 'Check the hearing date.' }],
});
jobsState(project).jobs.push(job);
const analysis = newJob({
  title: 'Analyze council notice', goal: 'Identify changes that need review.', task: 'evidence',
  provider: 'ollama', model: 'fixture', output: ['capture', 'evidence'], schedule: { kind: 'manual' },
  resources: [{ kind: 'text', title: 'Council notice', value: 'Check the hearing date.' }],
});
jobsState(project).jobs.push(analysis);
const earlier = {
  title: 'Permit notice', url: 'https://example.com/notice', hash: 'earlier-capture-hash',
  private: true, at: '2025-11-20T12:00:00.000Z', text: 'The first hearing was planned for November 26.',
};
const latest = {
  ...earlier, hash: 'latest-capture-hash', at: '2025-11-21T12:00:00.000Z',
  text: 'The hearing now takes place on December 3.',
};
const otherJobNotice = {
  ...earlier, hash: 'other-job-capture-hash', at: '2025-11-22T12:00:00.000Z', private: false,
  text: 'The public notice lists a separate hearing on December 10.', contentKind: 'excerpt',
};
const article = {
  url: otherJobNotice.url, title: 'Permit notice', version: 'b'.repeat(64), capturedAt: '2025-11-24T12:00:00.000Z',
  text: 'The full hearing notice includes an attendance statement and a signed revision. The hearing is set for December 17.',
  links: [],
};
for (const capture of [earlier, latest]) {
  recordJobRun(job, { captures: [capture], checked: 1, errors: [] }, Date.parse(capture.at));
}
const proposal = {
  action: 'evidence', target: null, hash: otherJobNotice.hash, captureKey: otherJobNotice.url,
  title: 'Record the earlier hearing notice', reason: 'Watson found a dated hearing notice.',
  quote: 'a separate hearing on December 10', proposedText: 'The publisher listed a hearing on December 10.',
  date: null, previous: '', previousDate: '',
};
recordJobRun(analysis, { captures: [otherJobNotice], findings: [proposal], checked: 1, errors: [] }, Date.parse(otherJobNotice.at));
const unrelated = newJob({
  title: 'Unselected notice', goal: 'Track a separate hearing.', task: 'capture', output: ['capture'], schedule: { kind: 'manual' },
  resources: [{ kind: 'text', title: 'Unselected notice', value: 'Track a separate hearing.' }],
});
jobsState(project).jobs.push(unrelated);
const unselectedNotice = {
  ...otherJobNotice, hash: 'unselected-capture-hash', at: '2025-11-23T12:00:00.000Z',
  text: 'The unselected job captured a separate version.',
};
recordJobRun(unrelated, { captures: [unselectedNotice], checked: 1, errors: [] }, Date.parse(unselectedNotice.at));

let app;
try {
  await mkdir(directory);
  await writeFile(join(directory, 'project.json'), JSON.stringify(validateProject(project)));
  app = await electron.launch({
    executablePath: process.env.TH_PACKAGED_EXE || require('electron'),
    args: process.env.TH_PACKAGED_EXE ? [] : ['.'],
    env,
  });
  await app.evaluate(({ ipcMain }, article) => {
    globalThis.researchWatsonRequests = [];
    globalThis.researchArticleRequests = [];
    ipcMain.removeHandler('gumshoe:connections');
    ipcMain.handle('gumshoe:connections', () => ({ ollama: { provider: 'ollama', model: 'fixture', port: 11434 } }));
    ipcMain.removeHandler('gumshoe:run');
    ipcMain.handle('gumshoe:run', (_, request) => {
      globalThis.researchWatsonRequests.push(request);
      throw new Error('Test fixture intercepted the requested model run.');
    });
    ipcMain.removeHandler('source:capture');
    ipcMain.handle('source:capture', (_, request) => {
      globalThis.researchArticleRequests.push(request);
      return article;
    });
  }, article);
  const page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  await page.waitForSelector('html[data-startup-state=ready]');
  await page.locator('[data-case-action=open]').click();
  await page.waitForFunction(() => !document.body.classList.contains('case-desk-open'));
  await page.locator('[data-panel=research-hub]').click();
  const workspace = page.locator('#gumshoe-jobs');
  const panel = page.locator('#gumshoe-panel');
  const attached = panel.locator('[data-attachments-list]');
  await workspace.getByRole('checkbox', { name: 'Select Council notice for review', exact: true }).check();
  await workspace.getByRole('checkbox', { name: 'Select Analyze council notice for review', exact: true }).check();
  await workspace.getByRole('button', { name: 'Review 2 selected jobs', exact: true }).click();
  const detail = workspace.locator('[data-capture-key]');
  const scope = workspace.getByLabel('Filter by job');
  assert.equal(await scope.locator('option:checked').innerText(), 'Selected jobs (2)');
  const rowsForCapture = workspace.locator('.research-capture-list').getByRole('button', { name: /Permit notice/ });
  assert.equal(await rowsForCapture.count(), 2);
  await rowsForCapture.filter({ hasText: 'Analyze council notice' }).click();
  const otherVersions = detail.getByLabel('Captured version');
  const originalExcerpt = await otherVersions.inputValue();
  await detail.getByRole('button', { name: 'Fetch article text', exact: true }).click();
  await detail.getByRole('heading', { name: 'Captured article', exact: true }).waitFor();
  assert.match(await detail.innerText(), /The full hearing notice includes an attendance statement/);
  assert.equal(await app.evaluate(() => globalThis.researchWatsonRequests.length), 0);
  const [articleRequest] = await app.evaluate(() => globalThis.researchArticleRequests);
  assert.equal(articleRequest.url, article.url);
  assert.equal(articleRequest.discover, false);
  const articleVersion = await otherVersions.inputValue();
  assert.notEqual(articleVersion, originalExcerpt);
  await otherVersions.selectOption(originalExcerpt);
  await detail.locator('[data-content-kind=excerpt]').getByText(otherJobNotice.text, { exact: true }).waitFor();
  await detail.getByRole('heading', { name: proposal.title, exact: true }).waitFor();
  await detail.getByRole('button', { name: 'Create cited evidence', exact: true }).waitFor();
  await workspace.getByText('More actions', { exact: true }).click();
  assert.equal(await workspace.getByRole('button', { name: 'Create evidence card', exact: true }).count(), 0);
  await workspace.getByRole('button', { name: 'Ask Watson', exact: true }).click();
  await panel.locator('[data-open-context]').click();
  await attached.getByText('Permit notice', { exact: true }).waitFor();
  assert.match(await attached.innerText(), /2025-11-22.*other-job-capture-hash/);
  await panel.getByRole('button', { name: 'Close Watson' }).click();
  await otherVersions.selectOption(articleVersion);
  await workspace.getByText('More actions', { exact: true }).click();
  await workspace.getByRole('button', { name: 'Ask Watson', exact: true }).click();
  await panel.locator('[data-open-context]').click();
  await attached.getByText('Permit notice', { exact: true }).waitFor();
  assert.match(await attached.innerText(), /2025-11-24.*bbbbbb/);
  assert.equal(await app.evaluate(() => globalThis.researchWatsonRequests.length), 0);
  await panel.locator('[data-close-context]').click();
  await panel.getByLabel('Research question').fill('What does the full article say?');
  await panel.getByRole('button', { name: 'Ask Watson', exact: true }).click();
  await panel.getByText(/Test fixture intercepted/).waitFor();
  const [articleRun] = await app.evaluate(() => globalThis.researchWatsonRequests);
  assert.equal(articleRun.sources.length, 1);
  assert.equal(articleRun.sources[0].text, article.text);
  assert.equal(articleRun.sources[0].capturedAt, article.capturedAt);
  assert.match(articleRun.sources[0].references, new RegExp(article.version));
  assert.deepEqual(articleRun.urls, []);
  await panel.getByRole('button', { name: 'Close Watson' }).click();

  await workspace.getByRole('button', { name: 'Mark reviewed', exact: true }).click();
  await page.getByRole('button', { name: 'View proposal', exact: true }).click();
  assert.equal(await otherVersions.inputValue(), originalExcerpt);
  const proposalCard = detail.locator('.watson-review-proposal');
  await proposalCard.getByRole('heading', { name: proposal.title, exact: true }).waitFor();
  assert.equal(await proposalCard.locator('blockquote').innerText(), proposal.quote);
  async function readProject() {
    await page.evaluate(() => window.flushProject());
    return JSON.parse(await readFile(join(directory, 'project.json'), 'utf8'));
  }
  const reviewed = await readProject();
  const reviewedJob = reviewed.gumshoeJobs.jobs.find(item => item.id === analysis.id);
  assert.equal(reviewedJob.captures[0].reviewed, article.version);
  assert.equal(reviewedJob.findings[0].state, 'pending');
  assert.equal(reviewed.evidence.length, 0);
  assert.equal(reviewed.sources.length, 0);
  await proposalCard.getByRole('button', { name: 'Create cited evidence', exact: true }).click();
  const applied = await readProject();
  const appliedJob = applied.gumshoeJobs.jobs.find(item => item.id === analysis.id);
  assert.equal(appliedJob.findings[0].state, 'applied');
  assert.equal(applied.evidence.length, 1);
  assert.equal(applied.sources.length, 1);
  assert.equal(applied.sources[0].gumshoeVersion, otherJobNotice.hash);
  assert.deepEqual(applied.evidence[0].citations, [{ sourceId: applied.sources[0].id, locator: proposal.quote }]);

  await rowsForCapture.filter({ hasText: 'Council notice', hasNotText: 'Analyze council notice' }).click();
  const versions = detail.getByLabel('Captured version');
  await versions.selectOption({ index: 1 });
  const selectedVersion = await versions.inputValue();
  await workspace.getByText('More actions', { exact: true }).click();
  await workspace.getByRole('button', { name: 'Ask Watson', exact: true }).click();

  await panel.locator('[data-open-context]').click();
  await attached.getByText('Permit notice', { exact: true }).waitFor();
  const attachedPrivateCapture = await attached.innerText();
  assert.match(attachedPrivateCapture, /2025-11-20.*earlier-capture-hash/);
  assert.match(attachedPrivateCapture, /Private/);
  assert.equal(await app.evaluate(() => globalThis.researchWatsonRequests.length), 1);
  await panel.locator('[data-close-context]').click();
  await panel.getByLabel('Research question').fill('What did this version say?');
  await panel.getByRole('button', { name: 'Ask Watson', exact: true }).click();
  await panel.getByText(/Test fixture intercepted/).waitFor();
  const [, request] = await app.evaluate(() => globalThis.researchWatsonRequests);
  assert.equal(request.sources.length, 1);
  assert.equal(request.sources[0].text, earlier.text);
  assert.equal(request.sources[0].capturedAt, earlier.at);
  assert.equal(request.sources[0].private, true);
  assert.match(request.sources[0].references, /earlier-capture-hash/);
  assert.equal(request.privateContext, true);
  assert.deepEqual(request.urls, []);
  await panel.getByRole('button', { name: 'Close Watson' }).click();
  assert.equal(await scope.locator('option:checked').innerText(), 'Selected jobs (2)');
  assert.equal(await versions.inputValue(), selectedVersion);

  const commands = page.getByRole('navigation', { name: 'Workspace commands' });
  await commands.getByText('Case', { exact: true }).click();
  await commands.getByRole('button', { name: 'Settings…', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await settings.getByRole('checkbox', { name: 'Enable Watson AI' }).uncheck();
  await settings.getByRole('button', { name: 'Close', exact: true }).click();
  assert.equal(await page.locator('#gumshoe-toggle').isVisible(), false);
  assert.equal(await workspace.getByRole('button', { name: 'Ask Watson', exact: true, includeHidden: true }).count(), 0);
  await workspace.getByRole('button', { name: 'Save to Sources' }).waitFor();
  await workspace.getByRole('button', { name: 'Jobs', exact: true }).click();
  const rows = workspace.locator('.gumshoe-job-list article');
  const captureJob = rows.filter({ has: page.getByRole('button', { name: 'Council notice', exact: true }) });
  const analysisJob = rows.filter({ has: page.getByRole('button', { name: 'Analyze council notice', exact: true }) });
  assert.equal(await captureJob.getByRole('button', { name: 'Run now' }).isEnabled(), true);
  assert.equal(await analysisJob.getByRole('button', { name: 'Run now' }).isDisabled(), true);
  await captureJob.getByRole('button', { name: 'Run now' }).click();
  await workspace.getByText('Earlier runs (2)', { exact: true }).waitFor();
  assert.equal(await captureJob.getByText('Finished', { exact: true }).isVisible(), true);
  assert.equal(await app.evaluate(() => globalThis.researchWatsonRequests.length), 2);
  await workspace.getByRole('button', { name: 'Review', exact: true }).click();
  await workspace.locator('.workspace-filter-trigger').click();
  await scope.selectOption(job.id);
  await page.keyboard.press('Escape');
  const privateRow = workspace.locator('.research-capture-list').getByRole('button', { name: /Permit notice/ });
  await privateRow.click();
  await detail.getByLabel('Captured version').selectOption(earlier.hash);
  await workspace.getByRole('button', { name: 'Save to Sources', exact: true }).click();
  await workspace.getByRole('button', { name: 'View source', exact: true }).click();
  const savedPreview = page.locator('#asset-preview');
  const passage = savedPreview.locator('pre.document-text');
  await passage.waitFor();
  assert.equal(await passage.textContent(), earlier.text);
  assert.equal(await savedPreview.getByRole('button', { name: 'Create statement from selection', exact: true }).count(), 0);
  await passage.evaluate(node => {
    const range = document.createRange();
    range.selectNodeContents(node);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
  });
  await savedPreview.getByRole('button', { name: 'Create cited evidence on current board', exact: true }).click();
  await page.locator('[data-card]').filter({ hasText: earlier.text }).waitFor();
  await page.evaluate(() => window.flushProject());
  const saved = JSON.parse(await readFile(join(directory, 'project.json'), 'utf8'));
  const excerptCard = saved.evidence.find(item => item.text === earlier.text);
  assert.equal(excerptCard.private, true);
  assert.equal(saved.sources.find(item => item.id === excerptCard.citations[0].sourceId).gumshoeJobPrivate, true);
  console.log('PASS Watson submits the exact capture, marking reviewed leaves proposals pending, and explicit application preserves the citation');
} finally {
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
