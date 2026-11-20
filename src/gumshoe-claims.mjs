import { validateProject } from './core.mjs';
import { investigationClaim, claimEvidence, claimFollowUp } from './investigation-claims.mjs';

export function acceptGumshoeClaim(project, proposal, sources, existing) {
  if (!proposal || (existing || proposal.supported) && (!proposal.supported || !proposal.links.length)) {
    throw new Error('Review the supporting evidence first.');
  }
  const needsReview = !proposal.supported;
  const next = structuredClone(project);
  const claim = investigationClaim(proposal.title);
  claim.kind = needsReview ? 'hypothesis' : proposal.kind;
  claim.rationale = proposal.rationale;
  claim.followUps = (needsReview ? ['Verify the evidence and assign its role before drawing a conclusion.', ...proposal.gaps] : proposal.gaps).map(claimFollowUp);
  for (const link of proposal.links) {
    const source = sources.find(source => source.id === link.sourceId);
    if (!source) throw new Error('A cited source is unavailable.');
    if (source.evidenceId) {
      const record = next.evidence.find(item => item.id === source.evidenceId);
      const text = record?.text?.trim() || (record?.type === 'event' ? 'Case timeline record: ' : 'Board evidence: ') + record?.title;
      if (!record || !text.startsWith(source.text)) {
        throw new Error('The cited evidence changed. Develop the claim again.');
      }
      claim.evidence.push(claimEvidence({ evidenceId: record.id, role: needsReview ? 'context' : link.role, explanation: link.quote }));
    } else if (source.projectSourceId) {
      const capture = next.sources.find(item => item.id === source.projectSourceId && (item.gumshoeVersion || item.webCaptures?.some(capture => capture.version === source.version)));
      const snapshot = capture?.webCaptures?.find(item => item.version === source.version);
      if (!(snapshot?.text || capture?.description)?.replace(/\s+/g, ' ').includes(link.quote.replace(/\s+/g, ' '))) throw new Error('The cited capture is unavailable.');
      claim.evidence.push(claimEvidence({ citation: { sourceId: capture.id, locator: link.quote, ...(snapshot ? {captureVersion:snapshot.version} : {}) }, role: needsReview ? 'context' : link.role }));
    } else if (source.url) {
      let record = next.sources.find(item => item.url === source.url && item.gumshoeVersion === source.version);
      if (!record) {
        record = { id: crypto.randomUUID(), kind: 'url', url: source.url, title: source.title, date: '', author: '',
          description: 'Captured ' + source.capturedAt, gumshoeVersion: source.version };
        next.sources.push(record);
      }
      claim.evidence.push(claimEvidence({ citation: { sourceId: record.id, locator: link.quote }, role: needsReview ? 'context' : link.role }));
    } else {
      throw new Error('Add the cited material to the case before accepting this claim.');
    }
  }
  if (existing) {
    const current = next.investigationClaims?.find(item => item.id === existing.id);
    if (!current || JSON.stringify(current) !== JSON.stringify(existing)) throw new Error('The claim changed. Re-evaluate it before applying.');
    const sameEvidence = (left, right) => left.evidenceId
      ? left.evidenceId === right.evidenceId
      : !right.evidenceId && left.citation?.sourceId === right.citation?.sourceId && left.citation?.locator === right.citation?.locator;
    for (const entry of claim.evidence) {
      const previous = current.evidence.find(item => sameEvidence(item, entry));
      if (previous) Object.assign(previous, { role: entry.role, explanation: entry.explanation });
      else current.evidence.push(entry);
    }
    for (const followUp of claim.followUps) {
      if (!current.followUps.some(item => item.question === followUp.question)) current.followUps.push(followUp);
    }
    Object.assign(current, { title: claim.title, kind: claim.kind, rationale: claim.rationale });
    return { project: validateProject(next), id: current.id };
  }
  (next.investigationClaims ??= []).push(claim);
  return { project: validateProject(next), id: claim.id };
}
