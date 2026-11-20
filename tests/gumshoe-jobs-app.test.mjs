import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { _electron as electron } from 'playwright';
import { enterInvestigation } from './startup-helper.mjs';

const profile = await mkdtemp(path.join(os.tmpdir(), 'gumshoe-jobs-'));
const require = createRequire(import.meta.url);
const env = { ...process.env, TH_TEST_USERDATA: profile };
delete env.ELECTRON_RUN_AS_NODE;
let app;
try {
  app = await electron.launch({ executablePath: process.env.TH_PACKAGED_EXE || require('electron'), args: process.env.TH_PACKAGED_EXE ? [] : ['.'], env });
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await enterInvestigation(page);
  await page.getByRole('button', { name: 'Jobs', exact: true }).click();
  const jobs = page.locator('#gumshoe-jobs');
  await jobs.getByRole('button', { name: 'New job' }).click();
  await jobs.getByLabel('Job name').fill('Read a supplied note');
  await jobs.getByLabel('Task type').selectOption('capture');
  await jobs.getByLabel('Goal').fill('Keep a source record for the timeline.');
  await jobs.getByRole('button', { name: 'Add resource' }).click();
  const fields = page.locator('#input-dialog');
  await fields.getByLabel('Resource type').selectOption('text');
  await fields.getByLabel('Name', { exact: true }).fill('Depot note');
  await fields.getByLabel('URL or text excerpt').fill('The gate opened at 8 a.m. according to the depot note.');
  await fields.getByRole('button', { name: 'Add resource' }).click();
  await jobs.getByRole('button', { name: 'Save job' }).click();
  await jobs.getByRole('button', { name: 'Run now' }).click();
  await jobs.locator('.gumshoe-job-list').getByText(/1 source version ready to review/).waitFor();
  await jobs.getByRole('button', { name: 'Review findings' }).click();
  await jobs.getByRole('heading', { name: 'Depot note' }).waitFor();
  await jobs.getByRole('button', { name: 'Attach to existing evidence' }).click();
  await fields.getByLabel('Evidence card').selectOption({ index: 0 });
  await fields.getByRole('button', { name: 'Attach source' }).click();
  await jobs.getByText('Nothing waiting for review.').waitFor();
  await jobs.getByRole('button', { name: 'Back to jobs' }).click();
  await jobs.getByRole('button', { name: 'Run now' }).click();
  await jobs.locator('.gumshoe-job-list').getByText(/repeated captures skipped/).waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS Jobs editor, manual capture, existing-evidence attachment, and repeat skipping');
} finally {
  await app?.close();
  await rm(profile, { recursive: true, force: true });
}
