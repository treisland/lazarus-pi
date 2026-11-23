import config from './desk-audio-config.mjs';

const storageKey = 'lazarus-desk-audio';
const volume = (value, fallback) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;

export function createDeskAudio({
  storage,
  createAudio = url => new Audio(url),
  now = () => performance.now()
} = {}) {
  let saved;
  try {
    storage ??= globalThis.window?.localStorage;
    saved = JSON.parse(storage?.getItem(storageKey) ?? 'null');
  } catch { /* Storage can be unavailable in private or restricted sessions. */ }
  const settings = structuredClone(config.defaults);
  settings.masterMuted = saved?.masterMuted === true;
  for (const [name, channel] of Object.entries(settings.channels)) {
    const prior = saved?.channels?.[name];
    if (typeof prior?.enabled === 'boolean') channel.enabled = prior.enabled;
    channel.volume = volume(prior?.volume, channel.volume);
  }

  const loops = new Map();
  const active = new Map();
  const loopStarts = new Map();
  let lastAttention = -Infinity;

  const pause = audio => audio.pause();
  const level = channel => {
    const preferences = settings.channels[channel];
    return settings.masterMuted || !preferences.enabled ? 0 : preferences.volume;
  };
  const begin = audio => {
    try { return Promise.resolve(audio.play()).then(() => true, () => false); }
    catch { return Promise.resolve(false); }
  };
  const load = sound => {
    try { return createAudio(new URL(sound.file, import.meta.url).href); }
    catch { return undefined; }
  };

  function syncLoops() {
    for (const [id, sound] of Object.entries(config.sounds)) {
      if (!sound.enabled || !sound.loop) continue;
      const gain = level(sound.channel);
      let audio = loops.get(id);
      if (!gain) {
        if (audio) pause(audio);
        continue;
      }
      if (!audio) {
        audio = load(sound);
        if (!audio) continue;
        audio.loop = true;
        loops.set(id, audio);
      }
      audio.volume = gain;
      if (audio.paused !== false && !loopStarts.has(id)) {
        const pending = begin(audio).finally(() => loopStarts.delete(id));
        loopStarts.set(id, pending);
      }
    }
  }

  function applySettings() {
    try { storage?.setItem(storageKey, JSON.stringify(settings)); }
    catch { /* The current session can still use the selected mix. */ }
    for (const [id, audio] of active) {
      const gain = level(config.sounds[id].channel);
      if (gain) audio.volume = gain;
      else {
        pause(audio);
        active.delete(id);
      }
    }
    syncLoops();
  }

  function playEvent(event, {investigationResult = false} = {}) {
    if (!Object.hasOwn(config.events, event)) return;
    const id = config.events[event];
    const sound = config.sounds[id];
    if (!sound.enabled) return;
    if (sound.loop) {
      syncLoops();
      return;
    }
    const gain = level(sound.channel);
    if (!gain || (id === 'watson-reply' && investigationResult)) return;
    const time = now();
    if (id === 'attention') {
      if (time - lastAttention < config.playback.attentionCooldownMs) return;
      lastAttention = time;
      for (const cue of config.playback.attentionTakesPriorityOver) {
        const audio = active.get(cue);
        if (audio) pause(audio);
        active.delete(cue);
      }
    } else if (config.playback.attentionTakesPriorityOver.includes(id) && time - lastAttention < config.playback.attentionPriorityMs) {
      return;
    }
    const previous = active.get(id);
    if (previous) pause(previous);
    const audio = load(sound);
    if (!audio) return;
    audio.volume = gain;
    active.set(id, audio);
    const clear = () => {
      if (active.get(id) === audio) active.delete(id);
    };
    audio.addEventListener?.('ended', clear, {once: true});
    audio.addEventListener?.('error', clear, {once: true});
    void begin(audio).then(played => {
      if (!played) clear();
    });
  }

  return {
    playEvent,
    syncLoops,
    async startMusic() {
      this.setChannel('music', {enabled: true});
      if (settings.masterMuted) return 'muted';
      if (!settings.channels.music.volume) return 'zero';
      const pending = loopStarts.get('background-music');
      if (pending && !await pending) return 'failed';
      return loops.get('background-music')?.paused === false ? 'playing' : 'failed';
    },
    getSettings: () => structuredClone(settings),
    setMasterMuted(muted) {
      settings.masterMuted = Boolean(muted);
      applySettings();
    },
    setChannel(name, {enabled, volume: gain}) {
      if (!Object.hasOwn(settings.channels, name)) return;
      const channel = settings.channels[name];
      if (typeof enabled === 'boolean') channel.enabled = enabled;
      channel.volume = volume(gain, channel.volume);
      applySettings();
    }
  };
}

export const deskAudio = createDeskAudio();
export const playDeskEvent = deskAudio.playEvent;
