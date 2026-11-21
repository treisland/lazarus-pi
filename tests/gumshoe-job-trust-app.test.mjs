import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { blankProject, validateProject } from '../src/core.mjs';
import { jobsState, newJob } from '../src/gumshoe-jobs-model.mjs';
import { initializeRecordFields, setRecordField } from '../src/record-fields.mjs';
import { setSourceAssessment } from '../src/source-assessment.mjs';

const require = createRequire(import.meta.url);
const root = await mkdtemp(join(tmpdir(), 'research-trust-ipc-'));
const directory = join(root, 'case');
const project = initializeRecordFields(blankProject('Source trust fixture'));
const verification = project.recordFields.find(field => field.scope === 'source' && field.semantic === 'source-verification');
const verified = verification.options.find(option => option.semantic === 'verified');
const body = 'The saved source records a hearing date and explains the notice period.';
for (const [index, title] of ['Qualified minutes', 'Low rating minutes'].entries()) {
  const url = 'https://case-source.example/minutes-' + index;
  const source = {
    id: crypto.randomUUID(), title, kind: 'url', url, date: '', author: '', description: '',
    webCaptures: [{ title, url, requestedUrl: url, text: body,
      version: String(index + 1).repeat(64), capturedAt: '2025-11-21T12:00:00.000Z' }],
  };
  project.sources.push(source);
  setRecordField(project, 'source', source.id, verification.id, [verified.id]);
  setSourceAssessment(project, 'source', source.id, { sourceType: 'official-record', rating: index ? 2 : 5, reason: 'Reviewed fixture record.' });
}
const job = newJob({
  title: 'Assessed notices', goal: 'Capture qualified notices.', task: 'capture', output: ['capture'],
  schedule: { kind: 'manual' }, sourceRules: { verifiedOnly: true, minRating: 4 },
  resources: project.sources.map(source => ({ kind: 'source', title: source.title, value: source.id })),
  discovery: { query: 'retained query', domain: '', backend: 'brave', limit: 4 },
});
jobsState(project).jobs.push(job);
const env = { ...process.env, TH_TEST_USERDATA: join(root, 'profile'), TH_TEST_DIR: directory };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TH_TEST_GUIDED_FILES;

let app;
try {
  await mkdir(directory);
  const manifest = join(directory, 'project.json');
  await writeFile(manifest, JSON.stringify(validateProject(project)));
  app = await electron.launch({
    executablePath: process.env.TH_PACKAGED_EXE || require('electron'),
    args: process.env.TH_PACKAGED_EXE ? [] : ['.'], env,
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  await page.waitForSelector('html[data-startup-state=ready]');
  await page.locator('[data-case-action=open]').click();
  await page.waitForFunction(() => !document.body.classList.contains('case-desk-open'));
  await page.locator('[data-panel=research-hub]').click();
  const hub = page.locator('#gumshoe-jobs');
  await hub.locator('.gumshoe-job-list article').getByRole('button', { name: 'Run now', exact: true }).click();
  await hub.getByText('Source qualifications · 1 qualified · 2 skipped', { exact: true }).click();
  await hub.getByText(/Skipped · Low rating minutes · Its rating of 2 is below the minimum of 4/).waitFor();
  await hub.getByText(/Skipped · Web discovery · Verification or minimum rating requires linked saved sources/).waitFor();
  assert.equal(await page.evaluate(() => window.flushProject()), true);
  const saved = JSON.parse(await readFile(manifest, 'utf8')).gumshoeJobs.jobs[0];
  assert.equal(saved.captures.length, 1);
  assert.equal(saved.captures[0].title, 'Qualified minutes');
  assert.equal(saved.captures[0].versions[0].text, body);
  assert.equal(saved.discovery.query, 'retained query');
  assert.equal(saved.runs[0].qualifications.skipped, 2);
  console.log('PASS Jobs IPC reads authoritative saved source assessments and persists capture and skip reasons');
} finally {
  await app?.close();
  await rm(root, { recursive: true, force: true });
}
