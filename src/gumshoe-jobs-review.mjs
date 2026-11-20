import { generatedCardSize } from './gumshoe-card-size.mjs';
import { addEvidence, card } from './core.mjs';
import { eventAttributes } from './timeline-events.mjs';
import { claimEvidence } from './investigation-claims.mjs';
import { gumshoePlacements } from './gumshoe-board.mjs';

export function reviewJobCapture(project, job, capture, hash, { action, targetId, finding } = {}) {
  const version = capture.versions.find(item => item.hash === hash);
  if (!version) throw new Error('This capture is unavailable.');
  if (finding && !version.text.includes(finding.quote)) throw new Error('The cited excerpt cannot be verified.');
  if (action === 'dismiss') {
    if (finding) finding.state = 'dismissed';
    capture.reviewed = hash;
    return;
  }
  const target = project.evidence.find(item => item.id === targetId);
  const claim = project.investigationClaims?.find(item => item.id === targetId);
  if (['attach', 'update', 'timeline'].includes(action) && !target) throw new Error('Choose an existing evidence record.');
  if (action === 'claims' && !claim) throw new Error('The claim is unavailable.');
  if (version.private && target && !target.private && ['timeline', 'update'].includes(action)) throw new Error('A private capture cannot change a public card.');
  const boardId = project.boards.some(board => board.id === job.destination) ? job.destination : project.boards[0].id;
  let source = project.sources.find(item => item.gumshoeJobKey === capture.key && item.gumshoeVersion === hash);
  if (!source) {
    source = { id: crypto.randomUUID(), title: capture.title, kind: capture.url ? 'url' : 'reference',
      url: capture.url, date: '', author: '', description: 'Captured ' + version.at + '\n\n' + version.text,
      gumshoeJobKey: capture.key, gumshoeVersion: hash, gumshoeJobPrivate: Boolean(version.private) };
    project.sources.push(source);
  }
  const citation = { sourceId: source.id, locator: finding?.quote || version.text.slice(0, 600) };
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
  capture.reviewed = hash;
}
