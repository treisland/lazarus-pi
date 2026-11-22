import {savedWebContext} from './gumshoe-context.mjs';

export function webWatsonContext(project, selection, {sourcePassage = '', passageSourceId = ''} = {}) {
  if (!selection) return [];
  const records = [];
  for (const id of new Set(selection.evidenceIds)) {
    const item = project.evidence.find(evidence => evidence.id === id);
    if (!item) continue;
    const sourceIds = new Set([item.sourceId, ...item.citations.map(citation => citation.sourceId)]);
    const restrictedSource = project.sources.some(source => sourceIds.has(source.id) && (source.gumshoeJobPrivate || source.privateNoteId));
    records.push({id: 'evidence:' + id, title: item.title, text: item.text,
      private: Boolean(item.private || restrictedSource)});
  }
  for (const id of new Set(selection.sourceIds)) {
    const source = project.sources.find(source => source.id === id);
    if (!source) continue;
    const capture = savedWebContext(source);
    const passage = passageSourceId === id && sourcePassage.trim();
    const transcript = source.audioResearch?.transcript?.text || source.youtubeTranscript?.text;
    records.push({id: 'source:' + id, title: source.title,
      text: passage || capture?.text || transcript || source.description,
      private: Boolean(source.privateNoteId || source.gumshoeJobPrivate || transcript && !capture)});
  }
  for (const note of selection.records || []) {
    if (note?.id) records.push({id: 'note:' + note.id, title: note.title, text: note.text, private: true});
  }
  return records.filter(record => record.title?.trim() && typeof record.text === 'string' && record.text.trim());
}
