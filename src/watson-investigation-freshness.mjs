import {publicLink} from './gumshoe-context.mjs';

function sourceRevision(source) {
  return source && JSON.stringify([
    source.kind, source.title, source.url, source.description, source.author, source.date,
    source.fileName, source.asset, source.linked, source.privateNoteId, source.gumshoeJobPrivate,
    source.gumshoeVersion, source.gumshoeCaptureAt, source.gumshoeCaptureKind, source.youtubeTranscript, source.webCaptures,
  ]);
}

function evidenceRevision(evidence) {
  return evidence && JSON.stringify([
    evidence.type, evidence.title, evidence.text, evidence.private, evidence.sourceId, evidence.citations,
    evidence.attributes?.archived, evidence.attributes?.dateStart, evidence.attributes?.dateEnd,
    evidence.attributes?.datePrecision, evidence.attributes?.timeStart, evidence.attributes?.timeEnd,
    evidence.attributes?.timeZone, evidence.attributes?.location, evidence.attributes?.aliases,
    evidence.attributes?.role, evidence.attributes?.entityKind,
  ]);
}

export function snapshotInvestigationInputs(project, sources, urls) {
  const requested = new Set(urls.map(publicLink).filter(Boolean));
  const sourceIds = new Set(sources.map(source => source.projectSourceId));
  const evidenceIds = new Set(sources.map(source => source.evidenceId));
  const sourceRecords = new Map();
  for (const source of project.sources) {
    const url = publicLink(source.url);
    if (!sourceIds.has(source.id) && !requested.has(url)) continue;
    sourceRecords.set(source.id, {title: source.title, requestedUrl: requested.has(url) ? url : null,
      revision: sourceRevision(source)});
  }
  const evidenceRecords = new Map();
  for (const item of project.evidence) {
    if (evidenceIds.has(item.id) || item.type === 'event' || item.type === 'person') {
      evidenceRecords.set(item.id, {title: item.title, revision: evidenceRevision(item)});
    }
  }
  return {caseId: project.id, sourceRecords, evidenceRecords};
}

export function investigationFreshness(project, snapshot, run) {
  const changedSources = new Map(), changedEvidence = new Map(), changedUrls = new Map();
  if (snapshot?.caseId === project.id) {
    const sources = new Map(project.sources.map(item => [item.id, item]));
    const evidence = new Map(project.evidence.map(item => [item.id, item]));
    for (const [id, saved] of snapshot.sourceRecords) {
      const current = sources.get(id);
      if (sourceRevision(current) === saved.revision) continue;
      const change = {kind: 'source', id, title: saved.title, removed: !current};
      changedSources.set(id, change);
      if (saved.requestedUrl) {
        const changes = changedUrls.get(saved.requestedUrl) || [];
        changes.push(change);
        changedUrls.set(saved.requestedUrl, changes);
      }
    }
    for (const [id, saved] of snapshot.evidenceRecords) {
      const current = evidence.get(id);
      if (evidenceRevision(current) !== saved.revision) {
        changedEvidence.set(id, {kind: 'evidence', id, title: saved.title, removed: !current});
      }
    }
  }
  const sources = new Map(run.sources.map(source => [source.id, source]));
  const drafts = new Map(run.drafts.map(draft => [draft.ref, draft]));
  function sourceChanges(source) {
    if (!source) return [];
    const direct = changedSources.get(source.projectSourceId);
    const evidence = changedEvidence.get(source.evidenceId);
    const urlChanges = source.projectSourceId ? [] : changedUrls.get(publicLink(source.requestedUrl || source.url)) || [];
    return [direct, evidence, ...urlChanges].filter(Boolean);
  }
  function distinct(changes) {
    return [...new Map(changes.map(change => [change.kind + ':' + change.id, change])).values()];
  }
  function draftChanges(draft) {
    const citations = draft.citations.flatMap(citation => sourceChanges(sources.get(citation.sourceId)));
    const targets = [draft.targetEvidenceId, draft.personEvidenceId].map(id => changedEvidence.get(id)).filter(Boolean);
    return distinct([...citations, ...targets]);
  }
  return {
    draftChanges,
    linkChanges(link) {
      return distinct([link.from, link.to].flatMap(ref => drafts.has(ref) ? draftChanges(drafts.get(ref)) : sourceChanges(sources.get(ref))));
    },
    briefingChanges() {
      return distinct(run.sources.flatMap(sourceChanges));
    },
  };
}

export function investigationChangeMessage(change) {
  const label = change.kind === 'source' ? 'Source' : 'Evidence';
  return label + (change.removed ? ' removed' : ' changed') + ' since drafting: ' + change.title + '. Run Draft again before applying this item.';
}

export function assertInvestigationDraftFreshness(project, snapshot, run, indices, links, saveBriefing) {
  const freshness = investigationFreshness(project, snapshot, run);
  const selected = indices.flatMap(index => freshness.draftChanges(run.drafts[index]));
  const change = selected[0] || links.flatMap(link => freshness.linkChanges(link))[0] ||
    (saveBriefing ? freshness.briefingChanges()[0] : null);
  if (change) throw new Error(investigationChangeMessage(change));
}
