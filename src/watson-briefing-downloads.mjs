import { createSavedBriefing } from './gumshoe-briefings-model.mjs';

export function mountBriefingDownloads({ desktop, getProject, turn, getSources, cards, getVoiceTokens,
  getTitle, getSubtitle, pause, exitFullscreen }) {
  const caseId = getProject().id;
  const menu = document.createElement('details');
  menu.className = 'watson-briefing-downloads';
  const summary = document.createElement('summary');
  summary.textContent = 'Download';
  const options = document.createElement('div');
  const include = document.createElement('input');
  include.type = 'checkbox';
  const label = document.createElement('label');
  label.append(include, ' Include imported soundtrack in HTML');
  const guidance = document.createElement('p');
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  let busy = false;

  const actions = [
    ['html', 'Download offline briefing (HTML)'],
    ['mp3', 'Download narration (MP3)'],
    ['vtt', 'Download captions (WebVTT)'],
  ].map(([format, name]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.onclick = () => download(format);
    options.append(button);
    return { format, button };
  });

  function updateControls() {
    const ready = Boolean(getVoiceTokens());
    for (const { format, button } of actions) button.disabled = busy || (format !== 'html' && !ready);
    guidance.textContent = ready ? '' : cards.length > 32
      ? 'Narration downloads support up to 32 slides. Generate a shorter briefing to export its narration.'
      : 'Play the whole briefing with narration to enable audio and caption downloads.';
  }

  async function download(format) {
    if (busy || getProject().id !== caseId) return;
    const voiceTokens = getVoiceTokens();
    if (format !== 'html' && !voiceTokens) return;
    const includeSoundtrack = format === 'html' && include.checked;
    busy = true;
    status.textContent = 'Preparing briefing download…';
    updateControls();
    try {
      const briefing = createSavedBriefing({ turn, cards, sources: getSources(), title: getTitle(), subtitle: getSubtitle() });
      pause();
      await exitFullscreen();
      if (getProject().id !== caseId) return;
      const saved = await desktop.exportWatsonBriefing({ caseId, briefing, format, voiceTokens, includeSoundtrack });
      status.textContent = saved ? 'Briefing download saved.' : 'Download canceled.';
    } catch (error) {
      status.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
    } finally {
      busy = false;
      include.checked = false;
      updateControls();
    }
  }

  options.append(label, guidance, status);
  menu.append(summary, options);
  menu.addEventListener('toggle', () => { if (menu.open) updateControls(); });
  updateControls();
  return menu;
}
