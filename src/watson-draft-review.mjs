import { publicLink } from './gumshoe-context.mjs';
import { savedJobCaptureText } from './research-capture-text.mjs';
import { sourceDateMatch } from './watson-source-dates.mjs';

const sentence = new Intl.Segmenter(undefined, { granularity: 'sentence' });
const maxPassage = 600;
const maxChoices = 100;
const precisionValues = ['unknown', 'approximate', 'exact'];
const normal = value => value.trim().replace(/\s+/gu, ' ');
const sameTime = (first, second) => Date.parse(first) === Date.parse(second);
const snapshotKey = (sourceId, version, at, length) => JSON.stringify([sourceId, version, Date.parse(at), length]);
const passageId = (source, start, quote) => JSON.stringify([source.id, source.version ?? null, source.capturedAt ?? null, start, quote]);

export function verifiedWatsonCitation(project, source, quote) {
  if (typeof source?.text !== 'string' || typeof quote !== 'string' ||
    !quote.trim() || quote.length > maxPassage || !source.text.includes(quote)) return null;
  if (source.projectSourceId) {
    const record = project.sources.find(item => item.id === source.projectSourceId);
    if (!record) return null;
    const isPrivate = Boolean(source.private || record.privateNoteId || record.gumshoeJobPrivate);
    const capture = record.webCaptures?.find(item => item.version === source.version &&
      sameTime(item.capturedAt, source.capturedAt) && item.text.includes(quote));
    if (capture) return { private: isPrivate, record, capture };
    const capturedAt = record.gumshoeCaptureAt || /^Captured ([^\n]+)\n\n/.exec(record.description || '')?.[1];
    if (record.gumshoeVersion && record.gumshoeVersion === source.version &&
      sameTime(capturedAt, source.capturedAt) && savedJobCaptureText(record).includes(quote)) {
      return { private: isPrivate, record };
    }
    return null;
  }
  if (source.evidenceId) {
    const record = project.evidence.find(item => item.id === source.evidenceId);
    if (!record || !record.text?.includes(quote) || record.attributes?.archived) return null;
    return { private: Boolean(source.private || record.private), record };
  }
  return { private: Boolean(source.private || !publicLink(source.url)) };
}

function exactQuote(text, quoted) {
  if (typeof text !== 'string' || typeof quoted !== 'string' || !quoted.trim()) return null;
  const direct = text.indexOf(quoted);
  if (direct >= 0) return { start: direct, quote: quoted };
  let compact = '';
  const positions = [];
  for (const token of text.matchAll(/\S+/gu)) {
    if (compact) {
      compact += ' ';
      positions.push(token.index - 1);
    }
    compact += token[0];
    for (let offset = 0; offset < token[0].length; offset++) positions.push(token.index + offset);
  }
  const search = normal(quoted);
  const start = compact.indexOf(search);
  if (start < 0) return null;
  return { start: positions[start], quote: text.slice(positions[start], positions[start + search.length - 1] + 1) };
}

function availableSources(project, run) {
  const sources = [...(run.sources || [])];
  const existing = new Set(sources.map(source => snapshotKey(source.projectSourceId, source.version, source.capturedAt, source.text?.length)));
  for (const record of project.sources) {
    const web = record.webCaptures?.at(-1);
    const jobText = record.gumshoeVersion && savedJobCaptureText(record);
    const text = web?.text || jobText;
    if (!text) continue;
    const version = web?.version || record.gumshoeVersion;
    const capturedAt = web?.capturedAt || record.gumshoeCaptureAt ||
      /^Captured ([^\n]+)\n\n/.exec(record.description || '')?.[1];
    if (!version || !capturedAt || existing.has(snapshotKey(record.id, version, capturedAt, text.length))) continue;
    sources.push({ id: 'saved:' + record.id, projectSourceId: record.id, version, capturedAt, text,
      title: web?.title || record.title, url: publicLink(web?.url || record.url) || undefined,
      private: Boolean(record.privateNoteId || record.gumshoeJobPrivate) });
    if (sources.length >= (run.sources || []).length + maxChoices) break;
  }
  return sources;
}

export function watsonDraftPassages(project, run, index, query = '') {
  const draft = run.drafts?.[index];
  if (!draft) return [];
  const sources = availableSources(project, run);
  const byId = new Map(sources.map(source => [source.id, source]));
  const choices = new Map();
  const search = normal(query.slice(0, maxPassage)).toLowerCase();
  function add(source, excerpt) {
    if (choices.size >= maxChoices || !excerpt || !verifiedWatsonCitation(project, source, excerpt.quote)) return;
    const id = passageId(source, excerpt.start, excerpt.quote);
    if (choices.has(id)) return;
    choices.set(id, { id, sourceId: source.id, title: source.title, quote: excerpt.quote, source });
  }
  for (const citation of draft.citations || []) {
    const source = byId.get(citation.sourceId);
    if (!search || normal(citation.quote).toLowerCase().includes(search)) add(source, exactQuote(source?.text, citation.quote));
  }
  for (const source of sources) {
    if (typeof source.text !== 'string' || choices.size >= maxChoices) continue;
    if (search) {
      if (!normal(source.text).toLowerCase().includes(search)) continue;
      if (search.length >= 8) add(source, exactQuote(source.text, query.trim()));
    }
    let excerpts = 0;
    for (const part of sentence.segment(source.text)) {
      if (search && !normal(part.segment).toLowerCase().includes(search)) continue;
      const quote = part.segment.trim().slice(0, maxPassage).trimEnd();
      if (quote.length < 8 || search && !normal(quote).toLowerCase().includes(search)) continue;
      add(source, { start: part.index + part.segment.indexOf(quote), quote });
      if (++excerpts === 4 || choices.size >= maxChoices) break;
    }
  }
  return [...choices.values()];
}

function readPassage(project, run, id) {
  if (typeof id !== 'string' || id.length > 5000) return null;
  let key;
  try { key = JSON.parse(id); }
  catch { return null; }
  if (!Array.isArray(key) || key.length !== 5) return null;
  const [sourceId, version, capturedAt, start, quote] = key;
  if (!Number.isInteger(start) || start < 0 || typeof quote !== 'string' || !quote.trim() || quote.length > maxPassage) return null;
  const source = availableSources(project, run).find(item => item.id === sourceId && (item.version ?? null) === version &&
    (item.capturedAt ?? null) === capturedAt);
  if (source?.text?.slice(start, start + quote.length) !== quote || !verifiedWatsonCitation(project, source, quote)) return null;
  return { source, sourceId, quote };
}

export function resolveWatsonDraft(project, run, index, decision) {
  const prior = run.drafts?.[index];
  if (!prior || !['confirm', 'question'].includes(decision?.action)) throw Error('Choose an available review decision.');
  const question = decision.action === 'question';
  const title = decision.title?.trim();
  const text = decision.text?.trim();
  if (!title || title.length > 200 || !text || text.length > 20000) throw Error('Enter a title and review text within the record limits.');
  const passage = decision.passageId && readPassage(project, run, decision.passageId);
  const provenance = passage && verifiedWatsonCitation(project, passage.source, passage.quote);
  if ((!question || decision.passageId) && !provenance) throw Error('Choose a current, exact source passage before continuing.');
  const citations = passage ? [{ sourceId: passage.sourceId, quote: passage.quote }] : [];
  const kind = question ? 'evidence' : prior.kind;
  const target = !question && decision.targetId ? project.evidence.find(item => item.id === decision.targetId) : null;
  const date = !question && kind === 'event' && decision.date ? decision.date : null;
  const parsedDate = date && sourceDateMatch(passage.quote, date);
  const precision = date ? decision.datePrecision || (parsedDate?.approximate ? 'approximate' : 'unknown') : 'unknown';
  if (date && (!parsedDate || date === provenance?.record?.date)) throw Error('Choose a complete date written in the selected passage, or leave it unknown.');
  if (!precisionValues.includes(precision) || parsedDate?.approximate && precision === 'exact') {
    throw Error('Choose a date certainty supported by the selected passage.');
  }
  if (!question && decision.targetId &&
    (kind !== 'event' || target?.type !== 'event' || target.attributes?.archived || !date ||
      passage.source.evidenceId === target.id || !target.private && (run.privateContext || provenance.private))) {
    throw Error('Choose an available event and an independent supporting passage. Private material cannot update a public event.');
  }
  const previousDate = target?.attributes?.dateStart || '';
  if (target && prior.targetEvidenceId === target.id && (prior.previousDate || '') !== previousDate) {
    throw Error('The timeline event changed. Review its current date before applying.');
  }
  const sources = passage && !run.sources?.some(source => source.id === passage.sourceId)
    ? [...(run.sources || []), passage.source] : run.sources || [];
  return {
    sources,
    draft: {
      ...prior, kind, title, text, date, datePrecision: precision, citations, supported: true,
      cardType: question ? 'question' : kind === 'event' ? 'event' : prior.cardType,
      personDraft: question ? false : prior.personDraft,
      targetEvidenceId: target?.id, previousDate: target ? previousDate : undefined,
      targetSourceId: null, personEvidenceId: undefined, personChoice: !question && prior.personDraft ? 'new' : undefined,
      humanReview: question ? 'open-question' : 'confirmed',
      reason: question ? 'Saved as an open question.' : 'Confirmed during human review.',
    },
  };
}
