import config from '../src/desk-audio-config.mjs';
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
function waitCue(page, id, count = 1) {
  return page.waitForFunction(({id, count}) =>
    window.deskAudioClips.some(clip => clip.src.endsWith('/' + id + '.wav') && clip.testPlayCount >= count && clip.currentTime > 0),
  {id, count}, {timeout: 6000});
}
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
      const play = clip.play.bind(clip);
      clip.testPlayCount = 0;
      clip.play = () => {
        clip.testPlayCount++;
        return play();
      };
      window.deskAudioClips.push(clip);
      return clip;
    };
  });
  await page.getByRole('button', {name: 'Audio settings', exact: true}).filter({visible: true}).click();
  const dialog = page.getByRole('dialog', {name: 'Audio settings'});
  await dialog.getByRole('slider', {name: /Music volume/}).fill('100');
  await dialog.getByRole('button', {name: 'Play music'}).click();
  await dialog.getByRole('status').getByText('Background music is playing.').waitFor();
  await page.waitForFunction(file => window.deskAudioClips.some(clip =>
    clip.src.endsWith(file) && clip.currentTime > 0 && clip.volume === 1), config.musicTracks.find(track => track.id === config.defaults.musicTrack).file.slice(1));
  const window = await app.browserWindow(page);
  await assertAudible(window);
  await dialog.getByRole('checkbox', {name: 'Enable office ambience'}).check();
  await page.waitForFunction(() => window.deskAudioClips.filter(clip =>
    clip.currentTime > 0 && clip.loop && clip.src.endsWith('.mp3')).length === 2);
  await dialog.getByRole('checkbox', {name: 'Mute all desk audio'}).check();
  await page.waitForFunction(() => window.deskAudioClips.every(clip => clip.paused));
  await dialog.getByRole('checkbox', {name: 'Mute all desk audio'}).uncheck();
  await page.waitForFunction(() => window.deskAudioClips.every(clip => !clip.loop || !clip.paused));
  await dialog.getByRole('button', {name: 'Done'}).click();
  assert.equal(await dialog.isVisible(), false);

  await enterInvestigation(page);
  const muteButton = page.getByRole('button', {name: 'Mute desk audio', exact: true});
  await muteButton.click();
  assert.equal(await muteButton.getAttribute('aria-pressed'), 'true');
  await page.waitForFunction(() => window.deskAudioClips.every(clip => clip.paused));
  await page.keyboard.press('Control+Shift+M');
  assert.equal(await muteButton.getAttribute('aria-pressed'), 'false');
  await page.waitForFunction(() => window.deskAudioClips.every(clip => !clip.loop || !clip.paused));
  await page.keyboard.press('Control+Shift+P');
  const palette = page.getByRole('dialog', {name: 'Command palette'});
  await palette.getByRole('searchbox').fill('Toggle desk audio mute');
  await palette.getByRole('button', {name: 'Toggle desk audio mute'}).click();
  assert.equal(await muteButton.getAttribute('aria-pressed'), 'true');
  await page.locator('#workspace-settings-button').click();
  const settings = page.getByRole('dialog', {name: 'Settings', exact: true});
  await settings.getByRole('button', {name: 'Audio settings…'}).click();
  await dialog.waitFor();
  const masterMute = dialog.getByRole('checkbox', {name: 'Mute all desk audio'});
  assert.equal(await masterMute.isChecked(), true);
  await page.keyboard.press('Control+Shift+M');
  assert.equal(await masterMute.isChecked(), false);
  await dialog.getByRole('button', {name: 'Done'}).click();
  await page.keyboard.press('Escape');
  await settings.waitFor({state: 'hidden'});
  await page.locator('#toggle-navigation').click();
  await waitCue(page, 'panel-open');
  await page.locator('#toggle-navigation').click();
  await waitCue(page, 'panel-close');
  const card = page.locator('.evidence-card h3:visible').first();
  await card.scrollIntoViewIfNeeded();
  const bounds = await card.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 45, bounds.y + bounds.height / 2 + 25, {steps: 5});
  await page.mouse.up();
  const movedBounds = await card.boundingBox();
  assert.notEqual(movedBounds.x, bounds.x);
  assert(await page.evaluate(() => window.deskAudioClips
    .filter(clip => clip.src.endsWith('evidence-drop.wav')).every(clip => clip.paused && clip.currentTime === 0)),
    'Moving an existing card is silent');
  await page.evaluate(() => {
    const host = document.querySelector('#viewport'), bounds = host.getBoundingClientRect();
    const dataTransfer = new DataTransfer();
    dataTransfer.setData('text/plain', 'A dropped note');
    host.dispatchEvent(new DragEvent('drop', {bubbles: true, dataTransfer, clientX: bounds.x + 90, clientY: bounds.y + 90}));
  });
  await page.waitForFunction(() => window.deskAudioClips.some(clip => clip.src.endsWith('evidence-drop.wav') &&
    !clip.paused && clip.currentTime > 0));
  await page.keyboard.press('F');
  await waitCue(page, 'view-settle');
  await page.keyboard.press('R');
  await waitCue(page, 'view-settle', 2);
  await page.locator('#board-layout').click();
  await page.getByRole('button', {name: 'Circular'}).click();
  await waitCue(page, 'board-shuffle');
  await page.locator('#zoom-in').click();
  await page.locator('#fit').click();
  await waitCue(page, 'view-settle', 3);
  assert.deepEqual(errors, []);
  console.log('PASS Electron audio settings, music, panel and board cues, and evidence placement');
} finally {
  await app?.close();
  await rm(profile, {recursive: true, force: true, maxRetries: 4});
}
