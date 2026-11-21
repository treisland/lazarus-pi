import { generatedCardSize } from './gumshoe-card-size.mjs';
import { newConnection } from './connectors.mjs';
import { addEvidence, card, reuseEvidence, validateProject } from './core.mjs';
import { eventAttributes } from './timeline-events.mjs';
import { verifiedWatsonCitation } from './watson-draft-review.mjs';
import { sourceDateMatch } from './watson-source-dates.mjs';

export function gumshoePlacements(project, boardId, dimensions) {
  if (!dimensions.length) return [];
  const occupied = [...project.cards, ...project.sections].filter(item => item.boardId === boardId);
  const gap = 32;
  const column = Math.max(...dimensions.map(item => item.width)) + gap;
  const x = Math.min(100000 - 2 * column, Math.max(100, ...occupied.map(item => item.x + item.width + gap)));
  let y = 100;
  const slots = [];
  for (let index = 0; index < dimensions.length; index += 2) {
    const row = dimensions.slice(index, index + 2);
    let blockers;
    do {
      blockers = occupied.filter(item => row.some((slot, offset) => {
        const left = x + offset * column;
        return left < item.x + item.width + gap && left + slot.width + gap > item.x
          && y < item.y + item.height + gap && y + slot.height + gap > item.y;
      }));
      if (blockers.length) y = Math.max(...blockers.map(item => item.y + item.height + gap));
    } while (blockers.length && y < 100000);
    if (y + Math.max(...row.map(item => item.height)) > 100000) throw new Error('There is no free space for this draft on the board.');
    slots.push(...row.map((item, offset) => ({ ...item, x: x + offset * column, y })));
    y += Math.max(...row.map(item => item.height)) + gap;
  }
  return slots;
}

export function gumshoeDraftSize(project, draft) {
  const existing = draft.personEvidenceId && project.evidence.find(item => item.id === draft.personEvidenceId);
  const type = draft.kind === 'event' ? 'event' : draft.cardType || 'note';
  return generatedCardSize(existing || { ...draft, type: type === 'organization' ? 'person' : type, attributes: { role: draft.role } });
}

export function gumshoePeopleMatches(project, draft) {
  const normalize = name => name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const names = new Set([draft.title, ...(draft.aliases || [])].map(normalize).filter(Boolean));
  return project.evidence.filter(item => item.type === 'person' && (!item.attributes?.entityKind || item.attributes.entityKind === 'person')
    && [item.title, ...(item.attributes?.aliases || '').split(/[,;\n]+/)].some(name => names.has(normalize(name))));
}

export function gumshoeDraftNeedsPlacement(project, boardId, draft) {
  return !draft.targetEvidenceId && (!draft.personEvidenceId || !project.cards.some(card => card.evidenceId === draft.personEvidenceId && card.boardId === boardId));
}

export function hasRelationshipLabel(label, ...titles) {
  const normalize = value => (value || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const text = normalize(label);
  return !!text && !titles.some(title => normalize(title) === text);
}

export function gumshoeAutoBoardSelection(project, boardId, run) {
  const indices = run.drafts.flatMap((draft, index) => draft.supported && draft.citations.length && !draft.targetEvidenceId ? [index] : []);
  const refs = new Set(indices.map(index => run.drafts[index].ref));
  const placed = new Set(project.cards.filter(card => card.boardId === boardId).map(card => card.evidenceId));
  for (const source of run.sources) if (placed.has(source.evidenceId)) refs.add(source.id);
  const links = (run.connections || []).filter(link => refs.has(link.from) && refs.has(link.to));
  return { indices, links };
}

export function applyGumshoe(project, boardId, run, indices, links = [], applied = []) {
  if (!project.boards.some(board => board.id === boardId)) throw new Error('The destination board is unavailable.');
  const next = structuredClone(project);
  const positions = gumshoePlacements(project, boardId, indices.map(index => run.drafts[index]).filter(draft => gumshoeDraftNeedsPlacement(project, boardId, draft)).map(draft => gumshoeDraftSize(project, draft)));
  const endpoints = new Map();
  const receipt = [];
  for (const source of run.sources) {
    const existing = next.cards.find(card => card.boardId === boardId && card.evidenceId === source.evidenceId);
    if (existing) endpoints.set(source.id, existing.id);
  }
  let position = 0;
  for (const index of indices) {
    const draft = run.drafts[index];
    const openQuestion = draft?.humanReview === 'open-question' && draft.kind === 'evidence'
      && draft.cardType === 'question' && !draft.targetEvidenceId && !draft.personEvidenceId && !draft.date && draft.citations.length <= 1;
    if (draft?.humanReview === 'open-question' && !openQuestion) throw new Error('Open questions must be new and undated, with at most one selected passage.');
    if (!draft?.supported || (!draft.citations.length && !openQuestion)) throw new Error('Select a draft with supporting evidence.');
    const target = draft.targetEvidenceId && next.evidence.find(evidence => evidence.id === draft.targetEvidenceId);
    if (draft.targetEvidenceId && (draft.kind !== 'event' || target?.type !== 'event' || target.attributes.archived || (target.attributes.dateStart || '') !== draft.previousDate)) {
      throw new Error('The timeline event changed since this draft. Run the investigation again.');
    }
    const person = draft.personEvidenceId && next.evidence.find(evidence => evidence.id === draft.personEvidenceId);
    if (draft.personEvidenceId && (!person || person.type !== 'person' || (person.attributes?.entityKind && person.attributes.entityKind !== 'person'))) {
      throw new Error('The selected Person record is no longer available.');
    }
    const supporting = draft.citations.map(citation => {
      const source = run.sources.find(source => source.id === citation.sourceId);
      if (!source) throw new Error('The supporting source is unavailable.');
      const verification = draft.humanReview ? verifiedWatsonCitation(project, source, citation.quote) : null;
      if (draft.humanReview && !verification) throw new Error('The cited passage changed or is unavailable. Review the draft again.');
      const sourceRecord = project.sources.find(record => record.id === source.projectSourceId);
      const evidence = project.evidence.find(item => item.id === source.evidenceId);
      return {citation, source, verification, private: Boolean(source.private || verification?.private || sourceRecord?.gumshoeJobPrivate || sourceRecord?.privateNoteId || evidence?.private)};
    });
    const privateContext = run.privateContext || supporting.some(entry => entry.private);
    if (target && privateContext && !target.private) throw new Error('Private context cannot update a public event.');
    if (person && privateContext && !person.private) throw new Error('Private context cannot update a public Person record.');
    const existingPlacement = person && next.cards.find(card => card.evidenceId === person.id && card.boardId === boardId);
    const placement = gumshoeDraftNeedsPlacement(project, boardId, draft) ? positions[position++] : null;
    const type = draft.kind === 'event' ? 'event' : draft.cardType || 'note';
    if (draft.humanReview === 'confirmed' && draft.kind === 'event') {
      if (target && !draft.date) throw new Error('A timeline update requires a date written in an independent source.');
      if (draft.date && !supporting.some(({ citation, source, verification }) => {
        const match = sourceDateMatch(citation.quote, draft.date);
        return match && !(target && source.evidenceId === target.id) && verification?.record?.date !== draft.date
          && !(match.approximate && draft.datePrecision === 'exact');
      })) throw new Error('Choose a date written in an independent supporting passage.');
    }
    const item = target || person || card(type === 'organization' ? 'person' : type, placement.x, placement.y);
    if (!target && !person && ['person', 'organization'].includes(type)) item.attributes.entityKind = type;
    if (!target && !person) {
      Object.assign(item, placement, { cardAppearance: { titleWrap: 'full' } });
      item.attributes.gumshoeAutoFit = true;
      item.title = draft.title;
      item.text = draft.text;
      item.private = true;
      if (openQuestion) item.status = 'Open question';
      if (type === 'person') {
        item.attributes.aliases = (draft.aliases || []).join(', ');
        item.attributes.role = draft.role || '';
      }
    }
    if (draft.kind === 'event') {
      const date = draft.date || '';
      if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) {
        throw new Error('A draft event contains an invalid date.');
      }
      const current = item.attributes;
      const attributes = eventAttributes({
        ...current,
        dateStart: date,
        datePrecision: draft.datePrecision ?? (target && current.datePrecision ? current.datePrecision : date ? 'exact' : 'unknown'),
      });
      Object.assign(current, attributes);
    }
    const previous = item.attributes.gumshoe;
    item.attributes.gumshoe = {
      previousDate: draft.previousDate,
      ...(draft.humanReview ? { humanReview: draft.humanReview } : {}),
      previous: previous ?? null,
      provider: run.provider, model: run.model, acceptedAt: new Date().toISOString(),
      references: supporting.map(({citation, source, verification}) => {
        if (source.projectSourceId) {
          const stored = next.sources.find(item => item.id === source.projectSourceId);
          const captureVersion = verification?.capture?.version || stored?.webCaptures?.find(capture => capture.version === source.version)?.version;
          if (!stored || (!verification?.record && stored.gumshoeVersion !== source.version && !captureVersion)) throw new Error('The cited capture is unavailable.');
          if (type === 'source' && stored.kind === 'url' && stored.url && !item.sourceId) item.sourceId = stored.id;
          if (!item.citations.some(entry => entry.sourceId === stored.id && entry.locator === citation.quote && entry.captureVersion === captureVersion)) item.citations.push({ sourceId: stored.id, locator: citation.quote, ...(captureVersion ? {captureVersion} : {}) });
        } else if (source.url) {
          let record = next.sources.find(record => record.url === source.url && record.gumshoeVersion === source.version && Boolean(record.gumshoeJobPrivate || record.privateNoteId) === Boolean(privateContext));
          if (!record) {
            record = { id: crypto.randomUUID(), kind: 'url', url: source.url, title: source.title, date: '', author: '',
              description: 'Captured ' + source.capturedAt, gumshoeVersion: source.version, gumshoeJobPrivate: Boolean(privateContext) };
            if (verification && source.text.length <= 10000) {
              record.gumshoeCaptureText = source.text;
              record.gumshoeCaptureAt = source.capturedAt;
            }
            next.sources.push(record);
          }
          if (type === 'source' && !item.sourceId) item.sourceId = record.id;
          if (!item.citations.some(item => item.sourceId === record.id && item.locator === citation.quote)) item.citations.push({ sourceId: record.id, locator: citation.quote });
        }
        if (source.evidenceId && type === 'person' && source.evidenceId !== item.id && next.evidence.some(evidence => evidence.id === source.evidenceId)) {
          item.attributes.linkedEvidenceIds = [...new Set([...(item.attributes.linkedEvidenceIds || []), source.evidenceId])];
        }
        return { title: source.title, url: source.url, evidenceId: source.evidenceId,
          version: source.version, capturedAt: source.capturedAt, quote: citation.quote };
      }),
    };
    const placed = target ? next.cards.find(card => card.boardId === boardId && card.evidenceId === target.id)
      : person ? existingPlacement || Object.assign(reuseEvidence(next, person.id, boardId, placement.x, placement.y), placement)
      : addEvidence(next, item, boardId);
    if (placed && draft.ref && !draft.humanReview) endpoints.set(draft.ref, placed.id);
    receipt.push({ ref: draft.ref, evidenceId: (target || person)?.id ?? placed.evidenceId, title: item.title, openQuestion });
  }
  const privateEvidence = new Set(next.evidence.filter(item => item.private).map(item => item.id));
  const privatePlacements = new Set(next.cards.filter(card => privateEvidence.has(card.evidenceId)).map(card => card.id));
  const privateRun = run.privateContext || run.sources.some(source => source.private);
  for (const link of links) {
    const from = endpoints.get(link.from), to = endpoints.get(link.to);
    if (!from || !to || from === to) continue;
    if (privateRun && !privatePlacements.has(from) && !privatePlacements.has(to)) continue;
    if (next.connections.some(edge => edge.boardId === boardId && ((edge.from === from && edge.to === to) || (edge.from === to && edge.to === from)))) continue;
    next.connections.push(newConnection(boardId, from, to, { label: link.label, notes: 'Suggested by Watson. ' + link.reason, certainty: 'unverified' }));
  }
  const validated = validateProject(next);
  applied.push(...receipt);
  return validated;
}

