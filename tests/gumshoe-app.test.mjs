import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { _electron as electron } from 'playwright';
import { boardControl, enterInvestigation } from './startup-helper.mjs';

const expect = locator => ({
  toHaveText: value => locator.filter({ hasText: value }).waitFor(),
  toContainText: value => locator.filter({ hasText: value }).waitFor({ state: 'attached' }),
  toBeDisabled: async () => assert.equal(await locator.isDisabled(), true),
  not: { toContainText: value => locator.filter({ hasText: value }).waitFor({ state: 'detached' }) },
});
let failConnection = false, noLinkChanges = false, interruptReply = false;
let holdMotionStream = false, finishMotionStream;
let ollamaModelRequests = 0;
const chatPrompts = [];
const quote = 'The update first became available on November 10, 2026.';
const server = createServer(async (request, response) => {
  response.setHeader('Content-Type', 'application/json');
  if (request.url === '/api/tags') {
    ollamaModelRequests++;
    return response.end(JSON.stringify({ models: [{ name: 'gumshoe-test' }] }));
  }
  if (request.url !== '/api/chat') { response.statusCode = 404; return response.end('{}'); }
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const payload = JSON.parse(Buffer.concat(chunks));
  const fields = payload.format.properties;
  if (fields.slides) {
    const input = JSON.parse(payload.messages[1].content);
    assert(input.citations.some(citation => citation.quote === quote));
    const slides = [
      { headline: 'Availability overview', context: '', narration: 'Here is what the advisory confirms.', citationIndex: null },
      { headline: 'Availability date confirmed', context: 'The advisory identifies November 10.', narration: 'The advisory says the update became available on November tenth.', citationIndex: 0 },
      { headline: 'Check the advisory', context: '', narration: 'Consult the source to verify the date.', citationIndex: null },
    ];
    return response.end(JSON.stringify({ message: { content: JSON.stringify({ slides }) } }));
  }
  if (fields.links) {
    if (noLinkChanges) return response.end(JSON.stringify({message:{content:JSON.stringify({links:[]})}}));
    const { candidates } = JSON.parse(payload.messages.at(-1).content);
    const candidate = candidates.find(item => item.existingLabel === 'Related evidence') || candidates.find(item => item.text.length >= 8);
    const label = candidate.existingLabel ? 'Reviewed relationship' : 'Related evidence';
    return response.end(JSON.stringify({ message: { content: JSON.stringify({ links: [
      { ref: candidate.ref, label, relationshipType: 'related', reason: 'The case evidence gives context.', quote: candidate.text.slice(0, 100) },
      { ref: 'C999', label, relationshipType: 'related', reason: 'This target is missing.', quote: candidate.text.slice(0, 100) },
    ] }) } }));
  }
  const article = fields.drafts && !payload.stream && JSON.parse(payload.messages.at(-1).content).sources.find(source => source.title === 'gumshoe-preview.example');
  if (fields.ready) await new Promise(resolve => setTimeout(resolve, 500));
  const value = fields.ready ? { ready: !failConnection } : fields.reviews
    ? { reviews: [{ index: 0, supported: true, reason: 'Date confirmed.' }, { index: 1, supported: true, reason: 'No match expected.' }, { index: 2, supported: true, reason: 'The source leaves the question open.' }] }
    : { summary: 'The advisory gives an availability date.', citations: [{ sourceId: 'S1', quote }], drafts: [
      { kind: 'event', title: 'Acme update available', text: ('First available on November 10. This excerpt records the timeline for review. ').repeat(13), date: '2026-11-10', targetSourceId: null, citations: [{ sourceId: article?.id || 'S1', quote }] },
      { kind: 'evidence', title: 'Unmatched claim', text: 'This should be blocked.', date: null, targetSourceId: null, citations: [{ sourceId: 'S1', quote: 'This passage does not exist.' }] },
      { kind: 'evidence', title: 'When were customers notified?', text: 'The availability date is known. Notification timing remains open.', date: null, targetSourceId: null, citations: [{ sourceId: article?.id || 'S1', quote }] },
    ] };
  if (fields.drafts?.items?.properties?.aliases) {
    const source = JSON.parse(payload.messages.at(-1).content).sources[0];
    const cited = { sourceId: source.id, quote: source.text.slice(0, 180) };
    response.end(JSON.stringify({ message: { content: JSON.stringify({
      summary: 'One named person to review.', citations: [cited],
      drafts: [{ kind: 'evidence', title: 'Eleanor Hayes', text: 'Named in the supplied evidence.', date: null,
        targetSourceId: null, aliases: ['E. Hayes'], role: 'Witness', citations: [cited] }],
    }) } }));
    return;
  }
  if (fields.connections) {
    response.end(JSON.stringify({ message: { content: JSON.stringify({
      cards: [{ ref: 'D3', type: 'question' }], connections: [
        { from: 'D1', to: 'D3', label: 'Acme update available', reason: 'An endpoint name alone is not a relationship.' },
        { from: 'D1', to: 'D3', label: 'Raises question', reason: 'The date does not establish notification timing.' },
        { from: 'D1', to: 'D2', label: 'Invalid endpoint', reason: 'This should be filtered.' },
      ],
    }) } }));
    return;
  }
  if (fields.claims) {
    assert.match(payload.messages[0].content, /neutral, source-attributed proposals/);
    const input = JSON.parse(payload.messages.at(-1).content);
    const source = input.sources[0];
    response.end(JSON.stringify({ message: { content: JSON.stringify({
      summary: 'A possible outcome', citations: [], claims: [{ title: 'Availability preceded discovery', kind: 'hypothesis',
        rationale: 'Check the vendor chronology.', gaps: ['When was the incident discovered?'],
        links: [{ sourceId: source.id, quote: source.text, role: 'supports' }],
      }, { title: 'Discovery may have happened earlier', kind: 'claim', rationale: 'Check for an earlier report.', gaps: [],
        links: [{ sourceId: source.id, quote: 'A passage that is absent from the fixture.', role: 'supports' }],
      }],
    }) } }));
    return;
  }
  if (payload.stream) {
    assert.match(payload.messages[0].content, /detective’s assistant/);
    assert.match(payload.messages[0].content, /Look for contradictions, shared sources/);
    assert.match(payload.messages[0].content, /empty list when there is no useful next step/);
    chatPrompts.push(payload.messages.at(-1).content);
    response.setHeader('Content-Type', 'application/x-ndjson');
    await new Promise(resolve => setTimeout(resolve, 350));
    response.write(JSON.stringify({ message: { content: '{"summary":"The advisory' }, done: false }) + '\n');
    if (holdMotionStream) {
      await new Promise(resolve => { finishMotionStream = resolve; response.once('close', resolve); });
    } else await new Promise(resolve => setTimeout(resolve, 800));
    if (interruptReply) { response.end(); return; }
    const markdown = value.summary + '\n\n## What changed\n- **Available:** Nov 10\n- Detected: Nov 12\n\n| Event | Date |\n| --- | --- |\n| Release | Nov 10 |\n\n<img src=x onerror="alert(1)">';
    const citations = [...value.citations, ...value.citations, { sourceId: 'S1', quote: 'November 10, 2026.' }];
    const json = JSON.stringify({ ...value, summary: markdown, citations, drafts: [], followups: [{ label: 'Explain the date', question: 'What supports the date?', action: 'ask' }] });
    response.end(JSON.stringify({ message: { content: json.slice('{"summary":"The advisory'.length) }, done: true, prompt_eval_count: 610, eval_count: 140 }) + '\n');
    return;
  }
  response.end(JSON.stringify({ message: { content: JSON.stringify(value) }, prompt_eval_count: 420, eval_count: 85 }));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const profile = await mkdtemp(path.join(os.tmpdir(), 'gumshoe-test-'));
const require = createRequire(import.meta.url);
const env = { ...process.env, TH_TEST_USERDATA: profile };
delete env.ELECTRON_RUN_AS_NODE;
let app;
try {
  app = await electron.launch({ executablePath: process.env.TH_PACKAGED_EXE || require('electron'), args: process.env.TH_PACKAGED_EXE ? [] : ['.'], env });
  const ffmpeg = require('../electron/presentation-media.cjs').ffmpegPath();
  const mp3 = (frequency, duration) => execFileSync(ffmpeg, [
    '-nostdin', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=frequency=' + frequency + ':duration=' + duration, '-f', 'mp3', 'pipe:1',
  ]);
  const synthesized = mp3(400, 0.8);
  const soundtrackBytes = mp3(650, 1.8);
  const soundtrackFiles = ['First local soundtrack.mp3', 'Replacement local soundtrack.mp3'].map(name => path.join(profile, name));
  await writeFile(soundtrackFiles[0], mp3(250, 1.8));
  await writeFile(soundtrackFiles[1], soundtrackBytes);
  const exportPath = path.join(profile, 'briefing.mp3');
  const briefingDownloads = Object.fromEntries(['html', 'mp3', 'vtt'].map(ext => [ext, path.join(profile, 'availability-briefing.' + ext)]));
  await app.evaluate(({ dialog }, fixture) => {
    const original = global.fetch;
    global.voiceFixture = { requests: [], voices: [], chat: [] };
    global.fetch = async (url, options) => {
      if (String(url).startsWith('https://api.anthropic.com/')) {
        global.voiceFixture.chat.push(JSON.parse(options.body));
        return new Response(JSON.stringify({error:{message:'Fixture rejected this request'}}), {status:400, headers:{'content-type':'application/json'}});
      }
      if (!String(url).startsWith('https://api.elevenlabs.io/')) return original(url, options);
      if (String(url).includes('/v2/voices')) return new Response(JSON.stringify({ voices: [{ voice_id: 'test-voice', name: 'Fixture voice' }] }));
      global.voiceFixture.requests.push(JSON.parse(options.body).text);
      global.voiceFixture.voices.push(new URL(url).pathname.split('/').at(-1));
      return new Response(Uint8Array.from(fixture.bytes), { headers: { 'content-type': 'audio/mpeg' } });
    };
    dialog.showSaveDialog = async () => ({ canceled: false, filePath: fixture.exportPath });
  }, { bytes: [...synthesized], exportPath });
  await app.evaluate((_, quote) => {
    const https = process.getBuiltinModule('node:https');
    const dns = process.getBuiltinModule('node:dns').promises;
    const { PassThrough } = process.getBuiltinModule('node:stream');
    const { EventEmitter } = process.getBuiltinModule('node:events');
    const lookup = dns.lookup, get = https.get;
    dns.lookup = (host, options) => host === 'gumshoe-preview.example'
      ? Promise.resolve([{ address: '93.184.216.34', family: 4 }]) : lookup(host, options);
    https.get = (url, options, respond) => {
      if (url.hostname !== 'gumshoe-preview.example') return get(url, options, respond);
      const request = new EventEmitter();
      request.setTimeout = () => request;
      request.destroy = error => { if (error) request.emit('error', error); };
      setImmediate(() => {
        const response = new PassThrough(), image = url.pathname === '/cover.png';
        response.statusCode = 200;
        response.headers = { 'content-type': image ? 'image/png' : 'text/html' };
        respond(response);
        response.end(image
          ? Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGMQSdmCFTEMLQkAJntLAZDpB+cAAAAASUVORK5CYII=', 'base64')
          : '<head><title>Acme advisory</title><meta property="og:image" content="/cover.png"></head><body>' + quote + '</body>');
      });
      return request;
    };
  }, quote);
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await enterInvestigation(page);
  await (await boardControl(page, '[data-panel=sources]', 'navigation')).click();
  await page.locator('.source-add-menu summary').click();
  await page.locator('#add-source').click();
  await page.locator('#input-dialog input[name=title]').fill('Saved advisory link');
  await page.locator('#input-dialog input[name=url]').fill('https://gumshoe-preview.example/advisory');
  await page.locator('#dialog-submit').click();
  await (await boardControl(page, '[data-panel=board]', 'navigation')).click();
  await page.getByRole('button', { name: 'Watson', exact: true }).click();
  const panel = page.locator('#gumshoe-panel');
  const context = panel.locator('[data-context-popover]');
  const contextButton = panel.locator('[data-open-context]');
  const setContext = async open => {
    if (await context.isVisible() !== open) await (open ? contextButton : panel.locator('[data-close-context]')).click();
    await context.waitFor({ state: open ? 'visible' : 'hidden' });
  };
  const openPastedContext = async () => {
    await setContext(true);
    const pasted = context.locator('[data-attachments]');
    if (await pasted.getAttribute('open') === null) await pasted.locator('summary').click();
  };

  const actionIcon = name => panel.getByRole('button', { name, exact: true }).locator('svg[aria-hidden=true]');
  assert.equal(await actionIcon('Ask Watson').count(), 1);
  await panel.getByText('Research actions', { exact: true }).click();
  assert.equal(await actionIcon('Start investigation').count(), 1);
  await panel.getByText('Research actions', { exact: true }).click();
  await panel.getByRole('button', { name: 'Widen', exact: true }).click();
  assert.equal(await panel.getByRole('button', { name: 'Narrow', exact: true }).getAttribute('aria-pressed'), 'true');
  await panel.getByRole('button', { name: 'Narrow', exact: true }).click();
  await setContext(true);
  await page.waitForFunction(() => document.querySelector('[data-open-context]').getAttribute('aria-expanded') === 'true');
  await setContext(false);
  await panel.getByRole('button', { name: 'Connect a model' }).click();
  await panel.getByRole('list', { name: 'Model provider status' }).getByText('Ollama').waitFor();
  assert.equal(await panel.locator('[data-model-status]').isHidden(), true);
  await panel.getByRole('button', { name: 'Done' }).click();
  await setContext(true);
  await panel.locator('[data-source-drop]').evaluate(target => {
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/uri-list', 'https://example.com/advisory');
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer }));
  });
  await panel.getByRole('button', { name: 'Remove https://example.com/advisory' }).click();
  assert.equal(await panel.getByRole('button', { name: 'Remove https://example.com/advisory' }).count(), 0);
  await panel.getByRole('button', { name: 'Watson settings' }).click();
  await panel.getByRole('list', { name: 'Model provider status' }).waitFor();
  await panel.locator('[name=gumshoe-settings-provider]').selectOption('openai');
  assert.equal(await panel.getByLabel('Chat model').inputValue(), 'gpt-5-mini');
  assert.equal(await panel.getByLabel('Chat model').locator('option[value="claude-sonnet-4-6"]').count(), 0);
  await panel.locator('[name=gumshoe-settings-provider]').selectOption('anthropic');
  assert.equal(await panel.getByLabel('Chat model').inputValue(), 'claude-sonnet-4-6');
  await panel.getByLabel('Chat model').selectOption('__custom');
  await panel.getByLabel('Model ID').fill('custom-model');
  await panel.getByRole('button', { name: 'Save connection' }).click();
  await panel.getByText('custom-model · API key required').waitFor();
  assert.equal(await panel.locator('[name=gumshoe-provider] option').count(), 0);
  await panel.locator('[name=gumshoe-key]').fill('fixture-anthropic-key');
  await panel.getByRole('button', { name: 'Save connection' }).click();
  await panel.getByText('custom-model · Configured').waitFor();
  await panel.getByRole('button', { name: 'Done' }).click();
  await openPastedContext();
  await panel.getByRole('button', { name: 'Set up research providers', exact: true }).click();
  const research = page.getByRole('dialog', { name: 'Research providers' });
  await research.getByRole('combobox', { name: 'Provider' }).selectOption('firecrawl');
  await research.getByLabel('API key', { exact: true }).fill('fixture-firecrawl-key');
  await research.getByRole('button', { name: 'Save key' }).click();
  await research.getByText('Web search and page capture · API key saved').waitFor();
  assert.deepEqual(await panel.locator('[data-link-capture] option').allTextContents(), ['Direct download', 'Firecrawl Cloud']);
  await research.getByRole('button', { name: 'Remove key' }).click();
  await research.getByText('Web search and page capture · API key required').waitFor();
  assert.deepEqual(await panel.locator('[data-link-capture] option').allTextContents(), ['Direct download']);
  await research.getByRole('button', { name: 'Done' }).click();
  await panel.getByRole('button', { name: 'Watson settings' }).click();
  await panel.locator('[name=gumshoe-settings-provider]').selectOption('ollama');
  await panel.getByLabel('Ollama port').fill(String(server.address().port));
  assert.equal(await panel.locator('[data-model-status]').isHidden(), true);
  await panel.getByRole('button', { name: 'Refresh installed models' }).click();
  await expect(panel.locator('[data-model-status]')).toContainText('1 installed models');
  assert.equal(await panel.getByLabel('Chat model').inputValue(), 'gumshoe-test');
  await panel.getByRole('button', { name: 'Save connection' }).click();
  await expect(panel.locator('[data-connection-status]')).toHaveText('Connection saved.');
  assert.equal(await panel.locator('[data-model-status]').isHidden(), true);
  assert.equal(ollamaModelRequests, 1);
  await panel.getByRole('button', { name: 'Test connection' }).click();
  await expect(panel.locator('[data-connection-status]')).toHaveText('Testing gumshoe-test');
  await expect(panel.getByRole('button', { name: 'Test connection' })).toBeDisabled();
  await expect(panel.locator('[data-connection-status]')).toHaveText('Connection ready.', { timeout: 15000 });
  failConnection = true;
  await panel.getByRole('button', { name: 'Test connection' }).click();
  await expect(panel.locator('[data-connection-status][data-state=failed]')).toContainText('Connection test failed.');
  failConnection = false;
  await panel.getByRole('button', { name: 'Appearance', exact: true }).click();
  await panel.locator('[data-response-color]').fill('#2864a1');
  assert.equal(await panel.locator('[data-setting-section=appearance] .gumshoe-agent-text').evaluate(node => getComputedStyle(node).color), 'rgb(40, 100, 161)');
  await panel.getByRole('button', { name: 'Use theme color' }).click();
  await panel.getByRole('button', { name: 'Personality', exact: true }).click();
  await panel.locator('[data-voice-personality]').selectOption('skeptical');
  await panel.locator('[data-voice-tone]').selectOption('concise');
  await panel.getByRole('button', { name: 'Voice', exact: true }).click();
  await panel.getByLabel('Enable voice playback').check();
  await panel.getByLabel('ElevenLabs API key').fill('voice-test-key');
  await panel.getByRole('button', { name: 'Save key' }).click();
  await panel.getByRole('button', { name: 'Load voices' }).click();
  await panel.locator('[data-voice-choice]').selectOption('test-voice');
  await panel.getByRole('button', { name: 'Preview voice' }).click();
  await panel.locator('[data-voice-preview-player] audio').waitFor();
  await panel.getByRole('button', { name: 'Done' }).click();
  await openPastedContext();
  await panel.getByLabel('Pasted notes').fill(quote);
  await setContext(false);
  const switcher = panel.getByRole('combobox', { name: 'Watson model' });
  assert.deepEqual(await switcher.locator('option').allTextContents(), ['Ollama · gumshoe-test', 'Anthropic · custom-model']);
  await switcher.selectOption('ollama');
  holdMotionStream = true;
  await panel.locator('[name=gumshoe-question]').fill('When was the update available?');
  await panel.getByText(/Estimated input · ~/).waitFor();
  await panel.getByRole('button', { name: 'Ask Watson' }).click();
  await panel.locator('[data-chat-wait]').waitFor();
  assert.equal(await panel.locator('header h2').first().evaluate(node => getComputedStyle(node).animationName), 'gumshoe-workflow-pulse');
  await expect(panel.locator('[data-stream-answer]')).toHaveText('The advisory');
  const composer = panel.locator('[name=gumshoe-question]');
  await composer.focus();
  await panel.getByRole('button',{name:'Widen',exact:true}).click();
  assert.equal(await panel.getByRole('button',{name:'Narrow',exact:true}).getAttribute('aria-pressed'),'true');
  assert.equal(await composer.evaluate(input=>document.activeElement===input),true);
  const motion = await panel.evaluate(element=>{
    const trigger=document.querySelector('#gumshoe-toggle');
    trigger.click();
    const closing=element.getAnimations().find(animation=>animation.effect.getKeyframes().some(frame=>frame.transform));
    closing.pause();
    closing.currentTime=75;
    const midpoint=element.getBoundingClientRect().left;
    const inactive=element.hidden&&element.inert;
    const closeDuration=closing.effect.getTiming().duration;
    trigger.click();
    const reopening=element.getAnimations().find(animation=>animation.effect.getKeyframes().some(frame=>frame.transform));
    reopening.pause();
    reopening.currentTime=0;
    const continued=element.getBoundingClientRect().left;
    reopening.play();
    return {inactive,closeDuration,openDuration:reopening.effect.getTiming().duration,midpoint,continued};
  });
  assert.equal(motion.inactive,true);
  assert.equal(motion.closeDuration,190);
  assert.equal(motion.openDuration,250);
  assert(Math.abs(motion.midpoint-motion.continued)<1);
  assert.equal(await composer.evaluate(input=>document.activeElement===input),true);
  await page.emulateMedia({reducedMotion:'reduce'});
  const instant = await panel.evaluate(element=>{
    const trigger=document.querySelector('#gumshoe-toggle');
    trigger.click();
    const hidden=element.hidden&&getComputedStyle(element).display==='none';
    trigger.click();
    return {hidden,open:!element.hidden,motions:element.getAnimations().length};
  });
  assert.deepEqual(instant,{hidden:true,open:true,motions:0});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await expect(panel.locator('[data-stream-answer]')).toHaveText('The advisory');
  holdMotionStream = false;
  finishMotionStream();
  console.log('PASS Watson widens and reverses panel motion without interrupting a streaming reply or composer focus');
  assert.equal(await panel.locator('[data-progress]').isHidden(), true);
  await panel.locator('[data-pending]').waitFor({ state: 'hidden' });
  await expect(panel.locator('[data-conversation]')).toContainText('The advisory gives an availability date.');
  assert.equal(await panel.getByRole('button', { name: 'Review results' }).isHidden(), true);
  await panel.locator('[data-run-details] > summary').filter({hasText:'610 input · 140 output'}).waitFor();
  const formatted = panel.locator('.gumshoe-agent-text').last();
  await formatted.getByRole('heading', { name: 'What changed' }).waitFor();
  assert.equal(await formatted.locator('li strong').textContent(), 'Available:');
  assert.equal(await formatted.getByRole('cell', { name: 'Nov 10' }).count(), 1);
  assert.equal(await formatted.locator('img').count(), 0);
  const sources = panel.locator('[data-conversation] .gumshoe-answer').last().locator('.gumshoe-citation');
  assert.equal(await sources.count(), 1);
  assert.equal(await sources.locator('blockquote').count(), 2);
  const voiceAnswer = panel.locator('[data-conversation] .gumshoe-answer').last();
  await voiceAnswer.getByRole('button', { name: 'Play briefing' }).click();
  const briefingPlayer = voiceAnswer.getByRole('region', { name: 'Watson briefing' });
  await briefingPlayer.getByText('Case briefing', { exact: true }).waitFor();
  const frame = briefingPlayer.locator('.watson-frame');
  await frame.getByRole('heading', { name: 'When was the update available?', exact: true }).waitFor();
  assert.equal(await frame.getAttribute('data-scene'), 'opening');
  await briefingPlayer.getByRole('button', { name: 'Start briefing', exact: true }).press('Enter');
  await briefingPlayer.getByRole('button', { name: 'Next', exact: true }).click();
  await briefingPlayer.getByText('The advisory gives an availability date.', { exact: true }).waitFor();
  assert.equal(await frame.getAttribute('data-scene'), 'finding');
  assert.equal(await frame.getAttribute('data-direction'), 'forward');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await frame.evaluate(node => getComputedStyle(node).animationName), 'none');
  await briefingPlayer.getByRole('button', { name: 'Previous', exact: true }).click();
  assert.equal(await frame.getAttribute('data-direction'), 'backward');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await briefingPlayer.getByRole('button', { name: 'Next', exact: true }).click();
  await briefingPlayer.getByText('Sources for this answer', { exact: true }).click();
  await briefingPlayer.locator('.gumshoe-citation > summary').click();
  await briefingPlayer.getByText(quote, { exact: true }).waitFor();
  await briefingPlayer.getByRole('button', { name: 'Next question', exact: true }).click();
  assert.equal(await frame.getAttribute('data-scene'), 'closing');
  await briefingPlayer.getByRole('button', { name: 'Review evidence' }).click();
  await briefingPlayer.locator('.watson-exhibit-index button').first().click();
  await briefingPlayer.getByRole('complementary', { name: 'Source exhibit' }).getByText(quote, { exact: true }).waitFor();
  await briefingPlayer.getByRole('button', { name: 'Replay', exact: true }).click();
  await briefingPlayer.getByText('Case briefing', { exact: true }).waitFor();
  await briefingPlayer.getByRole('button', { name: 'Full screen', exact: true }).click();
  await briefingPlayer.getByRole('button', { name: 'Exit full screen' }).waitFor();
  assert.equal(await briefingPlayer.evaluate(node => node.closest('dialog').open), true);
  assert.equal(await briefingPlayer.evaluate(node => node.closest('dialog').clientWidth === innerWidth), true);
  const beforeBriefing = await app.evaluate(() => global.voiceFixture.requests.length);
  const speechPermission = panel.getByRole('region', { name: 'ElevenLabs permission' });
  await briefingPlayer.getByRole('button', { name: 'Voice', exact: true }).click();
  await speechPermission.waitFor();
  assert.equal(await briefingPlayer.evaluate(() => document.fullscreenElement), null);
  assert.equal(await app.evaluate(() => global.voiceFixture.requests.length), beforeBriefing);
  await briefingPlayer.getByRole('button', { name: 'Closed captions' }).click();
  await speechPermission.getByRole('button', { name: 'Allow ElevenLabs' }).click();
  try {
    await briefingPlayer.locator('.watson-caption').filter({ hasText: 'The advisory gives an availability date.' }).waitFor({ timeout: 5000 });
  } catch (error) {
    throw new Error(JSON.stringify({
      briefing: await briefingPlayer.innerText(),
      requests: await app.evaluate(() => global.voiceFixture.requests),
      rendererErrors: errors,
    }), { cause: error });
  }
  const briefingRequests = await app.evaluate((_, index) => global.voiceFixture.requests.slice(index, index + 2), beforeBriefing);
  assert.deepEqual(briefingRequests, ['When was the update available?', 'The advisory gives an availability date.']);
  const briefingVoices = await app.evaluate((_, index) => global.voiceFixture.voices.slice(index, index + 2), beforeBriefing);
  assert.deepEqual(briefingVoices, ['test-voice', 'test-voice']);
  await briefingPlayer.getByText('Sources for this answer', { exact: true }).click();
  await briefingPlayer.getByRole('button', { name: /Play narration|Replay narration/ }).waitFor();
  await briefingPlayer.getByRole('button', { name: 'Next question', exact: true }).click();
  await briefingPlayer.getByRole('button', { name: 'Read full response' }).click();
  await briefingPlayer.waitFor({ state: 'hidden' });
  assert.equal(await formatted.evaluate(node => document.activeElement === node), true);
  await voiceAnswer.getByRole('button', { name: 'Play answer' }).click();
  await voiceAnswer.locator('audio').waitFor();
  await voiceAnswer.getByRole('button', { name: 'Export MP3' }).click();
  await voiceAnswer.getByText('Exported MP3.', { exact: true }).waitFor();
  assert.deepEqual(await readFile(exportPath), synthesized);
  await voiceAnswer.getByRole('button', { name: 'Save audio to Notebook' }).click();
  await voiceAnswer.getByText('Saved audio and spoken text to Notebook.', { exact: true }).waitFor();
  const spoken = await app.evaluate(() => global.voiceFixture.requests.at(-1));
  assert.match(spoken, /Available: Nov 10/);
  assert.doesNotMatch(spoken, /<img|\|/);
  await voiceAnswer.getByRole('button', { name: 'Generate briefing', exact: true }).click();
  await voiceAnswer.getByText(/Send this question, answer, and .* to Ollama/).waitFor();
  await voiceAnswer.getByRole('button', { name: 'Generate draft', exact: true }).click();
  const generated = voiceAnswer.getByRole('region', { name: 'Watson briefing' });
  await generated.getByText('Availability overview', { exact: true }).waitFor();
  await generated.getByRole('button', { name: 'Start briefing', exact: true }).click();
  await generated.getByRole('button', { name: 'Next', exact: true }).click();
  await generated.getByText(quote, { exact: true }).waitFor();
  await generated.getByRole('button', { name: 'Save briefing', exact: true }).click();
  const saveBriefing = page.getByRole('dialog', { name: 'Save briefing', exact: true });
  await saveBriefing.getByLabel('Briefing title', { exact: true }).waitFor();
  await saveBriefing.getByLabel('Briefing subtitle (optional)', { exact: true }).fill('Prepared for the evidence review');
  await saveBriefing.getByRole('button', { name: 'Save to case', exact: true }).click();
  const library = panel.getByRole('tabpanel', { name: 'Briefings' });
  await library.getByRole('heading', { name: 'When was the update available?', level: 3 }).waitFor();
  await library.getByRole('button', { name: 'Rename', exact: true }).click();
  await library.getByLabel('Briefing title').fill('Availability briefing');
  await library.getByRole('button', { name: 'Save title' }).click();
  await library.getByRole('heading', { name: 'Availability briefing', level: 3, exact: true }).waitFor();
  await library.getByRole('button', { name: 'Duplicate', exact: true }).click();
  await library.getByRole('heading', { name: 'Availability briefing (copy)', level: 3, exact: true }).waitFor();
  page.once('dialog', dialog => dialog.accept());
  await library.getByRole('button', { name: 'Delete', exact: true }).click();
  await library.getByRole('heading', { name: 'Availability briefing', level: 3, exact: true }).waitFor();
  await app.evaluate(({ dialog }, tracks) => {
    let index = 0;
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [tracks[Math.min(index++, tracks.length - 1)]] });
  }, soundtrackFiles);
  await panel.getByRole('button', { name: 'Watson settings', exact: true }).click();
  const soundtrackSettings = panel.locator('[data-gumshoe-settings]');
  await soundtrackSettings.getByRole('button', { name: 'Soundtrack', exact: true }).click();
  const chooseSoundtrack = soundtrackSettings.getByRole('button', { name: /Choose local audio/i });
  await chooseSoundtrack.click();
  await soundtrackSettings.getByText(/First local soundtrack/).first().waitFor();
  await soundtrackSettings.getByRole('button', { name: 'Preview soundtrack', exact: true }).click();
  const previewSound = page.locator('[data-watson-soundtrack-preview]');
  await previewSound.waitFor({ state: 'attached' });
  await page.waitForFunction(() => [...document.querySelectorAll('[data-watson-soundtrack-preview]')].some(audio => !audio.paused && audio.readyState >= 1));
  await soundtrackSettings.getByRole('button', { name: 'Stop preview', exact: true }).click();
  assert.equal(await previewSound.evaluate(audio => audio.paused), true);
  await chooseSoundtrack.click();
  await soundtrackSettings.getByText(/Replacement local soundtrack/).first().waitFor();
  await soundtrackSettings.getByRole('checkbox', { name: 'Loop soundtrack', exact: true }).check();
  for (const control of ['Master volume', 'Narration volume', 'Music volume']) {
    const slider = soundtrackSettings.getByRole('slider', { name: control, exact: true });
    await slider.press('End');
    assert.equal(await slider.inputValue(), await slider.getAttribute('max'));
  }
  await soundtrackSettings.getByRole('button', { name: 'Done', exact: true }).click();
  await panel.getByRole('tab', { name: 'Chat', exact: true }).click();
  await panel.getByRole('tab', { name: 'Briefings', exact: true }).click();
  const savedPlayer = library.getByRole('region', { name: 'Watson briefing' });
  await savedPlayer.getByRole('button', { name: 'Full screen', exact: true }).press('Enter');
  await savedPlayer.getByRole('heading', { name: 'Availability briefing', exact: true }).waitFor();
  await savedPlayer.getByText('Prepared for the evidence review', { exact: true }).waitFor();
  const captionLane = savedPlayer.locator('.watson-caption-slot');
  const laneBounds = await captionLane.boundingBox();
  assert.ok(laneBounds && laneBounds.height > 0);
  await savedPlayer.getByRole('button', { name: 'Start briefing', exact: true }).press('Enter');
  await savedPlayer.getByText('Availability overview', { exact: true }).waitFor();
  await savedPlayer.getByRole('button', { name: 'Next', exact: true }).press('Enter');
  await savedPlayer.getByText('Availability date confirmed', { exact: true }).waitFor();
  const findingLane = await captionLane.boundingBox();
  assert.ok(findingLane && findingLane.height === laneBounds.height && findingLane.y === laneBounds.y);
  await savedPlayer.getByRole('button', { name: 'Music', exact: true }).click();
  const soundtrackPlayer = page.locator('[data-watson-soundtrack-player]');
  await page.waitForFunction(() => {
    const audio = document.querySelector('[data-watson-soundtrack-player]');
    return audio && audio.readyState >= 1 && !audio.paused && audio.loop && audio.volume === 1;
  });
  await savedPlayer.getByRole('button', { name: 'Voice', exact: true }).click();
  await savedPlayer.getByRole('button', { name: 'Closed captions', exact: true }).click();
  await savedPlayer.locator('.watson-caption').filter({ hasText: /\S/ }).waitFor();
  await page.waitForFunction(() => {
    const audio = document.querySelector('[data-watson-soundtrack-player]');
    return audio && !audio.paused && Math.abs(audio.volume - 0.32) < 0.025;
  });
  await savedPlayer.getByRole('button', { name: 'Pause', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('[data-watson-soundtrack-player]').paused);
  await savedPlayer.getByRole('button', { name: 'Play narration', exact: true }).click();
  await page.waitForFunction(() => !document.querySelector('[data-watson-soundtrack-player]').paused);
  await page.keyboard.press('Escape');
  await savedPlayer.getByRole('button', { name: 'Full screen', exact: true }).waitFor();
  await panel.getByRole('tab', { name: 'Chat', exact: true }).click();
  assert.equal(await soundtrackPlayer.evaluate(audio => audio.paused), true);
  console.log('PASS Briefing cover, keyboard fullscreen, stable captions, and local soundtrack mix');
  await panel.getByRole('tab', { name: 'Briefings', exact: true }).click();
  await app.evaluate(({ dialog }, files) => {
    const showMessageBox = dialog.showMessageBox;
    globalThis.soundtrackExportPrompts = [];
    dialog.showMessageBox = async (window, options) => {
      if (options?.message !== 'Include the shared soundtrack in this private HTML file?') {
        return showMessageBox.call(dialog, window, options);
      }
      globalThis.soundtrackExportPrompts.push({ name: options.detail, defaultId: options.defaultId });
      return { response: 1 };
    };
    dialog.showSaveDialog = async (_, options) => {
      const ext = options.filters[0].extensions[0];
      return { canceled: false, filePath: files[ext] };
    };
  }, briefingDownloads);
  const downloads = savedPlayer.locator('.watson-briefing-downloads');
  const openDownloads = () => downloads.locator('summary').click();
  const download = name => downloads.getByRole('button', { name, exact: true });
  const downloaded = () => downloads.getByRole('status').filter({ hasText: 'Briefing download saved.' }).waitFor();
  await openDownloads();
  assert.equal(await download('Download narration (MP3)').isDisabled(), true);
  assert.equal(await download('Download captions (WebVTT)').isDisabled(), true);
  const includeSoundtrack = downloads.getByRole('checkbox', { name: 'Include imported soundtrack in HTML', exact: true });
  assert.equal(await includeSoundtrack.isChecked(), false);
  await download('Download offline briefing (HTML)').click();
  await downloaded();
  const offlineHTML = await readFile(briefingDownloads.html, 'utf8');
  assert.match(offlineHTML, /Availability briefing/);
  assert.match(offlineHTML, /Prepared for the evidence review/);
  assert.ok(offlineHTML.includes(quote));
  assert.equal(offlineHTML.includes(soundtrackBytes.toString('base64')), false);
  assert.doesNotMatch(offlineHTML, /Optional local soundtrack|Replacement local soundtrack/);
  await app.evaluate(async ({ BrowserWindow }, file) => {
    const viewer = new BrowserWindow({ show: false, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, partition: 'briefing-export-fixture' } });
    globalThis.offlineBriefingViewer = viewer;
    globalThis.offlineBriefingRequests = [];
    viewer.webContents.session.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (request, proceed) => {
      globalThis.offlineBriefingRequests.push(request.url);
      proceed({ cancel: true });
    });
    await Promise.race([
      viewer.loadFile(file),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Offline briefing did not load')), 10000)),
    ]);
  }, briefingDownloads.html);
  const offline = app.windows().find(window => window !== page);
  await offline.getByRole('heading', { name: 'Availability briefing', exact: true }).waitFor();
  await offline.getByText(quote, { exact: true }).first().waitFor();
  assert.equal(await offline.evaluate(() => typeof window.desktop), 'undefined');
  assert.deepEqual(await app.evaluate(() => globalThis.offlineBriefingRequests), []);
  await app.evaluate(() => globalThis.offlineBriefingViewer.destroy());
  console.log('PASS Briefing HTML opens offline without importing the soundtrack by default');
  await includeSoundtrack.check();
  await download('Download offline briefing (HTML)').click();
  await downloaded();
  assert.equal((await readFile(briefingDownloads.html, 'utf8')).includes(soundtrackBytes.toString('base64')), true);
  assert.equal(await includeSoundtrack.isChecked(), false);
  assert.deepEqual(await app.evaluate(() => globalThis.soundtrackExportPrompts), [{
    name: 'Replacement local soundtrack.mp3', defaultId: 0,
  }]);
  await openDownloads();

  await savedPlayer.getByRole('button', { name: 'Voice', exact: true }).click();
  await savedPlayer.getByRole('button', { name: 'Replay narration', exact: true }).waitFor();
  await openDownloads();
  await download('Download narration (MP3)').click({ trial: true });
  assert.equal(await download('Download captions (WebVTT)').isEnabled(), true);
  await download('Download narration (MP3)').click();
  await downloaded();
  const narrationFile = await readFile(briefingDownloads.mp3);
  assert.ok(narrationFile.length > synthesized.length);
  assert.notDeepEqual(narrationFile, soundtrackBytes);
  execFileSync(ffmpeg, ['-nostdin', '-hide_banner', '-loglevel', 'error', '-i', briefingDownloads.mp3, '-f', 'null', '-']);
  await download('Download captions (WebVTT)').click();
  await downloaded();
  const vtt = await readFile(briefingDownloads.vtt, 'utf8');
  assert.match(vtt, /^WEBVTT/);
  assert.match(vtt, /The advisory says the update became available on November tenth\./);
  const cueTime = stamp => stamp.split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0);
  const cues = [...vtt.matchAll(/(\d\d:\d\d:\d\d\.\d{3}) --> (\d\d:\d\d:\d\d\.\d{3})/g)];
  assert.ok(cues.length > 1 && cues.every(([, start, end], index) => cueTime(end) > cueTime(start)
    && (!index || cueTime(start) >= cueTime(cues[index - 1][2]))));
  await panel.getByRole('tab', { name: 'Chat', exact: true }).click();
  await panel.getByText('Continuing conversation').waitFor();
  await panel.getByRole('button', { name: 'Explain the date' }).click();
  await panel.locator('[data-pending]').waitFor({ state: 'hidden' });
  assert.match(chatPrompts[1], /Previous exchange for context only/);
  await switcher.selectOption('anthropic');
  assert.equal(await panel.locator('[name=gumshoe-include-previous]').isChecked(), false);
  await panel.getByLabel('Research question').fill('Review the switch.');
  await panel.getByRole('button', { name: 'Ask Watson' }).click();
  await panel.getByText(/rejected the request|model connection failed/).waitFor();
  const switched = await app.evaluate(() => global.voiceFixture.chat.at(-1));
  assert.equal(switched.model, 'custom-model');
  assert.match(JSON.stringify(switched.messages), /Review the switch/);
  assert.doesNotMatch(JSON.stringify(switched.messages), /Previous exchange for context only/);
  await panel.locator('[name=gumshoe-include-previous]').check();
  await panel.getByLabel('Research question').fill('Review with prior context.');
  await panel.getByRole('button', { name: 'Ask Watson' }).click();
  await panel.getByText(/rejected the request|model connection failed/).waitFor();
  const optedIn = await app.evaluate(() => global.voiceFixture.chat.at(-1));
  assert.match(JSON.stringify(optedIn.messages), /Previous exchange for context only/);
  assert.match(await panel.locator('[data-conversation]').innerText(), /The advisory gives an availability date/);
  await switcher.selectOption('ollama');
  await page.evaluate(() => {
    const play = HTMLMediaElement.prototype.play;
    window.thinkingCues = [];
    HTMLMediaElement.prototype.play = function (...args) {
      if (this.src.endsWith('/watson-thinking.wav')) {
        window.thinkingCues.push(!document.querySelector('[data-pending]').hidden);
      }
      return play.apply(this, args);
    };
  });
  interruptReply = true;
  await panel.getByLabel('Research question').fill('Test the interrupted stream.');
  await panel.getByRole('button', { name: 'Ask Watson' }).click();
  assert.deepEqual(await page.evaluate(() => window.thinkingCues), [true]);
  await panel.getByText(/Ollama reply ended before it was complete/).waitFor();
  await panel.getByText('Partial reply · Citations and findings have not been verified.').waitFor();
  assert.equal(await panel.locator('[data-stream-answer]').textContent(), 'The advisory');
  assert.equal(await panel.locator('[data-pending] button').count(), 2);
  interruptReply = false;
  await panel.getByRole('button', { name: 'Retry with a shorter answer' }).click();
  await panel.locator('[data-pending]').waitFor({ state: 'hidden' });
  assert.match(await panel.locator('[data-conversation]').last().innerText(), /Test the interrupted stream/);
  await setContext(true);
  await panel.locator('[name=gumshoe-scope]').selectOption('board');
  await setContext(false);
  await panel.locator('[data-previous-option]').waitFor();
  await setContext(true);
  await panel.locator('[name=gumshoe-scope]').selectOption('selected');
  await setContext(false);
  await panel.locator('[name=gumshoe-question]').fill('When was the update available?');
  await panel.getByText('Research actions', { exact: true }).click();
  await panel.getByRole('button', { name: 'Start investigation' }).click();
  await panel.getByRole('heading', { name: 'Investigation brief' }).waitFor();
  await panel.locator('[data-open-context-picker]').click();
  const picker = panel.locator('[data-context-picker]');
  await picker.getByRole('searchbox', { name: 'Search the case' }).fill('Saved advisory');
  await picker.getByRole('checkbox', { name: /Saved advisory link/ }).check();
  await picker.getByRole('button', { name: 'Add selected' }).click();
  await setContext(true);
  await panel.getByRole('button', { name: 'Remove Saved advisory link' }).waitFor();
  await setContext(false);
  await panel.getByRole('tab', { name: 'Chat', exact: true }).click();
  await panel.getByRole('tab', { name: 'Investigation', exact: true }).click();
  await setContext(true);
  assert.equal(await panel.getByLabel('Paste public URLs').inputValue(), '');
  await panel.getByRole('button', { name: 'Remove Saved advisory link' }).waitFor();
  await setContext(false);
  await panel.getByRole('tab', {name:'Investigation', exact:true}).click();
  assert.equal(await panel.locator('button[type=submit]:visible').count(),1);
  assert.equal(await panel.getByLabel('What should Watson focus on? (optional)',{exact:true}).evaluate(field=>field.required),false);
  await panel.getByRole('button', { name: 'Draft', exact: true }).click();
  await expect(panel.locator('.gumshoe-run-status [role=status]')).toHaveText('Draft ready to review', { timeout: 15000 });
  const usage = panel.locator('[data-run-details]');
  await usage.locator(':scope > summary').click();
  await usage.getByText(/Check citations · ollama · gumshoe-test/).click();
  await usage.locator('[data-step=check]').getByText('420 input · 85 / 4,096 output tokens').waitFor();
  await usage.locator(':scope > summary').click();
  await panel.getByRole('button', { name: 'Save as job' }).click();
  const jobs = page.locator('#gumshoe-jobs');
  await jobs.getByRole('heading', { name: 'New job' }).waitFor();
  assert.match(await jobs.getByLabel('Goal').inputValue(), /When was the update available/);
  await jobs.getByText('Pasted notes', { exact: true }).waitFor();
  await jobs.getByRole('button', { name: 'Back to workspace' }).click();
  await panel.getByRole('button', { name: 'Review results' }).click();
  const draftsWorkspace = page.locator('#watson-drafts-panel');
  await expect(draftsWorkspace.getByRole('checkbox', { name: 'Unmatched claim' })).toBeDisabled();
  await draftsWorkspace.getByText('Board preview and options', { exact: true }).click();
  await draftsWorkspace.getByLabel('Destination').selectOption('current');
  const selectAll = draftsWorkspace.getByRole('checkbox', { name: 'Select all eligible changes' });
  await selectAll.check();
  assert.equal(await draftsWorkspace.getByRole('checkbox', { name: 'Acme update available', exact: true }).isChecked(), true);
  assert.equal(await draftsWorkspace.getByRole('checkbox', { name: 'Save briefing to Notebook' }).isChecked(), true);
  assert.equal(await draftsWorkspace.getByRole('checkbox', { name: 'Unmatched claim' }).isChecked(), false);
  await selectAll.uncheck();
  assert.equal(await draftsWorkspace.getByRole('checkbox', { name: 'Acme update available', exact: true }).isChecked(), false);
  await selectAll.check();
  await draftsWorkspace.getByRole('button', { name: 'When were customers notified?', exact: true }).click();
  assert.equal(await draftsWorkspace.getByLabel('Card type for When were customers notified?').inputValue(), 'question');
  await draftsWorkspace.getByLabel('Card type for When were customers notified?').selectOption('source');
  assert.equal(await draftsWorkspace.getByLabel('Connection label').count(), 1);
  await draftsWorkspace.getByRole('checkbox', { name: 'Acme update available → When were customers notified?' }).check();
  await draftsWorkspace.getByLabel('Connection label').fill('Raises notification question');
  await draftsWorkspace.getByRole('button', { name: 'Apply selected changes' }).click();
  await draftsWorkspace.getByText(/Selected drafts saved/).waitFor();
  await draftsWorkspace.locator('.watson-drafts-back').click();
  await panel.getByRole('button', { name: 'Close Watson' }).click();
  await (await boardControl(page, '[data-panel=board]', 'navigation')).click();
  await expect(page.locator('#cards-layer')).toContainText('Acme update available');
  const articlePreview = page.locator('#cards-layer .evidence-card.source').filter({ hasText: 'When were customers notified?' });
  await articlePreview.locator('.board-link-host').filter({ hasText: 'gumshoe-preview.example' }).waitFor({timeout:5000});
  await articlePreview.locator('[data-link-thumbnail]').waitFor({timeout:6000});
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => document.body.classList.add('dark'));
  assert.equal(await articlePreview.locator('.board-citation').evaluate(node => getComputedStyle(node).color), 'rgb(237, 244, 239)');
  assert.equal(await articlePreview.locator('.board-link-host').evaluate(node => getComputedStyle(node).backgroundColor), 'rgb(38, 56, 49)');
  const darkEvent = page.locator('#cards-layer .evidence-card.event').filter({ hasText: 'Acme update available' });
  for (const selector of ['.event-date-chip', '.event-card-citation']) {
    const palette = await darkEvent.locator(selector).evaluate(node => {
      const style = getComputedStyle(node);
      return [style.color, style.backgroundColor];
    });
    assert.deepEqual(palette, ['rgb(241, 246, 243)', 'rgb(38, 56, 49)']);
  }
  await page.evaluate(() => document.body.classList.remove('dark'));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.waitForFunction(() => [...document.querySelectorAll('#cards-layer [data-link-thumbnail]')].some(image => image.naturalWidth > 0));
  const fitted = page.locator('#cards-layer .gumshoe-fitted-card').filter({ hasText: 'Acme update available' });
  const dimensions = await fitted.evaluate(card => {
    const body = card.querySelector(':scope > p'), footer = card.querySelector('footer');
    return { height: card.offsetHeight, body: body.scrollHeight, viewport: body.clientHeight, aboveFooter: body.getBoundingClientRect().bottom <= footer.getBoundingClientRect().top + 1 };
  });
  assert(dimensions.height > 210);
  assert(dimensions.body <= dimensions.viewport + 1);
  assert.equal(dimensions.aboveFooter, true);
  await expect(page.locator('#cards-layer')).toContainText('When were customers notified?');
  await page.getByText('Raises notification question', { exact: true }).first().waitFor({ state: 'attached' });
  await page.getByRole('button', { name: 'Watson', exact: true }).click();
  await panel.getByRole('button', { name: 'Review results' }).click();
  await draftsWorkspace.getByRole('button', { name: 'Develop claims from this evidence' }).click();
  assert.equal(await panel.getByLabel('Research question').inputValue(), '');
  await setContext(true);
  await panel.locator('[name=gumshoe-scope]').selectOption('board');
  await setContext(false);
  await panel.getByRole('tab', {name:'Claims', exact:true}).click();
  await panel.getByRole('button', { name: 'Draft claims' }).click();
  await panel.getByRole('tabpanel', { name: 'Claims' }).waitFor();
  await panel.getByRole('heading', { name: 'Availability preceded discovery' }).waitFor();
  await panel.getByRole('tab', { name: 'Chat', exact: true }).click();
  await panel.getByRole('tabpanel', { name: 'Chat', exact: true }).waitFor();
  await panel.getByRole('tab', { name: 'Claims' }).click();
  await panel.getByRole('heading', { name: 'Availability preceded discovery' }).waitFor();
  const unverifiedProposal = panel.locator('.gumshoe-draft').filter({ hasText: 'Discovery may have happened earlier' });
  await expect(unverifiedProposal).toContainText('One or more cited passages could not be matched');
  assert.equal(await actionIcon('Save as open hypothesis').count(), 1);
  await unverifiedProposal.getByRole('button', { name: 'Save as open hypothesis' }).click();
  assert(await unverifiedProposal.getByRole('button', { name: 'Open in Claims' }).isEnabled());
  await panel.getByRole('button', { name: 'Add to Claims' }).click();
  await expect(panel.getByRole('tabpanel', { name: 'Claims' })).toContainText('Saved as open in Claims.');
  await panel.locator('.gumshoe-draft').filter({ hasText: 'Availability preceded discovery' }).getByRole('button', { name: 'Open in Claims' }).click();
  const claimsPanel = page.locator('#claims-panel');
  await expect(claimsPanel).toContainText('Availability preceded discovery');
  await expect(claimsPanel).toContainText('Discovery may have happened earlier');
  await claimsPanel.getByRole('button', { name: 'Attach existing evidence', exact: true }).click();
  const attachment = page.locator('#input-dialog');
  await attachment.getByRole('searchbox', { name: 'Search existing evidence' }).waitFor();
  await attachment.locator('[name=role]').selectOption('contradicts');
  await attachment.getByRole('button', { name: 'Attach to claim' }).click();
  await claimsPanel.getByRole('button', { name: 'Detach' }).nth(1).waitFor();
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expect(page.locator('#cards-layer')).not.toContainText('Acme update available');
  await page.getByRole('button', { name: 'Watson', exact: true }).click();
  await panel.getByRole('tab', { name: 'Chat', exact: true }).click();
  await panel.getByText('Examples', { exact: true }).click();
  await panel.getByRole('button', { name: 'Find people in evidence' }).click();
  await panel.getByRole('button', { name: 'Review results' }).click();
  await draftsWorkspace.getByRole('button', { name: 'Eleanor Hayes', exact: true }).click();
  const personAction = draftsWorkspace.getByLabel('Action for Eleanor Hayes');
  await personAction.waitFor();
  assert.equal(await personAction.inputValue(), 'new');
  await draftsWorkspace.getByText('Private context can only be added to a private Person record.', { exact: true }).waitFor();
  await draftsWorkspace.getByRole('checkbox', { name: 'Eleanor Hayes', exact: true }).check();
  await draftsWorkspace.getByRole('button', { name: 'Apply selected changes' }).click();
  await draftsWorkspace.getByText('Selected drafts saved to the case.', { exact: true }).waitFor();
  await draftsWorkspace.locator('.watson-drafts-back').click();
  await setContext(true);
  await panel.locator('[name=gumshoe-scope]').selectOption('selected');
  await setContext(false);
  await panel.getByRole('button', { name: 'Close Watson' }).click();
  await (await boardControl(page, '[data-panel=board]', 'navigation')).click();
  const anchor = page.locator('#cards-layer .evidence-card').filter({ hasText: 'Eleanor Hayes' }).first();
  await anchor.locator('h3').click({ button: 'right' });
  await page.getByRole('menuitem', { name: 'Connect evidence with Watson' }).click();
  const connectionView = panel.getByRole('tabpanel', { name: 'Connections' });
  await connectionView.getByRole('heading', { name: 'Eleanor Hayes' }).waitFor();
  assert.equal(await actionIcon('Suggest connections').count(), 1);
  await connectionView.getByRole('button', { name: 'Suggest connections' }).click();
  await connectionView.getByText(/Related evidence/).waitFor();
  assert.equal(await connectionView.locator('[data-link-results]').getByRole('checkbox').count(), 1);
  assert.equal(await page.locator('#gumshoe-links-preview line').count(), 1);
  await panel.getByRole('tab', { name: 'Chat', exact: true }).click();
  assert.equal(await page.locator('#gumshoe-links-preview line').count(), 0);
  await panel.getByRole('tab', { name: 'Connections', exact: true }).click();
  await connectionView.locator('[data-link-results] article').filter({hasText:'Related evidence'}).getByRole('checkbox').check();
  await connectionView.getByRole('button', { name: 'Apply selected' }).click();
  await connectionView.getByText('Saved 1 connection change.', { exact: true }).waitFor();
  await connectionView.getByRole('button', { name: 'Re-evaluate existing' }).click();
  assert.equal(await actionIcon('Review connections').count(), 1);
  await connectionView.getByRole('button', { name: 'Review connections' }).click();
  await connectionView.getByText('Review the evidence and select changes to apply.', { exact: true }).waitFor({ timeout: 8000 });
  assert.match(await connectionView.locator('[data-link-results]').innerText(), /Related evidence → Reviewed relationship/);
  await connectionView.locator('[data-link-results] article').filter({hasText:'Related evidence'}).getByRole('checkbox').check();
  await connectionView.getByRole('button', { name: 'Apply selected' }).click();
  await connectionView.getByText('Saved 1 connection change.', { exact: true }).waitFor();
  noLinkChanges = true;
  await connectionView.getByRole('button', { name: 'Review connections' }).click();
  const unchanged = connectionView.locator('[data-link-results] article').filter({hasText:'Reviewed relationship'});
  await unchanged.getByText(/No revision suggested/).waitFor();
  await unchanged.getByRole('combobox').selectOption('remove');
  assert.equal(await unchanged.getByRole('checkbox').isEnabled(), true);
  await panel.getByRole('tab', { name: 'Chat', exact: true }).click();
  await setContext(true);
  await panel.getByRole('button', { name: 'Remove Saved advisory link' }).click();
  await setContext(false);
  await panel.getByRole('button', { name: 'Close Watson' }).click();
  const commands = page.getByRole('navigation', { name: 'Workspace commands' });
  await commands.getByText('Board', { exact: true }).focus();
  await page.keyboard.press('ArrowDown');
  const connectSelected = commands.getByRole('button', { name: /Connect selected cards/ });
  assert.equal(await connectSelected.getAttribute('aria-disabled'), 'true');
  await expect(connectSelected).toContainText('Select two cards on this board.');
  await page.keyboard.press('Escape');
  await (await boardControl(page, '[data-panel=sources]', 'navigation')).click();
  await page.getByRole('button', { name: 'Saved advisory link', exact: true }).click();
  await page.locator('#sources-panel').getByRole('button', { name: 'Add to Watson context', exact: true }).click();
  await commands.getByText('Research', { exact: true }).click();
  await commands.getByRole('button', { name: 'Draft board', exact: true }).click();
  await setContext(true);
  await panel.getByRole('button', { name: 'Remove Saved advisory link' }).waitFor();
  await setContext(false);
  await panel.getByRole('tab', { name: 'Investigation', exact: true }).click();
  await expect(panel.locator('.gumshoe-run-status [role=status]')).toContainText('Draft ready to review');
  assert.equal(await page.locator('#board-select option').filter({ hasText: 'Watson investigation' }).count(), 0);
  await panel.getByText('Review drafts', { exact: true }).click();
  await panel.getByRole('button', { name: 'Investigation draft', exact: true }).click();
  await draftsWorkspace.getByRole('heading', { name: 'Watson Drafts', exact: true }).waitFor();
  await draftsWorkspace.getByText('Board preview and options', { exact: true }).click();
  assert.equal(await draftsWorkspace.getByLabel('Destination').inputValue(), 'new');
  await draftsWorkspace.getByRole('button', { name: 'Apply selected changes' }).click();
  await draftsWorkspace.getByText(/Selected drafts saved/).waitFor();
  await (await boardControl(page, '[data-panel=board]', 'navigation')).click();
  await expect(page.locator('#cards-layer')).toContainText('Acme update available');
  await expect(page.locator('#connections-layer')).toContainText('Raises question');
  assert.equal(await page.locator('#connections-layer').getByText('Acme update available', { exact: true }).count(), 0);
  await (await boardControl(page, '#undo', 'navigation')).click();
  assert.equal(await page.locator('#board-select option').filter({ hasText: 'Watson investigation' }).count(), 0);
  await expect(page.locator('#cards-layer')).not.toContainText('Acme update available');
  await page.evaluate(() => window.flushProject());
  const { path: projectPath } = JSON.parse(await readFile(path.join(profile, 'last-draft.json'), 'utf8'));
  const savedProject = JSON.parse(await readFile(path.join(projectPath, 'project.json'), 'utf8'));
  assert.deepEqual(savedProject.briefings.map(item => item.title), ['Availability briefing']);
  assert.equal(savedProject.briefings[0].cards[1].text, 'Availability date confirmed');
  assert.equal(savedProject.briefings[0].cards[1].narration, 'The advisory says the update became available on November tenth.');
  assert.equal(savedProject.briefings[0].citations[0].quote, quote);
  const briefing = savedProject.notes.find(note => note.title === 'Watson briefing · AI-generated audio');
  assert.equal(briefing.text, spoken);
  const recording = savedProject.sources.find(source => source.id === briefing.audioSourceIds[0]);
  assert.equal(recording.privateNoteId, briefing.id);
  assert.deepEqual(await readFile(path.join(projectPath, recording.asset)), synthesized);
  assert.equal(savedProject.connections.filter(edge => edge.label === 'Reviewed relationship').length, 1);
  await (await boardControl(page, '[data-panel=sources]', 'navigation')).click();
  const advisory=page.locator('.source-tile').filter({hasText:'Saved advisory link'});
  const promptsBeforeContext=chatPrompts.length;
  await advisory.locator('.source-tile-menu summary').click();
  await advisory.getByRole('button',{name:'Ask Watson',exact:true}).click();
  assert.equal(await panel.getByLabel('Research question').evaluate(node=>document.activeElement===node),true);
  await setContext(true);
  const attachments=panel.locator('[data-attachments-list]');
  await attachments.getByText('Saved advisory link', {exact:true}).waitFor();
  await attachments.getByText('Will fetch on send', {exact:true}).waitFor();
  assert.equal(await attachments.evaluate(node=>{
    const panel=node.closest('aside'),form=node.closest('form'),title=node.querySelector('.gumshoe-attachment-title');
    const previous=title.textContent;
    panel.style.width='340px';
    title.textContent='An exceptionally long source title '.repeat(25);
    const remove=node.querySelector('.gumshoe-attachment-remove');
    const fits=form.scrollWidth<=form.clientWidth+1 && remove.getBoundingClientRect().right<=form.getBoundingClientRect().right;
    title.textContent=previous;
    panel.style.removeProperty('width');
    return fits;
  }),true);
  assert.equal(await attachments.getByRole('button').count(),1);
  await setContext(false);
  await panel.getByRole('button',{name:'Close Watson'}).click();
  await (await boardControl(page,'[data-panel=notebook]','navigation')).click();
  const notebook=page.locator('#notebook');
  await page.getByRole('button',{name:'Edit note',exact:true}).click();
  await notebook.fill('Only share this passage. Keep this sentence out.');
  await page.getByRole('button',{name:'Save note',exact:true}).click();
  await notebook.evaluate(node=>{node.setSelectionRange(0,24);node.dispatchEvent(new Event('select'));});
  await page.getByRole('button',{name:'Ask Watson about selection',exact:true}).click();
  await setContext(true);
  await attachments.getByText(/Selected passage/).waitFor();
  await attachments.getByText('Private', {exact:true}).waitFor();
  await panel.getByText('Private context · Sent when you ask', {exact:true}).waitFor();
  assert.equal(await attachments.getByRole('button').count(),1);
  await setContext(false);
  assert.equal(chatPrompts.length,promptsBeforeContext);
  const speak=panel.getByRole('switch',{name:'Speak replies'});
  assert.equal(await speak.getAttribute('aria-checked'),'false');
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('lazarus-pi:gumshoe-voice')).cloudConsent),true);
  await speak.click();
  await panel.locator('[data-speak-replies][aria-checked=true]').waitFor();
  assert(await speechPermission.isHidden());
  await panel.getByLabel('Research question').fill('What does this selected passage say?');
  await panel.getByRole('button',{name:'Ask Watson',exact:true}).click();
  await panel.getByRole('heading',{name:'What does this selected passage say?',exact:true}).last().waitFor();
  await panel.locator('[data-pending]').waitFor({state:'hidden'});
  assert.equal(chatPrompts.length,promptsBeforeContext+1);
  const scoped=JSON.parse(chatPrompts.at(-1));
  assert.deepEqual(scoped.sources.map(item=>item.text),['Only share this passage.']);
  const spokenReply=panel.locator('[data-conversation] .gumshoe-answer').last().locator('audio');
  await spokenReply.waitFor();
  await speak.click();
  assert.equal(await speak.getAttribute('aria-checked'),'false');
  assert(await spokenReply.evaluate(audio=>audio.paused));
  await panel.getByRole('button', { name: 'Close Watson', exact: true }).click();
  await page.locator('#file-menu-button').click();
  await page.locator('[data-file=case-desk]').click();
  await page.waitForFunction(() => document.body.classList.contains('case-desk-open'));
  await page.locator('[data-case-action=new]').click();
  const newCase = page.locator('#input-dialog');
  await newCase.getByLabel('Investigation name', { exact: true }).fill('Soundtrack isolation fixture');
  await newCase.getByRole('button', { name: 'Create investigation', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('#project-title').textContent === 'Soundtrack isolation fixture'
    && !document.body.classList.contains('case-desk-open'));
  await page.locator('#gumshoe-toggle').click();
  await panel.getByRole('tab', { name: 'Briefings', exact: true }).click();
  assert.equal(await library.getByRole('button', { name: 'Availability briefing', exact: true }).count(), 0);
  assert.equal(await soundtrackPlayer.evaluate(audio => audio.paused), true);
  await panel.getByRole('button', { name: 'Watson settings', exact: true }).click();
  await soundtrackSettings.getByRole('button', { name: 'Soundtrack', exact: true }).click();
  await soundtrackSettings.getByText(/Replacement local soundtrack/).first().waitFor();
  await soundtrackSettings.getByRole('button', { name: 'Done', exact: true }).click();
  assert.deepEqual(errors, []);
  console.log('PASS Watson Ollama flows, saved briefing cover and fullscreen captions, soundtrack preview and mix, and case isolation');
} finally {
  await app?.evaluate(() => {
    if (globalThis.offlineBriefingViewer && !globalThis.offlineBriefingViewer.isDestroyed()) globalThis.offlineBriefingViewer.destroy();
  }).catch(() => {});
  await app?.close();
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await rm(profile, { recursive: true, force: true });
}
