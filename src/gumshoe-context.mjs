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

export function gumshoeContext({ project, boardId, selection, selectedKind }, scope, attachedIds = [], { includePrivate = false, explicitContext = false, includeLinkedSources = true } = {}) {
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
  const textLimit = Math.min(10000, Math.max(64, Math.floor(160000 / Math.max(1, items.length))));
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
      if (!source || (!selected && !explicitlyAttached.has(item.id) && !includePrivate && privateSource)) continue;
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
        eventDate: item.type === 'event' ? item.attributes?.dateStart || '' : undefined, private: item.private, references: details.slice(0, 600) });
      if (explicitlyAttached.has(item.id)) attachments.push([item.id, item.title, text, details, item.attributes?.gumshoeContextUpdatedAt]);
    } else if (explicitContext && (text || item.type === 'event')) {
      sources.push({ title: item.title, text: (text || ('Case timeline record: ' + item.title)).slice(0, 10000),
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
  const included = [...primary, ...sources].slice(0, recordLimit);
  return { sources: included, urls: [...urls], privateContext: items.some(item => item.private) || included.some(source => source.private), ...(explicitContext ? { attachments } : {}) };
}

export function gumshoeRequestLinks(manual, contextUrls) {
  const explicit = manual.trim().split(/\s+/).filter(Boolean).map(publicLink);
  if (explicit.includes(null) || new Set(explicit).size > 5) throw new Error('Enter up to five public HTTP(S) links.');
  const all = [...new Set([...explicit, ...contextUrls])];
  return { urls: all.slice(0, 5), omitted: Math.max(0, all.length - 5) };
}
