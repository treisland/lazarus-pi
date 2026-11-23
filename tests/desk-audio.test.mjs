import assert from 'node:assert/strict';
import test from 'node:test';
import {createDeskAudio} from '../src/desk-audio.mjs';

function harness() {
  const saved = new Map();
  const clips = [];
  let time = 1000;
  const options = {
    storage: {
      getItem: key => saved.get(key) ?? null,
      setItem: (key, value) => saved.set(key, value)
    },
    createAudio(url) {
      const audio = {
        url: String(url),
        loop: false,
        volume: 1,
        paused: true,
        currentTime: 0,
        plays: 0,
        play() {
          this.plays++;
          this.paused = false;
          return Promise.resolve();
        },
        pause() {
          this.paused = true;
        },
        addEventListener() {},
        removeEventListener() {}
      };
      clips.push(audio);
      return audio;
    },
    now: () => time
  };
  return {
    audio: createDeskAudio(options),
    reopen: () => createDeskAudio(options),
    getPlayed: () => clips.flatMap(clip => Array(clip.plays).fill(clip)),
    advance: milliseconds => { time += milliseconds; }
  };
}

test('the initial mix plays effects quietly and starts both loops disabled', () => {
  const {audio, getPlayed} = harness();
  audio.syncLoops();
  assert.equal(getPlayed().length, 0);
  assert.equal(audio.getSettings().channels.ambience.enabled, false);
  assert.equal(audio.getSettings().channels.music.enabled, false);
  assert.equal(audio.getSettings().channels.effects.enabled, true);

  audio.playEvent('viewer.page.changed');
  const [effect] = getPlayed();
  assert.match(effect.url, /page-turn\.[^.]+$/);
  assert.equal(effect.loop, false);
  assert(effect.volume > 0 && effect.volume < 0.5);
});

test('channel settings persist and master mute restores the exact mix', () => {
  const {audio, reopen, getPlayed} = harness();
  audio.setChannel('ambience', {enabled: true, volume: 0.36});
  audio.setChannel('music', {enabled: true, volume: 0.18});
  audio.setChannel('effects', {enabled: false, volume: 0.42});
  audio.syncLoops();
  const ambience = getPlayed().find(track => /office-ambience\.[^.]+$/.test(track.url));
  const music = getPlayed().find(track => /background-music\.[^.]+$/.test(track.url));
  assert.equal(getPlayed().length, 2);
  assert([ambience, music].every(track => track.loop && !track.paused));
  const mix = structuredClone(audio.getSettings().channels);

  audio.setMasterMuted(true);
  audio.playEvent('viewer.page.changed');
  assert([ambience, music].every(track => track.paused || track.volume === 0));
  assert.equal(getPlayed().length, 2);
  assert.deepEqual(audio.getSettings().channels, mix);

  audio.setMasterMuted(false);
  audio.syncLoops();
  assert.equal(getPlayed().findLast(track => track.url === ambience.url).volume, 0.36);
  assert.equal(getPlayed().findLast(track => track.url === music.url).volume, 0.18);
  const count = getPlayed().length;
  audio.setChannel('ambience', {enabled: false});
  audio.syncLoops();
  audio.playEvent('viewer.page.changed');
  assert.equal(getPlayed().length, count);
  assert(getPlayed().filter(track => track.url === ambience.url).every(track => track.paused || track.volume === 0));
  assert.equal(audio.getSettings().channels.ambience.volume, 0.36);
  assert.deepEqual(reopen().getSettings(), audio.getSettings());
});

test('an actionable alert preempts colliding Watson cues and throttles repeats', () => {
  const {audio, getPlayed, advance} = harness();
  audio.playEvent('watson.chat.reply.completed');
  const [reply] = getPlayed();
  audio.playEvent('alert.actionable.shown');
  assert(reply.paused || reply.volume === 0);
  assert.match(getPlayed().at(-1).url, /attention\.[^.]+$/);

  advance(100);
  audio.playEvent('watson.investigation.completed');
  audio.playEvent('alert.actionable.shown');
  assert.equal(getPlayed().length, 2);

  advance(2899);
  audio.playEvent('alert.actionable.shown');
  assert.equal(getPlayed().length, 2);
  advance(1);
  audio.playEvent('alert.actionable.shown');
  assert.equal(getPlayed().length, 3);
});

test('an investigation result uses the completion cue only', () => {
  const {audio, getPlayed} = harness();
  audio.playEvent('watson.investigation.started');
  audio.playEvent('watson.investigation.completed');
  audio.playEvent('watson.chat.reply.completed', {investigationResult: true});
  assert.deepEqual(getPlayed().map(clip => clip.url.match(/watson-[^.]+/)[0]), [
    'watson-start', 'watson-done'
  ]);
});

test('the context menu and optional follow-up events stay silent', () => {
  const {audio, getPlayed} = harness();
  audio.playEvent('desk.context-menu.opened');
  audio.playEvent('board.relationship.created');
  audio.playEvent('items.restore.succeeded');
  assert.equal(getPlayed().length, 0);
});

test('a loop blocked by the browser can retry after a playback gesture', async () => {
  let attempts = 0;
  const track = {
    paused: true,
    play() {
      attempts++;
      if (attempts === 1) return Promise.reject(new Error('Playback requires a gesture'));
      this.paused = false;
      return Promise.resolve();
    },
    pause() { this.paused = true; }
  };
  const audio = createDeskAudio({storage: {}, createAudio: () => track});
  audio.setChannel('ambience', {enabled: true});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(track.paused, true);
  audio.syncLoops();
  assert.equal(attempts, 2);
  assert.equal(track.paused, false);
});
