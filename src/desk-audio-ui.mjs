import config from './desk-audio-config.mjs';
import {icon} from './icons.mjs';
import {keyboardBindings} from './keyboard-shortcuts.mjs';
import {deskAudio} from './desk-audio.mjs';

const dialog = document.querySelector('#desk-audio-settings');
const master = dialog.querySelector('[name="master-muted"]');
const muteButton = document.querySelector('#desk-audio-mute');
const muteShortcut = keyboardBindings().muteDeskAudio;
muteButton.setAttribute('aria-keyshortcuts', muteShortcut.replace('Ctrl', 'Control') + ' ' +
  muteShortcut.replace('Ctrl', 'Meta'));

function renderMute(muted) {
  master.checked = muted;
  muteButton.setAttribute('aria-pressed', String(muted));
  muteButton.title = (muted ? 'Unmute desk audio' : 'Mute desk audio') + ' (' +
    (navigator.platform.startsWith('Mac') ? muteShortcut.replace('Ctrl', 'Cmd') : muteShortcut) + ')';
  muteButton.innerHTML = icon(muted ? 'speakerMuted' : 'speaker');
}

function setDeskMuted(muted) {
  deskAudio.setMasterMuted(muted);
  renderMute(muted);
  musicStatus.textContent = '';
}

export function toggleDeskAudioMute() {
  setDeskMuted(!deskAudio.getSettings().masterMuted);
}
muteButton.addEventListener('click', toggleDeskAudioMute);
const musicStatus = dialog.querySelector('#desk-music-status');
const musicPlay = dialog.querySelector('#desk-music-play');
const musicTrack = dialog.querySelector('#desk-music-track');
const musicPreview = dialog.querySelector('#desk-music-preview');
for (const {id, title} of config.musicTracks) musicTrack.add(new Option(title, id));
if (config.musicTracks.length > 1) musicTrack.add(new Option('Shuffle', 'shuffle'));
let previewRequest = 0;
let previewing = false;
function resetPreview() {
  previewing = false;
  musicPreview.textContent = 'Preview music';
}
const channels = Array.from(dialog.querySelectorAll('[data-audio-channel]'), field => ({
  name: field.dataset.audioChannel,
  enabled: field.querySelector('[type="checkbox"]'),
  volume: field.querySelector('[type="range"]'),
  output: field.querySelector('output')
}));

function showSettings() {
  const settings = deskAudio.getSettings();
  musicStatus.textContent = "";
  renderMute(settings.masterMuted);
  musicTrack.value = settings.musicTrack;
  for (const control of channels) {
    const channel = settings.channels[control.name];
    control.enabled.checked = channel.enabled;
    control.volume.value = Math.round(channel.volume * 100);
    control.output.value = control.volume.value + '%';
  }
  if (!dialog.open) dialog.showModal();
}

document.addEventListener('open-desk-audio', showSettings);
document.querySelector('#desk-audio-done').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => {
  previewRequest++;
  deskAudio.stopMusicPreview();
  resetPreview();
});
musicTrack.addEventListener('change', () => {
  deskAudio.setMusicTrack(musicTrack.value);
  musicStatus.textContent = '';
});
musicPreview.addEventListener('click', async () => {
  if (previewing) {
    previewRequest++;
    deskAudio.stopMusicPreview();
    resetPreview();
    musicStatus.textContent = '';
    return;
  }
  const request = ++previewRequest;
  previewing = true;
  musicPreview.textContent = 'Stop preview';
  musicStatus.textContent = '';
  const outcome = await deskAudio.previewMusic(() => {
    if (previewRequest === request) resetPreview();
  });
  if (outcome === 'playing' || outcome === 'stopped' || !dialog.open || previewRequest !== request) return;
  resetPreview();
  musicStatus.textContent = {
    muted: 'Turn off Mute all desk audio to preview music.',
    zero: 'Raise Music volume to preview it.',
    failed: 'The music preview could not start.'
  }[outcome];
});
master.addEventListener('change', () => setDeskMuted(master.checked));
musicPlay.addEventListener('click', async () => {
  const music = channels.find(control => control.name === 'music');
  music.enabled.checked = true;
  musicStatus.textContent = 'Starting music…';
  const messages = {
    playing: 'Background music is playing.',
    muted: 'Turn off Mute all desk audio to hear music.',
    zero: 'Raise Music volume to hear it.',
    failed: 'Background music could not start. Try Play music again.'
  };
  const result = await deskAudio.startMusic();
  if (musicStatus.textContent === 'Starting music…') musicStatus.textContent = messages[result];
});
for (const control of channels) {
  control.enabled.addEventListener('change', () => {
    deskAudio.setChannel(control.name, {enabled: control.enabled.checked});
    if (control.name === 'music') musicStatus.textContent = '';
  });
  control.volume.addEventListener('input', () => {
    control.output.value = control.volume.value + '%';
    if (control.name === 'music') musicStatus.textContent = '';
    deskAudio.setChannel(control.name, {volume: Number(control.volume.value) / 100});
  });
}

// A returning web visitor may need to interact before the browser permits playback.
const resumeLoops = event => {
  if (!event.isTrusted) return;
  deskAudio.preloadEffects();
  deskAudio.syncLoops();
};
document.addEventListener('click', resumeLoops, {capture: true});
document.addEventListener('keydown', resumeLoops, {capture: true});

renderMute(deskAudio.getSettings().masterMuted);
deskAudio.syncLoops();
