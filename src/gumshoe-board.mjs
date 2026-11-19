import { addEvidence, card, validateProject } from './core.mjs';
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

export function applyGumshoe(project, boardId, run, indices) {
  if (!project.boards.some(board => board.id === boardId)) throw new Error('The destination board is unavailable.');
  const next = structuredClone(project);
  const positions = gumshoePlacements(project, boardId, indices.filter(index => !run.drafts[index]?.targetEvidenceId).length);
  let position = 0;
  for (const index of indices) {
    const draft = run.drafts[index];
    if (!draft?.supported || !draft.citations.length) throw new Error('Select a draft with supporting evidence.');
    const target = draft.targetEvidenceId && next.evidence.find(evidence => evidence.id === draft.targetEvidenceId);
    if (draft.targetEvidenceId && (target?.type !== 'event' || (target.attributes.dateStart || '') !== draft.previousDate)) {
      throw new Error('The timeline event changed since this draft. Run the investigation again.');
    }
    if (target && run.privateContext && !target.private) throw new Error('Private context cannot update a public event.');
    const placement = target ? null : positions[position++];
    const item = target || card(draft.kind === 'event' ? 'event' : 'note', placement.x, placement.y);
    if (!target) {
      item.title = draft.title;
      item.text = draft.text;
      item.private = true;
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
        if (source.url) {
          let record = next.sources.find(record => record.url === source.url && record.gumshoeVersion === source.version);
          if (!record) {
            record = { id: crypto.randomUUID(), kind: 'url', url: source.url, title: source.title, date: '', author: '',
              description: 'Captured ' + source.capturedAt, gumshoeVersion: source.version };
            next.sources.push(record);
          }
          item.citations.push({ sourceId: record.id, locator: citation.quote });
        }
        return { title: source.title, url: source.url, evidenceId: source.evidenceId,
          version: source.version, capturedAt: source.capturedAt, quote: citation.quote };
      }),
    };
    if (!target) addEvidence(next, item, boardId);
  }
  return validateProject(next);
}

