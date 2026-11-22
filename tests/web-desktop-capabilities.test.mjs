import assert from 'node:assert/strict';
import {createServer} from 'node:net';
import {execFileSync, spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, readFile, rmdir, unlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import {chromium} from 'playwright';
import media from '../electron/presentation-media.cjs';

async function browserApp(t, relay = false) {
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const {port} = socket.address();
  await new Promise(resolve => socket.close(resolve));
  const origin = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, ['scripts/serve-web.mjs', String(port)], {
    windowsHide: true, env: {...process.env, PARITY_WEB_ENABLED: relay ? '1' : '', PARITY_WEB_ORIGIN: origin,
      PARITY_WEB_AUDIENCE_MEDIA: relay ? '1' : '', PARITY_WEB_WATSON_ACCESS_TOKEN: '', PARITY_WEB_RESEARCH_ACCESS_TOKEN: '',
      RESEARCH_WEB_ENABLED: '', WATSON_WEB_ENABLED: ''},
  });
  const exited = once(child, 'exit');
  t.after(async () => { if (child.exitCode === null) child.kill(); await exited; });
  await Promise.race([once(child.stdout, 'data'), exited.then(() => { throw Error('Web preview did not start.'); })]);
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const page = await browser.newPage({acceptDownloads: true});
  await page.goto(origin);
  await page.locator('html[data-startup-state=ready]').waitFor();
  return {browser, page};
}

test('browser saves an independent case copy, stages local audio and downloads an offline audience story', async t => {
  const {browser, page} = await browserApp(t);
  const download = page.waitForEvent('download');
  const result = await page.evaluate(async () => {
    const {addEvidence, card, captureView} = await import('./core.mjs');
    const {encodeWav} = await import('./audio-model.mjs');
    const desktop = window.desktop;
    const original = await desktop.createCase('new', 'Original');
    const copy = await desktop.saveCopy(original.project, 'Independent copy');
    const project = copy.project;
    const {token} = await desktop.beginRecording({purpose: 'research'});
    await desktop.recordingStarted(token);
    const saved = await desktop.saveRecording({token, data: encodeWav([new Float32Array(8000)], 8000),
      project, title: 'Recorded evidence'});
    project.sources.push({id: 'private-recording', kind: 'audio', asset: saved.asset, title: saved.name});
    const publicCard = addEvidence(project, {...card('note'), title: 'Audience evidence'});
    const privateCard = addEvidence(project, {...card('note'), title: 'PRIVATE_EVIDENCE_CANARY', private: true, sourceId: 'private-recording'});
    const board = project.boards[0];
    const view = {id: 'audience-view', title: 'Audience view', notes: 'PRIVATE_NOTES_CANARY',
      chapterId: project.chapters[0].id, boardId: board.id, cardIds: [publicCard.id, privateCard.id], reveal: false};
    project.views.push(view);
    captureView(project, view);
    await desktop.save(project);
    const originalAfter = await desktop.openRecent(original.path);
    await desktop.openRecent(copy.path);
    const rendered = await desktop.exportAudience(project);
    return {different: project.id !== original.project.id, originalCount: originalAfter.project.sources.length,
      duration: saved.duration, views: rendered.views, playback: await desktop.readAsset('private-recording')};
  });
  assert.equal(result.different, true);
  assert.equal(result.originalCount, 0);
  assert.equal(result.duration, 1);
  assert.equal(result.views, 1);
  assert.match(result.playback, /^data:audio\/wav;base64,/);
  const directory = await mkdtemp(join(tmpdir(), 'lazarus-web-audience-'));
  const path = join(directory, 'audience.html');
  await (await download).saveAs(path);
  t.after(async () => { await unlink(path); await rmdir(directory); });
  const html = await readFile(path, 'utf8');
  assert(!html.includes('PRIVATE_EVIDENCE_CANARY'));
  assert(!html.includes('PRIVATE_NOTES_CANARY'));
  assert(!html.includes('private-recording'));
  const viewer = await browser.newPage();
  await viewer.goto(pathToFileURL(path).href);
  await viewer.getByRole('heading', {name: 'Audience evidence', exact: true}).waitFor();

  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.context().setOffline(true);
  await page.reload();
  await page.locator('html[data-startup-state=ready]').waitFor();
  await page.getByRole('button', {name: 'Resume Independent copy', exact: true}).click();
  await page.locator('#project-title').filter({hasText: 'Independent copy'}).waitFor();
});

test('browser keeps one soundtrack per profile and submits a briefing only after consent', async t => {
  const {page} = await browserApp(t, true);
  const soundtrack = execFileSync(media.ffmpegPath(), ['-nostdin','-hide_banner','-loglevel','error','-f','lavfi',
    '-i','sine=frequency=440:duration=0.25','-c:a','libmp3lame','-f','mp3','pipe:1'], {windowsHide:true});
  const chosen = page.evaluate(() => window.desktop.chooseWatsonSoundtrack());
  await page.locator('dialog.project-files-dialog input[type=file]').setInputFiles({
    name:'briefing-score.mp3', mimeType:'audio/mpeg', buffer:soundtrack,
  });
  assert.equal((await chosen).name, 'briefing-score.mp3');
  await page.reload();
  await page.locator('html[data-startup-state=ready]').waitFor();
  assert.equal(await page.evaluate(async () => (await window.desktop.getWatsonSoundtrack()).name), 'briefing-score.mp3');
  const requests = [];
  page.on('request', request => {
    if (request.url().endsWith('/api/parity/briefing-export')) requests.push(request.postDataJSON());
  });
  await page.evaluate(async () => {
    const {project} = await window.desktop.createCase('new', 'Harbor');
    const at = new Date().toISOString();
    const cards = [{label:'Case briefing', text:'Harbor'}, {label:'Watson findings', text:'The hearing moved.'},
      {label:'End of briefing', text:'Confirm the new date.'}];
    window.exportFixture = {caseId:project.id, format:'html', includeSoundtrack:true, briefing:{
      version:1, id:'harbor-briefing', title:'Harbor', question:'What changed?', summary:'The hearing moved.',
      cards, sources:[], citations:[], privateContext:true, createdAt:at, updatedAt:at,
    }};
  });
  page.once('dialog', dialog => dialog.dismiss());
  assert.equal(await page.evaluate(() => window.desktop.exportWatsonBriefing(window.exportFixture)), null);
  assert.equal(requests.length, 0);
  const download = page.waitForEvent('download');
  page.once('dialog', dialog => dialog.accept());
  assert.deepEqual(await page.evaluate(() => window.desktop.exportWatsonBriefing(window.exportFixture)),
    {path:'Harbor - briefing.html'});
  assert.equal((await download).suggestedFilename(), 'Harbor - briefing.html');
  assert.equal(requests.length, 1);
  assert.deepEqual(Object.keys(requests[0]), ['input']);
  assert.equal(requests[0].input.soundtrack, soundtrack.toString('base64'));
  await page.evaluate(() => window.desktop.removeWatsonSoundtrack());
  await page.reload();
  await page.locator('html[data-startup-state=ready]').waitFor();
  assert.equal(await page.evaluate(() => window.desktop.getWatsonSoundtrack()), null);
});

test('live browser audience clears revoked content before relay preparation finishes', {timeout: 30000}, async t => {
  const {page} = await browserApp(t, true);
  page.setDefaultTimeout(5000);
  await page.evaluate(async () => {
    const {addEvidence, card, captureView} = await import('./core.mjs');
    const {encodeWav} = await import('./audio-model.mjs');
    const {hashBytes} = await import('./web-audience-export.mjs');
    const desktop = window.desktop;
    const {project} = await desktop.createCase('new', 'Audience review');
    const {token} = await desktop.beginRecording({purpose: 'research'});
    await desktop.recordingStarted(token);
    const bytes = encodeWav([new Float32Array(8000)], 8000);
    const recording = await desktop.saveRecording({token, data: bytes, project, title: 'Public narration'});
    project.sources.push({id: 'narration', kind: 'audio', asset: recording.asset, title: recording.name});
    const first = addEvidence(project, {...card('note'), title: 'REVOKED_DISCLOSURE'});
    const second = addEvidence(project, {...card('note'), title: 'New audience view', x: 550});
    const view = {id: 'audience-view', title: 'Audience view', notes: 'PRIVATE_SPEAKER_NOTES',
      chapterId: project.chapters[0].id, boardId: project.boards[0].id, cardIds: [first.id, second.id], reveal: false};
    project.views.push(view);
    captureView(project, view);
    await desktop.save(project);
    const hash = await hashBytes(new Uint8Array(bytes));
    const show = () => desktop.present({project, viewId: view.id, step: 1});
    window.showUpdatedAudience = () => {
      project.evidence.find(item => item.id === first.evidenceId).private = true;
      view.narration = {sourceId: 'narration', start: 0, end: 1, delay: 0, volume: 1, autoplay: false, approved: true, hash};
      return show();
    };
    const launch = document.createElement('button');
    launch.textContent = 'Start live audience fixture';
    Object.assign(launch.style, {position: 'fixed', top: '20px', left: '20px', zIndex: '10000'});
    launch.onclick = () => { desktop.openAudienceWindow(project); void show(); };
    document.body.append(launch);
  });
  // Start with a case-scoped approval for its one local audio source.
  await page.evaluate(() => {
    // Studio approval is normally triggered by the Story controls before presentation.
    window.fixtureOriginalConfirm = window.confirm;
    window.confirm = () => true;
  });
  await page.evaluate(() => window.desktop.approveAudio('narration'));
  await page.evaluate(() => { window.confirm = window.fixtureOriginalConfirm; });

  const opening = page.context().waitForEvent('page', {timeout: 5000});
  await page.getByRole('button', {name: 'Start live audience fixture'}).click();
  const audience = await opening;
  audience.setDefaultTimeout(5000);
  await audience.getByRole('heading', {name: 'REVOKED_DISCLOSURE'}).waitFor();
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  t.after(release);
  await page.route('**/api/parity/audience-media', async route => {
    await gate;
    await route.continue();
  });
  const mediaRequest = page.waitForRequest('**/api/parity/audience-media');
  await page.evaluate(() => { window.audiencePreparation = window.showUpdatedAudience(); });
  await mediaRequest;
  await audience.getByRole('heading', {name: 'REVOKED_DISCLOSURE'}).waitFor({state: 'hidden'});
  assert(!await audience.locator('body').innerText().then(text => text.includes('PRIVATE_SPEAKER_NOTES')));
  release();
  assert(await page.evaluate(() => window.audiencePreparation));
  await audience.locator('.stage-narration audio').waitFor({state: 'attached'});
  const closed = audience.waitForEvent('close', {timeout: 5000});
  await page.evaluate(() => window.desktop.stopPresentation());
  await closed;
});

test('Chromium retains linked file handles and exports portable bytes after relinking', {timeout: 20000}, async t => {
  const {page} = await browserApp(t);
  const linked = await page.evaluate(async () => {
    const desktop = window.desktop;
    const {path, project} = await desktop.createCase('new', 'Linked case');
    const directory = await navigator.storage.getDirectory();
    const file = await directory.getFileHandle('original.txt', {create: true});
    const writer = await file.createWritable();
    await writer.write('Original linked bytes');
    await writer.close();
    window.showOpenFilePicker = async () => [file];
    const source = await desktop.linkSource({project, kind: 'document'});
    project.sources.push({id: source.id, kind: 'document', title: source.name, fileName: source.name, linked: true});
    await desktop.save(project);
    return {path, id: source.id};
  });
  await page.reload();
  await page.locator('html[data-startup-state=ready]').waitFor();
  const original = await page.evaluate(async ({path, id}) => {
    const desktop = window.desktop;
    window.linkFixture = await desktop.openRecent(path);
    return desktop.readDocument(id);
  }, linked);
  assert.deepEqual(original, {format: 'text', text: 'Original linked bytes'});
  const unavailable = await page.evaluate(async ({id}) => {
    const desktop = window.desktop;
    const originalPermission = FileSystemHandle.prototype.queryPermission;
    FileSystemHandle.prototype.queryPermission = async () => 'denied';
    try {
      const info = await desktop.sourceInfo(id);
      const failure = await desktop.exportProject(window.linkFixture.project).catch(error => error.message);
      return {available: info.available, failure};
    } finally { FileSystemHandle.prototype.queryPermission = originalPermission; }
  }, linked);
  assert.equal(unavailable.available, false);
  assert.match(unavailable.failure, /Relink the original/);
  const download = page.waitForEvent('download');
  await page.evaluate(async ({id}) => {
    const desktop = window.desktop;
    const directory = await navigator.storage.getDirectory();
    const replacement = await directory.getFileHandle('replacement.txt', {create: true});
    const writer = await replacement.createWritable();
    await writer.write('Replacement linked bytes');
    await writer.close();
    window.showOpenFilePicker = async () => [replacement];
    await desktop.relinkSource(id);
    await desktop.exportProject(window.linkFixture.project);
  }, linked);
  const bundlePath = await (await download).path();
  const {readWebBundle} = await import('../src/web-bundle.mjs');
  const portable = await readWebBundle(new Blob([await readFile(bundlePath)]));
  assert.equal(portable.project.sources[0].linked, undefined);
  assert.equal(new TextDecoder().decode(portable.assets[0].bytes), 'Replacement linked bytes');
});

test('Case Desk accepts project files and dropped folders; cleanup keeps referenced assets', {timeout: 25000}, async t => {
  const {page} = await browserApp(t);
  const projectJSON = await page.evaluate(async () => {
    const {blankProject} = await import('./core.mjs');
    return JSON.stringify(blankProject('Standalone manifest'));
  });
  await page.locator('[data-case-action=open]').click();
  await page.locator('[data-file-choice=file]').click();
  await page.locator('.project-files-dialog input[type=file]').setInputFiles({name: 'project.json',
    mimeType: 'application/json', buffer: Buffer.from(projectJSON)});
  await page.locator('#project-title').filter({hasText: 'Standalone manifest'}).waitFor();
  await page.evaluate(() => document.querySelector('[data-file=case-desk]').click());
  await page.locator('#case-desk').waitFor();
  await page.evaluate(async () => {
    const {addEvidence, blankProject, card} = await import('./core.mjs');
    const project = blankProject('Dropped folder');
    project.sources = [
      {id: 'used-file', title: 'Referenced file', kind: 'document', asset: 'assets/used.txt'},
      {id: 'unused-file', title: 'Unused file', kind: 'document', asset: 'assets/unused.txt'},
    ];
    addEvidence(project, {...card('source'), title: 'Evidence', sourceId: 'used-file'});
    const files = new Map([
      ['project.json', new File([JSON.stringify(project)], 'project.json')],
      ['assets/used.txt', new File(['Keep these bytes'], 'used.txt')],
      ['assets/unused.txt', new File(['Cleanup target'], 'unused.txt')],
    ]);
    const entry = {isDirectory: true, getFile(name, _options, deliver, fail) {
      if (!files.has(name)) fail(new DOMException('File unavailable', 'NotFoundError'));
      else deliver({file: resolve => resolve(files.get(name))});
    }};
    const data = new DataTransfer();
    Object.defineProperty(data, 'items', {value: [{kind: 'file', webkitGetAsEntry: () => entry}]});
    document.querySelector('.case-desk-dropzone').dispatchEvent(new DragEvent('drop', {bubbles: true, dataTransfer: data}));
  });
  await page.locator('#project-title').filter({hasText: 'Dropped folder'}).waitFor();
  const review = await page.evaluate(() => window.desktop.previewMediaCleanup());
  assert.deepEqual(review.files.map(item => item.sourceIds), [['unused-file']]);
  page.once('dialog', dialog => dialog.accept());
  const cleaned = await page.evaluate(review => window.desktop.purgeMediaCleanup(review.token, [review.files[0].asset]), review);
  assert.deepEqual(cleaned.removed, ['assets/unused.txt']);
  page.once('dialog', dialog => dialog.accept());
  const recovered = await page.evaluate(async () => {
    const state = await window.desktop.recover();
    return {ids: state.project.sources.map(source => source.id), document: await window.desktop.readDocument('used-file')};
  });
  assert.deepEqual(recovered, {ids: ['used-file'], document: {format: 'text', text: 'Keep these bytes'}});
});
