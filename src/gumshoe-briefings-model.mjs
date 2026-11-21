const text = (value, max) => typeof value === 'string' && value.length <= max;
const optional = (value, max) => value === undefined || text(value, max);
const date = value => text(value, 40) && Number.isFinite(Date.parse(value));
const validId = value => text(value, 200) && /^[\w-]+$/.test(value);
const labels = new Set(['Case briefing', 'Watson findings', 'Next question', 'End of briefing']);
export const maxBriefings = 100;

export function validateBriefings(project, identities) {
  if (project.briefings === undefined) return;
  if (!Array.isArray(project.briefings) || project.briefings.length > maxBriefings) throw Error('Invalid briefing library.');
  for (const briefing of project.briefings) {
    const valid = briefing?.version === 1 && validId(briefing.id) && !identities.has(briefing.id)
      && text(briefing.title, 200) && briefing.title.trim() && date(briefing.createdAt) && date(briefing.updatedAt)
      && optional(briefing.subtitle, 300)
      && text(briefing.question, 6000) && text(briefing.summary, 5000) && typeof briefing.privateContext === 'boolean'
      && Array.isArray(briefing.cards) && briefing.cards.length >= 3 && briefing.cards.length <= 5002
      && briefing.cards.every(card => labels.has(card?.label) && text(card.text, 6000)
        && optional(card.context, 350) && optional(card.narration, 600)
        && (card.citationIndex == null || (Number.isInteger(card.citationIndex)
          && card.citationIndex >= 0 && card.citationIndex < briefing.citations?.length)))
      && Array.isArray(briefing.sources) && briefing.sources.length <= 12
      && briefing.sources.every(source => source && validId(source.id) && text(source.title, 500)
        && optional(source.url, 3000) && optional(source.evidenceId, 200) && optional(source.projectSourceId, 200)
        && optional(source.capturedAt, 40) && optional(source.version, 64) && optional(source.fileName, 500)
        && (source.image === undefined || (source.image && text(source.image.key, 43100)
          && (source.image.linked === undefined || typeof source.image.linked === 'boolean')
          && (source.image.thumbnail === undefined || (text(source.image.thumbnail, 43000)
            && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(source.image.thumbnail)))
          && (source.image.thumbnail || validId(source.image.sourceId)))))
      && Array.isArray(briefing.citations) && briefing.citations.length <= 12
      && briefing.citations.every(citation => citation && text(citation.quote, 2000)
        && briefing.sources.some(source => source.id === citation.sourceId));
    if (!valid) throw Error('Invalid saved briefing.');
    identities.add(briefing.id);
  }
}

export function createSavedBriefing({ turn, cards, sources, title, subtitle }) {
  const citations = turn.result.citations.filter(citation => sources.some(source => source.id === citation.sourceId));
  const now = new Date().toISOString();
  return {
    version: 1, id: crypto.randomUUID(), title: title || turn.question.trim().slice(0, 200) || 'Watson briefing',
    ...(subtitle === undefined ? {} : { subtitle }),
    createdAt: now, updatedAt: now, question: turn.question, summary: turn.result.summary,
    privateContext: Boolean(turn.result.privateContext), cards: structuredClone(cards),
    citations: structuredClone(citations),
    sources: sources.filter(source => citations.some(citation => citation.sourceId === source.id)).map(source => {
      const { load, ...image } = source.image || {};
      const { id, title, url, evidenceId, projectSourceId, capturedAt, version, fileName } = source;
      return { id, title, url, evidenceId, projectSourceId, capturedAt, version, fileName, ...(source.image ? { image } : {}) };
    }),
  };
}
