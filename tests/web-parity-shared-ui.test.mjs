import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:http';
import test from 'node:test';
import {chromium} from 'playwright';
import {blankProject} from '../src/core.mjs';

async function listen(t, listener) {
  const server = createServer(listener).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  return server;
}

async function startPreview(t, settings) {
  const reserved = await listen(t);
  const port = reserved.address().port;
  await new Promise(resolve => reserved.close(resolve));
  const origin = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, ['scripts/serve-web.mjs', String(port)], {
    windowsHide: true,
    env: {...process.env, LAZARUS_WEB_BIND: '127.0.0.1', WATSON_WEB_ENABLED: '', RESEARCH_WEB_ENABLED: '',
      PARITY_WEB_ENABLED: '1', PARITY_WEB_ORIGIN: origin, PARITY_WEB_OLLAMA_URL: '', LAZARUS_WEB_PUBLIC_SITE: undefined,
      PARITY_WEB_WATSON_ACCESS_TOKEN: '', PARITY_WEB_RESEARCH_ACCESS_TOKEN: '', ...settings},
  });
  const exited = once(child, 'exit');
  t.after(async () => { if (child.exitCode === null) child.kill(); await exited; });
  await Promise.race([once(child.stdout, 'data'), exited.then(() => { throw Error('Web preview did not start.'); })]);
  return origin;
}

test('a public provider-key-only deployment exposes both provider settings without a token prompt', {timeout: 30000}, async t => {
  const publicSite = 'lazarus.example.test';
  const publicOrigin = 'https://' + publicSite;
  const preview = await startPreview(t, {LAZARUS_WEB_PUBLIC_SITE:publicSite, PARITY_WEB_ORIGIN:publicOrigin});
  const status = await (await fetch(preview + '/api/parity/status')).json();
  assert.equal(status.available, true);
  assert.equal(status.requiresAccessToken, false);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.goto(preview);
  await page.locator('html[data-startup-state=ready][data-web-providers=enabled]').waitFor();
  await page.locator('#case-desk').getByRole('button', {name:'Settings', exact:true}).click();
  assert.equal(await page.getByRole('button', {name:'Browser service access…', exact:true}).count(), 0);
  await page.getByRole('button', {name:'Watson configuration…'}).click();
  const watson = page.getByRole('dialog', {name:'Watson settings'});
  await watson.locator('[name=gumshoe-settings-provider]').selectOption('openai');
  await watson.getByLabel('API key', {exact:true}).waitFor();
  await watson.getByRole('button', {name:'Done', exact:true}).click();
  await page.getByRole('button', {name:'Research provider settings…'}).click();
  await page.getByRole('dialog', {name:'Research providers'}).getByLabel('API key').waitFor();
});

test('served browser uses desktop provider settings, Watson Chat, Research Search and Jobs', {timeout: 60000}, async t => {
  const providerCalls = [];
  const answer = 'The fixture model answered from the selected board.';
  const passage = 'Maya Chen checked the east gate at 21:32.';
  const proposalTitle = 'East gate check';
  const watsonToken = 'fixture-watson-access-token-00001';
  const modelServer = await listen(t, async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    response.setHeader('Content-Type', 'application/json');
    const input = chunks.length ? JSON.parse(Buffer.concat(chunks)) : undefined;
    providerCalls.push({route: request.url, input});
    if (request.url === '/api/tags') {
      response.end(JSON.stringify({models: [{name: 'fixture'}]}));
      return;
    }
    const question = input.messages.find(message => message.role === 'user').content;
    const system = input.messages.find(message => message.role === 'system').content;
    const citation = {sourceId: 'S1', quote: passage};
    const result = question === 'Set the value of ready to true.' ? {ready: true}
      : question.includes('"source"') ? {items: [{kind: 'person', title: 'Maya Chen', passage, date: null}]}
      : system.startsWith('Check whether') ? {reviews: [{index: 0, supported: true, reason: 'Verified in gate log.'}]}
      : system.startsWith('You are the board planner') ? {cards: [{ref: 'D1', type: 'note'}], connections: []}
      : question.includes('"mode":"investigate"') ? {summary: 'Gate log update.', citations: [citation],
        drafts: [{kind: 'evidence', title: proposalTitle, text: passage, date: null, targetSourceId: null, citations: [citation]}]}
      : {summary: answer, citations: [], followups: []};
    response.end(JSON.stringify({done_reason: 'stop', message: {content: JSON.stringify(result)}}));
  });
  const origin = await startPreview(t, {
    PARITY_WEB_OLLAMA_URL: 'http://127.0.0.1:' + modelServer.address().port,
    PARITY_WEB_WATSON_ACCESS_TOKEN: watsonToken,
  });
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const profile = await browser.newContext({viewport: {width: 1440, height: 900}});
  const page = await profile.newPage();
  await page.clock.install();
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const researchRequests = [];
  let thumbnailRequests = 0;
  await page.route('https://i.ytimg.com/**', async route => {
    thumbnailRequests++;
    assert.equal(route.request().headers().referer, undefined);
    await route.fulfill({contentType: 'image/png', body: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l2IAAAAASUVORK5CYII=', 'base64')});
  });
  await page.route('**/api/parity/youtube-title', route => route.fulfill({json: {result: 'Harbor interview video'}}));
  await page.route('**/api/parity/search', async route => {
    assert.equal(await route.request().headerValue('authorization'), null);
    researchRequests.push(route.request().postDataJSON());
    await route.fulfill({json: {result: {
      results: [{title: 'Harbor announcement', url: 'https://example.org/harbor', description: 'Fixture research result.'},
        {title: 'Harbor interview', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', description: 'Video fixture.'}],
      matches: 2, limitReached: false,
    }}});
  });

  await page.goto(origin);
  await page.locator('html[data-startup-state=ready][data-web-providers=enabled]').waitFor();
  await page.locator('#case-desk').getByRole('button', {name: 'Settings', exact: true}).click();
  await page.getByRole('button', {name: 'Browser service access…', exact: true}).click();
  const access = page.getByRole('dialog', {name: 'Browser service access'});
  await access.getByLabel('Watson access token').fill(watsonToken);
  await access.getByRole('button', {name: 'Use Watson token'}).click();
  assert.equal(await access.getByLabel('Research access token').count(), 0);
  await access.getByRole('button', {name: 'Done', exact: true}).click();
  await page.getByRole('button', {name: 'Watson configuration…'}).click();
  const watsonSettings = page.getByRole('dialog', {name: 'Watson settings'});
  await watsonSettings.locator('[name=gumshoe-settings-provider]').selectOption('ollama');
  await watsonSettings.getByRole('button', {name: 'Refresh installed models'}).click();
  await watsonSettings.locator('[name=gumshoe-model-choice]').selectOption('fixture');
  await watsonSettings.getByRole('button', {name: 'Save connection'}).click();
  await watsonSettings.getByRole('button', {name: 'Test connection'}).click();
  await watsonSettings.locator('[data-connection-status]').getByText(/verified|successful|ready|passed/i).waitFor();
  await watsonSettings.getByRole('button', {name: 'Done', exact: true}).click();
  await page.getByRole('button', {name: 'Research provider settings…'}).click();
  const researchSettings = page.getByRole('dialog', {name: 'Research providers'});
  await researchSettings.getByLabel('Provider').selectOption('brave');
  await researchSettings.getByLabel('API key').fill('browser-qa-fixture-key');
  await researchSettings.getByRole('button', {name: 'Save key'}).click();
  await researchSettings.getByText(/API key saved/).waitFor();
  await researchSettings.getByRole('button', {name: 'Done'}).click();
  await page.getByRole('dialog', {name: 'Settings', exact: true}).getByRole('button', {name: 'Close'}).click();
  await page.reload();
  await page.locator('html[data-startup-state=ready][data-web-providers=enabled]').waitFor();
  const savedConnections = await page.evaluate(() => window.desktop.gumshoeConnections());
  assert.equal(savedConnections.ollama.model, 'fixture');
  assert.equal(savedConnections.brave.hasKey, true);
  assert.equal(savedConnections.brave.key, undefined);

  const secondProfile = await browser.newContext();
  try {
    const otherPage = await secondProfile.newPage();
    await otherPage.goto(origin);
    await otherPage.locator('html[data-startup-state=ready][data-web-providers=enabled]').waitFor();
    assert.deepEqual(await otherPage.evaluate(() => window.desktop.gumshoeConnections()), {});
  } finally {
    await secondProfile.close();
  }

  await page.locator('[data-case-action=sample]').click();
  await page.locator('#cards-layer [data-card]').filter({has: page.locator('p')}).first().click();
  const canvas = page.locator('#viewport');
  await canvas.press('?');
  const shortcuts = page.getByRole('dialog', {name: 'Keyboard shortcuts'});
  await shortcuts.waitFor();
  assert.deepEqual(await shortcuts.getByRole('row', {name: /Toggle Watson/}).locator('kbd').allTextContents(), ['Alt','Shift','W']);
  assert.deepEqual(await shortcuts.getByRole('row', {name: /Find in investigation/}).locator('kbd').allTextContents(), ['Shift','K']);
  assert.deepEqual(await shortcuts.getByRole('row', {name: /Open command palette/}).locator('kbd').allTextContents(), ['Shift','P']);
  await page.keyboard.press('Escape');
  assert(await canvas.evaluate(node => document.activeElement === node));
  await canvas.dispatchEvent('keydown', {key: '/', code: 'Slash', shiftKey: true, cancelable: true, bubbles: true});
  await shortcuts.waitFor();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Alt+Shift+w');
  const panel = page.getByRole('complementary', {name: 'Watson assistant'});
  assert(await panel.locator('[name=gumshoe-question]').evaluate(node => document.activeElement === node));
  await page.keyboard.press('Alt+Shift+w');
  await panel.waitFor({state: 'hidden'});
  assert(await canvas.evaluate(node => document.activeElement === node));
  await page.keyboard.press('Alt+Shift+w');
  await panel.getByRole('tab', {name: 'Chat History'}).waitFor();
  await panel.locator('[data-open-context]').click();
  await panel.locator('[data-attach-selection]').click();
  await page.keyboard.press('Escape');
  await panel.locator('[name=gumshoe-question]').fill('What is supported by this investigation?');
  await panel.getByRole('button', {name: 'Ask Watson', exact: true}).click();
  await panel.getByText(answer, {exact: true}).waitFor().catch(async error => {
    throw new Error((await panel.innerText()) + '\n' + JSON.stringify(providerCalls), {cause: error});
  });
  await panel.getByRole('button', {name: 'Close Watson'}).click();
  assert(await canvas.evaluate(node => document.activeElement === node));

  await page.locator('[data-panel=research-hub]').click();
  const research = page.locator('#gumshoe-jobs');
  await research.getByRole('button', {name: 'Search', exact: true}).click();
  await research.getByLabel(/Search query/).fill('Harbor timeline');
  await research.getByLabel('Time window').selectOption('day');
  await research.getByRole('button', {name: 'Search now'}).click();
  await research.getByText('Harbor announcement', {exact: true}).waitFor();
  assert.equal(thumbnailRequests, 0);
  await research.getByRole('button', {name: 'Load thumbnail'}).click();
  await research.getByText('Harbor interview video', {exact: true}).waitFor();
  assert.equal(thumbnailRequests, 1);
  assert.equal(researchRequests.length, 1);
  assert.equal(researchRequests[0].input.query, 'Harbor timeline');
  assert.equal(researchRequests[0].input.freshness, 'day');
  assert.deepEqual(researchRequests[0].connections, {brave: {key: 'browser-qa-fixture-key'}});
  assert(providerCalls.some(call => call.route === '/api/tags'));
  assert(providerCalls.some(call => call.input?.messages.some(message =>
    message.role === 'user' && message.content.includes('What is supported by this investigation?'))));

  await research.getByRole('button', {name: 'Jobs', exact: true}).click();
  await research.getByRole('button', {name: 'New job'}).click();
  assert(await research.getByLabel('Job name').evaluate(field => document.activeElement === field));
  await research.getByLabel('Job name').fill('Read a supplied note');
  await research.getByLabel('Task type').selectOption('capture');
  await research.getByLabel('Goal').fill('Keep a source record for the timeline.');
  await research.getByLabel(/^Schedule/).selectOption('interval');
  await research.getByLabel(/^Every$/).fill('1');
  await research.getByLabel('Time unit').selectOption('minutes');
  await research.getByRole('button', {name: 'Add resource'}).click();
  const fields = page.locator('#input-dialog');
  await fields.getByLabel('Resource type').selectOption('text');
  await fields.getByLabel('Name', {exact: true}).fill('Depot note');
  await fields.getByLabel('URL or text excerpt').fill('The gate opened at 8 a.m. according to the depot note.');
  await fields.getByRole('button', {name: 'Add resource'}).click();
  await research.getByRole('button', {name: 'Save job'}).click();
  const approve = research.getByRole('button', {name: 'Allow browser schedule for Read a supplied note'});
  await approve.waitFor().catch(async error => {
    throw Error(await research.innerText(), {cause: error});
  });
  await page.waitForFunction(() => !window.document.querySelector('#save-status').textContent.includes('Saving'));
  let runs = 0;
  page.on('request', request => { if (new URL(request.url()).pathname === '/api/parity/jobs') runs++; });
  await page.clock.fastForward(90000);
  assert.equal(runs, 0);
  page.once('dialog', dialog => dialog.accept());
  await approve.click();
  await research.getByRole('button', {name: 'Stop browser schedule for Read a supplied note'}).waitFor();

  let releaseLease;
  const otherTab = await page.context().newPage();
  await otherTab.goto(origin);
  t.after(() => releaseLease?.());
  const caseId = await page.evaluate(async () => (await window.desktop.caseDeskState()).lastId);
  assert.ok(caseId);
  await otherTab.evaluate(caseKey => {
    void navigator.locks.request('lazarus-pi-research:' + caseKey, () => new Promise(resolve => {
      window.releaseFixtureLease = resolve;
    }));
  }, caseId);
  await otherTab.waitForFunction(() => Boolean(window.releaseFixtureLease));
  releaseLease = () => otherTab.evaluate(() => window.releaseFixtureLease());
  await page.clock.fastForward(16000);
  assert.equal(runs, 0);
  await releaseLease();
  releaseLease = null;
  await otherTab.close();
  await page.clock.fastForward(16000);
  await research.locator('.gumshoe-job-detail').getByText(/1 source version ready to review/).waitFor().catch(async error => {
    throw Error(`${runs} requests\n${await research.innerText()}\n${errors.join('\n')}`, {cause: error});
  });
  assert.equal(runs, 1);

  await page.waitForFunction(() => document.querySelector('#save-status').textContent === 'Saved locally');
  await page.evaluate(() => {
    const desktop = window.desktop;
    const save = async project => {
      if (!window.scheduleFixtureHeld && project.gumshoeJobs?.jobs.some(job => job.startedAt)) {
        window.scheduleFixtureHeld = true;
        await new Promise(resolve => { window.releaseScheduleFixture = resolve; });
      }
      return desktop.save(project);
    };
    window.desktop = {...desktop, save};
  });
  await page.clock.fastForward(90000);
  await page.waitForFunction(() => Boolean(window.releaseScheduleFixture));
  await page.evaluate(async () => {
    await window.desktop.saveGumshoeConnection({provider: 'brave', key: 'a-changed-profile-key'});
    window.releaseScheduleFixture();
  });
  await approve.waitFor();
  assert.equal(runs, 1);

  await page.setViewportSize({width: 390, height: 844});
  await page.locator('#workspace-commands summary').getByText('Research', {exact: true}).click();
  await page.waitForFunction(() => {
    const menu = document.querySelector('#workspace-commands details[open] .workspace-command-list');
    const bounds = menu?.getBoundingClientRect();
    return bounds && bounds.left >= 0 && bounds.right <= document.documentElement.clientWidth;
  });
  await page.keyboard.press('Escape');
  await page.setViewportSize({width: 1440, height: 900});

  const reviewCase = blankProject('Gate log review');
  const version = 'a'.repeat(64);
  const log = {id: 'gate-log', kind: 'url', title: 'Gate log', url: 'https://example.org/gate-log', webCaptures: [
    {title: 'Gate log', url: 'https://example.org/gate-log', version, capturedAt: '2025-11-21T12:00:00.000Z', text: passage},
    {title: 'Gate log', url: 'https://example.org/gate-log', version: 'b'.repeat(64), capturedAt: '2025-11-22T12:00:00.000Z', text: 'NEW_VERSION_CANARY ' + passage},
  ]};
  reviewCase.sources.push(log);
  await page.evaluate(() => document.querySelector('[data-file=case-desk]').click());
  await page.locator('[data-case-action=open]').click();
  await page.locator('[data-file-choice=file]').click();
  await page.locator('.project-files-dialog input[type=file]').setInputFiles({name: 'project.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(reviewCase))});
  await page.locator('#project-title').filter({hasText: reviewCase.title}).waitFor();
  await page.locator('[data-panel=sources]').click();
  await page.locator('[data-inspect-source=gate-log]').dblclick();
  const preview = page.locator('#preview-panel');
  await preview.getByLabel('Captured version', {exact: true}).selectOption(version);
  await preview.getByRole('button', {name: 'Extract evidence with Watson', exact: true}).click();
  const extraction = page.getByRole('dialog', {name: 'Extract evidence with Watson', exact: true});
  await extraction.getByRole('button', {name: 'Extract evidence', exact: true}).click();
  await extraction.getByRole('checkbox', {name: 'Select Maya Chen'}).check();
  await extraction.getByRole('button', {name: 'Add to Evidence'}).click();
  await extraction.getByRole('status').filter({hasText: /1 added/}).waitFor();
  await extraction.getByRole('button', {name: 'Close', exact: true}).click();
  async function readReviewCase() {
    return page.evaluate(async () => {
      if (!await window.flushProject()) throw Error('Fixture save failed.');
      const {openWebCaseStore} = await import('./web-case-store.mjs');
      const store = await openWebCaseStore();
      try { return (await store.read((await window.desktop.caseDeskState()).lastId)).project; }
      finally { store.close(); }
    });
  }
  const extracted = (await readReviewCase()).evidence.find(record => record.title === 'Maya Chen');
  assert.ok(extracted?.citations.some(item => item.sourceId === log.id && item.captureVersion === version && item.locator === passage));
  assert(!JSON.stringify(providerCalls.find(call => call.input?.messages.some(message => message.content.includes('"source"')))).includes('NEW_VERSION_CANARY'));
  await page.keyboard.press('Control+z');
  assert.equal((await readReviewCase()).evidence.length, 0);

  await page.locator('[data-panel=board]').click();
  await page.locator('#gumshoe-toggle').click();
  await panel.locator('[data-open-context-picker]').click();
  const picker = panel.locator('[data-context-picker]');
  await picker.getByRole('checkbox', {name: /Gate log/}).check();
  await picker.getByRole('button', {name: 'Add selected'}).click();
  await panel.getByRole('tab', {name: 'Investigation', exact: true}).click();
  await panel.getByRole('button', {name: 'Draft', exact: true}).click();
  await panel.getByRole('button', {name: 'Review results', exact: true}).click();
  const review = page.locator('#watson-drafts-panel');
  await review.getByRole('heading', {name: 'Watson Drafts'}).waitFor();
  await review.getByRole('button', {name: proposalTitle, exact: true}).click();
  await review.getByRole('checkbox', {name: proposalTitle, exact: true}).check();
  assert.equal((await readReviewCase()).evidence.length, 0);
  await review.getByRole('button', {name: 'Apply selected changes', exact: true}).click();
  await review.getByText(/Selected drafts saved/).waitFor();
  const applied = (await readReviewCase()).evidence.find(record => record.title === proposalTitle);
  assert.ok(applied?.citations.some(item => item.sourceId === log.id && item.locator === passage));
  await page.keyboard.press('Control+z');
  assert.equal((await readReviewCase()).evidence.length, 0);

  await page.locator('[data-panel=sources]').click();
  const source = page.locator('[data-inspect-source=gate-log]');
  const savedResearch = page.getByRole('dialog', {name: 'Open-source research'});
  async function openSavedResearch() {
    await source.click({button: 'right'});
    await page.getByRole('menuitem', {name: 'Open-source research…'}).click();
  }
  await openSavedResearch();
  assert.equal(await savedResearch.getByLabel('Search terms', {exact: true}).inputValue(), log.title);
  await savedResearch.getByLabel('Optional refinement').fill('public transcript');
  await savedResearch.getByText(`Search brave for “${log.title} public transcript”`, {exact: true}).waitFor();
  page.once('dialog', modal => modal.accept());
  await savedResearch.getByRole('button', {name: 'Schedule with Jobs'}).click();
  await savedResearch.waitFor({state: 'hidden'});
  const approved = (await readReviewCase()).gumshoeJobs.jobs.find(job => job.lead);
  assert.equal(approved.discovery.query, log.title + ' public transcript');
  assert.deepEqual(approved.schedule, {kind: 'interval', every: 30, unit: 'minutes'});
  await page.locator('[data-panel=sources]').click();
  await openSavedResearch();
  await savedResearch.getByLabel('Optional refinement').fill('public hearing');
  await savedResearch.getByRole('button', {name: 'Save search'}).click();
  await savedResearch.waitFor({state: 'hidden'});
  const revised = (await readReviewCase()).gumshoeJobs;
  assert.equal(revised.savedLeads[0].refinement, 'public hearing');
  assert.equal(revised.jobs.find(job => job.id === approved.id).discovery.query, approved.discovery.query);
  await openSavedResearch();
  page.once('dialog', modal => modal.accept());
  await savedResearch.getByRole('button', {name: 'Schedule with Jobs'}).click();
  await savedResearch.waitFor({state: 'hidden'});
  assert.equal((await readReviewCase()).gumshoeJobs.jobs.find(job => job.id === approved.id).discovery.query, log.title + ' public hearing');
  assert.deepEqual(errors, []);
});
