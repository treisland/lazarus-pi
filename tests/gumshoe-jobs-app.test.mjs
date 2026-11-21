import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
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
  await jobs.getByText('Save pages, feeds, or transcripts. No analysis model is needed.').waitFor();
  await jobs.getByLabel(/^Schedule/).selectOption('interval');
  await jobs.getByLabel(/^Every$/).fill('2');
  await jobs.getByLabel('Time unit').selectOption('hours');
  await jobs.getByLabel('Goal').fill('Keep a source record for the timeline.');
  await jobs.getByRole('button', { name: 'Add resource' }).click();
  const fields = page.locator('#input-dialog');
  await fields.getByLabel('Resource type').selectOption('text');
  await fields.getByLabel('Name', { exact: true }).fill('Depot note');
  await fields.getByLabel('URL or text excerpt').fill('The gate opened at 8 a.m. according to the depot note.');
  await fields.getByRole('button', { name: 'Add resource' }).click();
  await jobs.getByRole('button', { name: 'Save job' }).click();
  await jobs.getByText('Every 2 hours', { exact: true }).waitFor();
  await jobs.locator('.gumshoe-job-list').getByRole('button', { name: 'Run now' }).click();
  await jobs.locator('.gumshoe-job-detail').getByText(/1 source version ready to review/).waitFor();
  const activity = jobs.locator('.watson-latest-run').getByText('Activity log', { exact: true });
  assert.equal(await activity.locator('..').getAttribute('open'), null);
  await activity.click();
  await jobs.locator('.gumshoe-job-detail').getByText('Manual run started', { exact: true }).waitFor();
  await jobs.locator('.gumshoe-job-detail').getByText('Checking resource 1 of 1 · Depot note', { exact: true }).waitFor();
  await jobs.getByRole('button', { name: 'Needs review (1)', exact: true }).click();
  assert.equal(await jobs.getByRole('button', { name: 'Needs review (1)', exact: true }).getAttribute('aria-pressed'), 'true');
  await jobs.getByRole('button', { name: 'Review 1', exact: true }).click();
  await jobs.getByRole('heading', { name: 'Depot note' }).waitFor();
  await jobs.getByText('More actions', { exact: true }).click();
  await jobs.getByRole('button', { name: 'Attach to existing evidence' }).click();
  await fields.getByLabel('Evidence card').selectOption({ index: 0 });
  await fields.getByRole('button', { name: 'Attach source' }).click();
  await jobs.getByText('Nothing waiting for review.').waitFor();
  await jobs.getByText('Citation attached to evidence.', { exact: true }).waitFor();
  await jobs.getByRole('button', { name: 'Back to jobs' }).click();
  await jobs.getByText('No jobs in this view.', { exact: true }).waitFor();
  await jobs.getByRole('button', { name: 'All jobs (1)', exact: true }).click();
  await jobs.locator('.gumshoe-job-list').getByRole('button', { name: 'Run now' }).click();
  await jobs.locator('.gumshoe-job-detail').getByText(/repeated captures skipped/).waitFor();
  await page.evaluate(() => window.desktop.saveGumshoeConnection({ provider: 'firecrawl', key: 'fixture-key' }));
  await app.evaluate(({ ipcMain, nativeImage }) => {
    ipcMain.removeHandler('evidence:link-preview');
    ipcMain.handle('evidence:link-preview', (_event, url) => url === 'https://example.com/notice' ? {
      title: 'Official county permit notice',
      image: { type: 'image/png', bytes: nativeImage.createFromBitmap(Buffer.from([160, 145, 38, 255]), { width: 1, height: 1 }).toPNG() },
    } : {});
    ipcMain.removeHandler('source:youtube-title');
    ipcMain.handle('source:youtube-title', (_event, id) => id === 'zyxwvutsrqp' ? 'Council hearing video' : 'Vendor video');
    const original = global.fetch;
    global.fetch = (url, options) => {
      if (String(url) !== 'https://api.firecrawl.dev/v2/search') return original(url, options);
      const query = JSON.parse(options.body);
      if (query.tbs !== 'qdr:h' || query.query !== 'announcements') return Promise.resolve(new Response('', { status: 400 }));
      return Promise.resolve(Response.json({ data: { web: [{ url: 'https://example.com/notice', title: 'County notice', description: '# New filing [Read more](https://example.com/details)' }, { url: 'https://www.youtube.com/watch?v=zyxwvutsrqp', title: 'Video result', description: 'Meeting recording' }] } }));
    };
  });
  await jobs.getByRole('button', { name: 'Search the web' }).click();
  await jobs.getByLabel(/^Search provider/).selectOption('firecrawl');
  await jobs.getByLabel('Search query').fill('announcements');
  await jobs.getByLabel('Time window').selectOption('hour');
  await jobs.getByRole('button', { name: 'Search now' }).click();
  await jobs.getByRole('button', { name: 'Official county permit notice', exact: true }).waitFor();
  assert.equal(await jobs.getByLabel('Job name').isVisible(), false);
  await jobs.getByRole('button', { name: 'Grid', exact: true }).click();
  assert.equal(await jobs.locator('.watson-result-items').getAttribute('data-layout'), 'grid');
  await jobs.getByRole('button', { name: 'List', exact: true }).click();
  assert.equal(await jobs.locator('.watson-result-items').getAttribute('data-layout'), 'list');
  assert.equal(await jobs.locator('.watson-result-copy p').first().textContent(), 'New filing Read more');
  await jobs.getByRole('button', { name: 'Council hearing video', exact: true }).waitFor();
  assert.match(await jobs.locator('.watson-search-result').nth(1).locator('img').getAttribute('src'), /i.ytimg.com\/vi\/zyxwvutsrqp/);
  await jobs.locator('.watson-search-result').first().locator('img[src^="data:image/jpeg"]').waitFor();
  assert.equal(await jobs.locator('.watson-search').evaluate(node => node.scrollWidth <= node.clientWidth), true);
  const resultRow = jobs.locator('.watson-search-result').first();
  await resultRow.getByRole('button', { name: 'Save to Sources' }).click();
  await resultRow.getByText('Saved to Sources', { exact: true }).waitFor();
  await resultRow.getByRole('button', { name: 'View source' }).waitFor();
  const more = resultRow.locator('summary');
  await more.click();
  await resultRow.getByRole('button', { name: 'Add to this job' }).click();
  await jobs.getByText('1 source selected for job').waitFor();
  await resultRow.getByRole('button', { name: /Remove .* from job/ }).click();
  assert.equal(await jobs.getByText('1 source selected for job').isVisible(), false);
  await more.click();
  await resultRow.getByRole('button', { name: 'Add to this job' }).click();
  await jobs.getByLabel('Approved domain').fill('example.com');
  await jobs.getByRole('button', { name: 'Search now' }).click();
  await jobs.getByRole('button', { name: 'Monitor this search' }).click();
  assert.equal(await jobs.getByLabel(/^Schedule/).inputValue(), 'interval');
  await jobs.getByRole('button', { name: 'Save job' }).click();
  await jobs.getByRole('button', { name: 'announcements', exact: true }).waitFor();
  await jobs.getByRole('button', { name: 'Edit job', exact: true }).click();
  await jobs.getByLabel('Search query').waitFor();
  const sectionOrder = await jobs.locator('.gumshoe-job-editor').evaluate(form => [...form.children].map(section => section.querySelector('summary, h3')?.textContent));
  assert.deepEqual(sectionOrder.slice(0, 3), ['Web search', 'Job settings', 'Watched sources']);
  assert.equal(await jobs.locator('.watson-job-analysis select').first().isVisible(), false);
  await jobs.getByText('Outputs and model', { exact: true }).click();
  await jobs.locator('.watson-job-analysis select').first().waitFor();
  await jobs.getByRole('button', { name: 'Cancel', exact: true }).click();

  await app.evaluate(() => {
    const original = global.fetch;
    const dns = process.getBuiltinModule('node:dns').promises;
    const lookup = dns.lookup;
    dns.lookup = (host, options) => host === 'www.youtube.com'
      ? Promise.resolve([{ address: '142.250.72.206', family: 4 }]) : lookup(host, options);
    global.fetch = (url, options) => {
      const address = String(url);
      if (address.startsWith('https://www.youtube.com/oembed?')) return Promise.resolve(Response.json({ title: 'Vendor video' }));
      if (address === 'https://api.firecrawl.dev/v2/scrape') {
        const { url: sourceURL } = JSON.parse(options.body);
        return Promise.resolve(Response.json({ data: { metadata: { title: 'Vendor video', sourceURL },
          markdown: '# Vendor video\n\n## Description\nA briefing\n\n## Transcript\n\n[00:15] The first release is Tuesday.' } }));
      }
      return original(url, options);
    };
  });
  await jobs.getByRole('button', { name: 'Close', exact: true }).click();
  await page.evaluate(() => {
    const viewport = document.querySelector('#viewport');
    viewport.focus();
    const data = new DataTransfer();
    data.setData('text/plain', 'https://youtu.be/abcdefghijk?t=15');
    viewport.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, clipboardData: data }));
  });
  const videoCard = page.locator('#cards-layer .evidence-card').filter({ hasText: 'Vendor video' });
  await videoCard.locator('h3').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Watch for transcript' }).click();
  assert.equal(await jobs.getByLabel('Job name').inputValue(), 'Watch transcript · Vendor video');
  assert.equal(await jobs.getByLabel('Task type').inputValue(), 'capture');
  await jobs.getByText(/YouTube transcript.*Firecrawl/).waitFor();
  await jobs.getByRole('button', { name: 'Save job' }).click();
  await jobs.getByRole('button', { name: 'Run now · Watch transcript · Vendor video', exact: true }).click();
  await jobs.locator('.gumshoe-job-detail').getByText(/Transcript ready/).waitFor();
  await jobs.locator('.gumshoe-job-list article').filter({ hasText: 'Watch transcript · Vendor video' }).getByRole('button', { name: 'Review 1', exact: true }).click();
  await jobs.getByRole('button', { name: 'Save transcript' }).click();
  await jobs.getByText('Nothing waiting for review.').waitFor();
  await jobs.getByRole('button', { name: 'Close', exact: true }).click();
  await page.evaluate(() => window.flushProject());
  const { path: projectPath } = JSON.parse(await readFile(path.join(profile, 'last-draft.json'), 'utf8'));
  const saved = JSON.parse(await readFile(path.join(projectPath, 'project.json'), 'utf8'));
  const monitor = saved.gumshoeJobs.jobs.find(job => job.title === 'announcements');
  assert.deepEqual(monitor.discovery, { backend: 'firecrawl', query: 'announcements', domain: 'example.com', limit: 10, mode: 'web', freshness: 'hour' });
  assert.deepEqual(monitor.output, ['capture']);
  assert.equal(monitor.resources[0].title, 'Official county permit notice');
  const searchSources = saved.sources.filter(source => source.url === 'https://example.com/notice');
  assert.equal(searchSources.length, 1);
  assert.equal(searchSources[0].title, 'Official county permit notice');
  assert.ok(searchSources[0].linkPreview.thumbnail);
  const transcript = saved.sources.find(item => item.youtubeTranscript?.includes('The first release is Tuesday'));
  const evidence = saved.evidence.find(item => item.title === 'Vendor video');
  assert(evidence.citations.some(item => item.sourceId === transcript.id));
  assert.deepEqual(errors, []);
  console.log('PASS Jobs editor, manual capture, existing-evidence attachment, and repeat skipping');
} finally {
  await app?.close();
  await rm(profile, { recursive: true, force: true });
}
