import { planBriefingEvidence } from './gumshoe-briefing-evidence.mjs';

const sentences = new Intl.Segmenter(undefined, { granularity: 'sentence' });
const marker = /\s*\[S\d+(?:\s*,\s*S\d+)*\]/gi;

function transcriptCards(formatted) {
  const cards = [];
  for (const block of formatted.children) {
    const rows = block.querySelectorAll('tr');
    const entries = rows.length ? [...rows].map(row => [...row.cells].map(cell => cell.textContent).join(' · '))
      : block.matches('ul, ol') ? [...block.children].map(entry => entry.textContent)
      : [...block.childNodes].map(node => node.nodeName === 'BR' ? ' ' : node.textContent).join('').split(/\n+/);
    for (const entry of entries) {
      const text = entry.trim().replace(/\s+/g, ' ')
        .replace(/([.!?]) (\[S\d+(?:,\s*S\d+)*\])(?=\s|$)/gi, ' $2$1');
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

export function attachGumshoeBriefing({ answer, formatted, turn, footer, element, activate, renderSources, narration, getSources, savedCards, onSave, openLabel = 'Play briefing' }) {
  const transcript = savedCards ? [] : transcriptCards(formatted);
  if (!savedCards && !transcript.length) return;
  const followup = turn.result.followups?.[0]?.question;
  const closing = followup || (turn.result.citations.length
    ? 'Review the cited passages and return to the full response.'
    : 'Return to the full response to review the findings.');
  const cards = savedCards || [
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
  const composition = element('div', '', 'watson-composition');
  const exhibitPanel = element('aside', '', 'watson-exhibit');
  exhibitPanel.setAttribute('aria-label', 'Source exhibit');
  exhibitPanel.hidden = true;
  composition.append(card, exhibitPanel);
  const caption = element('p', '', 'watson-caption');
  caption.hidden = true;
  const captionSlot = element('div', '', 'watson-caption-slot');
  captionSlot.append(caption);
  captionSlot.hidden = true;
  stage.append(composition);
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
  let plan, activeExhibit, activeDetail, activeTitle, original;
  const clips = new Map();
  const button = (text, action) => {
    const control = element('button', text);
    control.type = 'button';
    control.onclick = action;
    return control;
  };
  const open = button(openLabel, () => {
    if (!region.hidden) { close(); return; }
    activate(controller);
    plan = planBriefingEvidence(cards.map(item => item.text), turn.result.citations, getSources(),
      cards.map(item => item.citationIndex));
    drawExhibitIndex();
    region.hidden = false;
    open.setAttribute('aria-expanded', 'true');
    open.textContent = 'Close briefing';
    seek(0);
    card.focus();
  });
  open.dataset.playBriefing = '';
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
  const save = button('Save briefing', async () => {
    save.disabled = true;
    try {
      pause();
      await exitFullscreen();
      if (!region.hidden) await onSave({ turn, cards, sources: getSources() });
    } catch (error) { status.textContent = error.message; }
    finally { save.disabled = false; }
  });
  save.hidden = !onSave;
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
    if (formatted instanceof HTMLDetailsElement) formatted.open = true;
    formatted.tabIndex = -1;
    formatted.focus();
  });
  const replay = button('Replay', () => { seek(0); if (narrated) start(); });
  const actions = element('div', '', 'watson-controls watson-closing-actions');
  const review = button('Review evidence', () => {
    pause();
    exhibitIndex.hidden = !exhibitIndex.hidden;
    review.setAttribute('aria-expanded', String(!exhibitIndex.hidden));
    if (!exhibitIndex.hidden) exhibitIndex.querySelector('button')?.focus();
  });
  review.setAttribute('aria-expanded', 'false');
  const exhibitIndex = element('div', '', 'watson-exhibit-index');
  exhibitIndex.hidden = true;
  actions.append(read, replay, review);
  const segments = cards.map(({ label }, part) => {
    const segment = button('', () => seek(part));
    segment.setAttribute('aria-label', part === 0 || part === cards.length - 1 ? label : 'Finding ' + part);
    timeline.append(segment);
    return segment;
  });
  controls.append(prev, next, position, voice, play, cc, sound, fullscreen, save);
  const dock = element('div', '', 'watson-dock');
  dock.append(captionSlot, timeline, controls);
  stage.append(status, actions, exhibitIndex, sources);
  region.append(stage, dock);
  footer.append(open);
  answer.insertBefore(region, footer);
  answer.insertBefore(expanded, footer);

  function sync() {
    position.textContent = (index + 1) + ' / ' + cards.length;
    prev.disabled = index === 0;
    next.disabled = index === cards.length - 1;
    actions.hidden = index !== cards.length - 1;
    review.hidden = !plan?.exhibits.length;
    if (actions.hidden) {
      exhibitIndex.hidden = true;
      review.setAttribute('aria-expanded', 'false');
    }
    voice.setAttribute('aria-pressed', String(narrated));
    cc.setAttribute('aria-pressed', String(captions));
    cc.disabled = !narrated;
    captionSlot.hidden = !(captions && narrated);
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

  function draw(direction = 'forward') {
    stage.scrollTop = 0;
    const frame = element('div', '', 'watson-frame');
    frame.dataset.scene = index === 0 ? 'opening' : index === cards.length - 1 ? 'closing' : 'finding';
    frame.dataset.direction = direction;
    const text = cards[index].text.replace(marker, '').trim();
    const [lead, ...rest] = cards[index].context === undefined
      ? [...sentences.segment(text)].map(({ segment }) => segment.trim())
      : [text, ...[cards[index].context].filter(Boolean)];
    frame.append(element('span', cards[index].label, 'watson-label'), element('p', lead || text));
    if (rest.length) frame.append(element('p', rest.join(' '), 'watson-context'));
    if (index === 0) {
      const firstFinding = cards[1].text.replace(marker, '').trim();
      const takeaway = sentences.segment(firstFinding).containing(0)?.segment.trim();
      if (takeaway && takeaway.length <= 155 && takeaway !== lead) {
        const preview = element('div', '', 'watson-opening-takeaway');
        preview.append(element('span', 'First finding', 'watson-label'), element('p', takeaway));
        frame.append(preview);
      }
    }
    const reference = plan?.references[index];
    if (reference && canOpen(reference.source)) {
      const link = button(reference.source.title, () => viewOriginal(reference.source, reference.quote));
      link.className = 'watson-source-reference';
      frame.append(link);
    }
    card.replaceChildren(frame);
    drawExhibit(plan?.assignments[index]);
    caption.textContent = '';
    sync();
  }

  function drawExhibitIndex() {
    exhibitIndex.hidden = true;
    review.setAttribute('aria-expanded', 'false');
    exhibitIndex.replaceChildren();
    for (const exhibit of plan.exhibits) {
      const row = element('div', '', 'watson-exhibit-row');
      row.append(button(exhibit.source.title, () => {
        pause();
        drawExhibit(exhibit);
        composition.scrollIntoView({ block: 'nearest' });
      }), element('small', exhibit.kind === 'image' ? 'Image' : exhibit.kind === 'code' ? 'Code excerpt' : 'Quote'));
      for (const moment of exhibit.moments) row.append(button('Finding ' + moment, () => seek(moment)));
      exhibitIndex.append(row);
    }
  }

  function canOpen(source) {
    return source.image || source.projectSourceId || source.url || source.evidenceId;
  }

  async function viewOriginal(source, quote) {
    pause();
    try {
      await exitFullscreen();
      await source.open(quote);
    } catch (error) { status.textContent = error.message; }
  }

  function drawExhibit(entry) {
    const exhibit = entry?.exhibit || entry;
    exhibitPanel.hidden = !exhibit;
    if (!exhibit) {
      exhibitPanel.replaceChildren();
      activeExhibit = undefined;
      return;
    }
    if (activeExhibit !== exhibit) {
      activeExhibit = exhibit;
      activeTitle = element('strong');
      activeDetail = element(exhibit.kind === 'code' ? 'pre' : 'blockquote', '', 'watson-excerpt');
      original = button('View original');
      const footer = element('div', '', 'watson-exhibit-footer watson-exhibit-enter');
      footer.append(activeTitle, original);
      exhibitPanel.replaceChildren(footer, activeDetail);
      if (exhibit.kind === 'image') {
        const img = element('img', '', 'watson-exhibit-image watson-exhibit-enter');
        const unavailable = () => {
          if (img.parentNode === exhibitPanel) img.replaceWith(element('small', 'Image preview unavailable.'));
        };
        img.alt = exhibit.source.title;
        img.onerror = unavailable;
        exhibitPanel.prepend(img);
        void exhibit.source.image.load().then(url => {
          if (activeExhibit !== exhibit || img.parentNode !== exhibitPanel) return;
          if (typeof url === 'string' && /^data:image\/(?:png|jpeg|gif|webp|bmp|avif);base64,/i.test(url)) img.src = url;
          else unavailable();
        }).catch(unavailable);
      }
    }
    const { source, quote } = entry;
    activeTitle.textContent = exhibit.kind === 'code' && source.fileName ? source.fileName : source.title;
    if (exhibit.kind === 'code') {
      const code = element('code');
      for (const line of quote.split(/\r?\n/)) {
        const row = element('span', '', 'watson-code-line');
        const tokens = line.split(/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b(?:const|let|var|function|class|return|def|import|from|export|if|else|for|while|true|false|null)\b)/g);
        tokens.forEach((token, part) => row.append(part % 2 ? element('span', token, 'watson-code-token') : document.createTextNode(token)));
        code.append(row);
      }
      activeDetail.replaceChildren(code);
    } else if (activeDetail.textContent !== quote) {
      const passage = element('span', quote, exhibit.kind === 'image' ? 'watson-evidence-focus' : 'watson-exhibit-enter');
      activeDetail.replaceChildren(passage);
    }
    original.hidden = !canOpen(source);
    original.onclick = () => viewOriginal(source, quote);
  }

  function seek(part) {
    const resume = playing;
    const direction = part < index ? 'backward' : 'forward';
    pause();
    index = part;
    audio = undefined;
    ended = false;
    draw(direction);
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
          pending = narration.generate(cards[part].narration ?? cards[part].text, selectedVoice, id);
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
    drawExhibit();
    exhibitIndex.replaceChildren();
    region.hidden = true;
    open.textContent = openLabel;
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
  const controller = { pause, close, open: () => { if (region.hidden) open.click(); } };
  return controller;
}
