import path from 'node:path';
import {lstat} from 'node:fs/promises';
import config from '../src/desk-audio-config.mjs';

export async function deskAudioAssets(source) {
  for (const [event, id] of Object.entries(config.events)) {
    if (!Object.hasOwn(config.sounds, id)) throw Error('Unknown desk audio cue for ' + event);
  }
  const files = new Set();
  for (const [id, sound] of Object.entries(config.sounds)) {
    if (!Object.hasOwn(config.defaults.channels, sound.channel)) throw Error('Unknown desk audio channel for ' + id);
    if (!/^\.\/assets\/audio\/[a-z0-9-]+\.(mp3|wav)$/.test(sound.file)) throw Error('Invalid desk audio asset for ' + id);
    if (!sound.enabled) continue;
    const relative = sound.file.slice(2);
    const info = await lstat(path.join(source, relative)).catch(error => {
      if (error.code !== 'ENOENT') throw error;
      throw Error('Missing desk audio asset: ' + relative);
    });
    if (!info.isFile() || !info.size) throw Error('Invalid desk audio asset: ' + relative);
    files.add(relative);
  }
  return [...files];
}
