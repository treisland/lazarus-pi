import { savedJobCaptureText } from './research-capture-text.mjs';

export function publicLink(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.href.length > 3000) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

export function savedWebContext(source, isPrivate = false) {
  const current = publicLink(source?.url);
  const capture = current && source?.webCaptures?.findLast(item => !item.requestedUrl || current === item.requestedUrl);
  if (capture) return {title:capture.title,text:capture.text,projectSourceId:source.id,capturedAt:capture.capturedAt,
    ...(/^[a-f0-9]{64}$/.test(capture.version) ? { version: capture.version } : {}),
    references:('Captured '+capture.capturedAt+' from '+capture.url).slice(0,600),
    private:Boolean(isPrivate || source.gumshoeJobPrivate || source.privateNoteId)};
}

export function gumshoeContext({ project, boardId, selection, selectedKind }, scope, attachedIds = [], { includePrivate = false, explicitContext = false, includeLinkedSources = true, protectRestricted = false, deferLimit = false } = {}) {
  const placements = project.cards.filter(card => card.boardId === boardId);
  const evidenceIds = scope === 'case' ? [...project.evidence].reverse().map(item => item.id)
    : scope === 'board' ? [...placements].reverse().map(item => item.evidenceId)
    : explicitContext && attachedIds.length ? []
    : selectedKind === 'evidence' ? selection
    : ['card', 'board-items'].includes(selectedKind) ? placements.filter(item => selection.includes(item.id)).map(item => item.evidenceId) : [];
  const selected = scope === 'selected';
  const byId = new Map(project.evidence.map(item => [item.id, item]));
  const linked = new Map(project.sources.map(item => [item.id, item]));
  const explicitlyAttached = new Set(attachedIds);
  const recent = [...new Set(evidenceIds)].sort((left, right) => (byId.get(right)?.attributes?.gumshoeContextUpdatedAt || '').localeCompare(byId.get(left)?.attributes?.gumshoeContextUpdatedAt || ''));
  const items = [...new Set([...attachedIds, ...recent])].map(id => byId.get(id))
    .filter(item => item && (selected || explicitlyAttached.has(item.id) || includePrivate || !item.private));
  const sources = [], primary = [], attachments = [];
  const recordLimit = explicitContext && scope === 'case' ? Math.max(9, items.length + 9) : 9;
  const sizedItems = deferLimit ? Math.min(items.length, 50) : items.length;
  const textLimit = Math.min(10000, Math.max(64, Math.floor(160000 / Math.max(1, sizedItems))));
  const urls = new Set();
  const snapshots = new Set();
  for (const item of items) {
    const text = item.text?.trim();
    if (!explicitContext && sources.length < 9 && (text || item.type === 'event')) {
      sources.push({ title: item.title, text: (text || ('Case timeline record: ' + item.title)).slice(0, 10000),
        evidenceId: item.id, private: item.private, eventDate: item.type === 'event' ? item.attributes?.dateStart || '' : undefined });
    }
    const named = explicitContext && (selected || scope === 'case' || explicitlyAttached.has(item.id));
    const references = [];
    const saved = [];
    for (const { sourceId: id, locator } of includeLinkedSources ? [{ sourceId: item.sourceId }, ...item.citations] : []) {
      const source = linked.get(id);
      const privateSource = Boolean(source?.privateNoteId || source?.gumshoeJobPrivate);
      if (!source || (privateSource && (protectRestricted || (!selected && !explicitlyAttached.has(item.id) && !includePrivate)))) continue;
      if (source.gumshoeVersion && !snapshots.has(source.id)) {
        const text = savedJobCaptureText(source);
        const capturedAt = source.gumshoeCaptureAt || /^Captured ([^\n]+)\n\n/.exec(source.description || '')?.[1];
        if (text) {
          snapshots.add(source.id);
          const references = { excerpt: 'Search excerpt · Article text unavailable', headline: 'Headline only · Article text unavailable' }[source.gumshoeCaptureKind];
          saved.push({ title: source.title, text: text.slice(0, 10000), projectSourceId: source.id, capturedAt,
            ...(/^[a-f0-9]{64}$/.test(source.gumshoeVersion) ? { version: source.gumshoeVersion } : {}),
            ...(references ? { references } : {}), private: Boolean(item.private || privateSource) });
        }
      }
      const capture = savedWebContext(source, item.private);
      if (capture && !snapshots.has(source.id)) {
        snapshots.add(source.id);
        saved.push(capture);
      }
      const url = publicLink(source.url);
      if (url && !snapshots.has(source.id)) urls.add(url);
      if (named) references.push([source.title, url, locator].filter(Boolean).join(' · '));
    }
    if (named) {
      const details = [...new Set(references)].filter(Boolean).join('\n');
      primary.push({ title: item.title, text: (text || (item.type === 'event' ? 'Case timeline record: ' : 'Board evidence: ') + item.title).slice(0, textLimit), evidenceId: item.id,
        ...(deferLimit && text?.length > textLimit ? { excerpted: true } : {}),
        eventDate: item.type === 'event' ? item.attributes?.dateStart || '' : undefined, private: item.private, references: details.slice(0, 600) });
      if (explicitlyAttached.has(item.id)) attachments.push([item.id, item.title, text, details, item.attributes?.gumshoeContextUpdatedAt]);
    } else if (explicitContext && (text || item.type === 'event')) {
      sources.push({ title: item.title, text: (text || ('Case timeline record: ' + item.title)).slice(0, 10000),
        ...(deferLimit && text?.length > 10000 ? { excerpted: true } : {}),
        evidenceId: item.id, private: item.private, eventDate: item.type === 'event' ? item.attributes?.dateStart || '' : undefined });
    }
    sources.push(...saved.reverse());
    if (!includeLinkedSources) continue;
    for (const match of (text || '').matchAll(/https?:\/\/[^\s<>"'|]+/gi)) {
      const url = publicLink(match[0].replace(/[.,;!?]+$/, '').replace(/\)+$/, trailing => {
        const unmatched = (match[0].match(/\)/g) || []).length - (match[0].match(/\(/g) || []).length;
        return trailing.slice(0, Math.max(0, trailing.length - Math.max(0, unmatched)));
      }));
      if (url) urls.add(url);

    }
  }
  const candidates = [...primary, ...sources];
  const included = deferLimit ? candidates : candidates.slice(0, recordLimit);
  return { sources: included, urls: [...urls], privateContext: items.some(item => item.private) || included.some(source => source.private), ...(explicitContext ? { attachments } : {}) };
}

export function watsonSourceContext(source) {
  if (!source || source.privateNoteId || source.gumshoeJobPrivate) return null;
  const capture = savedWebContext(source);
  if (capture) return { record: capture };
  const url = publicLink(source.url);
  if (url && source.kind === 'url') return { url };
  const description = source.description?.trim();
  const title = (source.title || source.fileName || 'Untitled source').slice(0, 200);
  return { record: {
    title, projectSourceId: source.id,
    text: (description || [title, source.fileName, source.author, source.date].filter(Boolean).join(' · ')).slice(0, 10000),
    references: 'Source metadata only',
  } };
}

export function watsonContext(live, scope, { evidenceIds = [], sourceIds = [], records = [], includePrivate = false, includeLinkedSources = true } = {}) {
  const { project, boardId } = live;
  const evidenceScope = ['case', 'evidence'].includes(scope) ? 'case' : scope === 'board' ? 'board' : 'selected';
  const boardIds = new Set(project.cards.filter(card => card.boardId === boardId).map(card => card.evidenceId));
  const evidenceInScope = item => evidenceScope === 'case' || (evidenceScope === 'board' && boardIds.has(item.id));
  const attachedEvidence = new Set(evidenceIds);
  const evidenceContext = gumshoeContext({ ...live, selection: [] }, evidenceScope, evidenceIds,
    { includePrivate, explicitContext: true, includeLinkedSources, protectRestricted: true, deferLimit: true });
  const urls = new Set();
  const attached = [], wider = [];
  let excludedPrivate = includePrivate ? 0 : project.evidence.filter(item =>
    item.private && evidenceInScope(item) && !attachedEvidence.has(item.id)).length;
  const explicitSources = new Set(sourceIds);
  const sourceContextIds = new Set();
  for (const source of project.sources) {
    const explicit = explicitSources.has(source.id);
    if (!explicit && !['sources', 'case'].includes(scope)) continue;
    const context = watsonSourceContext(source);
    if (!context) { excludedPrivate++; continue; }
    if (context.url) urls.add(context.url);
    if (context.record) {
      sourceContextIds.add(source.id);
      (explicit ? attached : wider).push(context.record);
    }
  }
  const explicitNotes = new Set(records.map(record => record.draftId).filter(Boolean));
  if (['notebook', 'case'].includes(scope)) {
    for (const note of project.notes || []) {
      if (note.archived || !note.text.trim() || explicitNotes.has(note.id)) continue;
      if (!includePrivate) { excludedPrivate++; continue; }
      wider.push({ title: note.title.slice(0, 200), text: note.text, private: true, references: 'Notebook' });
    }
  }
  const evidenceSources = evidenceContext.sources.filter(source => !sourceContextIds.has(source.projectSourceId));
  const explicit = evidenceSources.filter(source => attachedEvidence.has(source.evidenceId));
  const candidates = [...records, ...attached, ...explicit, ...evidenceSources.filter(source => !attachedEvidence.has(source.evidenceId)), ...wider];
  const sources = [];
  let remaining = 160000, excerptedRecords = 0;
  for (const { draftId, excerpted, ...source } of candidates) {
    if (sources.length >= 50 || remaining <= 0) break;
    const text = source.text.slice(0, Math.min(10000, remaining));
    if (excerpted || text.length < source.text.length) excerptedRecords++;
    sources.push({ ...source, text });
    remaining -= text.length;
  }
  const cachedUrls = new Set(project.sources.filter(source => sourceContextIds.has(source.id) && savedWebContext(source)).map(source => publicLink(source.url)));
  for (const url of evidenceContext.urls) if (!cachedUrls.has(url)) urls.add(url);
  return {
    sources, urls: [...urls], attachments: evidenceContext.attachments,
    privateContext: sources.some(source => source.private), omittedRecords: candidates.length - sources.length,
    excludedPrivate, excerptedRecords,
  };
}

export function gumshoeRequestLinks(manual, contextUrls) {
  const explicit = manual.trim().split(/\s+/).filter(Boolean).map(publicLink);
  if (explicit.includes(null) || new Set(explicit).size > 5) throw new Error('Enter up to five public HTTP(S) links.');
  const all = [...new Set([...explicit, ...contextUrls])];
  return { urls: all.slice(0, 5), omitted: Math.max(0, all.length - 5) };
}
