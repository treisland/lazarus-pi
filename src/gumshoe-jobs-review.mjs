import { youtubeWatchURL } from './youtube-transcripts.mjs';
import { generatedCardSize } from './gumshoe-card-size.mjs';
import { addEvidence, card } from './core.mjs';
import { eventAttributes } from './timeline-events.mjs';
import { claimEvidence } from './investigation-claims.mjs';
import { gumshoePlacements } from './gumshoe-board.mjs';
import { reviewedJobVersion } from './gumshoe-jobs-model.mjs';

export function reviewJobCapture(project, job, capture, hash, { action, targetId, finding, versionAt } = {}) {
  const version = capture.versions.findLast(item => item.hash === hash && (versionAt === undefined || item.at === versionAt));
  if (!version) throw new Error('This capture is unavailable.');
  if (finding && (finding.captureKey !== capture.key || finding.hash !== version.hash || !finding.quote.trim()
    || (finding.captureAt !== undefined && finding.captureAt !== version.at)
    || !version.text.includes(finding.quote))) throw new Error('The cited excerpt cannot be verified.');
  const advancesBaseline = capture.versions.indexOf(version) >= capture.versions.indexOf(reviewedJobVersion(capture));
  function advanceBaseline() {
    if (!advancesBaseline) return;
    capture.reviewed = hash;
    capture.reviewedAt = version.at;
  }
  if (action === 'dismiss') {
    if (finding) finding.state = 'dismissed';
    advanceBaseline();
    return;
  }
  const target = project.evidence.find(item => item.id === targetId);
  const claim = project.investigationClaims?.find(item => item.id === targetId);
  if (['attach', 'update', 'timeline'].includes(action) && !target) throw new Error('Choose an existing evidence record.');
  if (action === 'claims' && !claim) throw new Error('The claim is unavailable.');
  if (version.private && target && !target.private && ['timeline', 'update'].includes(action)) throw new Error('A private capture cannot change a public card.');
  const boardId = project.boards.some(board => board.id === job.destination) ? job.destination : project.boards[0].id;
  let source = project.sources.find(item => item.gumshoeJobKey === capture.key && item.gumshoeVersion === hash
    && (item.gumshoeCaptureAt === version.at || (item.gumshoeCaptureAt === undefined && typeof item.description === 'string'
      && item.description.startsWith('Captured ' + version.at + '\n\n')))
    && Boolean(item.gumshoeJobPrivate) === Boolean(version.private));
  if (!source) {
    source = { id: crypto.randomUUID(), title: capture.title, kind: capture.url ? 'url' : 'reference',
      url: capture.url, date: '', author: '', description: 'Captured ' + version.at + '\n\n'
        + (version.contentKind === 'excerpt' ? 'Search excerpt\n' : version.contentKind === 'headline' ? 'Headline only\n' : '')
        + version.text.slice(0, 10000),
      ...(version.transcript ? { youtubeTranscript: version.text } : {}),
      ...(version.contentKind ? { gumshoeCaptureKind: version.contentKind } : {}),
      gumshoeJobKey: capture.key, gumshoeVersion: hash, gumshoeCaptureAt: version.at, gumshoeJobPrivate: Boolean(version.private) };
    project.sources.push(source);
  }
  const citation = { sourceId: source.id, locator: finding?.quote || version.text.slice(0, 600) };
  if (version.transcript && action === 'capture' && !target) {
    const video = youtubeWatchURL(capture.url);
    const ids = new Set(project.sources.filter(item => youtubeWatchURL(item.url) === video).map(item => item.id));
    let cards = project.evidence.filter(item => item.type === 'source' && ids.has(item.sourceId));
    if (!cards.length) {
      const item = card('source');
      item.title = capture.title;
      item.sourceId = source.id;
      item.private = true;
      const [slot] = gumshoePlacements(project, boardId, [generatedCardSize(item)]);
      Object.assign(item, slot);
      const placement = addEvidence(project, item, boardId);
      cards = [project.evidence.find(item => item.id === placement.evidenceId)];
    }
    for (const item of cards) {
      if (!item.citations.some(entry => entry.sourceId === source.id)) item.citations.push(citation);
      item.attributes.gumshoeContextUpdatedAt = new Date().toISOString();
    }
  }
  if (target) {
    if (action === 'timeline') {
      if (target.type !== 'event' || !finding?.date || (target.attributes.dateStart || '') !== finding.previousDate) {
        throw new Error('The timeline entry changed or the proposal has no supported date.');
      }
      target.attributes.jobPreviousDates = [...(target.attributes.jobPreviousDates || []), target.attributes.dateStart].slice(-12);
      Object.assign(target.attributes, eventAttributes({ ...target.attributes, dateStart: finding.date }));
    }
    if (action === 'update') {
      if (!finding?.proposedText || (target.text || '').slice(0, 500) !== finding.previous) throw new Error('The card changed since this proposal was made.');
      target.attributes.jobPreviousText = target.text;
      target.text = finding.proposedText;
    }
    if (!target.citations.some(item => item.sourceId === source.id)) target.citations.push(citation);
    target.attributes.gumshoeContextUpdatedAt = new Date().toISOString();
  } else if (claim) {
    if (!claim.evidence.some(item => item.citation?.sourceId === source.id)) {
      claim.evidence.push(claimEvidence({ citation, role: 'context', explanation: finding?.reason || '' }));
    }
  } else if (['evidence','person','organization'].includes(action) && !project.evidence.some(item => item.sourceId === source.id)) {

    const item = card(action === 'evidence' ? 'note' : 'person');
    if (action !== 'evidence') item.attributes.entityKind = action;
    item.title = finding?.title || capture.title;
    item.text = finding?.proposedText || citation.locator;
    const [slot] = gumshoePlacements(project, boardId, [generatedCardSize(item)]);
    Object.assign(item, slot, { cardAppearance: { titleWrap: 'full' } });
    item.attributes.gumshoeAutoFit = true;
    item.sourceId = source.id;
    item.citations = [citation];
    item.private = true;
    addEvidence(project, item, boardId);
  }
  if (finding) finding.state = 'applied';
  advanceBaseline();
}
