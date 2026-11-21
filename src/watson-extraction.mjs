import { addEvidenceRecord, card, reuseEvidence } from './core.mjs';
import { eventAttributes } from './timeline-events.mjs';
import { gumshoePlacements } from './gumshoe-board.mjs';
import { sourceDateMatch } from './watson-source-dates.mjs';
import { transcriptJumpURL } from './youtube-transcripts.mjs';

const kinds = new Set(['quote', 'person', 'location', 'event']);
const nameKey = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const includesName = (passage, title) => {
  const key = nameKey(title);
  return Boolean(key && (' ' + nameKey(passage) + ' ').includes(' ' + key + ' '));
};

export function extractionTargets(project, snapshot, kind, title) {
  if (kind !== 'person' && kind !== 'location') return [];
  const key = nameKey(title);
  return project.evidence.filter(item => {
    if (item.type !== 'person' || item.attributes?.archived || (item.attributes?.entityKind || 'person') !== kind) return false;
    if (snapshot.private && !item.private) return false;
    return [item.title, ...(item.attributes?.aliases || '').split(/[,;\n]/)].some(value => nameKey(value) === key);
  }).map(item => ({ id: item.id, title: item.title, aliases: item.attributes?.aliases || '' }));
}

export function extractionEventDate(item, snapshot = {}) {
  // Preserve a supported date without inferring a year or using source publication metadata.
  if (item.date === snapshot.publicationDate) return {};
  const match = sourceDateMatch(item.passage, item.date);
  if (!match) return {};
  try {
    return eventAttributes({ dateStart: match.date, datePrecision: match.approximate ? 'approximate' : 'unknown' });
  } catch {
    return {};
  }
}

export function promoteSourceExtraction(project, snapshot, selections, { place = false, boardId } = {}) {
  const source = project.sources.find(item => item.id === snapshot.sourceId);
  if (!source || (source.privateNoteId || source.gumshoeJobPrivate) && !snapshot.private) throw Error('Reopen the source to refresh its scope or privacy setting.');
  if (!Array.isArray(selections) || !selections.length || selections.length > 24) throw Error('Choose up to 24 supported suggestions.');
  if (place && !project.boards.some(board => board.id === boardId)) throw Error('The destination board is unavailable.');
  const ids = new Set();
  let added = 0, linked = 0;
  for (const { item, targetId } of selections) {
    const { kind, title, passage, start, end } = item || {};
    if (!kinds.has(kind) || typeof title !== 'string' || !title.trim() || title.length > 200 ||
      !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start ||
      typeof passage !== 'string' || !passage.trim() || passage.length > 600 ||
      snapshot.text.slice(start, end) !== passage || end - start !== passage.length || !passage.includes(title)) {
      throw Error('A suggestion no longer matches the displayed source passage.');
    }
    if ((kind === 'person' || kind === 'location') && !includesName(passage, title)) {
      throw Error('An entity name does not appear in its cited passage.');
    }
    const citation = { sourceId: source.id, locator: passage,
      ...(snapshot.page ? { page: snapshot.page } : {}),
      ...(snapshot.start !== undefined ? { start: snapshot.start, end: snapshot.end } : {}),
      ...(/^[a-f0-9]{64}$/.test(snapshot.captureVersion || '') ? { captureVersion: snapshot.captureVersion } : {}) };
    if (snapshot.transcript && citation.start === undefined && snapshot.text.indexOf(passage) === snapshot.text.lastIndexOf(passage)) {
      const jump = transcriptJumpURL(source.url, snapshot.text, passage);
      if (jump) citation.start = citation.end = Number.parseInt(new URL(jump).searchParams.get('t'), 10);
    }
    const alreadyCited = item => item.citations.some(existing => Object.keys(citation).every(key => existing[key] === citation[key]));
    let record;
    if (targetId) {
      if (!extractionTargets(project, snapshot, kind, title).some(item => item.id === targetId)) {
        throw Error('Choose an eligible matching record for this passage.');
      }
      record = project.evidence.find(item => item.id === targetId);
      if (!alreadyCited(record)) {
        if (record.citations.length >= 100) throw Error('This evidence has reached its citation limit.');
        record.citations.push(citation);
        linked++;
      }
    } else {
      const type = kind === 'location' ? 'person' : kind;
      const existing = item => item.type === type && item.title === title && item.text === passage
        && item.private === snapshot.private && !item.attributes?.archived && alreadyCited(item)
        && (type !== 'person' || (item.attributes?.entityKind || 'person') === kind);
      record = project.evidence.find(existing);
      if (!record) {
        const draft = card(type);
        Object.assign(draft, { title, text: passage, private: snapshot.private, sourceId: source.id, citations: [citation] });
        if (type === 'person') draft.attributes.entityKind = kind;
        if (type === 'event') Object.assign(draft.attributes, extractionEventDate(item, snapshot));
        record = addEvidenceRecord(project, draft);
        added++;
      }
    }
    ids.add(record.id);
  }
  const placements = place ? [...ids].filter(id => !project.cards.some(card => card.boardId === boardId && card.evidenceId === id)) : [];
  const positions = gumshoePlacements(project, boardId, placements.map(() => ({ width: 260, height: 210 })));
  for (const [index, id] of placements.entries()) {
    const { x, y } = positions[index];
    reuseEvidence(project, id, boardId, x, y);
  }
  return { added, linked, placed: placements.length };
}
