import {entityKind} from './people.mjs';

export const BOARD_CARD_THEMES = {original: 'Original', 'index-tabs': 'Index Tabs'};
export const CARD_TYPE_COLORS = {
 person: ['Person', '#2866a8', '#82b9ff'],
 organization: ['Organization', '#6843a8', '#c0a6fa'],
 location: ['Place', '#00796e', '#56cdbb'],
 event: ['Event', '#995700', '#ffc26a'],
 source: ['Source', '#4b6479', '#a0b9d2'],
 quote: ['Quote', '#833c78', '#e3a8d4'],
 question: ['Question', '#ae3b5c', '#ff9bb2'],
 note: ['Note', '#756857', '#cbb9a5'],
};

const hex = /^#[0-9a-f]{6}$/i;

export function boardCardAccent(theme, card) {
 const override = card.boardColorAccent;
 if (hex.test(override)) return [override, override];
 if (override === 'original' || theme !== 'index-tabs') return null;
 if (override !== 'theme' && card.color.toLowerCase() !== '#ffffff') return null;
 const type = card.type === 'person' ? entityKind(card) : card.type === 'statement' ? 'quote'
  : ['image', 'audio'].includes(card.type) ? 'source' : card.type;
 return (CARD_TYPE_COLORS[type] || CARD_TYPE_COLORS.note).slice(1);
}

export function validateBoardCardColors(project) {
 for (const board of project.boards) {
  if (board.cardColorTheme !== undefined && (typeof board.cardColorTheme !== 'string' || !Object.hasOwn(BOARD_CARD_THEMES, board.cardColorTheme)))
   throw Error('Invalid board card color theme.');
 }
 for (const card of project.cards) {
  const accent = card.boardColorAccent;
  if (accent !== undefined && !['original', 'theme'].includes(accent) && (typeof accent !== 'string' || !hex.test(accent)))
   throw Error('Invalid board card accent.');
 }
}
