import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {chromium} from 'playwright';
import storage from '../electron/storage.cjs';
import {sampleProject} from '../src/core.mjs';
import {createResearchMonitor, recordResearchMonitorResult, recordWebSearch} from '../src/web-research-model.mjs';

test('imports an Electron bundle with legacy browser Research and saves migrated data back to Electron', {timeout: 60000}, async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'lp-research-migration-'));
  const store = new storage.Store();
  t.after(async () => { await store.release(); await rm(dir, {recursive: true, force: true}); });
  const project = sampleProject();
  project.title = 'Archive investigation';
  const source = project.sources[0];
  const asset = 'assets/archive.txt';
  const bytes = Buffer.from('Original private archive fixture.');
  source.kind = 'document';
  source.asset = asset;
  const search = {backend: 'brave', query: 'County archives', domain: 'example.org', limit: 7, mode: 'web', freshness: 'week'};
  const hit = {title: 'Archive announcement', url: 'https://example.org/archives', description: 'The county archive opens on Saturday.'};
  const at = Date.parse('2026-06-15T10:30:00Z');
  recordWebSearch(project, search, [hit], at);
  const monitor = createResearchMonitor(project, {...search, title: 'Archive announcements', intervalMinutes: 45, scheduled: true}, at);
  recordResearchMonitorResult(project, monitor.id, {results: [hit]}, at + 1000);
  await store.attach(dir, project.id);
  await writeFile(path.join(dir, asset), bytes);
  const fixtureFile = path.join(dir, 'legacy.lpbundle');
  await store.exportBundle(project, fixtureFile);
  const legacy = await readFile(fixtureFile);

  const portFinder = createServer().listen(0, '127.0.0.1');
  await once(portFinder, 'listening');
  const {port} = portFinder.address();
  await new Promise((resolve, reject) => portFinder.close(error => error ? reject(error) : resolve()));
  const origin = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ['scripts/serve-web.mjs', String(port)], {
    windowsHide: true,
    env: {...process.env, LAZARUS_WEB_BIND: '127.0.0.1', WATSON_WEB_ENABLED: '', RESEARCH_WEB_ENABLED: '',
      PARITY_WEB_ENABLED: '1', PARITY_WEB_ORIGIN: origin, PARITY_WEB_WATSON_ACCESS_TOKEN: '', PARITY_WEB_RESEARCH_ACCESS_TOKEN: ''},
  });
  const exited = once(server, 'exit');
  t.after(async () => { if (server.exitCode === null) server.kill(); await exited; });
  await Promise.race([once(server.stdout, 'data'), exited.then(() => { throw Error('Web preview did not start.'); })]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({acceptDownloads: true, viewport: {width: 1440, height: 900}});
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(origin);
  await page.locator('html[data-startup-state=ready][data-web-providers=enabled]').waitFor();
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-case-action=import]').first().click()]);
  await chooser.setFiles({name: 'legacy.lpbundle', mimeType: 'application/octet-stream', buffer: legacy});
  await page.locator('#project-title').getByText(project.title, {exact: true}).waitFor();

  await page.locator('[data-panel=research-hub]').click();
  const research = page.locator('#gumshoe-jobs');
  await research.getByRole('button', {name: 'Search', exact: true}).click();
  await research.getByText('Recent searches (1)', {exact: true}).click();
  await research.getByRole('button', {name: 'View results'}).click();
  await research.getByText(hit.title, {exact: true}).waitFor();
  await research.getByRole('button', {name: 'Jobs', exact: true}).click();
  await research.getByText(monitor.title, {exact: true}).first().waitFor();
  await research.getByText('Paused', {exact: true}).last().waitFor();
  const review = research.getByRole('button', {name: 'Review', exact: true});
  assert.equal(await review.textContent(), 'Review (1)');
  await review.click();
  await research.getByText(hit.title, {exact: true}).first().waitFor();
  await research.getByRole('button', {name: 'Mark reviewed', exact: true}).click();
  await research.getByText(/Marked reviewed/).first().waitFor();

  await page.waitForFunction(() => /^Saved (locally|in this browser)$/.test(document.querySelector('#save-status').textContent));
  await page.reload();
  await page.locator('html[data-startup-state=ready][data-web-providers=enabled]').waitFor();
  const resume = page.getByRole('button', {name: `Resume ${project.title}`, exact: true});
  if (await page.locator('body').evaluate(node => node.classList.contains('case-desk-open'))) await resume.click();
  await page.locator('#project-title').getByText(project.title, {exact: true}).waitFor();
  await page.locator('#file-menu-button').click();
  await page.locator('[data-file=export]').click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-file-choice=research]').click()]);
  const output = path.join(dir, 'browser-export.lpbundle');
  await download.saveAs(output);
  const imported = await store.readBundle(output);
  assert.deepEqual(imported.project.webResearch, project.webResearch);
  assert.equal(imported.project.gumshoeJobs.jobs.length, 1);
  const [job] = imported.project.gumshoeJobs.jobs;
  assert.equal(job.discovery.limit, 7);
  assert.equal(job.paused, true);
  assert.equal(job.captures[0].reviewed, job.captures[0].versions.at(-1).hash);
  assert.deepEqual(imported.project.gumshoeJobs.searchHistory.map(row => row.query), [search.query]);
  assert.deepEqual(imported.assets.map(item => ({path: item.path, bytes: Buffer.from(item.data, 'base64')})), [{path: asset, bytes}]);
  assert.deepEqual(errors, []);
});
