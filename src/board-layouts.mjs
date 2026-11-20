import {sideIds} from './branching-connections.mjs';
import {boardSpacing} from './connection-optimizer.mjs';

export const boardLayouts = [
  ['freeform', 'Freeform', 'M2 4h3m8 8h3M4 14h3M11 3h3'],
  ['top-down', 'Top down', 'M9 2v6M3 15V8h12v7M9 8v7'],
  ['left-right', 'Left to right', 'M2 9h6m7-6H8v12h7M8 9h7'],
  ['radial', 'Radial', 'M9 9 3 3m6 6 6-6M9 9l6 6M9 9l-6 6'],
  ['circular', 'Circular', 'M9 2l7 5-3 8H5L2 7Z']
];
const coordinateLimit = 100000;

function ranks(graph, root, radial) {
  const incoming = new Map([...graph.keys()].map(id => [id, new Set()]));
  for (const [id, targets] of graph) for (const target of targets) incoming.get(target).add(id);
  const levels = new Map();
  function visit(seeds, offset) {
    const queue = [];
    let deepest = offset;
    function add(id, level) {
      if (levels.has(id)) return;
      levels.set(id, level);
      queue.push(id);
      deepest = Math.max(deepest, level);
    }
    for (const id of seeds) add(id, offset);
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i], next = levels.get(id) + 1;
      for (const target of graph.get(id)) add(target, next);
      if (radial) for (const source of incoming.get(id)) add(source, next);
    }
    return deepest;
  }
  const connected = [...graph.keys()].filter(id => graph.get(id).size || incoming.get(id).size || id === root);
  let deepest = root ? visit([root], 0) : 0;
  if (!radial) visit(connected.filter(id => !incoming.get(id).size), root ? 1 : 0);
  for (const id of connected) if (!levels.has(id)) deepest = visit([id], radial ? deepest + 1 : 0);
  return levels;
}

function byRank(items) {
  const rows = new Map();
  for (const item of items) {
    if (!rows.has(item.rank)) rows.set(item.rank, []);
    rows.get(item.rank).push(item);
  }
  return [...rows].sort(([a], [b]) => a - b);
}

function grid(items, horizontal, start, gap) {
  const primary = horizontal ? 'width' : 'height';
  const cross = horizontal ? 'height' : 'width';
  let offset = start;
  const positions = [];
  for (const [, row] of byRank(items)) {
    const size = Math.max(...row.map(item => item[primary]));
    let along = -(row.reduce((sum, item) => sum + item[cross] + gap, -gap)) / 2;
    for (const item of row) {
      const axis = offset + (size - item[primary]) / 2;
      positions.push({...item, x: horizontal ? axis : along, y: horizontal ? along : axis});
      along += item[cross] + gap;
    }
    offset += size + gap;
  }
  return positions;
}

function rings(items, gap) {
  let radius = 0, previousSize = 0;
  return byRank(items).flatMap(([rank, ring]) => {
    const size = Math.max(...ring.map(item => Math.hypot(item.width, item.height)));
    if (rank || ring.length > 1) {
      const spacing = ring.length > 1 ? (size + gap) / (2 * Math.sin(Math.PI / ring.length)) : 0;
      radius = Math.max(radius + (previousSize + size) / 2 + gap, spacing);
    }
    previousSize = size;
    return ring.map((item, index) => {
      const angle = 2 * Math.PI * index / ring.length - Math.PI / 2;
      return {...item, x: radius * Math.cos(angle) - item.width / 2, y: radius * Math.sin(angle) - item.height / 2};
    });
  });
}

const collections = ['cards', 'sections', 'junctions'];
const layouts = new Set(boardLayouts.map(([mode]) => mode));

export function validateBoardLayout(board) {
  const layout = board.arrangement;
  if (layout === undefined) return;
  if (!layout || !layouts.has(layout.mode) || !Array.isArray(layout.freeform) || layout.freeform.length > 15000 ||
      new Set(layout.freeform.map(point => point?.id)).size !== layout.freeform.length ||
      layout.freeform.some(point => !point || typeof point.id !== 'string' || point.id.length > 200 ||
        ![point.x, point.y].every(value => Number.isFinite(value) && Math.abs(value) <= coordinateLimit))) {
    throw Error('Invalid board arrangement.');
  }
}

export function planBoardLayout(project, boardId, mode, root) {
  const board = project.boards.find(board => board.id === boardId);
  if (!board || !layouts.has(mode)) throw Error('Invalid board layout.');
  const gap = boardSpacing[board.spacing] ?? boardSpacing.comfortable;
  const items = collections.flatMap(key => (project[key] || []).filter(item => item.boardId === boardId));
  if (mode === 'freeform') {
    const saved = new Map((board.arrangement?.freeform || []).map(point => [point.id, point]));
    return items.filter(item => saved.has(item.id)).map(item => ({item, ...saved.get(item.id)}));
  }

  const collapsed = new Set(project.sections.filter(section => section.boardId === boardId && section.collapsed).map(section => section.id));
  const archived = new Set(project.evidence.filter(evidence => evidence.attributes?.archived).map(evidence => evidence.id));
  const cards = project.cards.filter(card => card.boardId === boardId && !archived.has(card.evidenceId));
  const proxy = new Map(cards.filter(card => collapsed.has(card.sectionId)).map(card => [card.id, card.sectionId]));
  const nodes = [
    ...cards.filter(card => !proxy.has(card.id)),
    ...project.sections.filter(section => collapsed.has(section.id)).map(section => ({...section, width: Math.min(300, section.width), height: 68})),
    ...(project.junctions || []).filter(point => point.boardId === boardId).map(point => ({...point, width: 24, height: 24}))
  ];
  if (!nodes.length) return null;

  const graph = new Map(nodes.map(node => [node.id, new Set()]));
  for (const connection of project.connections) {
    if (connection.boardId !== boardId) continue;
    for (const source of sideIds(connection, 'from')) {
      const from = proxy.get(source) || source;
      if (!graph.has(from)) continue;
      for (const target of sideIds(connection, 'to')) {
        const to = proxy.get(target) || target;
        if (from !== to && graph.has(to)) graph.get(from).add(to);
      }
    }
  }
  root = proxy.get(root) || root;
  if (!graph.has(root)) root = mode === 'radial' ? nodes[0].id : null;
  const levels = ranks(graph, root, mode === 'radial');
  const ranked = nodes.filter(node => levels.has(node.id)).map(node => ({...node, rank: levels.get(node.id)}));
  const loose = nodes.filter(node => !levels.has(node.id));
  const horizontal = mode === 'left-right';
  let positions;
  if (mode === 'circular') positions = rings(nodes.map(node => ({...node, rank: 0})), gap);
  else {
    positions = mode === 'radial' ? rings(ranked, gap) : grid(ranked, horizontal, 0, gap);
    const axis = horizontal ? 'x' : 'y', size = horizontal ? 'width' : 'height';
    const end = positions.length ? Math.max(...positions.map(node => node[axis] + node[size])) + gap * 2 : 0;
    const columns = Math.ceil(Math.sqrt(loose.length));
    positions.push(...grid(loose.map((node, i) => ({...node, rank: Math.floor(i / columns)})), horizontal, end, gap));
  }

  const minX = Math.min(...positions.map(node => node.x)), maxX = Math.max(...positions.map(node => node.x + node.width));
  const minY = Math.min(...positions.map(node => node.y)), maxY = Math.max(...positions.map(node => node.y + node.height));
  if (Math.max(maxX - minX, maxY - minY) > coordinateLimit * 2 - 400) {
    throw Error('This arrangement is too large for the board.');
  }
  const shiftX = Math.min(100 - minX, coordinateLimit - 200 - maxX);
  const shiftY = Math.min(100 - minY, coordinateLimit - 200 - maxY);
  const byId = new Map(positions.map(node => [node.id, {x: node.x + shiftX, y: node.y + shiftY}]));
  const bounded = value => Math.max(-coordinateLimit, Math.min(coordinateLimit, value));
  const bySection = new Map(project.sections.map(section => [section.id, section]));
  for (const card of project.cards) {
    const section = bySection.get(card.sectionId), position = byId.get(section?.id);
    if (position && section.collapsed && card.boardId === boardId) {
      byId.set(card.id, {x: bounded(card.x + position.x - section.x), y: bounded(card.y + position.y - section.y)});
    }
  }
  return items.filter(item => byId.has(item.id)).map(item => ({item, ...byId.get(item.id)}));
}

export function applyBoardLayout(project, board, mode, plan) {
  if (mode === 'freeform') delete board.arrangement;
  else {
    const live = new Set(collections.flatMap(key => (project[key] || [])
      .filter(item => item.boardId === board.id).map(item => item.id)));
    const saved = new Map((board.arrangement?.freeform || [])
      .filter(point => live.has(point.id)).map(point => [point.id, point]));
    for (const {item} of plan) {
      if (!saved.has(item.id)) saved.set(item.id, {id: item.id, x: item.x, y: item.y});
    }
    board.arrangement = {mode, freeform: [...saved.values()]};
  }
  for (const {item, x, y} of plan) Object.assign(item, {x, y});
}
