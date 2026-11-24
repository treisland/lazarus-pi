const idPattern = /^[a-zA-Z0-9_-]{1,200}$/;
const validId = value => typeof value === 'string' && idPattern.test(value) && !Object.hasOwn(Object.prototype, value);
const record = value => value && typeof value === 'object' && !Array.isArray(value);

export function validateRankedNavigation(config) {
 if (config === undefined) return;
 const validTiers = tiers => Array.isArray(tiers) && tiers.length <= 100 &&
  tiers.every(tier => record(tier) && validId(tier.id) && typeof tier.title === 'string' &&
   tier.title.trim() && tier.title.length <= 100) && new Set(tiers.map(tier => tier.id)).size === tiers.length;
 if (!record(config) || !validTiers(config.tiers) || !record(config.groups) || !record(config.ranks) ||
  !Object.entries(config.groups).every(([id, group]) => validId(id) && record(group) &&
   (group.parent === null || validId(group.parent)) && validTiers(group.tiers)) ||
  !Object.entries(config.ranks).every(([id, rank]) => validId(id) && validId(rank))) {
  throw Error('Invalid ranked board navigation.');
 }
}

export const newRankedNavigation = () => ({tiers: [], groups: {}, ranks: {}});
export const boardOrder = (a, b) => a.x - b.x || a.y - b.y || a.id.localeCompare(b.id);

export function rankedBoard(project, boardId, visibleCards) {
 const board = project.boards.find(item => item.id === boardId);
 const config = board?.rankedNavigation || newRankedNavigation();
 const sections = project.sections.filter(section => section.boardId === boardId);
 const groups = new Map(sections.map(section => [section.id, section]));
 const cards = new Map(visibleCards.map(card => [card.id, card]));
 const rawParent = id => {
  const parent = Object.hasOwn(config.groups, id) && config.groups[id].parent;
  return groups.has(parent) ? parent : null;
 };
 function parentOf(id) {
  const seen = new Set([id]);
  for (let parent = rawParent(id); parent; parent = rawParent(parent)) {
   if (seen.has(parent)) return null;
   seen.add(parent);
  }
  return rawParent(id);
 }
 const groupOf = card => groups.has(card.sectionId) ? card.sectionId : null;
 const tiersOf = group => group === null ? config.tiers : config.groups[group]?.tiers || [];
 function scope(group) {
  const tiers = tiersOf(group).map(tier => ({...tier, cards: []}));
  const rankById = new Map(tiers.map(tier => [tier.id, tier]));
  const unranked = [];
  for (const card of [...cards.values()].sort(boardOrder)) {
   if (groupOf(card) !== group) continue;
   const rank = rankById.get(config.ranks[card.id]);
   (rank?.cards || unranked).push(card);
  }
  return {tiers, unranked, children: sections.filter(section => parentOf(section.id) === group).sort(boardOrder)};
 }
 return {board, config, groups, cards, parentOf, groupOf, tiersOf, scope};
}

export function verticalDestination(tiers, current, direction, reports, reverse) {
 const index = tiers.findIndex(tier => tier.cards.some(card => card.id === current?.id));
 if (reverse && tiers.some(tier => tier.cards.some(card => card.id === reverse))) return reverse;
 const candidates = direction > 0 ? tiers.slice(index + 1) : tiers.slice(0, index < 0 ? tiers.length : index).reverse();
 const next = candidates.find(tier => tier.cards.length);
 if (!next) return null;
 const x = card => card.x + card.width / 2;
 return [...next.cards].sort((a, b) => Number(reports.has(b.id)) - Number(reports.has(a.id)) ||
  (current ? Math.abs(x(a) - x(current)) - Math.abs(x(b) - x(current)) : 0) || boardOrder(a, b))[0].id;
}

export function removeRankedGroup(config, id) {
 if (!config) return;
 const removed = Object.hasOwn(config.groups, id) ? config.groups[id] : undefined;
 const removedTiers = new Set(removed?.tiers.map(tier => tier.id));
 for (const group of Object.values(config.groups)) {
  if (group.parent === id) group.parent = removed?.parent ?? null;
 }
 for (const [cardId, rankId] of Object.entries(config.ranks)) {
  if (removedTiers.has(rankId)) delete config.ranks[cardId];
 }
 delete config.groups[id];
}

export function remapRankedNavigation(config, ids) {
 if (!config) return;
 config.groups = Object.fromEntries(Object.entries(config.groups).filter(([id]) => ids.has(id))
  .map(([id, group]) => [ids.get(id), {...group, parent: ids.get(group.parent) ?? null}]));
 config.ranks = Object.fromEntries(Object.entries(config.ranks).filter(([id]) => ids.has(id))
  .map(([id, rank]) => [ids.get(id), rank]));
}
