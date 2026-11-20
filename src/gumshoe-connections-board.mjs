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
  const edges = project.connections.filter(edge => edge.boardId === boardId);
  const selectedEdges = selectedKind === 'connection' && mode === 'existing'
    ? edges.filter(edge => selection.includes(edge.id)) : [];
  const explicit = new Set(['card', 'board-items'].includes(selectedKind) ? selection : selectedEdges.flatMap(edge => [...sideIds(edge, 'from'), ...sideIds(edge, 'to')]));
  const origins = cards.filter(card => explicit.has(card.id));
  const origin = origins[0];
  const candidates = [], seen = new Set();
  let privateExcluded = false;
  for (const from of origins) {
    const attached = edges.filter(edge => sideIds(edge, 'from').includes(from.id) || sideIds(edge, 'to').includes(from.id));
    for (const card of origins.length > 1 ? origins : cards) {
      if (card.evidenceId === from.evidenceId) continue;
      const pair = [from.id, card.id].sort().join(':');
      if (seen.has(pair)) continue;
      const existing = attached.filter(edge => pairs(edge, from.id, card.id));
      if (mode === 'existing' && !existing.length || mode === 'new' && existing.length) continue;
      if (card.private && !includePrivate && !explicit.has(card.id)) { privateExcluded = true; continue; }
      seen.add(pair);
      if (mode === 'new') {
        if (connectionEvidenceText(from) && connectionEvidenceText(card).trim().length >= 8) candidates.push({ origin: from, card });
      } else {
        for (const edge of existing) {
          if (selectedEdges.length && !selectedEdges.includes(edge)) continue;
          if (candidates.some(item => item.edge?.id === edge.id)) continue;
          candidates.push({ origin: from, card, edge, readonly: !editable(edge) });
        }
      }
      if (candidates.length >= 24) return { origin, origins, candidates: candidates.slice(0, 24), privateExcluded };
    }
  }
  return { origin, origins, candidates, privateExcluded };
}

export function connectionModelInput({ origin, candidates }) {
  return {
    origin: connectionEvidenceText(origin) || connectionEvidenceText(candidates[0].origin),
    candidates: candidates.map(({ origin: from, card, edge }, index) => ({
      ref: 'C' + (index + 1), title: card.title, originTitle: (from || origin)?.title, text: connectionEvidenceText(card), origin: connectionEvidenceText(from || origin), ...(edge ? { existingLabel: edge.label, existingType: edge.relationshipType, existingNotes: edge.notes.slice(0, 500) } : {}),
    })),
  };
}

export function applyGumshoeConnections(project, boardId, origin, proposals) {
  const next = structuredClone(project);
  const cards = new Map(allCards(next).filter(card => card.boardId === boardId).map(card => [card.id, card]));
  for (const proposal of proposals) {
    const from = proposal.origin || origin;
    if (!cards.has(from)) throw new Error('A selected card is no longer on this board.');
    const { target, existing, action, label, relationshipType, reason, quote, targetText, originText } = proposal;
    if (!cards.has(target) || target === from) throw new Error('A proposed target is no longer on this board.');
    if (targetText !== undefined || originText !== undefined) {

      if (connectionEvidenceText(cards.get(from)) !== originText ||
          connectionEvidenceText(cards.get(target)) !== targetText) {
        throw new Error('Evidence changed. Review the connections again before applying.');
      }
    }
    const edges = next.connections.filter(edge => edge.boardId === boardId && pairs(edge, from, target));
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
      next.connections.push(newConnection(boardId, from, target, { label, relationshipType, certainty: 'unverified', notes: 'Suggested by Gumshoe. ' + reason + '\n“' + quote + '”' }));
    }
  }
  return validateProject(next);
}
