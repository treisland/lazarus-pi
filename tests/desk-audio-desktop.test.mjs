import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {_electron as electron} from 'playwright';
import {enterInvestigation} from './startup-helper.mjs';

const require = createRequire(import.meta.url);
const profile = await mkdtemp(path.join(tmpdir(), 'lazarus-desk-audio-'));
const packaged = process.env.TH_PACKAGED_EXE;
const env = {...process.env, TH_TEST_USERDATA: profile};
delete env.ELECTRON_RUN_AS_NODE;
let app;
async function assertAudible(window) {
  for (let attempt = 0; attempt < 25; attempt++) {
    if (await window.evaluate(browserWindow => browserWindow.webContents.isCurrentlyAudible())) return;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.fail('Electron did not report the music as audible');
}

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
  await dialog.getByRole('slider', {name: /Music volume/}).fill('100');
  await dialog.getByRole('button', {name: 'Play music'}).click();
  await dialog.getByRole('status').getByText('Background music is playing.').waitFor();
  await page.waitForFunction(() => window.deskAudioClips.some(clip =>
    clip.src.endsWith('background-music.mp3') && clip.currentTime > 0 && clip.volume === 1));
  const window = await app.browserWindow(page);
  await assertAudible(window);
  await dialog.getByRole('checkbox', {name: 'Enable office ambience'}).check();
  await page.waitForFunction(() => window.deskAudioClips.length === 2 &&
    window.deskAudioClips.every(clip => clip.currentTime > 0 && clip.loop && clip.src.endsWith('.mp3')));
  await dialog.getByRole('checkbox', {name: 'Mute all desk audio'}).check();
  await page.waitForFunction(() => window.deskAudioClips.every(clip => clip.paused));
  await dialog.getByRole('checkbox', {name: 'Mute all desk audio'}).uncheck();
  await page.waitForFunction(() => window.deskAudioClips.every(clip => !clip.paused));
  await dialog.getByRole('button', {name: 'Done'}).click();
  assert.equal(await dialog.isVisible(), false);

  await enterInvestigation(page);
  const card = page.locator('.evidence-card h3:visible').first();
  await card.scrollIntoViewIfNeeded();
  const bounds = await card.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 45, bounds.y + bounds.height / 2 + 25, {steps: 5});
  await page.mouse.up();
  await page.waitForFunction(() => window.deskAudioClips.some(clip => clip.src.endsWith('evidence-drop.wav') && clip.currentTime > 0));

  const drops = await page.evaluate(() => window.deskAudioClips.filter(clip => clip.src.endsWith('evidence-drop.wav')).length);
  await page.evaluate(() => {
    const host = document.querySelector('#viewport'), bounds = host.getBoundingClientRect();
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', 'A dropped note');
    host.dispatchEvent(new DragEvent('drop', {bubbles: true, dataTransfer, clientX: bounds.x + 90, clientY: bounds.y + 90}));
  });
  await page.waitForFunction(count => window.deskAudioClips.filter(clip => clip.src.endsWith('evidence-drop.wav')).at(count)?.currentTime > 0, drops);
  assert.deepEqual(errors, []);
  console.log('PASS Electron decodes bundled MP3 loops and WAV effects and honors master mute');
} finally {
  await app?.close();
  await rm(profile, {recursive: true, force: true, maxRetries: 4});
}
