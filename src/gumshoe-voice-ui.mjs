import { defaultStyle, personalities, tones } from './gumshoe-voice-model.mjs';

const storageKey = 'lazarus-pi:gumshoe-voice';
const samples = {
  conversational: 'Both reports trace back to the same advisory. I’d look for a second source before treating that date as confirmed.',
  concise: 'Both reports cite the same advisory. The date lacks independent confirmation.',
  formal: 'Both reports rely on a single advisory. Independent confirmation of the date is unavailable.',
};

export function mountGumshoeVoice({ panel, desktop, getContext, saveAudio, pauseBriefing, applyNarrationVolume = () => {} }) {
  const find = selector => panel.querySelector(selector);
  const preferences = { ...defaultStyle, enabled: false, autoplay: false, voice: '', cloudConsent: false };
  try { Object.assign(preferences, JSON.parse(localStorage.getItem(storageKey) || '{}')); } catch {}
  preferences.cloudConsent = preferences.cloudConsent === true;
  if (!preferences.cloudConsent) preferences.autoplay = false;
  let voices = [], player = null, generation = 0, hasKey = false, requestId, toggling = false, afterConsent;
  const cache = new WeakMap();
  const style = () => ({ personality: preferences.personality, tone: preferences.tone });
  const status = text => { find('[data-voice-status]').textContent = text; };
  const persist = () => localStorage.setItem(storageKey, JSON.stringify(preferences));
  const node = (tag, text) => {
    const entry = document.createElement(tag);
    entry.textContent = text || '';
    return entry;
  };
  const control = (label, fn) => {
    const button = node('button', label);
    button.type = 'button';
    button.onclick = fn;
    return button;
  };
  const personality = find('[data-voice-personality]');
  const tone = find('[data-voice-tone]');
  personality.replaceChildren(...Object.entries(personalities).map(([id, value]) => new Option(value[0], id)));
  tone.replaceChildren(...Object.entries(tones).map(([id, value]) => new Option(value[0], id)));
  personality.value = Object.hasOwn(personalities, preferences.personality) ? preferences.personality : defaultStyle.personality;
  tone.value = Object.hasOwn(tones, preferences.tone) ? preferences.tone : defaultStyle.tone;
  function syncStyle() {
    preferences.personality = personality.value;
    preferences.tone = tone.value;
    find('[data-personality-description]').textContent = personalities[personality.value][1];
    find('[data-style-preview]').textContent = samples[tone.value];
  }
  personality.onchange = tone.onchange = () => { syncStyle(); persist(); };
  syncStyle();

  function switchSection(section) {
    for (const tab of panel.querySelectorAll('[data-setting-tab]')) tab.setAttribute('aria-pressed', String(tab.dataset.settingTab === section));
    for (const area of panel.querySelectorAll('[data-setting-section]')) area.hidden = area.dataset.settingSection !== section;
  }
  const enabled = find('[data-voice-enabled]'), auto = find('[data-voice-auto]');
  const speak = find('[data-speak-replies]');
  const consent = find('[data-voice-consent]');
  const allow = find('[data-voice-allow]');
  const revoke = find('[data-voice-revoke]');
  const settings = find('[data-gumshoe-settings]');
  const settingsConsent = find('[data-settings-voice-consent]');
  const choice = find('[data-voice-choice]'), custom = find('[data-voice-id]');
  function renderVoices() {
    choice.replaceChildren(new Option('Choose a voice', ''), ...voices.map(voice => new Option(voice.name, voice.id)), new Option('Custom voice ID…', 'custom'));
    choice.value = voices.some(voice => voice.id === preferences.voice) ? preferences.voice : preferences.voice ? 'custom' : '';
    custom.value = preferences.voice;
    find('[data-voice-custom]').hidden = choice.value !== 'custom';
  }
  function syncVoice() {
    enabled.checked = preferences.enabled;
    speak.setAttribute('aria-checked',String(preferences.enabled && preferences.autoplay && preferences.cloudConsent));
    revoke.hidden = !preferences.cloudConsent;
    auto.checked = preferences.autoplay;
    find('[data-voice-options]').hidden = !preferences.enabled;
    find('[data-voice-remove-key]').hidden = !hasKey;
    find('[data-voice-list]').disabled = !hasKey;
    find('[data-voice-preview]').disabled = !hasKey;
  }
  async function refreshKey() {
    hasKey = Boolean((await desktop.gumshoeConnections()).elevenlabs?.hasKey);
    syncVoice();
    if (hasKey && !find('[data-voice-status]').textContent) status('Key saved.');
  }

  function report(error, target = find('[data-voice-status]')) {
    target.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
  }
  for (const tab of panel.querySelectorAll('[data-setting-tab]')) {
    tab.onclick = () => {
      switchSection(tab.dataset.settingTab);
      if (tab.dataset.settingTab === 'voice') void refreshKey().catch(error => report(error));
      else pausePreview();
    };
  }
  function pausePreview() { find('[data-voice-preview-player] audio')?.pause(); }
  settings.addEventListener('close', () => {
    pausePreview();
    if (!settingsConsent.hidden) clearConsent();
  });
  function pausePlayer() {
    player?.pause();
    player = null;
  }
  function stop() {
    generation++;
    clearConsent();
    if (player) player.currentTime = 0;
    pausePlayer();
    if (requestId) {
      void desktop.cancelGumshoeVoice(requestId).catch(() => {});
      requestId = undefined;
    }
  }
  function openVoiceSettings() {
    const dialog = find('[data-gumshoe-settings]');
    find('[data-setting-tab=voice]').click();
    if (!dialog.open) dialog.showModal();
  }
  function clearConsent() {
    afterConsent = undefined;
    consent.hidden = true;
    settingsConsent.hidden = true;
  }
  function requestConsent(action, inSettings = false) {
    afterConsent = action;
    if (inSettings) {
      settingsConsent.hidden = false;
      find('[data-settings-voice-allow]').focus();
      return;
    }
    consent.hidden = false;
    allow.focus();
  }
  allow.onclick = find('[data-settings-voice-allow]').onclick = () => {
    const action = afterConsent;
    clearConsent();
    preferences.cloudConsent = true;
    persist();
    syncVoice();
    action?.();
  };
  find('[data-voice-dismiss]').onclick = () => { clearConsent(); speak.focus(); };
  find('[data-settings-voice-dismiss]').onclick = () => { clearConsent(); auto.checked = preferences.autoplay; auto.focus(); };
  revoke.onclick = () => {
    pauseBriefing();
    preferences.cloudConsent = false;
    preferences.autoplay = false;
    stop();
    syncVoice();
    persist();
  };
  function enableAutoplay() {
    preferences.autoplay = true;
    syncVoice();
    persist();
    speak.focus();
  }
  async function setAutoplay(value, inSettings) {
    if (!value) {
      preferences.autoplay = false;
      stop();
    } else {
      await refreshKey();
      if (!preferences.enabled || !preferences.voice || !hasKey) {
        openVoiceSettings();
      } else if (preferences.cloudConsent) {
        enableAutoplay();
      } else {
        requestConsent(enableAutoplay,inSettings);
      }
    }
    syncVoice();
    persist();
  }
  speak.onclick = auto.onchange = async event => {
    if (toggling) return;
    const value = event.currentTarget === auto ? auto.checked : speak.getAttribute('aria-checked') !== 'true';
    toggling = true;
    try { await setAutoplay(value,event.currentTarget === auto); }
    catch (error) { report(error); openVoiceSettings(); }
    finally { toggling = false; syncVoice(); }
  };
  enabled.onchange = () => { preferences.enabled = enabled.checked; if (!enabled.checked) { pauseBriefing(); stop(); } syncVoice(); persist(); };
  choice.onchange = () => {
    find('[data-voice-custom]').hidden = choice.value !== 'custom';
    if (choice.value === 'custom') { custom.focus(); return; }
    preferences.voice = choice.value;
    persist();
  };
  custom.oninput = () => { preferences.voice = custom.value.trim(); persist(); };
  renderVoices();
  syncVoice();
  async function storeKey(removeKey) {
    const keyField = find('[data-voice-key]');
    const key = keyField.value.trim();
    if (!removeKey && !key) { status('Enter an ElevenLabs API key.'); return; }
    await desktop.saveGumshoeConnection({ provider: 'elevenlabs', key: key || undefined, removeKey });
    if (removeKey) { pauseBriefing(); preferences.autoplay = false; preferences.cloudConsent = false; stop(); persist(); }
    keyField.value = '';
    voices = [];
    renderVoices();
    await refreshKey();
    status(removeKey ? 'Key removed.' : 'Key saved.');
  }
  find('[data-voice-save-key]').onclick = () => void storeKey(false).catch(error => report(error));
  find('[data-voice-remove-key]').onclick = () => void storeKey(true).catch(error => report(error));
  find('[data-voice-list]').onclick = async () => {
    status('Loading voices…');
    try {
      voices = await desktop.gumshoeVoiceList();
      renderVoices();
      status(voices.length ? 'Choose a voice or enter a custom voice ID.' : 'No voices returned. You can enter a custom voice ID.');
    } catch (error) { report(error); }
  };
  function mountPlayer(host, clip) {
    pausePlayer();
    const audio = node('audio');
    audio.controls = true;
    audio.src = 'data:audio/mpeg;base64,' + clip.audio;
    applyNarrationVolume(audio);
    host.replaceChildren(audio);
    player = audio;
    void audio.play().catch(() => {});
  }
  find('[data-voice-preview]').onclick = async () => {
    if (document.body.classList.contains('case-desk-open')) { status('Open an investigation to preview the voice.'); return; }
    pauseBriefing();
    if (!preferences.voice) { status('Choose a voice before previewing.'); return; }
    const current = generation;
    status('Preparing sample…');
    try {
      const clip = await desktop.generateGumshoeVoice({ preview: true, voice: preferences.voice, caseId: getContext().project.id });
      if (current !== generation || !find('[data-gumshoe-settings]').open || find('[data-setting-section=voice]').hidden) return;
      mountPlayer(find('[data-voice-preview-player]'), clip);
      status('Previewing the sample.');
    } catch (error) { report(error); }
  };

  function attach(answer, turn, footer, beforePlayback) {
    const actions = node('div');
    actions.className = 'gumshoe-voice-actions';
    const message = node('p');
    message.setAttribute('role', 'status');
    const audioHost = node('div');
    let busy = false;
    const play = control('Play answer', () => preferences.enabled ? void playAnswer() : openVoiceSettings());
    function addClipActions(clip) {
      const clipActions = node('div');
      clipActions.className = 'gumshoe-actions';
      clipActions.append(
        control('Stop', () => { stop(); audioHost.replaceChildren(); }),
        control('Save audio to Notebook', async event => {
          const save = event.currentTarget;
          save.disabled = true;
          try { await saveAudio(clip.token); message.textContent = 'Saved audio and spoken text to Notebook.'; }
          catch (error) { if (error.message.includes('clip is no longer available')) cache.delete(turn); report(error, message); save.disabled = false; }
        }),
        control('Export MP3', async () => {
          try { if (await desktop.exportGumshoeVoice(clip.token)) message.textContent = 'Exported MP3.'; }
          catch (error) { if (error.message.includes('clip is no longer available')) cache.delete(turn); report(error, message); }
        }),
      );
      audioHost.append(clipActions);
    }
    async function playAnswer() {
      if (busy || requestId || !preferences.enabled) return;
      if (!preferences.voice) { openVoiceSettings(); return; }
      if (!preferences.cloudConsent) { requestConsent(() => void playAnswer()); return; }
      beforePlayback?.();
      const current = generation;
      const id = crypto.randomUUID();
      busy = true;
      play.disabled = true;
      message.textContent = 'Generating audio…';
      try {
        let clip = cache.get(turn);
        if (!clip || clip.voice !== preferences.voice) {
          const voice = preferences.voice;
          requestId = id;
          clip = { ...await desktop.generateGumshoeVoice({ text: turn.result.summary, voice, caseId: getContext().project.id, requestId:id }), voice };
          if (current !== generation || panel.hidden || !answer.isConnected) return;
          cache.set(turn, clip);
        }
        if (current !== generation || panel.hidden || !answer.isConnected) return;
        beforePlayback?.();
        mountPlayer(audioHost, clip);
        addClipActions(clip);
        message.textContent = '';
      } catch (error) { if (current === generation) report(error, message); }
      finally {
        if (requestId === id) requestId = undefined;
        if (current !== generation) message.textContent = '';
        busy = false;
        play.disabled = false;
      }
    }
    footer.append(play);
    actions.append(message, audioHost);
    answer.append(actions);
    return () => { if (preferences.enabled && preferences.autoplay && preferences.cloudConsent) void playAnswer(); };
  }
  function reset() {
    stop();
    switchSection('connections');
  }
  const briefingAudio = {
    async prepare(isCurrent, beforeSetup, ready) {
      if (!preferences.enabled || !preferences.voice || !(await desktop.gumshoeConnections()).elevenlabs?.hasKey) {
        if (isCurrent()) {
          await beforeSetup();
          if (isCurrent()) openVoiceSettings();
        }
        return;
      }
      if (!isCurrent()) return;
      if (preferences.cloudConsent) ready(preferences.voice);
      else {
        await beforeSetup();
        if (isCurrent()) requestConsent(() => { if (isCurrent()) ready(preferences.voice); });
      }
    },
    generate(text, voice, requestId) {
      if (!preferences.enabled || !preferences.cloudConsent || voice !== preferences.voice) {
        throw new Error('Enable and authorize the selected ElevenLabs voice to continue.');
      }
      return desktop.generateGumshoeVoice({ text, voice, requestId, caseId: getContext().project.id, transient: true, briefing: true });
    },
    cancel: id => desktop.cancelGumshoeVoice(id),
  };
  return { attach, style, reset, stop, briefingAudio };
}
