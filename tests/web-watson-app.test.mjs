import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
import test from 'node:test';
import {chromium} from 'playwright';
import {addEvidence, blankProject, card} from '../src/core.mjs';
import {createNote} from '../src/notes-model.mjs';
import {writeWebBundle} from '../src/web-bundle.mjs';
import {boardControl} from './startup-helper.mjs';

const token = 'browser_test_only_token_35_characters';
const provider = {available: true, provider: 'openai', model: 'Watson test model'};
const updatedProvider = {available: true, provider: 'anthropic', model: 'Updated test model'};
const keep = {title: 'Selected dock log', text: 'SELECTED_DOCK_LOG_41'};
const remove = {title: 'Discarded witness report', text: 'DISCARDED_WITNESS_52'};
const unselected = {title: 'Unselected notes', text: 'UNSELECTED_NOTE_63'};
const privateCard = {title: 'Private interview', text: 'PRIVATE_INTERVIEW_74', private: true};

async function startPreview(t) {
  const probe = createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const {port} = probe.address();
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  const child = spawn(process.execPath, ['scripts/serve-web.mjs', String(port)], {
    windowsHide: true,
    env: {...process.env, WATSON_WEB_ENABLED: ''},
  });
  const exited = once(child, 'exit');
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await exited;
  });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr += chunk; });
  await Promise.race([
    once(child.stdout, 'data'),
    exited.then(([code]) => { throw Error('Web preview failed (' + code + '): ' + stderr); }),
  ]);
  return `http://127.0.0.1:${port}/`;
}

test('browser Watson sends reviewed material only, renders citations, and leaves the case untouched', {timeout: 75000}, async t => {
  const url = await startPreview(t);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const staticPage = await browser.newPage();
  await staticPage.goto(url);
  await staticPage.waitForFunction(() => document.documentElement.dataset.startupState === 'ready');
  assert.deepEqual(await (await staticPage.request.get(url + 'api/watson/status')).json(), {available: false});
  assert.equal(await staticPage.locator('#web-watson-toggle').count(), 0);
  const setup = await staticPage.request.get(url + 'web-service-setup.html');
  assert.equal(setup.status(), 200);
  assert.match(await setup.text(), /WATSON_WEB_ORIGIN/);
  await staticPage.close();
  const context = await browser.newContext({viewport: {width: 1440, height: 900}});
  const page = await context.newPage();
  const outbound = [];
  const sent = [];
  const errors = [];
  let destinationStatus = provider;
  let releaseLateAnswer;
  const lateAnswer = new Promise(resolve => { releaseLateAnswer = resolve; });
  t.after(releaseLateAnswer);
  page.on('pageerror', error => errors.push(error.message));
  await context.route('**/*', async route => {
    const request = route.request();
    const destination = new URL(request.url());
    if (destination.origin !== new URL(url).origin) {
      outbound.push(request.url());
      return route.abort();
    }
    if (destination.pathname === '/api/watson/status') return route.fulfill({json: destinationStatus});
    if (destination.pathname !== '/api/watson/ask') return route.continue();
    const body = request.postDataJSON();
    sent.push({body, headers: request.headers(), method: request.method()});
    if (sent.length === 1) {
      destinationStatus = updatedProvider;
      return route.fulfill({status: 409, json: {error: 'The configured model changed.'}});
    }
    if (sent.length === 3) {
      await lateAnswer;
      return route.fulfill({json: {answer: 'LATE_RESPONSE_18', citations: [], model: updatedProvider.model}}).catch(() => {});
    }
    return route.fulfill({json: {
      answer: 'The selected log recorded an arrival. <img src="https://private.invalid/not-an-image">',
      citations: [{sourceId: body.sources[0].id}, {sourceId: 'unknown-reference'}],
      model: destinationStatus.model,
    }});
  });

  await page.goto(url);
  await page.locator('html[data-startup-state=ready][data-platform=web]').waitFor();
  const fixture = blankProject('Watson QA fixture');
  [keep, remove, unselected, privateCard].forEach((record, index) =>
    addEvidence(fixture, {...card('note', 100 + (index % 2) * 370, 100 + Math.floor(index / 2) * 240), ...record}));
  const notebook = createNote(fixture, {title: 'QA Notebook'});
  const notePassage = 'REVIEWED_PASSAGE_85';
  notebook.text = notePassage + ' UNSELECTED_NOTE_TAIL_96';
  fixture.sources.push({
    id: 'test-source', title: 'Saved local description', kind: 'url',
    url: 'https://private.invalid/source', description: 'LOCALLY_SAVED_SOURCE_07',
  }, {
    id: 'test-transcript', title: 'Saved transcript', kind: 'url',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', youtubeTranscript: 'LOCALLY_SAVED_TRANSCRIPT_26',
  });
  const bytes = Buffer.from(await (await writeWebBundle(fixture, [])).arrayBuffer());
  const chooser = page.waitForEvent('filechooser');
  await page.locator('[data-case-action=import]').first().click();
  await (await chooser).setFiles({name: 'watson-fixture.lpbundle', mimeType: 'application/octet-stream', buffer: bytes});
  await page.locator('#project-title').filter({hasText: fixture.title}).waitFor();
  const boardCard = title => page.locator('#cards-layer [data-card]').filter({has: page.getByRole('heading', {name: title, exact: true})});
  await boardCard(keep.title).press('Enter');
  await boardCard(remove.title).press('Shift+Enter');
  await boardCard(privateCard.title).press('Shift+Enter');
  await page.getByRole('button', {name: 'Watson', exact: true}).click();
  const dialog = page.getByRole('dialog', {name: 'Watson', exact: true});
  assert.match(await dialog.evaluate(element=>getComputedStyle(element).transitionDuration), /0\.25s/);
  await dialog.waitFor();
  await dialog.getByText(keep.text, {exact: true}).waitFor();
  await dialog.getByText(remove.text, {exact: true}).waitFor();
  await dialog.getByText(privateCard.text, {exact: true}).waitFor();
  assert.equal(await dialog.getByText(unselected.text, {exact: true}).count(), 0);
  assert.equal(sent.length, 0);
  await dialog.getByRole('button', {name: 'Remove ' + remove.title, exact: true}).click();
  assert.equal(await dialog.getByText(remove.text, {exact: true}).count(), 0);
  await dialog.getByLabel('Watson access token').fill(token);
  await dialog.getByLabel('Question', {exact: true}).fill('What arrived at the dock?');
  const send = dialog.getByRole('button', {name: 'Send to Watson', exact: true});
  const privateApproval = dialog.getByRole('checkbox', {name: 'Send private material from ' + privateCard.title, exact: true});
  assert.equal(await privateApproval.isChecked(), false);
  assert.equal(await send.isDisabled(), true);
  await privateApproval.check();
  assert.equal(await send.isEnabled(), true);
  await privateApproval.uncheck();
  assert.equal(await send.isDisabled(), true);
  await privateApproval.check();
  assert.equal(sent.length, 0);
  await send.click();
  await dialog.getByText(/Destination: anthropic · Updated test model/).waitFor();
  assert.equal(sent.length, 1, 'A destination change requires a second explicit submission.');
  assert.equal(await privateApproval.isChecked(), false);
  assert.equal(await send.isDisabled(), true);
  await dialog.getByRole('button', {name: 'Remove ' + privateCard.title, exact: true}).click();
  await send.click();
  await dialog.getByText(/The selected log recorded an arrival/).waitFor();
  await dialog.getByRole('heading', {name: 'Cited case material', exact: true}).waitFor();
  await dialog.getByRole('button', {name: 'Open ' + keep.title, exact: true}).waitFor();
  assert.equal(await dialog.locator('img').count(), 0);
  assert.equal(await dialog.getByText('unknown-reference', {exact: true}).count(), 0);
  assert.equal(sent.length, 2);
  assert.deepEqual(sent[0].body.destination, {provider: provider.provider, model: provider.model});
  const {body, headers, method} = sent[1];
  assert.deepEqual(body.destination, {provider: updatedProvider.provider, model: updatedProvider.model});
  assert.equal(method, 'POST');
  assert.equal(headers.authorization, 'Bearer ' + token);
  assert.equal(body.question, 'What arrived at the dock?');
  assert.deepEqual(body.sources.map(({title, text}) => ({title, text})), [keep]);
  assert.equal(JSON.stringify(body).includes(token), false);

  await dialog.getByRole('button', {name: 'Close Watson', exact: true}).click();
  await (await boardControl(page, '[data-panel=sources]', 'navigation')).click();
  await page.getByRole('button', {name: 'Saved local description', exact: true}).press('Enter');
  await page.getByRole('button', {name: 'Watson', exact: true}).click();
  await dialog.getByText('LOCALLY_SAVED_SOURCE_07', {exact: true}).waitFor();
  assert.equal(await dialog.getByText('https://private.invalid/source', {exact: true}).count(), 0);
  assert.equal(await dialog.getByLabel('Watson access token').inputValue(), '');
  await dialog.getByRole('button', {name: 'Close Watson', exact: true}).click();

  await page.getByRole('button', {name: 'Saved transcript', exact: true}).press('Enter');
  await page.getByRole('button', {name: 'Watson', exact: true}).click();
  await dialog.getByText('LOCALLY_SAVED_TRANSCRIPT_26', {exact: true}).waitFor();
  assert.equal(await dialog.getByRole('checkbox', {name: 'Send private material from Saved transcript'}).isChecked(), false);
  await dialog.getByRole('button', {name: 'Close Watson', exact: true}).click();

  await (await boardControl(page, '[data-panel=notebook]', 'navigation')).click();
  await page.locator('[data-open-note="' + notebook.id + '"]').click();
  const editor = page.locator('#notebook');
  await editor.focus();
  await editor.evaluate((input, end) => input.setSelectionRange(0, end), notePassage.length);
  const watsonButton = page.getByRole('button', {name: 'Watson', exact: true});
  assert.equal(await watsonButton.getAttribute('aria-keyshortcuts'), 'Control+Shift+W');
  await page.keyboard.press('Control+Shift+w');
  await dialog.getByText(notePassage, {exact: true}).waitFor();
  assert.equal(await dialog.getByText(/UNSELECTED_NOTE_TAIL/).count(), 0);
  assert.equal(await dialog.getByRole('checkbox', {name: 'Send private material from QA Notebook'}).isChecked(), false);
  await page.keyboard.press('Control+Shift+w');
  await dialog.waitFor({state: 'hidden'});
  assert(await editor.evaluate(node => document.activeElement === node));
  assert.equal(sent.length, 2, 'Preview and cancellation never submit context.');

  await (await boardControl(page, '[data-panel=board]', 'navigation')).click();
  await boardCard(keep.title).press('Enter');
  await page.getByRole('button', {name: 'Watson', exact: true}).click();
  await dialog.getByLabel('Watson access token').fill(token);
  await dialog.getByLabel('Question', {exact: true}).fill('Was there a late arrival?');
  const waiting = page.waitForRequest(request => request.url().endsWith('/api/watson/ask'));
  await send.click();
  await waiting;
  await dialog.getByRole('button', {name: 'Close Watson', exact: true}).click();
  releaseLateAnswer();
  await page.getByRole('button', {name: 'Watson', exact: true}).click();
  await dialog.getByText(/Destination: anthropic · Updated test model/).waitFor();
  assert.equal(await dialog.getByText('LATE_RESPONSE_18', {exact: true}).count(), 0);
  assert.equal(await dialog.getByLabel('Watson access token').inputValue(), '');
  await dialog.getByRole('button', {name: 'Close Watson', exact: true}).click();

  const stored = await page.evaluate(async () => {
    const {openWebCaseStore} = await import('./web-case-store.mjs');
    const store = await openWebCaseStore();
    const list = await store.list();
    const record = await store.read(list[0].id);
    store.close();
    return {project: record.project, local: JSON.stringify(localStorage), session: JSON.stringify(sessionStorage)};
  });
  assert.equal(stored.project.cards.length, fixture.cards.length);
  assert.deepEqual(stored.project.evidence.map(({title, text}) => ({title, text})), fixture.evidence.map(({title, text}) => ({title, text})));
  assert.equal(JSON.stringify(stored).includes(token), false);
  assert.equal(JSON.stringify(stored.project).includes('recorded an arrival'), false);
  assert.deepEqual(outbound, []);
  assert.deepEqual(errors, []);
});
