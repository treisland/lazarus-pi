import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {_electron as electron} from 'playwright';

const require = createRequire(import.meta.url);
const profile = await mkdtemp(path.join(tmpdir(), 'lazarus-desk-audio-'));
const packaged = process.env.TH_PACKAGED_EXE;
const env = {...process.env, TH_TEST_USERDATA: profile};
delete env.ELECTRON_RUN_AS_NODE;
let app;

try {
  app = await electron.launch({executablePath: packaged || require('electron'), args: packaged ? [] : ['.'], env});
  const page = await app.firstWindow();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.evaluate(() => {
    const NativeAudio = window.Audio;
    window.deskAudioClips = [];
    window.Audio = function (...args) {
      const clip = new NativeAudio(...args);
      window.deskAudioClips.push(clip);
      return clip;
    };
  });
  await page.getByRole('button', {name: 'Audio settings', exact: true}).filter({visible: true}).click();
  const dialog = page.getByRole('dialog', {name: 'Audio settings'});
  await dialog.getByRole('checkbox', {name: 'Enable office ambience'}).check();
  await dialog.getByRole('checkbox', {name: 'Enable background music'}).check();
  await page.waitForFunction(() => window.deskAudioClips.length === 2 &&
    window.deskAudioClips.every(clip => clip.currentTime > 0 && clip.loop && clip.src.endsWith('.mp3')));
  await dialog.getByRole('checkbox', {name: 'Mute all desk audio'}).check();
  await page.waitForFunction(() => window.deskAudioClips.every(clip => clip.paused));
  await dialog.getByRole('checkbox', {name: 'Mute all desk audio'}).uncheck();
  await page.waitForFunction(() => window.deskAudioClips.every(clip => !clip.paused));
  await dialog.getByRole('button', {name: 'Done'}).click();
  assert.equal(await dialog.isVisible(), false);

  await page.evaluate(async () => {
    const {playDeskEvent} = await import(new URL('desk-audio.mjs', location.href));
    playDeskEvent('viewer.page.changed');
  });
  await page.waitForFunction(() => window.deskAudioClips.some(clip => clip.src.endsWith('page-turn.wav') && clip.currentTime > 0));
  assert.deepEqual(errors, []);
  console.log('PASS Electron decodes bundled MP3 loops and WAV effects and honors master mute');
} finally {
  await app?.close();
  await rm(profile, {recursive: true, force: true, maxRetries: 4});
}
