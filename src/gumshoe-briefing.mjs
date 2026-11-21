import { planBriefingEvidence } from './gumshoe-briefing-evidence.mjs';
import { briefingCaptionCues } from './watson-caption-cues.mjs';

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

export function attachGumshoeBriefing({
  answer, formatted, turn, footer, element, activate, renderSources, narration, getSources, soundtrack,
  savedCards, onSave, presentationTitle, presentationSubtitle, downloadControl, openLabel = 'Play briefing',
}) {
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
  const coverText = cards[0].text.replace(marker, '').trim();
  const coverTitle = presentationTitle?.trim() || coverText || 'Watson briefing';
  const coverSubtitle = presentationSubtitle === undefined
    ? (coverTitle === coverText ? cards[0].context : coverText)
    : presentationSubtitle.trim();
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
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Briefing playback');
  const transport = element('div', '', 'watson-control-group watson-transport');
  const options = element('div', '', 'watson-control-group watson-options');
  const position = element('span', '', 'watson-position');
  const status = element('p', '', 'watson-status');
  status.setAttribute('role', 'status');
  const sources = element('details', '', 'watson-sources');
  const sourceSummary = element('summary', 'Sources for this answer');
  sources.append(sourceSummary);
  sources.hidden = !turn.result.citations.length;
  let index = 0, cover = true, playing = false, ended = false, narrated = false, captions = false;
  let musicEnabled = false;
  const mix = soundtrack?.createSession(message => {
    musicEnabled = false;
    updateMusic();
    sync();
    status.textContent = message;
  });
  let generation = 0, audio, requestId, pending, cachedVoice;
  let plan, activeExhibit, activeDetail, activeTitle, original;
  const clips = new Map();
  const voiceTokens = new Map();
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
    seek(0, true);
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
  const next = button('Next', () => seek(cover ? 0 : index + 1));
  const voice = button('Voice', () => {
    if (narrated) { pause(); narrated = false; updateMusic(); }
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
    sync();
  }
  expanded.addEventListener('cancel', event => {
    event.preventDefault();
    void exitFullscreen().catch(() => {});
  });
  expanded.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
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
  read.className = 'watson-primary';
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
    segment.onkeydown = event => {
      const target = ({
        ArrowLeft: part - 1,
        ArrowRight: part + 1,
        Home: 0,
        End: cards.length - 1,
      })[event.key];
      if (target === undefined) return;
      event.preventDefault();
      if (!segments[target]) return;
      seek(target);
      segments[target].focus({ preventScroll: true });
    };
    timeline.append(segment);
    return segment;
  });
  transport.append(prev, play, next, position);
  options.append(voice, cc, sound, save);
  const downloads = downloadControl?.({
    cards,
    getVoiceTokens: () => voiceTokens.size === cards.length ? cards.map((_, part) => voiceTokens.get(part)) : undefined,
    getTitle: () => coverTitle,
    getSubtitle: () => coverSubtitle,
    pause, exitFullscreen,
  });
  if (downloads) options.append(downloads);
  options.append(fullscreen);
  controls.append(transport, options);
  const dock = element('div', '', 'watson-dock');
  dock.append(captionSlot, timeline, controls);
  stage.append(status, actions, exhibitIndex, sources);
  region.append(stage, dock);
  footer.append(open);
  answer.insertBefore(region, footer);
  answer.insertBefore(expanded, footer);

  function sync() {
    position.textContent = cover ? 'Cover' : (index + 1) + ' / ' + cards.length;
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
    captionSlot.hidden = !(expanded.open || (captions && narrated));
    caption.hidden = !(captions && narrated && caption.textContent);
    sound.setAttribute('aria-pressed', String(musicEnabled));
    play.hidden = !narrated;
    play.textContent = playing ? 'Pause' : ended ? 'Replay narration' : 'Play narration';
    segments.forEach((segment, part) => {
      segment.setAttribute('aria-current', String(!cover && part === index));
      segment.tabIndex = part === index ? 0 : -1;
    });
  }

  function updateMusic() {
    mix?.update({ enabled: musicEnabled, playing: !region.hidden && !cover && !ended && (narrated ? playing : index !== cards.length - 1) });
  }

  function pause() {
    generation++;
    playing = false;
    audio?.pause();
    if (requestId) {
      void narration.cancel(requestId).catch(() => {});
      requestId = undefined;
    }
    mix?.update({ enabled: musicEnabled, playing: false });
    status.textContent = '';
    sync();
  }

  function draw(direction = 'forward') {
    stage.scrollTop = 0;
    const frame = element('div', '', 'watson-frame');
    frame.dataset.scene = cover ? 'opening' : index === cards.length - 1 ? 'closing' : 'finding';
    frame.dataset.direction = direction;
    const text = cards[index].text.replace(marker, '').trim();
    const [lead, ...rest] = index !== 0 && cards[index].context === undefined
      ? [...sentences.segment(text)].map(({ segment }) => segment.trim())
      : [text, ...[cards[index].context].filter(Boolean)];
    if (cards[index].label !== 'End of briefing') frame.append(element('span', cards[index].label, 'watson-label'));
    region.dataset.scene = frame.dataset.scene;
    if (cover) {
      frame.append(element('h1', coverTitle, 'watson-cover-title'));
      if (coverSubtitle && coverSubtitle !== coverTitle) frame.append(element('p', coverSubtitle, 'watson-cover-subtitle'));
      const begin = button('Start briefing', () => {
        seek(0);
        if (narrated) start();
        card.focus();
      });
      begin.className = 'watson-start-briefing';
      frame.append(begin);
    } else {
      if (frame.dataset.scene === 'closing') {
        frame.append(element('h2', 'End of briefing', 'watson-end-title'));
      }
      frame.append(element('p', lead || text, 'watson-scene-text'));
      if (rest.length) frame.append(element('p', rest.join(' '), 'watson-context'));
    }
    const reference = plan?.references[index];
    if (!cover && reference && canOpen(reference.source)) {
      const link = button(reference.source.title, () => viewOriginal(reference.source, reference.quote));
      link.className = 'watson-source-reference';
      frame.append(link);
    }
    card.replaceChildren(frame);
    drawExhibit(cover ? undefined : plan?.assignments[index]);
    const current = segments[index];
    if (current.offsetLeft < timeline.scrollLeft || current.offsetLeft + current.offsetWidth > timeline.scrollLeft + timeline.clientWidth) {
      timeline.scrollLeft = current.offsetLeft - (timeline.clientWidth - current.offsetWidth) / 2;
    }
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
    composition.dataset.exhibit = exhibit?.kind || '';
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
      const label = exhibit.kind === 'quote' ? 'Cited passage' : exhibit.kind === 'code' ? 'Code excerpt' : 'Source image';
      exhibitPanel.replaceChildren(element('p', label, 'watson-label watson-exhibit-label'), activeDetail, footer);
      if (exhibit.kind === 'image') {
        const img = element('img', '', 'watson-exhibit-image watson-exhibit-enter');
        const unavailable = () => {
          if (img.parentNode === exhibitPanel) img.replaceWith(element('small', 'Image preview unavailable.'));
        };
        img.alt = exhibit.source.title;
        img.onerror = unavailable;
        activeDetail.before(img);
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

  function seek(part, showCover = false) {
    const resume = playing;
    const direction = part < index ? 'backward' : 'forward';
    pause();
    index = part;
    cover = showCover;
    audio = undefined;
    mix?.setNarration(null);
    ended = false;
    draw(direction);
    if (resume) start();
    else if (!narrated && index !== cards.length - 1) updateMusic();
  }

  function start() {
    if (playing) return;
    if (cover) seek(0);
    activate(controller);
    status.textContent = '';
    sync();
    const token = ++generation;
    const isCurrent = () => token === generation && !region.hidden;
    void narration.prepare(isCurrent, exitFullscreen, selectedVoice => {
      if (cachedVoice !== selectedVoice) {
        clips.clear();
        voiceTokens.clear();
        audio = undefined;
        mix?.setNarration(null);
        cachedVoice = selectedVoice;
      }
      playing = true;
      updateMusic();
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
        if (clip.token) voiceTokens.set(part, clip.token);
      }
      if (!audio) {
        audio = new Audio('data:audio/mpeg;base64,' + clip.audio);
        mix?.setNarration(audio);
      }
      const clipAudio = audio;
      let cues = [];
      function updateCaption() {
        if (token !== generation) return;
        const time = clipAudio.currentTime;
        const cue = cues.find(item => time >= item.start && time < item.end);
        const text = cue?.text || '';
        if (text !== caption.textContent) {
          caption.textContent = text;
          caption.hidden = !(captions && narrated && text);
        }
      }
      function resetCues() {
        cues = briefingCaptionCues(clip.text, clipAudio.duration);
        updateCaption();
      }
      audio.ondurationchange = resetCues;
      audio.ontimeupdate = updateCaption;
      resetCues();
      audio.onended = () => {
        if (token !== generation) return;
        audio = undefined;
        mix?.setNarration(null);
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
      resetCues();
      sync();
      updateMusic();
    } catch (error) { fail(token, error); }
  }

  function fail(token, error) {
    if (token !== generation) return;
    pause();
    audio = undefined;
    mix?.setNarration(null);
    caption.textContent = '';
    status.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
    sync();
  }

  function close(restoreFocus = true) {
    void exitFullscreen().catch(() => {});
    pause();
    audio = undefined;
    clips.clear();
    mix?.close();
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
