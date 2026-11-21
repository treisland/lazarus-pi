const preferenceKey = 'lazarus-pi:watson-soundtrack';
const defaults = { source: 'builtin', master: 100, narration: 100, music: 35, loop: true };
const volumeKeys = ['master', 'narration', 'music'];
const duckRatio = 0.32;

function readPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) || '{}');
    const prefs = { ...defaults };
    if (['builtin', 'local', 'none'].includes(saved.source)) prefs.source = saved.source;
    if (typeof saved.loop === 'boolean') prefs.loop = saved.loop;
    for (const key of volumeKeys) if (Number.isInteger(saved[key]) && saved[key] >= 0 && saved[key] <= 100) prefs[key] = saved[key];
    return prefs;
  } catch { return { ...defaults }; }
}

function make(tag, text) {
  const item = document.createElement(tag);
  if (text !== undefined) item.textContent = text;
  return item;
}

function button(text, action) {
  const item = make('button', text);
  item.type = 'button';
  item.onclick = action;
  return item;
}

function field(label, input) {
  const item = make('label', label);
  item.append(input);
  return item;
}

function instrumentalURL() {
  // Encode the built-in eight-second motif locally so it uses the same mixer and looping rules as a file.
  const rate = 22050;
  const notes = [130.81, 196, 164.81, 146.83, 130.81, 196, 164.81, 98];
  const size = rate * notes.length * 2;
  const wav = new DataView(new ArrayBuffer(44 + size));
  const ascii = (offset, text) => [...text].forEach((letter, index) => wav.setUint8(offset + index, letter.charCodeAt(0)));
  ascii(0, 'RIFF'); wav.setUint32(4, 36 + size, true);
  ascii(8, 'WAVEfmt '); wav.setUint32(16, 16, true);
  wav.setUint16(20, 1, true); wav.setUint16(22, 1, true);
  wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true);
  wav.setUint16(32, 2, true); wav.setUint16(34, 16, true);
  ascii(36, 'data'); wav.setUint32(40, size, true);
  for (const [beat, frequency] of notes.entries()) {
    for (let index = 0; index < rate; index++) {
      const time = index / rate;
      const envelope = Math.min(time * 12, 1) * (1 - time) ** 2;
      const sample = (Math.sin(2 * Math.PI * frequency * time) + 0.25 * Math.sin(4 * Math.PI * frequency * time)) * envelope * 0.045;
      wav.setInt16(44 + (beat * rate + index) * 2, Math.round(sample * 32767), true);
    }
  }
  return URL.createObjectURL(new Blob([wav.buffer], { type: 'audio/wav' }));
}

export function mountGumshoeSoundtrack({ panel, desktop }) {
  const settings = panel.querySelector('[data-gumshoe-settings]');
  const prefs = readPreferences();
  const music = make('audio');
  music.dataset.watsonSoundtrackPlayer = '';
  music.hidden = true;
  music.preload = 'none';
  music.volume = 0;
  const preview = make('audio');
  preview.dataset.watsonSoundtrackPreview = '';
  preview.hidden = true;
  preview.preload = 'none';
  panel.append(music, preview);
  let track = null, builtin, owner, fadeFrame, playingRequested = false, revision = 0, loading = false;
  let previewRequested = false, previewRevision = 0;

  const tab = button('Soundtrack', () => {});
  tab.dataset.settingTab = 'soundtrack';
  tab.setAttribute('aria-pressed', 'false');
  settings.querySelector('.gumshoe-setting-tabs').append(tab);
  const settingsPanel = make('section');
  settingsPanel.dataset.settingSection = 'soundtrack';
  settingsPanel.hidden = true;
  const source = make('select');
  source.append(new Option('Built-in instrumental', 'builtin'), new Option('Local audio file', 'local'), new Option('Silence', 'none'));
  source.setAttribute('aria-label', 'Soundtrack source');
  const name = make('p');
  const status = make('p');
  status.setAttribute('role', 'status');
  const file = button('Choose local audio…', () => void updateTrack(false));
  const remove = button('Remove local audio', () => void updateTrack(true));
  const previewButton = button('Preview soundtrack', () => {
    if (previewRequested || !preview.paused) { stopPreview(); return; }
    const url = soundtrackURL();
    if (!url) return;
    status.textContent = '';
    setSource(preview, url);
    preview.currentTime = 0;
    preview.loop = false;
    preview.volume = musicVolume();
    previewRequested = true;
    const token = ++previewRevision;
    render();
    void preview.play().catch(() => {
      if (token !== previewRevision) return;
      status.textContent = 'The soundtrack preview could not play.';
      stopPreview();
    });
  });
  const controls = make('div');
  controls.className = 'gumshoe-actions';
  controls.append(file, remove, previewButton);
  const loop = make('input');
  loop.type = 'checkbox';
  loop.checked = prefs.loop;
  loop.onchange = () => { prefs.loop = loop.checked; persist(); adjust(); };
  settingsPanel.append(field('Soundtrack source', source), name, controls, field('Loop soundtrack', loop),
    make('p', 'The selected soundtrack and volume levels apply to Watson briefings on this device. Music is quieter while narration plays.'));
  const levels = make('div');
  levels.className = 'watson-soundtrack-levels';
  for (const [key, label] of [['master', 'Master volume'], ['narration', 'Narration volume'], ['music', 'Music volume']]) {
    const slider = make('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(prefs[key]);
    slider.setAttribute('aria-label', label);
    const value = make('output', prefs[key] + '%');
    slider.oninput = () => {
      prefs[key] = Number(slider.value);
      value.textContent = prefs[key] + '%';
      persist();
      adjust();
    };
    const control = field(label, slider);
    control.append(value);
    levels.append(control);
  }
  settingsPanel.append(levels, status);
  settings.append(settingsPanel);

  function persist() { localStorage.setItem(preferenceKey, JSON.stringify(prefs)); }
  function soundtrackURL() {
    if (prefs.source === 'none') return '';
    if (prefs.source === 'local') return track?.url || '';
    builtin ||= instrumentalURL();
    return builtin;
  }
  function narrationVolume() { return prefs.master * prefs.narration / 10000; }
  function musicVolume(duck = false) { return prefs.master * prefs.music / 10000 * (duck ? duckRatio : 1); }
  function applyNarrationVolume(audio) { audio.volume = narrationVolume(); }
  function setSource(audio, url) {
    if (audio.getAttribute('src') === url) return false;
    audio.pause();
    audio.setAttribute('src', url);
    return true;
  }
  function stopPreview() {
    previewRevision++;
    previewRequested = false;
    preview.pause();
    render();
  }
  function render() {
    source.value = prefs.source;
    source.options[1].disabled = !track;
    name.textContent = track?.name || 'No local audio file is imported.';
    file.disabled = loading;
    remove.disabled = loading || !track;
    previewButton.disabled = prefs.source === 'none' || prefs.source === 'local' && !track;
    previewButton.textContent = previewRequested ? 'Stop preview' : 'Preview soundtrack';
  }
  function fadeTo(target, duration, finished) {
    cancelAnimationFrame(fadeFrame);
    const start = music.volume;
    if (start === target) { finished?.(); return; }
    const beginning = performance.now();
    const frame = now => {
      const progress = Math.max(0, Math.min(1, (now - beginning) / duration));
      music.volume = progress === 1 ? target : start + (target - start) * progress;
      if (progress < 1) fadeFrame = requestAnimationFrame(frame);
      else finished?.();
    };
    fadeFrame = requestAnimationFrame(frame);
  }
  function syncMusic() {
    const url = owner?.enabled && owner.playing && soundtrackURL();
    if (!url) {
      playingRequested = false;
      const token = ++revision;
      fadeTo(0, 220, () => { if (token === revision) music.pause(); });
      return;
    }
    const changed = setSource(music, url);
    music.loop = prefs.loop;
    if (changed) {
      playingRequested = false;
      music.volume = 0;
    }
    if (!playingRequested) {
      const token = ++revision;
      playingRequested = true;
      void music.play().catch(() => {
        if (token !== revision) return;
        playingRequested = false;
        owner?.onError('The soundtrack could not play.');
      });
    }
    fadeTo(musicVolume(owner.speaking), changed ? 360 : 170);
  }
  function adjust() {
    if (owner?.narration) applyNarrationVolume(owner.narration);
    for (const audio of panel.querySelectorAll('audio')) if (audio !== music && audio !== preview) applyNarrationVolume(audio);
    preview.volume = musicVolume();
    syncMusic();
  }
  function interruptMusic() {
    revision++;
    playingRequested = false;
    cancelAnimationFrame(fadeFrame);
    music.pause();
    music.currentTime = 0;
    music.volume = 0;
  }
  async function refreshTrack() {
    if (loading) return;
    loading = true;
    render();
    try {
      track = await desktop.getWatsonSoundtrack();
      if (prefs.source === 'local' && !track) { prefs.source = 'builtin'; persist(); }
      if (owner?.enabled && owner.playing) syncMusic();
    } catch {
      status.textContent = 'Could not load the local soundtrack.';
    } finally { loading = false; render(); }
  }
  async function updateTrack(deleteTrack) {
    if (loading) return;
    loading = true;
    stopPreview();
    status.textContent = '';
    try {
      const value = deleteTrack ? await desktop.removeWatsonSoundtrack() : await desktop.chooseWatsonSoundtrack();
      if (!deleteTrack && !value) return;
      track = value;
      if (!deleteTrack) prefs.source = 'local';
      else if (prefs.source === 'local') prefs.source = 'builtin';
      persist();
      status.textContent = deleteTrack ? 'Local soundtrack removed.' : 'Local soundtrack selected.';
      syncMusic();
    } catch (error) {
      status.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
    } finally { loading = false; render(); }
  }
  source.onchange = () => {
    prefs.source = source.value;
    status.textContent = '';
    persist();
    stopPreview();
    syncMusic();
  };
  preview.addEventListener('ended', stopPreview);
  preview.addEventListener('error', () => {
    if (previewRequested) { status.textContent = 'The soundtrack preview could not play.'; stopPreview(); }
  });
  tab.addEventListener('click', () => { status.textContent = ''; void refreshTrack(); });
  settings.querySelector('.gumshoe-setting-tabs').addEventListener('click', event => {
    if (event.target.closest('[data-setting-tab]') !== tab) stopPreview();
  });
  settings.addEventListener('close', stopPreview);
  render();
  void refreshTrack();

  function createSession(onError) {
    const session = { onError, enabled: false, playing: false, speaking: false, narration: null };
    let releaseNarration;
    return {
      setNarration(audio) {
        releaseNarration?.();
        session.narration = audio;
        session.speaking = Boolean(audio && !audio.paused && !audio.ended);
        if (audio) {
          applyNarrationVolume(audio);
          const setSpeaking = event => {
            session.speaking = event.type === 'playing';
            if (owner === session && session.enabled && session.playing) syncMusic();
          };
          const events = ['playing', 'pause', 'ended', 'waiting', 'stalled'];
          for (const event of events) audio.addEventListener(event, setSpeaking);
          releaseNarration = () => events.forEach(event => audio.removeEventListener(event, setSpeaking));
        } else releaseNarration = null;
        if (owner === session && session.enabled && session.playing) syncMusic();
      },
      update({ enabled, playing }) {
        if (owner !== session && (playing || enabled)) {
          interruptMusic();
          owner = session;
        }
        session.enabled = enabled;
        session.playing = playing;
        if (owner === session) syncMusic();
      },
      close() {
        releaseNarration?.();
        releaseNarration = null;
        session.narration = null;
        session.speaking = false;
        session.playing = session.enabled = false;
        if (owner === session) {
          owner = null;
          interruptMusic();
        }
      },
    };
  }
  return { createSession, applyNarrationVolume, stopPreview };
}
