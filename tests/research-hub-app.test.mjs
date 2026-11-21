import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright';
import { blankProject, validateProject } from '../src/core.mjs';
import { jobsState, newJob, recordJobRun } from '../src/gumshoe-jobs-model.mjs';

const require = createRequire(import.meta.url);
const root = await mkdtemp(path.join(os.tmpdir(), 'research-hub-test-'));
const directory = path.join(root, 'case');
const file = path.join(directory, 'project.json');
const env = { ...process.env, TH_TEST_USERDATA: path.join(root, 'profile'), TH_TEST_DIR: directory };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TH_TEST_GUIDED_FILES;

const project = blankProject('Riverside permits');
const oldDate = '2025-11-20T12:00:00.000Z';
const latestDate = '2025-11-21T12:00:00.000Z';
const previousPassage = 'The hearing is scheduled for November 26.';
const revisedPassage = 'The hearing was moved to December 3.';
const register = 'County permit register';
const fullTitle = 'County hearing notice for the permit amendments submitted along the East Riverside waterfront and reviewed by the regional planning authority';
const articleText = 'The planning authority will hear the waterfront permit amendments in December. Neighboring residents can submit written comments for the public record.';

function addCaptureJob(title, interval) {
  const job = newJob({
    title, goal: 'Keep a source record for the case.', task: 'capture', output: ['capture'],
    schedule: interval ? { kind: 'interval', every: 6, unit: 'hours' } : { kind: 'manual' },
    resources: [{ kind: 'text', title: 'Initial note', value: 'Capture the underlying permit notice.' }],
  });
  jobsState(project).jobs.push(job);
  return job;
}

function capture(job, number, title, text, at) {
  return {
    url: 'https://example.com/permit/' + number, title, text, at, private: false,
    hash: job.id + '-' + number + '-' + at,
  };
}

function runFixture(job, captures, at) {
  recordJobRun(job, { captures, checked: captures.length, errors: [] }, Date.parse(at));
}

const county = addCaptureJob('County notices', true);
const council = addCaptureJob('Council hearings', false);
const appeals = addCaptureJob('Permit appeals', false);
runFixture(county, [
  capture(county, 1, register, previousPassage, oldDate),
  capture(county, 2, 'Earlier permit notice', 'This first run had a separate permit notice.', oldDate),
], oldDate);
county.captures[0].reviewed = county.captures[0].versions[0].hash;
runFixture(county, [
  capture(county, 1, register, revisedPassage, latestDate),
  ...Array.from({ length: 17 }, (_, index) =>
    capture(county, index + 3, index === 1 ? fullTitle : 'County filing ' + (index + 3), 'County filing awaiting review.', latestDate)),
], latestDate);
runFixture(council, [
  capture(council, 1, 'Register cited in the hearing', 'The council referred to the same URL in its hearing.', latestDate),
  ...Array.from({ length: 14 }, (_, index) =>
    capture(council, index + 100, index ? 'Council record ' + (index + 1) : 'County filing 3',
      'Council record awaiting review.', latestDate)),
], latestDate);
runFixture(appeals, [
  capture(appeals, 999, 'Appeal hearing notice', 'Appeal hearing notice', latestDate),
], latestDate);
county.nextRunAt = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();

let app;
try {
  await mkdir(directory);
  await writeFile(file, JSON.stringify(validateProject(project)));
  app = await electron.launch({ executablePath: process.env.TH_PACKAGED_EXE || require('electron'), args: process.env.TH_PACKAGED_EXE ? [] : ['.'], env });
  const page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await app.evaluate(({ ipcMain, nativeImage }, fixture) => {
    ipcMain.removeHandler('evidence:link-preview');
    ipcMain.handle('evidence:link-preview', (_event, url) => url === 'https://example.com/permit/4' ? {
      title: 'Planning council chamber',
      image: { type: 'image/png', bytes: nativeImage.createFromBitmap(Buffer.from([160, 145, 38, 255]), { width: 1, height: 1 }).toPNG() },
    } : {});
    globalThis.researchOpenedURLs = [];
    globalThis.researchArticleRequests = [];
    ipcMain.removeHandler('research:open-url');
    ipcMain.handle('research:open-url', (_event, url) => { globalThis.researchOpenedURLs.push(url); });
    ipcMain.removeHandler('source:capture');
    ipcMain.handle('source:capture', (_event, request) => {
      globalThis.researchArticleRequests.push(request);
      if (request.url !== 'https://example.com/permit/4') throw new Error('This publisher does not provide article text.');
      return {
        url: request.url, title: fixture.title, text: fixture.text, capturedAt: '2025-11-22T12:00:00.000Z',
        version: 'e'.repeat(64), links: [],
      };
    });
  }, { title: fullTitle, text: articleText });
  await page.waitForSelector('html[data-startup-state=ready]');
  await page.locator('[data-case-action=open]').click();
  await page.waitForFunction(() => document.querySelector('#project-title').textContent === 'Riverside permits' && !document.body.classList.contains('case-desk-open'));
  await page.locator('[data-panel=research-hub]').click();

  const hub = page.locator('#gumshoe-jobs');
  const review = hub.getByRole('button', { name: 'Review', exact: true });
  const queue = hub.locator('.research-capture-list');
  const detail = hub.locator('[data-capture-key]');
  const jobFilter = hub.getByLabel('Filter by job');
  const mark = hub.getByRole('button', { name: 'Mark reviewed', exact: true });
  const save = hub.getByRole('button', { name: 'Save to Sources', exact: true });
  await review.click();
  await hub.getByText('35 sources to review', { exact: true }).waitFor();
  assert.equal(await queue.getByRole('button').count(), 35);
  assert.equal(await detail.count(), 1);
  assert.equal(await mark.count(), 1);
  assert.equal(await save.count(), 1);
  const layouts = hub.getByRole('group', { name: 'Review layout' });
  assert.equal(await queue.getAttribute('data-layout'), 'compact');
  await queue.getByRole('button', { name: /Appeal hearing notice/ }).click();
  await detail.getByRole('heading', { name: 'Headline only', exact: true }).waitFor();
  await detail.getByRole('button', { name: 'Open original', exact: true }).waitFor();
  await detail.locator('.research-inline-preview').getByText('example.com', { exact: true }).waitFor();
  await queue.getByRole('button', { name: new RegExp(fullTitle) }).click();
  const fullTitleHeading = detail.getByRole('heading', { name: fullTitle, exact: true });
  await fullTitleHeading.waitFor();
  assert.equal(await fullTitleHeading.evaluate(heading => heading.scrollWidth <= heading.clientWidth
    && getComputedStyle(heading).webkitLineClamp === 'none'), true);
  for (const layout of ['List', 'Grid', 'Compact']) {
    const viewButton = layouts.getByRole('button', { name: layout, exact: true });
    await viewButton.click();
    assert.equal(await viewButton.getAttribute('aria-pressed'), 'true');
    assert.equal(await queue.getAttribute('data-layout'), layout.toLowerCase());
    assert.equal(await queue.getByRole('button').count(), 35);
    await fullTitleHeading.waitFor();
  }
  const inlinePreview = detail.locator('.research-inline-preview');
  await inlinePreview.locator('img').waitFor();
  const openOriginal = detail.getByRole('button', { name: 'Open original', exact: true });
  await openOriginal.click();
  assert.deepEqual(await app.evaluate(() => globalThis.researchOpenedURLs), ['https://example.com/permit/4']);
  assert.deepEqual(await app.evaluate(() => globalThis.researchArticleRequests), []);
  await detail.getByRole('button', { name: 'Fetch article text', exact: true }).click();
  await detail.getByRole('heading', { name: 'Captured article', exact: true }).waitFor();
  await detail.getByText(articleText, { exact: true }).first().waitFor();
  assert.deepEqual(await app.evaluate(() => globalThis.researchArticleRequests.map(({ url, discover, origin, textOnly }) => ({
    url, discover, origin, textOnly,
  }))), [{ url: 'https://example.com/permit/4', discover: false, origin: 'https://example.com', textOnly: true }]);
  await fullTitleHeading.waitFor();
  await queue.getByRole('button', { name: /Register cited in the hearing/ }).click();
  await detail.getByRole('heading', { name: 'Register cited in the hearing', exact: true }).waitFor();
  await queue.getByRole('button', { name: /County permit register/ }).click();
  await detail.getByRole('heading', { name: register, exact: true }).waitFor();
  await detail.getByRole('heading', { name: 'Captured excerpt', exact: true }).waitFor();
  await detail.getByText(previousPassage, { exact: true }).first().waitFor();
  await detail.getByText(revisedPassage, { exact: true }).first().waitFor();
  await detail.getByRole('button', { name: 'Fetch article text', exact: true }).click();
  await detail.getByRole('status').filter({ hasText: 'Article text could not be fetched. Open the original to read the page.' }).waitFor();
  await detail.getByText(revisedPassage, { exact: true }).first().waitFor();
  await openOriginal.click();
  assert.deepEqual(await app.evaluate(() => globalThis.researchOpenedURLs),
    ['https://example.com/permit/4', 'https://example.com/permit/1']);
  const capturedVersion = detail.getByLabel('Captured version');
  await capturedVersion.selectOption({ index: 1 });
  assert.equal(await mark.isDisabled(), true);
  await capturedVersion.selectOption({ index: 0 });
  assert.equal(await mark.isEnabled(), true);

  await hub.getByRole('button', { name: 'Back to jobs' }).click();
  const job = hub.locator('.gumshoe-job-list article').filter({ hasText: 'County notices' });
  const countyCheck = hub.getByRole('checkbox', { name: 'Select County notices for review' });
  const councilCheck = hub.getByRole('checkbox', { name: 'Select Council hearings for review' });
  const appealsCheck = hub.getByRole('checkbox', { name: 'Select Permit appeals for review' });
  await hub.getByRole('button', { name: 'Council hearings', exact: true }).click();
  await countyCheck.check();
  await councilCheck.check();
  await hub.getByRole('button', { name: 'Review 2 selected jobs', exact: true }).click();
  assert.equal(await queue.getByRole('button').count(), 34);
  assert.equal(await queue.getByRole('button', { name: /Appeal hearing notice/ }).count(), 0);
  await layouts.getByRole('button', { name: 'Grid', exact: true }).click();
  await hub.getByRole('button', { name: 'Back to jobs' }).click();
  await review.click();
  assert.equal(await queue.getAttribute('data-layout'), 'grid');
  assert.equal(await queue.getByRole('button').count(), 34);
  await layouts.getByRole('button', { name: 'Compact', exact: true }).click();
  await queue.getByRole('button', { name: /County filing 3 Council hearings/ }).click();
  await detail.getByText('Council record awaiting review.').first().waitFor();
  await queue.getByRole('button', { name: /County filing 3 County notices/ }).click();
  await detail.getByText('County filing awaiting review.').first().waitFor();
  await jobFilter.selectOption({ label: 'All jobs' });
  assert.equal(await queue.getByRole('button').count(), 35);
  await jobFilter.selectOption({ label: 'Selected jobs (2)' });
  assert.equal(await queue.getByRole('button').count(), 34);
  await hub.getByRole('button', { name: 'Back to jobs' }).click();
  await hub.locator('.gumshoe-job-detail').getByRole('heading', { name: 'Council hearings', exact: true }).waitFor();
  assert.equal(await countyCheck.isChecked(), true);
  assert.equal(await councilCheck.isChecked(), true);
  assert.equal(await appealsCheck.isChecked(), false);
  await hub.getByRole('button', { name: 'Clear selection' }).click();
  assert.equal(await countyCheck.isChecked(), false);
  assert.equal(await councilCheck.isChecked(), false);
  const allCheck = hub.getByRole('checkbox', { name: 'Select all visible jobs with findings' });
  await allCheck.check();
  assert.equal(await appealsCheck.isChecked(), true);
  await allCheck.uncheck();
  assert.equal(await appealsCheck.isChecked(), false);

  await job.getByRole('button', { name: 'County notices', exact: true }).click();
  const latest = hub.locator('.watson-latest-run').getByRole('button', { name: 'Review latest run (18)', exact: true });
  await latest.click();
  assert.equal(await jobFilter.inputValue(), county.id);
  assert.equal(await hub.getByLabel('Filter by run').inputValue(), latestDate);
  assert.equal(await queue.getByRole('button').count(), 18);
  await hub.getByRole('button', { name: 'Back to jobs' }).click();
  await job.getByRole('button', { name: 'Review 19', exact: true }).click();
  assert.equal(await jobFilter.inputValue(), county.id);
  assert.equal(await queue.getByRole('button').count(), 19);
  await hub.getByLabel('Filter by run').selectOption(latestDate);
  assert.equal(await queue.getByRole('button').count(), 18);
  await hub.getByLabel('Filter by run').selectOption('');
  assert.equal(await queue.getByRole('button').count(), 19);
  const findSource = hub.getByRole('searchbox', { name: 'Find a source' });
  await findSource.fill('county permit register');
  assert.equal(await queue.getByRole('button').count(), 1);
  await findSource.clear();
  assert.equal(await queue.getByRole('button').count(), 19);
  await queue.getByRole('button', { name: /County permit register/ }).click();
  await save.click();
  await hub.getByText('Source saved to Sources.', { exact: true }).waitFor();
  assert.equal(await jobFilter.inputValue(), county.id);
  assert.equal(await queue.getByRole('button').count(), 18);
  assert.equal(await detail.count(), 1);
  assert.equal(await detail.getByRole('heading', { name: register, exact: true }).count(), 0);
  assert.equal(await queue.locator('[aria-current=true]').evaluate(row => row === document.activeElement), true);

  await mark.click();
  await hub.getByText('Source marked reviewed.', { exact: true }).waitFor();
  assert.equal(await jobFilter.inputValue(), county.id);
  assert.equal(await queue.getByRole('button').count(), 17);
  await hub.getByRole('button', { name: 'Back to jobs' }).click();
  await hub.locator('.gumshoe-job-detail').getByRole('heading', { name: 'County notices', exact: true }).waitFor();
  await hub.getByRole('button', { name: 'Permit appeals', exact: true }).click();
  const archive = hub.locator('.gumshoe-job-detail').getByRole('button', { name: 'Archive job', exact: true });
  let warning;
  page.once('dialog', async dialog => {
    warning = dialog.message();
    await dialog.dismiss();
  });
  await archive.click();
  assert.match(warning, /1 source is awaiting review/);
  await appealsCheck.waitFor();
  page.once('dialog', dialog => dialog.accept());
  await archive.click();
  const archivedJob = hub.locator('.gumshoe-job-list article').filter({ hasText: 'Permit appeals' });
  await archivedJob.getByRole('button', { name: 'Review 1', exact: true }).waitFor();
  await archivedJob.locator('summary').click();
  await archivedJob.getByRole('button', { name: 'Restore job', exact: true }).click();
  await appealsCheck.waitFor();
  await page.evaluate(() => window.flushProject());
  const saved = JSON.parse(await readFile(file, 'utf8'));
  const savedRegister = saved.sources.filter(source => source.title === register);
  assert.equal(savedRegister.length, 1);
  assert.match(savedRegister[0].description, /December 3/);
  assert.equal(saved.sources.length, 1, 'Mark reviewed should not save a source');
  const savedContext = saved.gumshoeJobs.jobs.find(job => job.id === county.id)
    .captures.find(capture => capture.title === fullTitle).versions.at(-1);
  assert.equal(savedContext.contentKind, 'article');
  assert.equal(savedContext.text, articleText);
  assert.deepEqual(errors, []);
  console.log('PASS Research workspace handles 35 sources, three layouts, combined filters, inline previews, article retrieval and fallback, and review decisions');
} finally {
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
