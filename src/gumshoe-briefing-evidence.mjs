import { canonicalURL } from './research-watches.mjs';

const normalize = text => text.normalize('NFKC').replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
  .replace(/\s+/g, ' ').trim().toLowerCase();
const codeFile = /\.(?:[cm]?[jt]sx?|py|rs|go|java|kt|cs|swift|rb|php|sh|ps1|sql|css|html|[ch](?:pp|xx)?|json|ya?ml|toml)$/i;

function identity(source) {
  if (source.image) return source.image.key;
  if (source.projectSourceId) return source.projectSourceId + ':' + (source.version || source.capturedAt || '');
  if (source.evidenceId) return source.evidenceId;
  try { if (source.url) return canonicalURL(source.url); } catch {}
  return source.id;
}

function matchesPassage(text, passage) {
  if (passage.length >= 12 && text.includes(passage)) return true;
  return [...text.matchAll(/"([^"]{8,})"/g)].some(([, phrase]) => passage.includes(phrase));
}

export function planBriefingEvidence(cards, citations, sources, citationIndexes = []) {
  const byId = new Map(sources.map(source => [source.id, source]));
  const exhibits = new Map();
  const passages = [];
  for (const [citationIndex, citation] of citations.entries()) {
    const source = byId.get(citation.sourceId);
    const quote = citation.quote?.trim();
    if (!source || !quote) continue;
    const passage = normalize(quote);
    const kind = source.image ? 'image' : codeFile.test(source.fileName || '') ? 'code' : 'quote';
    const key = kind === 'image' ? identity(source) : kind + ':' + identity(source) + ':' + passage;
    if (!exhibits.has(key)) exhibits.set(key, { key, kind, source, quote, moments: [] });
    passages.push({ exhibit: exhibits.get(key), source, quote, passage, citationIndex });
  }

  const shown = new Set();
  const references = [];
  let previous;
  const assignments = cards.map((card, index) => {
    const text = normalize(card);
    const refs = new Set([...text.matchAll(/\[(s\d+(?:\s*,\s*s\d+)*)\]/g)]
      .flatMap(([, group]) => group.split(/\s*,\s*/)));
    const exact = passages.filter(item => matchesPassage(text, item.passage));
    const referenced = passages.filter(item => refs.has(item.source.id.toLowerCase()));
    // A source marker alone can justify showing its image or a single cited passage.
    const chosen = citationIndexes[index];
    const candidates = chosen !== undefined ? passages.filter(item => item.citationIndex === chosen)
      : exact.length ? exact : referenced.filter(item => {
      const sameSource = referenced.filter(other => other.source.id === item.source.id);
      return sameSource.length === 1 || (item.exhibit.kind === 'image' && sameSource[0] === item);
    });
    const match = candidates.find(item => !shown.has(item.exhibit.key)
      || (exact.includes(item) && previous?.exhibit === item.exhibit
        && item.exhibit.kind === 'image' && previous.passage !== item.passage));
    previous = match;
    if (!match) {
      references[index] = candidates[0];
      return;
    }
    shown.add(match.exhibit.key);
    match.exhibit.moments.push(index);
    return match;
  });
  return { assignments, references, exhibits: [...exhibits.values()] };
}
