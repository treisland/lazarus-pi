import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from 'playwright';
import { blankProject, validateProject } from '../src/core.mjs';
import { createSavedBriefing } from '../src/gumshoe-briefings-model.mjs';
import media from '../electron/presentation-media.cjs';

const require = createRequire(import.meta.url);
const temp = await mkdtemp(join(tmpdir(), 'lazarus-briefing-download-'));
const directory = join(temp, 'case');
const file = join(temp, 'private-briefing.html');
const audioFile = join(temp, 'private-briefing.mp3');
const captionsFile = join(temp, 'private-briefing.vtt');
const soundtrack = join(temp, 'local-soundtrack.mp3');
const env = { ...process.env, TH_TEST_USERDATA: join(temp, 'profile'), TH_TEST_DIR: directory };
delete env.ELECTRON_RUN_AS_NODE;
delete env.TH_TEST_GUIDED_FILES;

const project = blankProject('Native briefing download');
const quote = 'The hearing moved to Monday.';
const briefing = createSavedBriefing({
  turn: { question: 'What changed?', result: {
    summary: quote, privateContext: true, citations: [{ sourceId: 'S1', quote }],
  } },
  cards: [{ label: 'Case briefing', text: 'Review the hearing' }, { label: 'Watson findings', text: quote, citationIndex: 0 },
    { label: 'End of briefing', text: 'Verify the hearing date' }],
  sources: [{ id: 'S1', title: 'County notice', url: 'https://example.com/notice' }],
});

let app;
try {
  await mkdir(directory);
  await writeFile(join(directory, 'project.json'), JSON.stringify(validateProject(project)));
  const synthesized = spawnSync(media.ffmpegPath(), ['-hide_banner','-loglevel','error','-f','s16le','-ar','24000',
    '-ac','1','-i','pipe:0','-codec:a','libmp3lame','-f','mp3','pipe:1'],
  { input: Buffer.alloc(12000), windowsHide: true, timeout: 10000 });
  assert.equal(synthesized.status, 0);
  await writeFile(soundtrack, synthesized.stdout);
  app = await electron.launch({ executablePath: process.env.TH_PACKAGED_EXE || require('electron'),
    args: process.env.TH_PACKAGED_EXE ? [] : ['.'], env });
  await app.evaluate(({ dialog }, { destinations, soundtrackFile, voiceBytes }) => {
    globalThis.briefingDialogVisits = 0;
    dialog.showSaveDialog = async (_window, options) => {
      globalThis.briefingDialogVisits++;
      return globalThis.cancelBriefingFixture ? { canceled: true }
        : { canceled: false, filePath: destinations[options.filters[0].extensions[0]] };
    };
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [soundtrackFile] });
    dialog.showMessageBox = async () => ({ response: globalThis.includeSoundtrackFixture ? 1 : 0 });
    const original = globalThis.fetch;
    globalThis.fetch = async (url, options) => String(url).startsWith('https://api.elevenlabs.io/v1/text-to-speech/')
      ? new Response(Uint8Array.from(voiceBytes), { headers: { 'content-type': 'audio/mpeg' } }) : original(url, options);
  }, { destinations: { html: file, mp3: audioFile, vtt: captionsFile }, soundtrackFile: soundtrack, voiceBytes: [...synthesized.stdout] });
  const page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  await page.waitForSelector('html[data-startup-state=ready]');
  await page.locator('[data-case-action=open]').click();
  await page.waitForFunction(() => !document.body.classList.contains('case-desk-open'));
  const download = input => page.evaluate(payload => window.desktop.exportWatsonBriefing(payload), input);
  const request = { caseId: project.id, briefing, format: 'html' };
  await assert.rejects(download({ ...request, caseId: 'another-case' }), /investigation changed/);
  assert.equal(await app.evaluate(() => globalThis.briefingDialogVisits), 0);
  await app.evaluate(() => { globalThis.cancelBriefingFixture = true; });
  assert.equal(await download(request), null);
  await assert.rejects(readFile(file), /ENOENT/);
  await app.evaluate(() => { globalThis.cancelBriefingFixture = false; });
  assert.ok(await page.evaluate(() => window.desktop.chooseWatsonSoundtrack()));
  assert.deepEqual(await download(request), { path: file });
  const html = await readFile(file, 'utf8');
  assert(html.includes(quote));
  assert(html.includes('https://example.com/notice'));
  assert(!html.includes('Optional local soundtrack'));
  assert(!html.includes('<script'));
  assert.equal(await download({ ...request, includeSoundtrack: true }), null);
  assert.equal(await readFile(file, 'utf8'), html);
  await app.evaluate(() => { globalThis.includeSoundtrackFixture = true; });
  assert.deepEqual(await download({ ...request, includeSoundtrack: true }), { path: file });
  assert((await readFile(file, 'utf8')).includes('Optional local soundtrack'));
  const voiceTokens = await page.evaluate(async ({ caseId, cards }) => {
    await window.desktop.saveGumshoeConnection({ provider:'elevenlabs', key:'test-briefing-export-key' });
    const tokens = [];
    for (const card of cards) {
      const clip = await window.desktop.generateGumshoeVoice({
        caseId, text:card.text, voice:'fixture-voice', requestId:crypto.randomUUID(), transient:true, briefing:true,
      });
      tokens.push(clip.token);
    }
    return tokens;
  }, { caseId: project.id, cards: briefing.cards });
  await assert.rejects(download({ ...request, format: 'mp3', voiceTokens: [...voiceTokens].reverse() }), /no longer match/);
  assert.deepEqual(await download({ ...request, format: 'mp3', voiceTokens }), { path: audioFile });
  assert.deepEqual(await download({ ...request, format: 'vtt', voiceTokens }), { path: captionsFile });
  assert.equal((await readFile(audioFile)).subarray(0, 3).toString(), 'ID3');
  assert.match(await readFile(captionsFile, 'utf8'), /^WEBVTT[\s\S]+The hearing moved to Monday\./);
  await page.evaluate(() => window.desktop.setCaseDeskMode(true));
  await assert.rejects(download({ ...request, format: 'mp3', voiceTokens }), /no longer ready/);
  console.log('PASS native briefing exports guard case, consent, and narration order, and create offline HTML, MP3, and WebVTT');
} finally {
  await app?.close();
  await rm(temp, { recursive: true, force: true });
}
