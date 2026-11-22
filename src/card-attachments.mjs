import {validateMediaFit} from './media-fit.mjs';
import {youtubeId} from './media-viewer.mjs';

const attachmentLimit = 12;
const maxStartTime = 1e7;
const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(value);

function isMediaSource(source) {
 if (!source) return false;
 if (['image', 'video'].includes(source.kind)) return Boolean(source.asset || source.linked);
 return source.kind === 'url' && validAttachmentURL(source.url);
}

export function validAttachmentURL(value) {
 if (typeof value !== 'string' || value.length > 4000) return false;
 try {
  const url = new URL(value);
  return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
 } catch {
  return false;
 }
}

export function attachmentSourceAllowed(source) {
 return isMediaSource(source) && !source.privateNoteId && !source.gumshoeJobPrivate;
}

export function privateAttachmentSourceIds(project) {
 const ids = new Set();
 for (const source of project.sources) {
  if (source.privateNoteId || source.gumshoeJobPrivate) ids.add(source.id);
 }
 for (const evidence of project.evidence) {
  if (!evidence.private && !evidence.attributes?.noteId) continue;
  if (evidence.sourceId) ids.add(evidence.sourceId);
  if (evidence.attributes?.portraitSourceId) ids.add(evidence.attributes.portraitSourceId);
  for (const attachment of evidence.mediaAttachments || []) ids.add(attachment.sourceId);
 }
 const assets = new Set(project.sources.filter(source => ids.has(source.id) && source.asset)
  .map(source => source.asset.toLowerCase()));
 for (const source of project.sources) {
  if (source.asset && assets.has(source.asset.toLowerCase())) ids.add(source.id);
 }
 return ids;
}

function validateStartTime(startTime) {
 if (startTime === undefined) return;
 if (!Number.isFinite(startTime) || startTime < 0 || startTime > maxStartTime) {
  throw Error('Invalid attachment start time.');
 }
}

export function validateCardAttachments(project, identities) {
 const sources = new Map(project.sources.map(source => [source.id, source]));
 const byEvidence = new Map();
 for (const evidence of project.evidence) {
  if (evidence.mediaAttachments === undefined) continue;
  const attachments = evidence.mediaAttachments;
  if (!Array.isArray(attachments) || attachments.length > attachmentLimit) throw Error('Invalid card attachments.');
  const ids = new Set();
  for (const attachment of attachments) {
   if (!attachment || !validId(attachment.id) || identities.has(attachment.id) ||
       Object.keys(attachment).some(key => !['id', 'sourceId', 'startTime'].includes(key))) {
    throw Error('Invalid card attachment identity.');
   }
   const source = sources.get(attachment.sourceId);
   if (!source || !['url', 'image', 'video'].includes(source.kind) || source.privateNoteId || source.gumshoeJobPrivate) {
    throw Error('Invalid card attachment source.');
   }
   if (source.kind === 'image' && attachment.startTime !== undefined) throw Error('Invalid attachment start time.');
   validateStartTime(attachment.startTime);
   ids.add(attachment.id);
   identities.add(attachment.id);
  }
  byEvidence.set(evidence.id, ids);
 }
 for (const placement of project.cards) {
  const fits = placement.attachmentMediaFit;
  if (fits === undefined) continue;
  if (!fits || typeof fits !== 'object' || Array.isArray(fits)) throw Error('Invalid attachment media fit.');
  for (const [id, settings] of Object.entries(fits)) {
   if (!byEvidence.get(placement.evidenceId)?.has(id) || settings === undefined) throw Error('Missing attachment for media fit.');
   validateMediaFit(settings);
  }
 }
}

function resetFit(project, evidenceId, attachmentId) {
 for (const placement of project.cards) {
  if (placement.evidenceId !== evidenceId || !placement.attachmentMediaFit) continue;
  delete placement.attachmentMediaFit[attachmentId];
  if (!Object.keys(placement.attachmentMediaFit).length) delete placement.attachmentMediaFit;
 }
}

export function setCardAttachment(project, evidenceId, {sourceId, startTime, replaceId} = {}) {
 const evidence = project.evidence.find(item => item.id === evidenceId);
 const source = project.sources.find(item => item.id === sourceId);
 if (!evidence || !attachmentSourceAllowed(source)) throw Error('Choose an available evidence card and media source.');
 validateStartTime(startTime);
 if (startTime !== undefined && source.kind !== 'video' && !youtubeId(source.url)) throw Error('Invalid attachment start time.');
 const attachments = evidence.mediaAttachments ?? [];
 const previous = attachments.find(item => item.id === replaceId);
 if (replaceId !== undefined && !previous) throw Error('The attachment is no longer available.');
 const matching = attachments.find(item => item.sourceId === sourceId && item.startTime === startTime);
 if (!previous && matching) return matching;
 if (!previous && attachments.length >= attachmentLimit) throw Error('This card already has 12 attachments.');
 const updated = {id: previous?.id ?? globalThis.crypto.randomUUID(), sourceId};
 if (startTime !== undefined) updated.startTime = startTime;
 evidence.mediaAttachments = previous
  ? attachments.map(item => item.id === previous.id ? updated : item)
  : [...attachments, updated];
 if (previous && previous.sourceId !== sourceId) resetFit(project, evidenceId, previous.id);
 if (!evidence.private && privateAttachmentSourceIds(project).has(sourceId)) evidence.private = true;
 return updated;
}

export function removeCardAttachment(project, evidenceId, attachmentId) {
 const evidence = project.evidence.find(item => item.id === evidenceId);
 if (!evidence?.mediaAttachments?.some(item => item.id === attachmentId)) throw Error('The attachment is no longer available.');
 const remaining = evidence.mediaAttachments.filter(item => item.id !== attachmentId);
 if (remaining.length) evidence.mediaAttachments = remaining;
 else delete evidence.mediaAttachments;
 resetFit(project, evidenceId, attachmentId);
}
