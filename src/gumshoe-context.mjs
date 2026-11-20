function publicLink(value) {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.href.length > 3000) return null;
    url.hash = '';
    return url.href;
  } catch {
    return null;
  }
}

export function gumshoeContext({ project, boardId, selection, selectedKind }, scope, attachedIds = []) {
  const placements = project.cards.filter(card => card.boardId === boardId);
  const evidenceIds = scope === 'case' ? project.evidence.map(item => item.id)
    : scope === 'board' ? placements.map(item => item.evidenceId)
    : selectedKind === 'evidence' ? selection
    : ['card', 'board-items'].includes(selectedKind) ? placements.filter(item => selection.includes(item.id)).map(item => item.evidenceId) : [];
  const selected = scope === 'selected';
  const byId = new Map(project.evidence.map(item => [item.id, item]));
  const linked = new Map(project.sources.map(item => [item.id, item]));
  const explicitlyAttached = new Set(attachedIds);
  const items = [...new Set([...attachedIds, ...evidenceIds])].map(id => byId.get(id))
    .filter(item => item && (selected || explicitlyAttached.has(item.id) || !item.private));
  const sources = [];
  const urls = new Set();
  for (const item of items) {
    const text = item.text?.trim();
    if (sources.length < 9 && (text || item.type === 'event')) {
      sources.push({ title: item.title, text: (text || ('Case timeline record: ' + item.title)).slice(0, 10000),
        evidenceId: item.id, private: item.private, eventDate: item.type === 'event' ? item.attributes?.dateStart || '' : undefined });
    }
    for (const id of [item.sourceId, ...item.citations.map(citation => citation.sourceId)]) {
      const source = linked.get(id);
      if (!source || (!selected && !explicitlyAttached.has(item.id) && source.privateNoteId)) continue;
      const url = publicLink(source.url);
      if (url) urls.add(url);
    }
    for (const match of (text || '').matchAll(/https?:\/\/[^\s<>"'|]+/gi)) {
      const url = publicLink(match[0].replace(/[.,;!?]+$/, '').replace(/\)+$/, trailing => {
        const unmatched = (match[0].match(/\)/g) || []).length - (match[0].match(/\(/g) || []).length;
        return trailing.slice(0, Math.max(0, trailing.length - Math.max(0, unmatched)));
      }));
      if (url) urls.add(url);
    }
  }
  return { sources, urls: [...urls], privateContext: items.some(item => item.private) };
}

export function gumshoeRequestLinks(manual, contextUrls) {
  const explicit = manual.trim().split(/\s+/).filter(Boolean).map(publicLink);
  if (explicit.includes(null) || new Set(explicit).size > 5) throw new Error('Enter up to five public HTTP(S) links.');
  const all = [...new Set([...explicit, ...contextUrls])];
  return { urls: all.slice(0, 5), omitted: Math.max(0, all.length - 5) };
}
