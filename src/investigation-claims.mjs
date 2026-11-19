export const excerptKinds = ['firsthand', 'secondhand', 'unclear'];
export const evidenceRoles = ['supports', 'contradicts', 'context'];
export const claimStatuses = ['open', 'supported', 'disputed', 'contradicted'];
export const evidenceWeights = ['unassessed', 'weak', 'moderate', 'strong'];

export function claimLinkOrigin(link, record, excerpt) {
  return link.originSourceId || excerpt?.originSourceId || link.citation?.sourceId ||
    excerpt?.citation?.sourceId || record?.sourceId ||
    (record?.citations?.length === 1 ? record.citations[0].sourceId : undefined);
}

export function weightedClaimEvidence(links, resolveOrigin) {
  const groups = new Map();
  let unassessed = 0;
  for (const link of links) {
    if (link.role === 'context') continue;
    const points = evidenceWeights.indexOf(link.weight);
    if (points < 1) {
      unassessed++;
      continue;
    }
    const origin = resolveOrigin(link);
    const key = origin || link.claimId || link.evidenceId || link.id;
    const group = groups.get(key) || {origin, supports: 0, contradicts: 0, links: []};
    group[link.role] = Math.max(group[link.role], points);
    group.links.push(link);
    groups.set(key, group);
  }
  const result = {supports: [], contradicts: [], mixed: [], unassessed};
  for (const group of groups.values()) {
    const balance = group.supports - group.contradicts;
    const role = balance > 0 ? 'supports' : balance < 0 ? 'contradicts' : 'mixed';
    result[role].push({...group, points: Math.abs(balance)});
  }
  return result;
}

export function detachLinkedClaim(project, claimId) {
  for (const claim of project.investigationClaims || []) {
    claim.evidence = claim.evidence.filter(link => link.claimId !== claimId);
  }
}

const id = () => crypto.randomUUID();
const string = (value, limit) => typeof value === 'string' && value.length <= limit;
const identity = value => string(value, 200) && /^[\w-]+$/.test(value);
const date = value => value === '' || string(value, 10) && /^\d{4}-\d\d-\d\d$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

export function statementDetails({speaker, personId = null, interviewDate = '', eventDate = '', notes = ''}) {
  return {speaker, personId, interviewDate, eventDate, notes, excerpts: []};
}

export function statementExcerpt(quote, values = {}) {
  return {id: id(), quote, kind: 'unclear', attribution: '', estimate: '', originSourceId: null, citation: null, ...values};
}

export function investigationClaim(title) {
  return {id: id(), title, status: 'open', rationale: '', citations: [], evidence: [], followUps: []};
}

export function claimEvidence(target) {
  return {id: id(), evidenceId: null, excerptId: null, citation: null, role: 'context', explanation: '', limitations: '', ...target};
}

export function claimFollowUp(question) {
  return {id: id(), question, resolved: false, citation: null};
}

export function validateInvestigativeRecords(project, allIds, validateCitations) {
  const require = (condition, message) => { if (!condition) throw Error(message); };
  const sources = new Set(project.sources.map(source => source.id));
  const records = new Map(project.evidence.map(record => [record.id, record]));
  const excerptsByStatement = new Map();
  const citation = value => { if (value !== null) validateCitations([value]); };
  const list = (items, limit, label, seen = new Set()) => {
    require(Array.isArray(items) && items.length <= limit, 'Invalid ' + label + '.');
    for (const item of items) {
      require(item && identity(item.id) && !seen.has(item.id), 'Invalid ' + label + ' identity.');
      seen.add(item.id);
    }
    return seen;
  };

  for (const record of project.evidence) {
    if (record.type !== 'statement') continue;
    const details = record.attributes?.statement;
    require(details && record.private === true && string(details.speaker, 200) && details.speaker.trim()
      && (details.personId === null || records.get(details.personId)?.type === 'person')
      && date(details.interviewDate) && date(details.eventDate) && string(details.notes, 20000), 'Invalid witness statement.');
    excerptsByStatement.set(record.id, list(details.excerpts, 500, 'statement excerpts'));
    for (const excerpt of details.excerpts) {
      require(string(excerpt.quote, 20000) && excerpt.quote.trim() && excerptKinds.includes(excerpt.kind)
        && string(excerpt.attribution, 200) && string(excerpt.estimate, 200)
        && (excerpt.originSourceId === null || sources.has(excerpt.originSourceId)), 'Invalid statement excerpt.');
      citation(excerpt.citation);
    }
  }

  if (project.investigationClaims === undefined) return;
  list(project.investigationClaims, 5000, 'investigation claims', allIds);
  const claimIds = new Set([...project.investigationClaims, ...(project.relationshipClaims || [])].map(claim => claim.id));
  for (const claim of project.investigationClaims) {
    require(string(claim.title, 500) && claim.title.trim() && claimStatuses.includes(claim.status)
      && string(claim.rationale, 20000) && (claim.kind === undefined || ['claim', 'hypothesis'].includes(claim.kind)),
    'Invalid investigation claim.');
    validateCitations(claim.citations);
    list(claim.evidence, 500, 'claim evidence');
    list(claim.followUps, 500, 'claim follow-ups');
    for (const link of claim.evidence) {
      const validTarget = link.claimId
        ? claimIds.has(link.claimId) && link.claimId !== claim.id && link.evidenceId === null && link.citation === null
        : link.evidenceId === null ? link.citation !== null : records.has(link.evidenceId) && link.citation === null;
      require(validTarget && (link.claimId === undefined || link.claimId === null || identity(link.claimId))
        && (link.excerptId === null || excerptsByStatement.get(link.evidenceId)?.has(link.excerptId))
        && evidenceRoles.includes(link.role) && string(link.explanation, 2000)
        && string(link.limitations, 2000) && (link.weight === undefined || evidenceWeights.includes(link.weight))
        && (link.originSourceId == null || sources.has(link.originSourceId)), 'Invalid claim evidence link.');
      citation(link.citation);
    }
    for (const followUp of claim.followUps) {
      require(string(followUp.question, 2000) && followUp.question.trim()
        && typeof followUp.resolved === 'boolean', 'Invalid claim follow-up.');
      citation(followUp.citation);
    }
  }
}

export function detachInvestigationEvidence(project, evidenceId, excerptId = null) {
  for (const claim of project.investigationClaims || []) {
    claim.evidence = claim.evidence.filter(link => link.evidenceId !== evidenceId || (excerptId && link.excerptId !== excerptId));
  }
  if (excerptId) return;
  for (const record of project.evidence) {
    if (record.type === 'statement' && record.attributes.statement.personId === evidenceId) {
      record.attributes.statement.personId = null;
    }
  }
}

export function investigationUsesSource(project, sourceId) {
  return project.evidence.some(record => record.type === 'statement' && record.attributes.statement.excerpts.some(
    excerpt => excerpt.originSourceId === sourceId || excerpt.citation?.sourceId === sourceId
  )) || (project.investigationClaims || []).some(claim =>
    claim.citations.some(citation => citation.sourceId === sourceId)
      || claim.evidence.some(link => link.citation?.sourceId === sourceId || link.originSourceId === sourceId)
      || claim.followUps.some(followUp => followUp.citation?.sourceId === sourceId)
  );
}

export function statementSourceIds(project) {
  return new Set(project.evidence.filter(record => record.type === 'statement' && record.private).flatMap(record => [
    record.sourceId, ...record.attributes.statement.excerpts.map(excerpt => excerpt.citation?.sourceId)
  ]).filter(Boolean));
}
