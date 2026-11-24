import config from '../src/desk-audio-config.mjs';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
import test from 'node:test';
import {chromium} from 'playwright';

test('the served desk audio controls play bundled MP3 and WAV and restore the mix offline', {timeout: 30000}, async t => {
  const portFinder = createServer().listen(0, '127.0.0.1');
  await once(portFinder, 'listening');
  const {port} = portFinder.address();
  await new Promise((resolve, reject) => portFinder.close(error => error ? reject(error) : resolve()));
  const preview = spawn(process.execPath, ['scripts/serve-web.mjs', String(port)], {
    stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true
  });
  t.after(async () => {
    if (preview.exitCode !== null || preview.signalCode !== null) return;
    const exited = once(preview, 'exit');
    preview.kill();
    await exited;
  });
  await new Promise((resolve, reject) => {
    let stderr = '';
    preview.stderr.on('data', chunk => { stderr += chunk; });
    preview.on('error', reject);
    preview.on('exit', code => reject(new Error('Web preview exited with code ' + code + '\n' + stderr)));
    preview.stdout.on('data', chunk => {
      if (chunk.toString().includes('web preview at')) resolve();
    });
  });

  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext();
  await context.addInitScript(() => {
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
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('http://127.0.0.1:' + port + '/');

  const openSettings = () => page.getByRole('button', {name: 'Audio settings', exact: true}).click();
  const dialogue = page.getByRole('dialog', {name: 'Audio settings'});
  await openSettings();
  const ambience = dialogue.getByLabel('Enable office ambience');
  const music = dialogue.getByLabel('Enable background music');
  const effects = dialogue.getByLabel('Enable sound effects');
  const mute = dialogue.getByLabel('Mute all desk audio');
  const volume = dialogue.getByRole('slider', {name: /Ambience volume/});
  assert.equal(await ambience.isChecked(), false);
  assert.equal(await music.isChecked(), false);
  assert.equal(await effects.isChecked(), true);
  assert.equal(await page.evaluate(() => window.deskAudioClips.filter(clip => !clip.paused).length), 0);
  await volume.fill('42');
  const track = dialogue.getByLabel('Track', {exact: true});
  await track.selectOption('rain-on-colfax');
  await dialogue.getByRole('button', {name: 'Preview music'}).click();
  await page.waitForFunction(() => window.deskAudioClips.some(clip =>
    clip.src.endsWith('/background-music_02.mp3') && !clip.loop && clip.currentTime > 0));
  assert.equal(await music.isChecked(), false);
  await dialogue.getByRole('button', {name: 'Stop preview'}).click();
  await track.selectOption(config.defaults.musicTrack);

  const loopPlaying = () => page.waitForFunction(() =>
    window.deskAudioClips.some(clip => clip.src.endsWith('/office-ambience.mp3') &&
      clip.loop && !clip.paused && clip.currentTime > 0 && clip.volume === 0.42));
  await ambience.check();
  await loopPlaying();
  await music.check();
  await page.waitForFunction(file => window.deskAudioClips.some(clip => clip.src.endsWith(file) &&
    clip.loop && !clip.paused && clip.currentTime > 0), config.musicTracks.find(track => track.id === config.defaults.musicTrack).file.slice(1));

  await track.selectOption('after-hours');
  await page.waitForFunction(() => window.deskAudioClips.some(clip =>
    clip.src.endsWith('/background-music.mp3') && clip.loop && clip.currentTime > 0));
  await mute.check();
  await page.waitForFunction(() => window.deskAudioClips.every(clip => !clip.loop || clip.paused || clip.volume === 0));
  await mute.uncheck();
  await loopPlaying();
  await dialogue.getByRole('button', {name: 'Done', exact: true}).click();
  await page.getByRole('button', {name: 'Explore sample case'}).click();
  await page.waitForFunction(() => !document.body.classList.contains('case-desk-open'));
  const canvas = page.locator('#viewport');
  await canvas.waitFor();
  const details = page.locator('#inspector');
  const detailsOpen = await details.isVisible();
  await canvas.focus();
  await page.keyboard.press('d');
  assert.equal(await details.isVisible(), !detailsOpen);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'viewport');
  await page.keyboard.press('d');
  await details.waitFor({state:detailsOpen?'visible':'hidden'});
  await page.setViewportSize({width:760,height:700});
  await canvas.focus();
  await page.keyboard.press('d');
  const narrowMotion = await page.locator('.workspace').evaluate(async workspace => {
    const animations = workspace.getAnimations();
    const duration = animations[0]?.effect.getTiming().duration;
    await Promise.all(animations.map(animation => animation.finished.catch(() => {})));
    return {duration, canvasWidth: workspace.querySelector('#viewport').getBoundingClientRect().width};
  });
  assert.equal(narrowMotion.duration, detailsOpen ? 190 : 250);
  assert(narrowMotion.canvasWidth > 320);
  await page.keyboard.press('d');
  await details.waitFor({state:detailsOpen?'visible':'hidden'});
  await page.locator('[data-panel="list"]').click();
  await page.locator('[data-select-evidence]').first().click();
  const dossier = details.locator('.evidence-dossier-header');
  await dossier.waitFor();
  await page.locator('#main').focus();
  await page.keyboard.press('d');
  await page.waitForFunction(() => document.querySelector('.workspace').dataset.panelMotion === 'evidence-details');
  await details.waitFor({state:'hidden'});
  await page.keyboard.press('d');
  await dossier.waitFor();
  await page.keyboard.press('d');
  await details.waitFor({state:'hidden'});
  await page.setViewportSize({width:1280,height:720});
  for (const panel of ['sources','timeline','relationships']) {
    await page.locator('[data-panel="' + panel + '"]').click();
    await page.locator('#main').focus();
    const initiallyOpen = await details.isVisible();
    await page.keyboard.press('d');
    await details.waitFor({state:initiallyOpen?'hidden':'visible'});
    assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
    await page.keyboard.press('d');
    await details.waitFor({state:initiallyOpen?'visible':'hidden'});
  }
  await page.locator('[data-panel="claims"]').click();
  await page.locator('#main').focus();
  await page.keyboard.press('d');
  assert(await details.isHidden());
  await page.locator('[data-panel="board"]').click();
  await page.locator('#board-picker-trigger').click();
  const folder = page.locator('details[data-folder] > summary').filter({hasText: 'Archive'});
  await folder.click();
  await page.waitForFunction(() => window.deskAudioClips.some(clip => clip.src.endsWith('/folder-open.wav') &&
    !clip.loop && clip.currentTime > 0));

  await folder.press('Enter');
  assert.equal(await folder.evaluate(node => node.parentElement.open), false);
  assert.equal(await page.evaluate(() => window.deskAudioClips.find(clip => clip.src.endsWith('/folder-open.wav'))?.testPlayCount), 1);
  await folder.press('Space');
  assert.equal(await folder.evaluate(node => node.parentElement.open), true);
  await page.waitForFunction(() => window.deskAudioClips.some(clip => clip.src.endsWith('/folder-open.wav') && clip.testPlayCount === 2 && clip.currentTime > 0));

  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await openSettings();
  assert.equal(await ambience.isChecked(), true);
  assert.equal(await music.isChecked(), true);
  assert.equal(await volume.inputValue(), '42');
  assert.equal(await track.inputValue(), 'after-hours');
  await page.waitForFunction(() => window.deskAudioClips.some(clip =>
    clip.src.endsWith('/background-music.mp3') && clip.loop && clip.currentTime > 0));
  await loopPlaying();
  assert.deepEqual(errors, []);
});
