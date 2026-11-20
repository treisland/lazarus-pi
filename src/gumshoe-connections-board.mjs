import { allCards, validateProject } from './core.mjs';
import { newConnection } from './connectors.mjs';
import { sideIds, isBranched } from './branching-connections.mjs';

const pairs = (edge, from, to) => {
  const left = sideIds(edge, 'from'), right = sideIds(edge, 'to');
  return left.includes(from) && right.includes(to) || left.includes(to) && right.includes(from);
};
const editable = edge => !isBranched(edge) && !edge.claimId && !edge.branchClaims;
export const connectionEvidenceText = card => [card.title, card.text].filter(Boolean).join('\n').slice(0, 1800);
const fingerprint = edge => JSON.stringify(edge);

export const relationshipTypes = ['supports', 'contradicts', 'related', 'reports', 'raises-question'];

export function gumshoeConnectionContext({ project, boardId, selection, selectedKind }, mode, includePrivate) {
  const cards = allCards(project).filter(card => card.boardId === boardId);
  const origin = selectedKind === 'card' && selection.length === 1 && cards.find(card => card.id === selection[0]);
  if (!origin) return { candidates: [] };
  if (!connectionEvidenceText(origin).trim()) return { origin, candidates: [] };
  const edges = project.connections.filter(edge => edge.boardId === boardId && [...sideIds(edge, 'from'), ...sideIds(edge, 'to')].includes(origin.id));
  const candidates = [];
  for (const card of cards) {
    if (card.evidenceId === origin.evidenceId || card.private && !includePrivate || connectionEvidenceText(card).trim().length < 8) continue;
    const existing = edges.filter(edge => pairs(edge, origin.id, card.id));
    if (mode === 'new' && !existing.length) candidates.push({ card });
    if (mode === 'existing') for (const edge of existing.filter(editable)) candidates.push({ card, edge });
  }
  return { origin, candidates: candidates.slice(0, 24) };
}

export function connectionModelInput({ origin, candidates }) {
  return {
    origin: connectionEvidenceText(origin),
    candidates: candidates.map(({ card, edge }, index) => ({
      ref: 'C' + (index + 1), text: connectionEvidenceText(card), ...(edge ? { existingLabel: edge.label, existingType: edge.relationshipType, existingNotes: edge.notes.slice(0, 500) } : {}),
    })),
  };
}

export function applyGumshoeConnections(project, boardId, origin, proposals) {
  const next = structuredClone(project);
  if (!next.cards.some(card => card.id === origin && card.boardId === boardId)) throw new Error('The selected card is no longer on this board.');
  for (const proposal of proposals) {
    const { target, existing, action, label, relationshipType, reason, quote, targetText, originText } = proposal;
    if (!next.cards.some(card => card.id === target && card.boardId === boardId) || target === origin) throw new Error('A proposed target is no longer on this board.');
    if (targetText !== undefined || originText !== undefined) {
      const cards = allCards(next);
      if (connectionEvidenceText(cards.find(card => card.id === origin)) !== originText ||
          connectionEvidenceText(cards.find(card => card.id === target)) !== targetText) {
        throw new Error('Evidence changed. Review the connections again before applying.');
      }
    }
    const edges = next.connections.filter(edge => edge.boardId === boardId && pairs(edge, origin, target));
    if (existing) {
      const edge = edges.find(edge => edge.id === existing.id);
      if (!edge || !editable(edge) || fingerprint(edge) !== fingerprint(existing)) throw new Error('An existing link changed. Re-evaluate it again before applying.');
      if (action === 'remove') next.connections = next.connections.filter(item => item !== edge);
      else {
        edge.label = label;
        edge.relationshipType = relationshipType;
        edge.notes = [edge.notes, 'Gumshoe review: ' + reason + '\n“' + quote + '”'].filter(Boolean).join('\n\n').slice(-2000);
      }
    } else if (!edges.length) {
      next.connections.push(newConnection(boardId, origin, target, { label, relationshipType, certainty: 'unverified', notes: 'Suggested by Gumshoe. ' + reason + '\n“' + quote + '”' }));
    }
  }
  return validateProject(next);
}
