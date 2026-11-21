import { validPublicURL } from './research-watches.mjs';

export const maxWatsonChats = 40;
export const maxWatsonTurns = 100;
const maxChatBytes = 3_000_000;
const identity = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,200}$/.test(value);
const text = (value, max) => typeof value === 'string' && value.length <= max;
const date = value => text(value, 80) && Number.isFinite(Date.parse(value));
const version = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const url = value => text(value, 4000) && validPublicURL(value);
const exactKeys = (value, allowed) => value && typeof value === 'object' && !Array.isArray(value)
  && Object.keys(value).every(key => allowed.includes(key));
const followups = ['ask', 'timeline'];

function validSource(source) {
  return exactKeys(source, ['id', 'title', 'url', 'evidenceId', 'projectSourceId', 'capturedAt', 'version'])
    && identity(source.id) && text(source.title, 200)
    && (source.url === undefined || url(source.url))
    && (source.evidenceId === undefined || identity(source.evidenceId))
    && (source.projectSourceId === undefined || identity(source.projectSourceId))
    && (source.capturedAt === undefined || date(source.capturedAt))
    && (source.version === undefined || version(source.version));
}

function validCitation(citation) {
  return exactKeys(citation, ['sourceId', 'quote']) && identity(citation.sourceId)
    && text(citation.quote, 600) && citation.quote.trim().length > 0;
}

function validFollowup(item) {
  return exactKeys(item, ['label', 'question', 'action']) && text(item.label, 72) && Boolean(item.label.trim())
    && text(item.question, 300) && Boolean(item.question.trim()) && followups.includes(item.action);
}

function sanitizeTurn(turn) {
  const result = turn?.result;
  if (!text(turn?.question, 6000) || !turn.question.trim() || !text(result?.summary, 5000)) return null;
  const citations = (Array.isArray(result.citations) ? result.citations : []).filter(validCitation).slice(0, 12);
  const citedIds = new Set(citations.map(citation => citation.sourceId));
  const sources = new Map();
  for (const source of Array.isArray(result.sources) ? result.sources : []) {
    if (!citedIds.has(source?.id) || sources.has(source.id) || !text(source.title, 200)) continue;
    const snapshot = { id: source.id, title: source.title };
    if (url(source.url)) {
      const address = new URL(source.url);
      address.hash = '';
      if (url(address.href)) snapshot.url = address.href;
    }
    for (const property of ['evidenceId', 'projectSourceId']) if (identity(source[property])) snapshot[property] = source[property];
    if (date(source.capturedAt)) snapshot.capturedAt = source.capturedAt;
    if (version(source.version)) snapshot.version = source.version;
    sources.set(source.id, snapshot);
  }
  return {
    question: turn.question,
    result: {
      summary: result.summary,
      privateContext: result.privateContext !== false,
      followups: (Array.isArray(result.followups) ? result.followups : []).filter(validFollowup).slice(0, 3)
        .map(({ label, question, action }) => ({ label, question, action })),
      citations: citations.filter(citation => sources.has(citation.sourceId)).map(({ sourceId, quote }) => ({ sourceId, quote })),
      sources: [...sources.values()],
    },
  };
}

export function sanitizeWatsonTurns(history) {
  if (!Array.isArray(history)) return [];
  return history.slice(-maxWatsonTurns).map(sanitizeTurn).filter(Boolean);
}

function chatTitle(title) {
  const value = typeof title === 'string' ? title.trim() : '';
  if (!value || value.length > 120) throw Error('Enter a chat title with 1–120 characters.');
  return value;
}

export function createWatsonChat(history = [], { title, legacy = false } = {}) {
  const turns = sanitizeWatsonTurns(history);
  const timestamp = new Date().toISOString();
  return { id: crypto.randomUUID(), title: chatTitle(title ?? (turns[0]?.question.trim().slice(0, 120) || 'New chat')),
    createdAt: timestamp, updatedAt: timestamp, archived: false, turns, ...(legacy ? { legacy: true } : {}) };
}

const updateTime = chat => new Date(Math.max(Date.now(), Date.parse(chat.updatedAt))).toISOString();

export function appendWatsonTurn(chat, turn) {
  if (chat.turns.length >= maxWatsonTurns) throw Error('This chat has 100 messages. Start a new chat to keep this transcript.');
  const saved = sanitizeTurn(turn);
  if (!saved) throw Error('This reply could not be saved as chat history.');
  const title = !chat.turns.length && chat.title === 'New chat' ? saved.question.trim().slice(0, 120).trimEnd() : chat.title;
  return { ...chat, title, turns: [...chat.turns, saved], updatedAt: updateTime(chat) };
}

export function renameWatsonChat(chat, title) {
  return { ...chat, title: chatTitle(title), updatedAt: updateTime(chat) };
}

export function archiveWatsonChat(chat, archived) {
  if (typeof archived !== 'boolean') throw Error('Choose a valid chat archive state.');
  return { ...chat, archived, updatedAt: updateTime(chat) };
}

export function deleteWatsonChat(chats, id) {
  return chats.filter(chat => chat.id !== id);
}

function validTurn(turn) {
  if (!exactKeys(turn, ['question', 'result']) || !text(turn.question, 6000) || !turn.question.trim()) return false;
  const result = turn.result;
  if (!exactKeys(result, ['summary', 'privateContext', 'followups', 'citations', 'sources']) || !text(result.summary, 5000)
    || typeof result.privateContext !== 'boolean' || !Array.isArray(result.followups) || result.followups.length > 3
    || !result.followups.every(validFollowup) || !Array.isArray(result.citations) || result.citations.length > 12
    || !result.citations.every(validCitation) || !Array.isArray(result.sources) || result.sources.length > 12
    || !result.sources.every(validSource)) return false;
  const sources = new Set(result.sources.map(source => source.id));
  const cited = new Set(result.citations.map(citation => citation.sourceId));
  return sources.size === result.sources.length && sources.size === cited.size && [...cited].every(id => sources.has(id));
}

export function validateWatsonChats(project, identities = new Set()) {
  if (project.watsonChats === undefined) return;
  if (!Array.isArray(project.watsonChats) || project.watsonChats.length > maxWatsonChats) throw Error('A case can have up to 40 Watson chats.');
  let legacyChats = 0;
  for (const chat of project.watsonChats) {
    if (!exactKeys(chat, ['id', 'title', 'createdAt', 'updatedAt', 'archived', 'turns', 'legacy']) || !identity(chat.id)
      || identities.has(chat.id) || !text(chat.title, 120) || !chat.title.trim() || chat.title.trim() !== chat.title
      || !date(chat.createdAt) || !date(chat.updatedAt) || Date.parse(chat.updatedAt) < Date.parse(chat.createdAt)
      || (chat.legacy !== undefined && (chat.legacy !== true || ++legacyChats > 1))
      || typeof chat.archived !== 'boolean' || !Array.isArray(chat.turns) || chat.turns.length > maxWatsonTurns
      || !chat.turns.every(validTurn)) throw Error('Invalid Watson chat history.');
    identities.add(chat.id);
  }
  if (new TextEncoder().encode(JSON.stringify(project.watsonChats)).byteLength > maxChatBytes) {
    throw Error('Watson chat history exceeds 3 MB. Delete old chats to make room.');
  }
}
