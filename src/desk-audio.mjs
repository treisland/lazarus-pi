import config from './desk-audio-config.mjs';

const storageKey = 'lazarus-desk-audio';
const musicId = 'background-music';
const musicTracks = new Map(config.musicTracks.map(track => [track.id, track]));
const validTrack = id => id === 'shuffle' || musicTracks.has(id);
const volume = (value, fallback) => Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : fallback;

export function createDeskAudio({
  storage,
  createAudio = url => new Audio(url),
  now = () => performance.now(),
  random = Math.random
} = {}) {
  let saved;
  try {
    storage ??= globalThis.window?.localStorage;
    saved = JSON.parse(storage?.getItem(storageKey) ?? 'null');
  } catch { /* Storage can be unavailable in private or restricted sessions. */ }
  const settings = structuredClone(config.defaults);
  settings.masterMuted = saved?.masterMuted === true;
  if (validTrack(saved?.musicTrack)) settings.musicTrack = saved.musicTrack;
  for (const [name, channel] of Object.entries(settings.channels)) {
    const prior = saved?.channels?.[name];
    if (typeof prior?.enabled === 'boolean') channel.enabled = prior.enabled;
    channel.volume = volume(prior?.volume, channel.volume);
  }

  const loops = new Map();
  const active = new Map();
  const warmedEffects = new Map();
  const loopStarts = new Map();
  let lastAttention = -Infinity;
  let loadedTrack, fadingMusic, preview;
  const pickTrack = previous => {
    const choices = config.musicTracks.filter(track => track.id !== previous);
    return choices[Math.floor(random() * choices.length)]?.id ?? previous ?? config.defaults.musicTrack;
  };
  let currentTrack = settings.musicTrack === 'shuffle' ? pickTrack() : settings.musicTrack;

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

  function preloadEffects() {
    for (const [id, sound] of Object.entries(config.sounds)) {
      if (!sound.enabled || sound.loop || !sound.preload || warmedEffects.has(id)) continue;
      const audio = load(sound);
      if (!audio) continue;
      audio.preload = 'auto';
      warmedEffects.set(id, audio);
    }
  }

  function endFade() {
    if (!fadingMusic) return;
    clearInterval(fadingMusic.timer);
    pause(fadingMusic.outgoing);
    fadingMusic = undefined;
  }

  function fadeMusic(outgoing, incoming) {
    endFade();
    let step = 0;
    const timer = setInterval(() => {
      const progress = ++step / 10;
      const gain = level('music');
      incoming.volume = gain * progress;
      outgoing.volume = gain * (1 - progress);
      if (step === 10) {
        endFade();
        incoming.volume = gain;
      }
    }, 25);
    fadingMusic = {timer, outgoing};
  }

  function syncLoops() {
    for (const [id, sound] of Object.entries(config.sounds)) {
      if (!sound.enabled || !sound.loop) continue;
      const music = id === musicId;
      const gain = level(sound.channel);
      let audio = loops.get(id);
      if (!gain || (music && preview)) {
        if (music) endFade();
        if (audio) pause(audio);
        continue;
      }
      if (music && loadedTrack !== currentTrack) {
        const outgoing = audio;
        audio = load(musicTracks.get(currentTrack));
        if (!audio) continue;
        loopStarts.delete(id);
        loadedTrack = currentTrack;
        loops.set(id, audio);
        const target = audio;
        target.addEventListener?.('ended', () => {
          if (loops.get(id) !== target || settings.musicTrack !== 'shuffle' || !level('music') || preview) return;
          currentTrack = pickTrack(loadedTrack);
          if (currentTrack === loadedTrack) target.currentTime = 0;
          syncLoops();
        });
        if (outgoing?.paused === false) {
          audio.volume = 0;
          fadeMusic(outgoing, audio);
        }
      }
      if (!audio) {
        audio = load(sound);
        if (!audio) continue;
        loops.set(id, audio);
      }
      audio.loop = !music || settings.musicTrack !== 'shuffle';
      if (!music || !fadingMusic) audio.volume = gain;
      if (audio.paused !== false && !loopStarts.has(id)) {
        const pending = begin(audio).finally(() => {
          if (loopStarts.get(id) === pending) loopStarts.delete(id);
        });
        loopStarts.set(id, pending);
      }
    }
  }

  function stopMusicPreview({resume = true} = {}) {
    if (!preview) return;
    const previous = preview;
    preview = undefined;
    clearTimeout(previous.timer);
    pause(previous.audio);
    previous.onStop?.();
    if (resume) syncLoops();
  }

  async function previewMusic(onStop) {
    if (settings.masterMuted) return 'muted';
    if (!settings.channels.music.volume) return 'zero';
    stopMusicPreview({resume: false});
    const audio = load(musicTracks.get(currentTrack));
    if (!audio) return 'failed';
    const request = {audio, onStop};
    preview = request;
    syncLoops();
    audio.volume = settings.channels.music.volume;
    audio.addEventListener?.('ended', () => {
      if (preview === request) stopMusicPreview();
    }, {once: true});
    const playing = await begin(audio);
    if (preview !== request) return 'stopped';
    if (!playing) {
      stopMusicPreview();
      return 'failed';
    }
    request.timer = setTimeout(() => stopMusicPreview(), 12000);
    return 'playing';
  }

  function applySettings() {
    if (preview) {
      if (settings.masterMuted || !settings.channels.music.volume) stopMusicPreview({resume: false});
      else preview.audio.volume = settings.channels.music.volume;
    }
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
    const warmed = warmedEffects.get(id);
    const audio = warmed ?? load(sound);
    if (!audio) return;
    if (warmed) audio.currentTime = 0;
    audio.volume = gain;
    active.set(id, audio);
    if (warmed) {
      void begin(audio);
      return;
    }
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
    preloadEffects,
    playTransferComplete(result) {
      if (result?.processingMs >= config.playback.transferCueThresholdMs) playEvent('files.transfer.completed');
    },
    syncLoops,
    setMusicTrack(id) {
      if (!validTrack(id) || id === settings.musicTrack) return;
      stopMusicPreview({resume: false});
      settings.musicTrack = id;
      if (id !== 'shuffle') currentTrack = id;
      applySettings();
    },
    previewMusic,
    stopMusicPreview,
    async startMusic() {
      stopMusicPreview({resume: false});
      this.setChannel('music', {enabled: true});
      if (settings.masterMuted) return 'muted';
      if (!settings.channels.music.volume) return 'zero';
      const pending = loopStarts.get(musicId);
      if (pending && !await pending) return 'failed';
      return loops.get(musicId)?.paused === false ? 'playing' : 'failed';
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
export const playTransferComplete = deskAudio.playTransferComplete;
