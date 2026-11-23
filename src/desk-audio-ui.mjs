import {deskAudio} from './desk-audio.mjs';

const dialog = document.querySelector('#desk-audio-settings');
const master = dialog.querySelector('[name="master-muted"]');
const musicStatus = dialog.querySelector('#desk-music-status');
const musicPlay = dialog.querySelector('#desk-music-play');
const channels = Array.from(dialog.querySelectorAll('[data-audio-channel]'), field => ({
  name: field.dataset.audioChannel,
  enabled: field.querySelector('[type="checkbox"]'),
  volume: field.querySelector('[type="range"]'),
  output: field.querySelector('output')
}));

function showSettings() {
  const settings = deskAudio.getSettings();
  musicStatus.textContent = "";
  master.checked = settings.masterMuted;
  for (const control of channels) {
    const channel = settings.channels[control.name];
    control.enabled.checked = channel.enabled;
    control.volume.value = Math.round(channel.volume * 100);
    control.output.value = control.volume.value + '%';
  }
  if (!dialog.open) dialog.showModal();
}

document.addEventListener('open-desk-audio', showSettings);
document.querySelector('#desk-audio-settings-button').addEventListener('click', showSettings);
document.querySelector('#desk-audio-done').addEventListener('click', () => dialog.close());
master.addEventListener('change', () => {
  deskAudio.setMasterMuted(master.checked);
  musicStatus.textContent = '';
});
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
  deskAudio.syncLoops();
};
document.addEventListener('click', resumeLoops, {capture: true});
document.addEventListener('keydown', resumeLoops, {capture: true});

deskAudio.syncLoops();
