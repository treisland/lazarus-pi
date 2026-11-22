import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:http';
import test from 'node:test';
import {chromium} from 'playwright';

async function listen(t, listener) {
  const server = createServer(listener).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.close(); server.closeAllConnections(); });
  return server;
}

test('served browser uses desktop provider settings, Watson Chat, Research Search and Jobs', {timeout: 60000}, async t => {
  const providerCalls = [];
  const answer = 'The fixture model answered from the selected board.';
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
    const result = question === 'Set the value of ready to true.'
      ? {ready: true}
      : {summary: answer, citations: [], followups: []};
    response.end(JSON.stringify({done_reason: 'stop', message: {content: JSON.stringify(result)}}));
  });
  const reserved = await listen(t);
  const port = reserved.address().port;
  await new Promise(resolve => reserved.close(resolve));
  const origin = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, ['scripts/serve-web.mjs', String(port)], {
    windowsHide: true,
    env: {...process.env, LAZARUS_WEB_BIND: '127.0.0.1', WATSON_WEB_ENABLED: '', RESEARCH_WEB_ENABLED: '',
      PARITY_WEB_ENABLED: '1', PARITY_WEB_ORIGIN: origin, PARITY_WEB_OLLAMA_URL: 'http://127.0.0.1:' + modelServer.address().port,
      PARITY_WEB_WATSON_ACCESS_TOKEN: '', PARITY_WEB_RESEARCH_ACCESS_TOKEN: ''},
  });
  const exited = once(child, 'exit');
  t.after(async () => { if (child.exitCode === null) child.kill(); await exited; });
  await Promise.race([once(child.stdout, 'data'), exited.then(() => { throw Error('Web preview did not start.'); })]);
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
  await page.locator('#gumshoe-toggle').click();
  const panel = page.getByRole('complementary', {name: 'Watson assistant'});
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

  await page.locator('[data-panel=research-hub]').click();
  const research = page.locator('#gumshoe-jobs');
  await research.getByRole('button', {name: 'Search', exact: true}).click();
  await research.getByLabel(/Search query/).fill('Harbor timeline');
  await research.getByRole('button', {name: 'Search now'}).click();
  await research.getByText('Harbor announcement', {exact: true}).waitFor();
  assert.equal(thumbnailRequests, 0);
  await research.getByRole('button', {name: 'Load thumbnail'}).click();
  await research.getByText('Harbor interview video', {exact: true}).waitFor();
  assert.equal(thumbnailRequests, 1);
  assert.equal(researchRequests.length, 1);
  assert.equal(researchRequests[0].input.query, 'Harbor timeline');
  assert.deepEqual(researchRequests[0].connections, {brave: {key: 'browser-qa-fixture-key'}});
  assert(providerCalls.some(call => call.route === '/api/tags'));
  assert(providerCalls.some(call => call.input?.messages.some(message =>
    message.role === 'user' && message.content.includes('What is supported by this investigation?'))));

  await research.getByRole('button', {name: 'Jobs', exact: true}).click();
  await research.getByRole('button', {name: 'New job'}).click();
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
  assert.deepEqual(errors, []);
});
