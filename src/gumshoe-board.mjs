import { newConnection } from './connectors.mjs';
import { addEvidence, card, reuseEvidence, validateProject } from './core.mjs';
import { eventAttributes } from './timeline-events.mjs';

export function gumshoePlacements(project, boardId, count) {
  const cards = project.cards.filter(card => card.boardId === boardId);
  const sections = project.sections.filter(section => section.boardId === boardId);
  const occupied = [...cards, ...sections];
  const x = Math.min(99000, Math.max(100, ...occupied.map(item => item.x + item.width + 32)));
  for (let row = 0; row < 410; row++) {
    const slots = Array.from({ length: count }, (_, index) => ({
      x: x + index % 2 * 292,
      y: 100 + (row + Math.floor(index / 2)) * 242,
    }));
    if (slots.every(slot => slot.y + 210 <= 100000 && !occupied.some(item =>
      slot.x < item.x + item.width + 32 && slot.x + 292 > item.x &&
      slot.y < item.y + item.height + 32 && slot.y + 242 > item.y
    ))) return slots;
  }
  throw new Error('There is no free space for this draft on the board.');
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

export function applyGumshoe(project, boardId, run, indices, links = []) {
  if (!project.boards.some(board => board.id === boardId)) throw new Error('The destination board is unavailable.');
  const next = structuredClone(project);
  const positions = gumshoePlacements(project, boardId, indices.filter(index => gumshoeDraftNeedsPlacement(project, boardId, run.drafts[index])).length);
  const endpoints = new Map();
  for (const source of run.sources) {
    const existing = next.cards.find(card => card.boardId === boardId && card.evidenceId === source.evidenceId);
    if (existing) endpoints.set(source.id, existing.id);
  }
  let position = 0;
  for (const index of indices) {
    const draft = run.drafts[index];
    if (!draft?.supported || !draft.citations.length) throw new Error('Select a draft with supporting evidence.');
    const target = draft.targetEvidenceId && next.evidence.find(evidence => evidence.id === draft.targetEvidenceId);
    if (draft.targetEvidenceId && (target?.type !== 'event' || (target.attributes.dateStart || '') !== draft.previousDate)) {
      throw new Error('The timeline event changed since this draft. Run the investigation again.');
    }
    if (target && run.privateContext && !target.private) throw new Error('Private context cannot update a public event.');
    const person = draft.personEvidenceId && next.evidence.find(evidence => evidence.id === draft.personEvidenceId);
    if (draft.personEvidenceId && (!person || person.type !== 'person' || (person.attributes?.entityKind && person.attributes.entityKind !== 'person'))) {
      throw new Error('The selected Person record is no longer available.');
    }
    const existingPlacement = person && next.cards.find(card => card.evidenceId === person.id && card.boardId === boardId);
    const placement = target || existingPlacement ? null : positions[position++];
    const type = draft.kind === 'event' ? 'event' : draft.cardType || 'note';
    const item = target || person || card(type === 'organization' ? 'person' : type, placement.x, placement.y);
    if (!target && !person && ['person', 'organization'].includes(type)) item.attributes.entityKind = type;
    if (!target && !person) {
      item.title = draft.title;
      item.text = draft.text;
      item.private = true;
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
        datePrecision: target && current.datePrecision ? current.datePrecision : date ? 'exact' : 'unknown',
      });
      Object.assign(current, attributes);
    }
    const previous = item.attributes.gumshoe;
    item.attributes.gumshoe = {
      previousDate: draft.previousDate,
      previous: previous ?? null,
      provider: run.provider, model: run.model, acceptedAt: new Date().toISOString(),
      references: draft.citations.map(citation => {
        const source = run.sources.find(source => source.id === citation.sourceId);
        if (!source) throw new Error('The supporting source is unavailable.');
        if (source.projectSourceId) {
          const stored = next.sources.find(item => item.id === source.projectSourceId && item.gumshoeVersion);
          if (!stored) throw new Error('The cited capture is unavailable.');
          if (!item.citations.some(citation => citation.sourceId === stored.id)) item.citations.push({ sourceId: stored.id, locator: citation.quote });
        } else if (source.url) {
          let record = next.sources.find(record => record.url === source.url && record.gumshoeVersion === source.version);
          if (!record) {
            record = { id: crypto.randomUUID(), kind: 'url', url: source.url, title: source.title, date: '', author: '',
              description: 'Captured ' + source.capturedAt, gumshoeVersion: source.version, gumshoeJobPrivate: Boolean(source.private || run.privateContext) };
            next.sources.push(record);
          }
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
      : person ? existingPlacement || reuseEvidence(next, person.id, boardId, placement.x, placement.y)
      : addEvidence(next, item, boardId);
    if (placed && draft.ref) endpoints.set(draft.ref, placed.id);
  }
  for (const link of links) {
    const from = endpoints.get(link.from), to = endpoints.get(link.to);
    if (!from || !to || from === to) continue;
    if (next.connections.some(edge => edge.boardId === boardId && ((edge.from === from && edge.to === to) || (edge.from === to && edge.to === from)))) continue;
    next.connections.push(newConnection(boardId, from, to, { label: link.label, notes: 'Suggested by Gumshoe. ' + link.reason, certainty: 'unverified' }));
  }
  return validateProject(next);
}

