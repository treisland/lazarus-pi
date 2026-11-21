const sentences = new Intl.Segmenter(undefined, { granularity: 'sentence' });

function transcriptCards(formatted) {
  const cards = [];
  for (const block of formatted.children) {
    const rows = block.querySelectorAll('tr');
    const entries = rows.length ? [...rows].map(row => [...row.cells].map(cell => cell.textContent).join(' · '))
      : block.matches('ul, ol') ? [...block.children].map(entry => entry.textContent)
      : [...block.childNodes].map(node => node.nodeName === 'BR' ? ' ' : node.textContent).join('').split(/\n+/);
    for (const entry of entries) {
      const text = entry.trim().replace(/\s+/g, ' ');
      if (!text) continue;
      let card = '';
      for (const { segment } of sentences.segment(text)) {
        for (const word of segment.trim().split(/\s+/)) {
          if (card.length + word.length > 300 && card) {
            cards.push(card);
            card = '';
          }
          card += (card ? ' ' : '') + word;
        }
        if (card.length >= 100) {
          cards.push(card);
          card = '';
        }
      }
      if (card) cards.push(card);
    }
  }
  return cards;
}

// A quiet instrumental bed, generated locally from a repeating four-note motif.
function makeMusic(context) {
  const buffer = context.createBuffer(1, context.sampleRate * 8, context.sampleRate);
  const samples = buffer.getChannelData(0);
  [130.81, 196, 164.81, 146.83, 130.81, 196, 164.81, 98].forEach((frequency, beat) => {
    for (let index = 0; index < context.sampleRate; index++) {
      const time = index / context.sampleRate;
      const envelope = Math.min(time * 12, 1) * (1 - time) ** 2;
      samples[beat * context.sampleRate + index] = envelope * 0.045 *
        (Math.sin(2 * Math.PI * frequency * time) + 0.25 * Math.sin(4 * Math.PI * frequency * time));
    }
  });
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(context.destination);
  source.start();
  return source;
}

export function attachGumshoeBriefing({ answer, formatted, turn, footer, element, activate, renderSources, narration }) {
  const transcript = transcriptCards(formatted);
  if (!transcript.length) return;
  const followup = turn.result.followups?.[0]?.question;
  const closing = followup || (turn.result.citations.length
    ? 'Review the cited passages and return to the full response.'
    : 'Return to the full response to review the findings.');
  const cards = [
    { label: 'Case briefing', text: turn.question },
    ...transcript.map(text => ({ label: 'Watson findings', text })),
    { label: followup ? 'Next question' : 'End of briefing', text: closing },
  ];
  const region = element('section', '', 'watson-briefing');
  region.setAttribute('aria-label', 'Watson briefing');
  region.hidden = true;
  const stage = element('div', '', 'watson-stage');
  const card = element('div', '', 'watson-card');
  card.setAttribute('aria-live', 'polite');
  const caption = element('p', '', 'watson-caption');
  caption.hidden = true;
  stage.append(card, caption);
  const timeline = element('div', '', 'watson-timeline');
  timeline.setAttribute('role', 'group');
  timeline.setAttribute('aria-label', 'Briefing timeline');
  const controls = element('div', '', 'watson-controls');
  const position = element('span');
  const status = element('p', '', 'watson-status');
  status.setAttribute('role', 'status');
  const sources = element('details', '', 'watson-sources');
  const sourceSummary = element('summary', 'Sources for this answer');
  sources.append(sourceSummary);
  sources.hidden = !turn.result.citations.length;
  let index = 0, playing = false, ended = false, narrated = false, captions = false;
  let musicEnabled = false, audioContext, music;
  let generation = 0, audio, requestId, pending, cachedVoice;
  const clips = new Map();
  const button = (text, action) => {
    const control = element('button', text);
    control.type = 'button';
    control.onclick = action;
    return control;
  };
  const open = button('Play briefing', () => {
    if (!region.hidden) { close(); return; }
    activate(controller);
    region.hidden = false;
    open.setAttribute('aria-expanded', 'true');
    open.textContent = 'Close briefing';
    seek(0);
    card.focus();
  });
  open.setAttribute('aria-expanded', 'false');
  card.tabIndex = -1;
  const play = button('Play narration', () => {
    if (playing) pause();
    else {
      if (ended) seek(0);
      start();
    }
  });
  const prev = button('Previous', () => seek(index - 1));
  const next = button('Next', () => seek(index + 1));
  const voice = button('Voice', () => {
    if (narrated) { pause(); narrated = false; }
    else {
      narrated = true;
      start();
    }
    sync();
  });
  const cc = button('CC', () => { captions = !captions; sync(); });
  cc.setAttribute('aria-label', 'Closed captions');
  const sound = button('Music', () => {
    musicEnabled = !musicEnabled;
    updateMusic();
    sync();
  });
  const expanded = element('dialog', '', 'watson-fullscreen');
  expanded.setAttribute('aria-label', 'Watson briefing');
  const fullscreen = button('Full screen', async () => {
    if (expanded.open || document.fullscreenElement === region) {
      await exitFullscreen();
      return;
    }
    expanded.append(region);
    expanded.showModal();
    syncFullscreen();
    fullscreen.focus();
    try {
      await region.requestFullscreen();
      if (!expanded.open) await exitFullscreen();
    } catch { /* The modal fills the app window. */ }
  });
  async function exitFullscreen() {
    if (document.fullscreenElement === region) await document.exitFullscreen();
    if (expanded.open) restoreInline();
  }
  function restoreInline() {
    if (expanded.open) expanded.close();
    answer.insertBefore(region, expanded);
    syncFullscreen();
    if (!region.hidden) fullscreen.focus();
  }
  function syncFullscreen() {
    const full = expanded.open || document.fullscreenElement === region;
    fullscreen.textContent = full ? 'Exit full screen' : 'Full screen';
    fullscreen.setAttribute('aria-pressed', String(full));
  }
  expanded.addEventListener('cancel', event => {
    event.preventDefault();
    void exitFullscreen().catch(() => {});
  });
  region.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && expanded.open) restoreInline();
  });
  const read = button('Read full response', () => {
    close(false);
    formatted.tabIndex = -1;
    formatted.focus();
  });
  const replay = button('Replay', () => { seek(0); if (narrated) start(); });
  const actions = element('div', '', 'watson-controls');
  actions.append(read, replay);
  const segments = cards.map(({ label }, part) => {
    const segment = button('', () => seek(part));
    segment.setAttribute('aria-label', part === 0 || part === cards.length - 1 ? label : 'Finding ' + part);
    timeline.append(segment);
    return segment;
  });
  controls.append(prev, next, position, voice, play, cc, sound, fullscreen);
  region.append(stage, timeline, controls, status, sources, actions);
  footer.append(open);
  answer.insertBefore(region, footer);
  answer.insertBefore(expanded, footer);

  function sync() {
    position.textContent = (index + 1) + ' / ' + cards.length;
    prev.disabled = index === 0;
    next.disabled = index === cards.length - 1;
    actions.hidden = index !== cards.length - 1;
    voice.setAttribute('aria-pressed', String(narrated));
    cc.setAttribute('aria-pressed', String(captions));
    cc.disabled = !narrated;
    caption.hidden = !(captions && narrated && caption.textContent);
    sound.setAttribute('aria-pressed', String(musicEnabled));
    play.hidden = !narrated;
    play.textContent = playing ? 'Pause' : ended ? 'Replay narration' : 'Play narration';
    segments.forEach((segment, part) => segment.setAttribute('aria-current', String(part === index)));
  }

  function updateMusic() {
    if (musicEnabled && (!narrated || playing) && !ended) {
      if (music) return;
      try {
        audioContext ||= new AudioContext();
        music = makeMusic(audioContext);
        void audioContext.resume().catch(() => {});
      } catch {
        musicEnabled = false;
        status.textContent = 'Music is unavailable.';
      }
    } else if (music) {
      music.stop();
      music.disconnect();
      music = undefined;
    }
  }

  function pause() {
    generation++;
    playing = false;
    audio?.pause();
    if (requestId) {
      void narration.cancel(requestId).catch(() => {});
      requestId = undefined;
    }
    if (music) {
      music.stop();
      music.disconnect();
      music = undefined;
    }
    status.textContent = '';
    sync();
  }

  function draw() {
    const frame = element('div', '', 'watson-frame');
    frame.append(element('span', cards[index].label, 'watson-label'), element('p', cards[index].text));
    card.replaceChildren(frame);
    caption.textContent = '';
    sync();
  }

  function seek(part) {
    const resume = playing;
    pause();
    index = part;
    audio = undefined;
    ended = false;
    draw();
    if (resume) start();
    else if (!narrated && index !== cards.length - 1) updateMusic();
  }

  function start() {
    if (playing) return;
    activate(controller);
    status.textContent = '';
    sync();
    const token = ++generation;
    const isCurrent = () => token === generation && !region.hidden;
    void narration.prepare(isCurrent, exitFullscreen, selectedVoice => {
      if (cachedVoice !== selectedVoice) {
        clips.clear();
        audio = undefined;
        cachedVoice = selectedVoice;
      }
      playing = true;
      sync();
      void speak(token, selectedVoice);
    }).catch(error => fail(token, error));
  }

  async function speak(token, selectedVoice) {
    try {
      const part = index;
      let clip = clips.get(part);
      if (!clip) {
        status.textContent = 'Preparing ElevenLabs narration…';
        await pending?.catch(() => {});
        if (token !== generation) return;
        const id = crypto.randomUUID();
        requestId = id;
        try {
          pending = narration.generate(cards[part].text, selectedVoice, id);
          clip = await pending;
        } finally {
          if (requestId === id) requestId = undefined;
        }
        if (token !== generation) return;
        if (clips.size >= 12) clips.delete(clips.keys().next().value);
        clips.set(part, clip);
      }
      audio ||= new Audio('data:audio/mpeg;base64,' + clip.audio);
      audio.onended = () => {
        if (token !== generation) return;
        audio = undefined;
        if (index === cards.length - 1) {
          ended = true;
          pause();
          caption.textContent = '';
          sync();
          return;
        }
        index++;
        draw();
        void speak(token, selectedVoice);
      };
      audio.onerror = () => fail(token, new Error('The ElevenLabs audio could not play.'));
      await audio.play();
      if (token !== generation) return;
      status.textContent = '';
      caption.textContent = clip.text;
      sync();
      updateMusic();
    } catch (error) { fail(token, error); }
  }

  function fail(token, error) {
    if (token !== generation) return;
    pause();
    audio = undefined;
    caption.textContent = '';
    status.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
    sync();
  }

  function close(restoreFocus = true) {
    void exitFullscreen().catch(() => {});
    pause();
    audio = undefined;
    clips.clear();
    if (audioContext) {
      void audioContext.close().catch(() => {});
      audioContext = undefined;
    }
    musicEnabled = false;
    status.textContent = '';
    sources.open = false;
    sources.replaceChildren(sourceSummary);
    region.hidden = true;
    open.textContent = 'Play briefing';
    open.setAttribute('aria-expanded', 'false');
    if (restoreFocus) open.focus();
  }
  sources.addEventListener('click', event => {
    const sourceButton = event.target.closest('button');
    if (sourceButton || event.target.closest('summary')) pause();
    if (sourceButton && expanded.open) {
      event.stopPropagation();
      void exitFullscreen().then(() => sourceButton.click()).catch(error => {
        status.textContent = error.message;
      });
    }
  }, { capture: true });
  sources.addEventListener('toggle', () => {
    if (sources.open && sources.children.length === 1) renderSources(sources);
  });
  const controller = { pause, close };
  return controller;
}
