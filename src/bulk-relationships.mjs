import {sideIds} from './branching-connections.mjs';
import {effectiveConnection, inheritConnection, overrideConnection} from './connection-settings.mjs';
import {newConnection} from './connectors.mjs';

export const relationshipTypes = [
  {label: 'Employee of', directed: true},
  {label: 'Roomed with', directed: false},
  {label: 'Assigned to room', directed: true}
];

export function selectionSides(project, boardId, kind, ids) {
  if (!['card', 'section', 'board-items'].includes(kind)) return [];
  const selected = new Set(ids);
  return ids.map(id => project.cards.filter(card => card.boardId === boardId &&
    (card.id === id || card.sectionId === id && !selected.has(card.id))).map(card => card.id))
    .filter(side => side.length);
}

export function previewPairs(project, boardId, from, to, {label, directed, within = false}) {
  const key = (a, b) => JSON.stringify(directed || a < b ? [a, b] : [b, a]);
  const cards = new Map(project.cards.filter(card => card.boardId === boardId).map(card => [card.id, card]));
  const pairs = new Map();
  const positions = new Map(from.map((id, index) => [id, index]));
  for (const a of from) for (const b of within ? from : to) {
    if (a === b || !cards.has(a) || !cards.has(b) || cards.get(a).evidenceId === cards.get(b).evidenceId) continue;
    if (within && positions.get(a) >= positions.get(b)) continue;
    const id = key(a, b);
    if (!pairs.has(id)) pairs.set(id, {id, from: a, to: b});
  }
  for (const raw of project.connections) {
    if (raw.boardId !== boardId) continue;
    const edge = effectiveConnection(project, raw);
    if (edge.label.trim().toLowerCase() !== label.trim().toLowerCase() || edge.arrow !== directed) continue;
    for (const a of sideIds(edge, 'from')) for (const b of sideIds(edge, 'to')) {
      const pair = pairs.get(key(a, b));
      if (pair) pair.existing = edge.id;
    }
  }
  return [...pairs.values()];
}

export function saveBulkRelationships(project, boardId, {label, directed, pairs, claim}) {
  const batchId = crypto.randomUUID();
  const created = [];
  const cards = new Map(project.cards.filter(card => card.boardId === boardId).map(card => [card.id, card]));
  const links = [];
  if (project.connections.length + pairs.filter(pair => !pair.existing).length > 5000)
    throw Error('Board project limit of 5,000 connections would be exceeded.');
  for (const pair of pairs) {
    if (!cards.has(pair.from) || !cards.has(pair.to)) throw Error('A previewed card is no longer on this board.');
    if (pair.existing) {
      links.push({id: pair.existing, from: pair.from, to: pair.to});
      continue;
    }
    const startsOnLeft = cards.get(pair.from).x <= cards.get(pair.to).x;
    const edge = inheritConnection(project, newConnection(boardId, pair.from, pair.to, {
      label, bulkBatchId: batchId, fromAnchor: startsOnLeft ? 'right' : 'left', toAnchor: startsOnLeft ? 'left' : 'right'
    }));
    overrideConnection(project, edge, 'arrow', directed);
    created.push(edge);
    links.push({id: edge.id, from: pair.from, to: pair.to});
  }
  project.connections.push(...created);
  if (claim) {
    project.bulkRelationshipClaims ??= [];
    project.bulkRelationshipClaims.push({...claim, id: batchId, boardId, label, directed, links});
  }
  return created;
}

export function validateBulkClaims(project, ids) {
  const validId = id => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,200}$/.test(id);
  if (project.connections.some(edge => edge.bulkBatchId !== undefined && !validId(edge.bulkBatchId)))
    throw Error('Invalid bulk connection batch.');
  if (project.bulkRelationshipClaims === undefined) return;
  const claims = project.bulkRelationshipClaims;
  const boardIds = new Set(project.boards.map(board => board.id));
  const text = (value, max) => typeof value === 'string' && value.length <= max;
  if (!Array.isArray(claims) || claims.length > 5000) throw Error('Invalid bulk relationship claims.');
  for (const claim of claims) {
    if (!claim || !validId(claim.id) || ids.has(claim.id) || !boardIds.has(claim.boardId) ||
        !text(claim.label, 100) || !claim.label.trim() || typeof claim.directed !== 'boolean' ||
        !text(claim.statement, 20000) || !claim.statement.trim() ||
        !text(claim.period, 200) || !['unverified', 'confirmed', 'disputed'].includes(claim.certainty) ||
        !Array.isArray(claim.subjects) || !claim.subjects.length || claim.subjects.length > 5000 ||
        !claim.subjects.every(title => text(title, 200)) ||
        !Array.isArray(claim.links) || claim.links.length > 5000 ||
        !claim.links.every(link => link && validId(link.id) && validId(link.from) && validId(link.to) && link.from !== link.to) ||
        claim.sourceId !== '' && !project.sources.some(source => source.id === claim.sourceId) ||
        !text(claim.locator, 2000)) throw Error('Invalid bulk relationship claim.');
    ids.add(claim.id);
  }
}

export function claimLinkMatches(project, claim, link, edge) {
  if (!edge || edge.id !== link.id || edge.boardId !== claim.boardId) return false;
  const meaning = effectiveConnection(project, edge);
  const connects = (from, to) => sideIds(edge, 'from').includes(from) && sideIds(edge, 'to').includes(to);
  return meaning.arrow === claim.directed && meaning.label.trim().toLowerCase() === claim.label.toLowerCase() &&
    (connects(link.from, link.to) || !claim.directed && connects(link.to, link.from));
}

export function bundledConnections(project, connections, geometry) {
  const groups = new Map();
  for (const edge of connections) {
    if (!edge.bulkBatchId || !edge.arrow || edge.branches || edge.claimId || edge.bends?.length ||
        edge.bend || edge.fromDetail || edge.toDetail || edge.routing === 'manual') continue;
    const from = geometry(edge.from), to = geometry(edge.to);
    if (!from || !to || from.id !== edge.from || to.id !== edge.to) continue;
    const leftToRight = edge.fromAnchor === 'right' && edge.toAnchor === 'left' && from.x + from.width + 40 <= to.x;
    const rightToLeft = edge.fromAnchor === 'left' && edge.toAnchor === 'right' && to.x + to.width + 40 <= from.x;
    if (!leftToRight && !rightToLeft) continue;
    const key = JSON.stringify([edge.bulkBatchId, edge.to, edge.label, edge.color, edge.width, edge.style,
      edge.fromAnchor, edge.toAnchor, edge.certainty, edge.showLabel, edge.showStatus, edge.labelMode,
      edge.fromLabel, edge.toLabel, edge.labelColor, edge.labelBackground, edge.labelSize, edge.labelWeight, edge.labelItalic]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(edge);
  }
  return [...groups.values()].filter(group => group.length > 1);
}
