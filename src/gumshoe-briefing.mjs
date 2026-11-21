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

export function attachGumshoeBriefing({ answer, formatted, turn, footer, element, activate, renderSources }) {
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
  let index = 0, spokenPart = 0, playing = false, ended = false, narrated = false, captions = false;
  let musicEnabled = false, audioContext, music, utterance;
  const synth = globalThis.speechSynthesis;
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
  voice.disabled = !synth;
  const cc = button('CC', () => { captions = !captions; sync(); });
  cc.setAttribute('aria-label', 'Closed captions');
  const sound = button('Music', () => {
    musicEnabled = !musicEnabled;
    updateMusic();
    sync();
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
  controls.append(prev, next, position, voice, play, cc, sound);
  region.append(stage, timeline, controls, status, sources, actions);
  footer.append(open);
  answer.insertBefore(region, footer);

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
    playing = false;
    if (utterance) {
      utterance = undefined;
      synth.cancel();
    }
    if (music) {
      music.stop();
      music.disconnect();
      music = undefined;
    }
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
    spokenPart = 0;
    ended = false;
    draw();
    if (resume) start();
    else if (!narrated && index !== cards.length - 1) updateMusic();
  }

  function start() {
    if (playing) return;
    const localVoice = synth?.getVoices().find(item => item.localService && item.lang.toLowerCase().startsWith('en'));
    if (!localVoice) {
      narrated = false;
      status.textContent = 'No local English narration voice is available.';
      sync();
      return;
    }
    activate(controller);
    status.textContent = '';
    playing = true;
    sync();
    updateMusic();
    speak(localVoice);
  }

  function speak(localVoice) {
    const lines = [...sentences.segment(cards[index].text)].map(({ segment }) => segment.trim());
    const current = new SpeechSynthesisUtterance(lines[spokenPart]);
    current.voice = localVoice;
    current.lang = localVoice.lang;
    utterance = current;
    caption.textContent = current.text;
    sync();
    current.onend = () => {
      if (utterance !== current) return;
      utterance = undefined;
      spokenPart++;
      if (spokenPart === lines.length) {
        if (index === cards.length - 1) {
          ended = true;
          pause();
          caption.textContent = '';
          sync();
          return;
        }
        index++;
        spokenPart = 0;
        draw();
      }
      speak(localVoice);
    };
    current.onerror = () => {
      if (utterance !== current) return;
      pause();
      narrated = false;
      caption.textContent = '';
      status.textContent = 'Narration stopped. You can continue with the cards.';
      sync();
    };
    synth.speak(current);
  }

  function close(restoreFocus = true) {
    pause();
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
    if (event.target.closest('summary, button')) pause();
  }, { capture: true });
  sources.addEventListener('toggle', () => {
    if (sources.open && sources.children.length === 1) renderSources(sources);
  });
  const controller = { pause, close };
  return controller;
}
