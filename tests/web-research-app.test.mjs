import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {chromium} from 'playwright';
import {readWebBundle} from '../src/web-bundle.mjs';
import storage from '../electron/storage.cjs';
import {boardControl} from './startup-helper.mjs';

const token = 'test_access_token_for_research_123456';
const resultURL = 'https://example.org/register';
const trackedURL = resultURL + '?utm_source=provider';
const query = 'harbor register';
const articleText = 'Sample article text. <img src="https://private.invalid/embedded">';

async function startPreview(t, settings = () => ({})) {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const {port} = probe.address();
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  const origin = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, ['scripts/serve-web.mjs', String(port)], {
    windowsHide: true, env: {...process.env, RESEARCH_WEB_ENABLED: '', WATSON_WEB_ENABLED: '', ...settings(origin)},
  });
  const exited = once(child, 'exit');
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited;
  });
  await Promise.race([
    once(child.stdout, 'data'),
    exited.then(([code]) => { throw Error('Web preview failed with code ' + code); }),
  ]);
  return origin + '/';
}

test('the shared server enforces distinct Watson and Research access tokens', async t => {
  const watsonToken = 'test_access_token_for_watson_12345678';
  const duplicate = spawn(process.execPath, ['scripts/serve-web.mjs'], {windowsHide: true, env: {
    ...process.env, WATSON_WEB_ENABLED: '1', RESEARCH_WEB_ENABLED: '1',
    WATSON_WEB_ACCESS_TOKEN: token, RESEARCH_WEB_ACCESS_TOKEN: token,
  }});
  let diagnostic = '';
  duplicate.stderr.on('data', chunk => { diagnostic += chunk; });
  const [code] = await once(duplicate, 'close');
  assert.equal(code, 1);
  assert.match(diagnostic, /Configure different access tokens/);
  assert(!diagnostic.includes(token));

  const url = await startPreview(t, origin => ({
    WATSON_WEB_ENABLED: '1', WATSON_WEB_ORIGIN: origin, WATSON_WEB_ACCESS_TOKEN: watsonToken,
    WATSON_WEB_PROVIDER: 'ollama', WATSON_WEB_MODEL: 'fixture',
    RESEARCH_WEB_ENABLED: '1', RESEARCH_WEB_ORIGIN: origin, RESEARCH_WEB_ACCESS_TOKEN: token,
    RESEARCH_WEB_BRAVE_KEY: 'fixture',
  }));
  const origin = new URL(url).origin;
  for (const [resource, accessToken] of [['watson/ask', token], ['research/search', watsonToken]]) {
    const result = await fetch(url + 'api/' + resource, {method: 'POST', headers: {
      Origin: origin, Authorization: 'Bearer ' + accessToken, 'Content-Type': 'application/json',
    }, body: '{}'});
    assert.equal(result.status, 401);
  }
  for (const service of ['watson', 'research']) {
    const status = await fetch(url + 'api/' + service + '/status');
    assert.equal((await status.json()).available, true);
  }
});

async function openResearch(page) {
  await (await boardControl(page, '[data-panel=research-hub]', 'navigation')).click();
  return page.locator('#web-research');
}

test('serves Research with explicit search and capture, case-local monitoring, and portable review', {timeout: 90000}, async t => {
  const url = await startPreview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true});
  const sent = [], external = [], errors = [];
  let failMonitor = false;
  await context.route('**/*', async route => {
    const request = route.request(), target = new URL(request.url());
    if (target.origin !== new URL(url).origin) {
      external.push(request.url());
      return route.abort();
    }
    if (target.pathname === '/api/research/status') {
      return route.fulfill({json: {available: true, providers: ['firecrawl'], capture: true}});
    }
    if (!['/api/research/search', '/api/research/capture'].includes(target.pathname)) return route.continue();
    const body = request.postDataJSON();
    sent.push({path: target.pathname, body, authorization: request.headers().authorization});
    if (target.pathname.endsWith('/capture')) {
      return route.fulfill({json: {
        url: resultURL, title: 'Harbor register article', text: articleText,
        capturedAt: '2026-11-22T12:00:00Z', version: 'a'.repeat(64),
      }});
    }
    if (failMonitor) return route.fulfill({status:503,json:{error:'Provider temporarily unavailable.'}});
    const searches = sent.filter(entry => entry.path.endsWith('/search')).length;
    return route.fulfill({json: {
      results: [{url: trackedURL, title: 'Harbor register', description: searches >= 3 ? 'Changed search excerpt.' : 'Original search excerpt.',
        reportedDate: '', captureTicket: 'fixture-ticket'}], matches: 1, limitReached: false,
    }});
  });
  const page = await context.newPage();
  page.on('dialog', dialog => dialog.accept());
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  await page.locator('html[data-startup-state=ready]').waitFor();
  await page.getByRole('button', {name: 'Explore sample case'}).click();
  await page.locator('body:not(.case-desk-open)').waitFor();
  assert.equal(await page.locator('#web-watson-toggle').count(), 0);
  await page.clock.install();
  const hub = await openResearch(page);
  await hub.locator('select[name=backend] option[value=firecrawl]').waitFor({state: 'attached', timeout: 8000}).catch(async error => {
    throw Error('Research provider did not load. ' + await hub.innerText() + ' ' + errors.join(' '), {cause: error});
  });
  await hub.getByLabel('Research access token').fill(token);
  await hub.getByLabel('Search query').fill(query);
  await hub.getByLabel('Domain (optional)').fill('example.org');
  assert.equal(sent.length, 0);
  await hub.getByRole('button', {name: 'Search now', exact: true}).click();
  const results = hub.getByRole('region', {name: 'Search results', exact: true});
  await results.getByText('Original search excerpt.').waitFor();
  assert.deepEqual(sent[0].body, {backend: 'firecrawl', query, domain: 'example.org', limit: 10, mode: 'web', freshness: 'any'});
  await results.getByRole('button', {name: 'Fetch article text', exact: true}).click();
  await hub.getByText(articleText, {exact: true}).waitFor();
  assert.equal(await hub.locator('img').count(), 0);
  assert.deepEqual(sent[1].body, {url: trackedURL, ticket: 'fixture-ticket'});
  await hub.getByRole('button', {name: 'Save captured article to Sources'}).click();
  await hub.getByText('Captured article saved to Sources.', {exact: false}).waitFor();

  await results.getByRole('button', {name: 'Save as monitor…'}).click();
  const dialog = page.getByRole('dialog', {name: 'Save search as monitor'});
  await dialog.getByLabel('Monitor name').fill('Harbor follow-up');
  await dialog.getByLabel('Check interval in minutes').fill('15');
  await dialog.getByLabel('Schedule this query while the case is open').check();
  await dialog.getByRole('button', {name: 'Save monitor'}).click();
  const monitors = hub.getByRole('region', {name: 'Monitors', exact: true});
  await monitors.getByRole('button', {name: 'Run now'}).click();
  await hub.getByText(/findings ready to review/).waitFor();
  await page.clock.fastForward(16 * 60 * 1000);
  assert.equal(sent.filter(entry => entry.path.endsWith('/search')).length, 2, 'Scheduled runs require explicit session activation.');
  await hub.getByRole('button', {name: 'Enable scheduled checks in this session'}).click();
  const scheduleReview = page.getByRole('dialog', {name: 'Review scheduled searches'});
  await scheduleReview.getByText(/Firecrawl.*harbor register.*Domain example.org/).waitFor();
  assert.equal(sent.filter(entry => entry.path.endsWith('/search')).length, 2, 'Reviewing a schedule is not approval.');
  await scheduleReview.getByRole('button', {name: 'Approve scheduled searches'}).click();
  await page.clock.fastForward(30000);
  await hub.getByRole('button', {name: 'Review', exact: true}).click();
  const review = hub.getByRole('region', {name: 'Research review'});
  const changed = review.locator('article').filter({hasText: 'Changed search excerpt.'});
  await changed.waitFor();
  assert.equal(await changed.getByText('Previous excerpt').count(), 1);
  await changed.getByText(/^Changed result · Harbor follow-up/).waitFor();
  await changed.getByRole('button', {name: 'Mark reviewed'}).click();
  await changed.waitFor({state: 'hidden'});
  await review.getByLabel('Finding status').selectOption('reviewed');
  await changed.getByText('Reviewed', {exact: true}).waitFor();
  assert(sent.every(entry => entry.authorization === 'Bearer ' + token));

  const bell = page.locator('#workspace-alerts-button');
  assert.match(await bell.getAttribute('aria-label'), /none need attention/);
  await hub.getByRole('button', {name:'Monitors',exact:true}).click();
  failMonitor = true;
  await monitors.getByRole('button', {name:'Run now'}).click();
  await page.waitForFunction(() => document.querySelector('#workspace-alerts-button').getAttribute('aria-label').includes('1 alert needs attention'));
  await page.locator('[data-panel=board]').click();
  await bell.click();
  await page.locator('#workspace-alerts').getByRole('button',{name:'Open monitor'}).click();
  assert.equal(await monitors.locator('article').evaluate(tile=>document.activeElement===tile),true);
  failMonitor = false;
  await monitors.getByRole('button', {name:'Run now'}).click();
  await page.waitForFunction(() => document.querySelector('#workspace-alerts-button').getAttribute('aria-label').includes('none need attention'));


  await page.locator('#file-menu-button').click();
  await page.locator('[data-file=export]').click();
  const download = page.waitForEvent('download');
  await page.locator('[data-file-choice=research]').click();
  const bundleFile = await (await download).path();
  const contents = await readFile(bundleFile);
  const {project} = await readWebBundle(new Blob([contents]));
  assert.equal(project.webResearch.recentSearches.length, 1);
  assert.equal(project.webResearch.monitors[0].title, 'Harbor follow-up');
  assert(project.webResearch.findings.some(row => row.description === 'Changed search excerpt.' && row.state === 'reviewed'));
  assert.equal(project.sources.find(source => source.url === resultURL).webCaptures[0].text, articleText);
  assert(!contents.includes(Buffer.from(token)));
  assert(!contents.includes(Buffer.from('fixture-ticket')));
  const desktop = await new storage.Store().readBundle(bundleFile);
  assert.deepEqual(desktop.project.webResearch, project.webResearch);
  assert.deepEqual(desktop.project.research, project.research);

  const restored = await browser.newPage({viewport: {width: 1440, height: 900}});
  await restored.goto(url);
  await restored.locator('html[data-startup-state=ready]').waitFor();
  const chooser = restored.waitForEvent('filechooser');
  await restored.locator('[data-case-action=import]').first().click();
  await (await chooser).setFiles({name: 'research-backup.lpbundle', mimeType: 'application/octet-stream', buffer: contents});
  await restored.locator('body:not(.case-desk-open)').waitFor();
  const offlineResearch = await openResearch(restored);
  await offlineResearch.getByText(/Research search is unavailable/).waitFor();
  await offlineResearch.getByRole('button', {name: 'Review', exact: true}).click();
  await offlineResearch.getByLabel('Finding status').selectOption('reviewed');
  await offlineResearch.getByText('Changed search excerpt.', {exact: true}).waitFor();
  assert.equal(await offlineResearch.getByLabel('Research access token').inputValue(), '');
  assert.deepEqual(external, []);
  assert.deepEqual(errors, []);
});
