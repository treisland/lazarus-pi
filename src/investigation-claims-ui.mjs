import {addEvidenceRecord, card} from './core.mjs';
import {createFilterPopover, filterResultText, renderFilterChips} from './workspace-filters.mjs';
import {
  claimEvidence, claimFollowUp, claimLinkOrigin, claimStatuses, detachInvestigationEvidence, detachLinkedClaim,
  evidenceRoles, evidenceWeights, excerptKinds, investigationClaim, statementDetails, statementExcerpt,
  weightedClaimEvidence
} from './investigation-claims.mjs';

const labels = {firsthand: 'Firsthand', secondhand: 'Secondhand', unclear: 'Unclear', supports: 'Supports',
  contradicts: 'Contradicts', context: 'Provides context', open: 'Open', supported: 'Supported',
  disputed: 'Disputed', contradicted: 'Contradicted', unassessed: 'Unassessed', weak: 'Weak · 1 point',
  moderate: 'Moderate · 2 points', strong: 'Strong · 3 points'};
const el = (tag, text, className) => {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
};
const field = (name, label, value = '', extra = {}) => ({name, label, value, ...extra});
const area = (name, label, value = '', max = 20000) => field(name, label, value, {type: 'textarea', max});
const option = (value, label = labels[value] || value) => ({value, label});
const choose = (name, label, value, options) => field(name, label, value, {type: 'select', options});
const pointsLabel = points => points + (points === 1 ? ' point' : ' points');

function statusChip(status) {
  const chip = el('span', labels[status], 'investigation-status-chip');
  chip.dataset.tone = status;
  return chip;
}

export function mountInvestigationClaims({host, project, mutate, form, run, openSource, openEvidence, openClaim, openRelationship, askWatson}) {
  let query = '', listStatus = '', lastProject = null;
  let view = 'claims', scope = 'all', statusFilter = '', previousSelection = null;
  const button = (label, action, primary = false) => {
    const node = el('button', label, primary ? 'primary' : 'secondary');
    node.type = 'button';
    node.onclick = () => run(action);
    return node;
  };
  const claims = () => project().investigationClaims || [];
  const source = id => project().sources.find(item => item.id === id);
  const evidence = id => project().evidence.find(item => item.id === id);
  const hypothesis = claim => claim?.kind === 'hypothesis';
  const relationshipClaims = () => project().relationshipClaims || [];
  const relationshipTitle = claim => [evidence(claim.fromEvidenceId)?.title, claim.type,
    evidence(claim.toEvidenceId)?.title].join(' ');
  const sourceOptions = () => [option('', 'No source'), ...project().sources.map(item => option(item.id, item.title))];
  const citationFields = (citation = null) => [
    choose('sourceId', 'Source', citation?.sourceId || '', sourceOptions()),
    field('locator', 'Locator', citation?.locator, {max: 2000}),
    field('page', 'PDF page', citation?.page, {type: 'number'}),
    field('start', 'Start time in seconds', citation?.start === undefined ? '' : String(citation.start), {type: 'number'}),
    field('end', 'End time in seconds', citation?.end === undefined ? '' : String(citation.end), {type: 'number'})
  ];
  function readCitation(values, required = false) {
    if (!values.sourceId) {
      if (required || values.locator || values.page || values.start || values.end) throw Error('Choose a source for the citation.');
      return null;
    }
    const citation = {sourceId: values.sourceId, locator: values.locator.trim() || 'Original source'};
    if (values.page) {
      citation.page = Number(values.page);
      if (!Number.isInteger(citation.page) || citation.page < 1 || citation.page > 10000) throw Error('Enter a page from 1 to 10,000.');
    }
    if (values.start || values.end) {
      if (!values.start) throw Error('Enter a start time for the excerpt.');
      citation.start = Number(values.start);
      citation.end = values.end ? Number(values.end) : citation.start;
      if (!(citation.start >= 0 && citation.end >= citation.start && citation.end <= 1e7)) throw Error('Enter an ordered time range.');
    }
    return citation;
  }
  const citationButton = (citation, quote) => button(
    (source(citation.sourceId)?.title || 'Source') + ' · ' + citation.locator,
    () => openSource(citation, quote)
  );
  const requireText = (value, label, max) => {
    if (!value.trim() || value.length > max) throw Error('Enter ' + label + ' within ' + max + ' characters.');
  };

  async function editStatement(existing = null, {personId = null, passage = null} = {}) {
    if (!existing && project().evidence.length >= 5000) throw Error('The project has reached its evidence limit.');
    const details = existing?.attributes.statement;
    const person = evidence(details?.personId || personId);
    const result = await form(existing ? 'Edit witness statement' : 'Add witness statement', [
      field('speaker', 'Speaker', details?.speaker || person?.title, {required: true}),
      choose('personId', 'Person record', person?.id || '', [option('', 'No linked person'),
        ...project().evidence.filter(item => item.type === 'person').map(item => option(item.id, item.title))]),
      field('title', 'Title (optional)', existing?.title),
      area('account', 'Witness account', existing?.text || passage?.text),
      field('interviewDate', 'Interview date', details?.interviewDate, {type: 'date'}),
      field('eventDate', 'Event date', details?.eventDate, {type: 'date'}),
      choose('sourceId', 'Original source', existing?.sourceId || passage?.sourceId || '', sourceOptions()),
      area('notes', 'Private investigator notes', details?.notes)
    ], 'Save statement', values => {
      requireText(values.speaker, 'a speaker', 200);
      requireText(values.account, 'an account', 20000);
    });
    if (!result) return;
    const attributes = statementDetails({...result, personId: result.personId || null});
    if (details) attributes.excerpts = details.excerpts;
    else if (passage) {
      const {sourceId, locator, page, start, end} = passage;
      attributes.excerpts.push(statementExcerpt(passage.text, {citation: {sourceId, locator,
        ...(page !== undefined ? {page} : {}), ...(start !== undefined ? {start, end} : {})}}));
    }
    let record = existing;
    attributes.speaker = result.speaker.trim();
    const title = result.title.trim() || ('Statement from ' + attributes.speaker).slice(0, 200);
    mutate(() => {
      const fields = {title, text: result.account, private: true, sourceId: result.sourceId || null};
      if (record) Object.assign(record, fields, {attributes: {...record.attributes, statement: attributes}});
      else record = addEvidenceRecord(project(), {...card('statement'), ...fields, attributes: {statement: attributes}});
    });
    openEvidence(record.id);
  }

  async function editExcerpt(record, existing = null) {
    const details = record.attributes.statement;
    if (!existing && details.excerpts.length >= 500) throw Error('This statement has reached its excerpt limit.');
    const selection = window.getSelection()?.toString().trim();
    const result = await form(existing ? 'Edit excerpt' : 'Add excerpt', [
      area('quote', 'Exact words', existing?.quote || (selection && record.text.includes(selection) ? selection : '')),
      choose('kind', 'How the speaker knows', existing?.kind || 'unclear', excerptKinds.map(value => option(value))),
      field('attribution', 'Attributed to', existing?.attribution),
      field('estimate', 'Estimates or uncertainty', existing?.estimate),
      choose('originSourceId', 'Shared origin', existing?.originSourceId || '', sourceOptions()),
      ...citationFields(existing?.citation || (record.sourceId ? {sourceId: record.sourceId} : null))
    ], 'Save excerpt', values => { requireText(values.quote, 'the quoted passage', 20000); readCitation(values); });
    if (!result) return;
    const {quote, kind, attribution, estimate, originSourceId} = result;
    const values = {quote, kind, attribution, estimate, originSourceId: originSourceId || null, citation: readCitation(result)};
    mutate(() => {
      if (existing) Object.assign(existing, values);
      else details.excerpts.push(statementExcerpt(quote, values));
    });
  }

  const roleFields = link => [
    choose('role', 'Evidence role', link.role, evidenceRoles.map(value => option(value))),
    area('explanation', 'What this establishes', link.explanation, 2000),
    area('limitations', 'Limitations', link.limitations, 2000)
  ];
  const roleValues = ({role, explanation, limitations}) => ({role, explanation, limitations});
  async function linkExcerpt(record, excerpt) {
    const result = await form('Link excerpt to claim', [
      choose('claimId', 'Claim', '', [option('', 'Create a claim'), ...claims().map(item => option(item.id, item.title))]),
      field('title', 'New assertion', '', {max: 500}), ...roleFields(claimEvidence({}))
    ], 'Link excerpt', values => { if (!values.claimId) requireText(values.title, 'an assertion', 500); });
    if (!result) return;
    const existing = claims().find(item => item.id === result.claimId);
    const claim = existing || investigationClaim(result.title.trim());
    if (claim.evidence.length >= 500 || (!existing && claims().length >= 5000)) throw Error('The project or claim has reached its limit.');
    const previous = claim.evidence.find(link => link.evidenceId === record.id && link.excerptId === excerpt.id);
    mutate(() => {
      if (!existing) (project().investigationClaims ??= []).push(claim);
      if (previous) Object.assign(previous, roleValues(result));
      else claim.evidence.push(claimEvidence({evidenceId: record.id, excerptId: excerpt.id, ...roleValues(result)}));
    });
    openClaim(claim.id);
  }

  function renderStatement(container, record) {
    const details = record.attributes.statement;
    const section = el('section', '', 'investigation-stack');
    const header = el('div', '', 'workspace-actions');
    header.append(el('h3', 'Witness statement · Private'), button('Edit statement', () => editStatement(record)));
    section.append(header, el('p', [details.speaker, details.interviewDate && 'Interview ' + details.interviewDate,
      details.eventDate && 'Event ' + details.eventDate].filter(Boolean).join(' · '), 'muted'));
    if (details.personId) section.append(button('Open person record', () => openEvidence(details.personId)));
    if (record.sourceId) section.append(citationButton({sourceId: record.sourceId, locator: 'Original source'}));
    section.append(el('blockquote', record.text, 'statement-words'));
    if (details.notes) section.append(el('h4', 'Private investigator notes'), el('p', details.notes, 'statement-words'));
    const excerpts = el('div', '', 'workspace-actions');
    const add = button('Add excerpt', () => editExcerpt(record), true);
    add.onmousedown = event => { if (window.getSelection()?.toString().trim()) event.preventDefault(); };
    excerpts.append(el('h3', 'Cited excerpts'), add);
    section.append(excerpts);
    for (const excerpt of details.excerpts) {
      const row = el('article', '', 'investigation-entry');
      row.append(el('strong', labels[excerpt.kind]), el('blockquote', excerpt.quote, 'statement-words'));
      if (excerpt.attribution) row.append(el('p', 'Attributed to ' + excerpt.attribution));
      if (excerpt.estimate) row.append(el('p', 'Estimate · ' + excerpt.estimate));
      if (excerpt.citation) row.append(citationButton(excerpt.citation, excerpt.quote));
      if (excerpt.originSourceId) row.append(citationButton({sourceId: excerpt.originSourceId, locator: 'Shared origin'}));
      row.append(button('Link to claim', () => linkExcerpt(record, excerpt)), button('Edit excerpt', () => editExcerpt(record, excerpt)),
        button('Remove excerpt', () => {
          if (confirm('Remove this excerpt and detach it from linked claims?')) mutate(() => {
            detachInvestigationEvidence(project(), record.id, excerpt.id);
            details.excerpts = details.excerpts.filter(item => item !== excerpt);
          });
        }));
      for (const claim of claims().filter(item => item.evidence.some(link => link.evidenceId === record.id && link.excerptId === excerpt.id))) {
        row.append(button(claim.title, () => openClaim(claim.id)));
      }
      section.append(row);
    }
    container.append(section);
  }

  async function editClaim(claim = null, kind = view === 'hypotheses' ? 'hypothesis' : 'claim') {
    const noun = kind === 'hypothesis' ? 'hypothesis' : 'claim';
    const result = await form((claim ? 'Review ' : 'Add ') + noun, [
      field('title', 'Assertion', claim?.title, {required: true, max: 500}),
      choose('kind', 'Assertion type', claim?.kind || kind, [option('claim', 'Claim'), option('hypothesis', 'Hypothesis')]),
      choose('status', 'Review status', claim?.status || 'open', claimStatuses.map(value => option(value))),
      area('rationale', 'Review rationale', claim?.rationale)
    ], 'Save ' + noun, values => requireText(values.title, 'an assertion', 500));
    if (!result) return;
    if (!claim && claims().length >= 5000) throw Error('The project has reached its claim limit.');
    const next = claim || investigationClaim(result.title.trim());
    mutate(() => {
      Object.assign(next, result, {title: result.title.trim()});
      if (!claim) (project().investigationClaims ??= []).push(next);
    });
    view = hypothesis(next) ? 'hypotheses' : 'claims';
    openClaim(next.id);
  }

  async function editLink(claim, link = null) {
    const recordOptions = [option('', 'Cite a source directly'),
      ...project().evidence.map(item => option(item.id, item.title)),
      ...(hypothesis(claim) ? [
        ...claims().filter(item => item !== claim).map(item => option('claim:' + item.id, 'Claim · ' + item.title)),
        ...relationshipClaims().map(item => option('claim:' + item.id, 'Relationship · ' + relationshipTitle(item)))
      ] : [])];
    const result = await form(link ? 'Edit evidence link' : hypothesis(claim) ? 'Attach to hypothesis' : 'Attach evidence', [
      ...(!link ? [{...choose('evidenceId', hypothesis(claim) ? 'Evidence or claim' : 'Evidence record', '', recordOptions),
        searchLabel: hypothesis(claim) ? 'Search evidence and claims' : 'Search existing evidence'}] : []),
      ...(!link?.evidenceId && !link?.claimId ? citationFields(link?.citation) : []),
      ...(hypothesis(claim) || link?.weight ? [
        choose('weight', 'Evidence weight', link?.weight || 'unassessed', evidenceWeights.map(value => option(value))),
        choose('originSourceId', 'Shared origin override', link?.originSourceId || '', [
          option('', 'Use linked source when available'), ...sourceOptions().slice(1)])
      ] : []),
      ...roleFields(link || claimEvidence({}))
    ], 'Save evidence link', values => {
      if (!values.evidenceId && !link?.evidenceId && !link?.claimId) readCitation(values, true);
    });
    if (!result) return;
    const target = result.evidenceId || '';
    const claimId = link?.claimId || (target.startsWith('claim:') ? target.slice(6) : null);
    const evidenceId = claimId ? null : link?.evidenceId || target || null;
    const values = {...roleValues(result), evidenceId, citation: evidenceId || claimId ? null : readCitation(result, true)};
    if (claimId) values.claimId = claimId;
    if (result.weight) Object.assign(values, {weight: result.weight, originSourceId: result.originSourceId || null});
    if (!link && claim.evidence.length >= 500) throw Error('This claim has reached its evidence limit.');
    mutate(() => {
      if (link) Object.assign(link, values);
      else claim.evidence.push(claimEvidence(values));
    });
  }

  async function reviewCitation(claim) {
    const result = await form('Add review citation', citationFields(), 'Add citation', values => readCitation(values, true));
    if (!result) return;
    if (claim.citations.length >= 100) throw Error('This review has reached its citation limit.');
    mutate(() => claim.citations.push(readCitation(result, true)));
  }

  async function followUp(claim, existing = null) {
    const result = await form(existing ? 'Edit follow-up' : 'Add follow-up', [
      area('question', 'Open question or next action', existing?.question, 2000),
      choose('status', 'Status', existing?.resolved ? 'resolved' : 'open', [option('open'), option('resolved', 'Resolved')]),
      ...citationFields(existing?.citation)
    ], 'Save follow-up', values => { requireText(values.question, 'a follow-up', 2000); readCitation(values); });
    if (!result) return;
    if (!existing && claim.followUps.length >= 500) throw Error('This claim has reached its follow-up limit.');
    const next = existing || claimFollowUp(result.question);
    mutate(() => {
      Object.assign(next, {question: result.question, resolved: result.status === 'resolved', citation: readCitation(result)});
      if (!existing) claim.followUps.push(next);
    });
  }

  function focusRow(container, selector) {
    const row = container.querySelector(selector);
    row?.focus({preventScroll: true});
    row?.scrollIntoView({block: 'nearest'});
  }

  function renderBalance(claim, container, target) {
    const score = weightedClaimEvidence(claim.evidence, link => target(link).origin);
    const total = role => score[role].reduce((sum, group) => sum + group.points, 0);
    const scale = Math.max(total('supports'), total('contradicts'), 1);
    const chart = el('section', '', 'investigation-stack investigation-score');
    chart.append(el('h3', 'Weighted evidence'));
    const labelsRow = el('div', '', 'investigation-balance-labels');
    labelsRow.append(el('span', 'Contradicts · ' + pointsLabel(total('contradicts'))),
      el('span', 'Supports · ' + pointsLabel(total('supports'))));
    const track = el('div', '', 'investigation-balance');
    for (const role of ['contradicts', 'supports']) {
      const half = el('div', '', 'investigation-balance-half ' + role);
      for (const group of score[role]) {
        const link = group.links.find(item => item.role === role && evidenceWeights.indexOf(item.weight) === group[role]);
        const {record, linked, origin, citation} = target(link);
        const title = source(origin)?.title || linked?.title || record?.title || citation?.locator || 'Evidence';
        const segment = button(String(group.points), () => focusRow(container, '[data-link-id="' + link.id + '"]'));
        segment.dataset.tone = role;
        segment.style.flexBasis = (100 * group.points / scale) + '%';
        segment.title = title + ' · ' + group.points + ' pts · ' + group.links.length + ' assessed links';
        segment.setAttribute('aria-label', labels[role] + ' · ' + segment.title);
        half.append(segment);
      }
      track.append(half);
    }
    chart.append(labelsRow, track);
    const groups = [...score.supports, ...score.contradicts, ...score.mixed];
    if (!groups.length) chart.append(el('p', 'Assign a weight to supporting or contradicting links to build the chart.', 'muted'));
    else chart.append(el('p', 'One net contribution per known origin. Repeated links use the strongest weight on each side.', 'muted'));
    if (groups.some(group => !group.origin)) chart.append(el('p', 'Links without a known origin are grouped by linked record.', 'muted'));
    if (score.mixed.length) chart.append(el('p', score.mixed.length + ' groups balance to zero.', 'muted'));
    if (score.unassessed) chart.append(el('p', score.unassessed === 1 ? '1 link is unassessed.' :
      score.unassessed + ' links are unassessed.', 'muted'));
    container.append(chart);
  }

  async function attachExistingEvidence(claim) {
    const owner = project();
    const alreadyLinked = new Set(claim.evidence.map(link => link.evidenceId));
    const records = owner.evidence.filter(record => !alreadyLinked.has(record.id));
    if (!records.length) throw Error('There is no other case evidence to attach to this claim.');
    const result = await form('Attach existing evidence', [
      {...choose('evidenceId', 'Evidence record', records[0].id, records.map(record => option(record.id, record.title))),
        searchLabel: 'Search existing evidence'},
      ...roleFields(claimEvidence({}))
    ], 'Attach to claim');
    if (!result || project() !== owner || !claims().includes(claim)) return;
    if (!owner.evidence.some(record => record.id === result.evidenceId)) throw Error('This evidence is unavailable.');
    if (claim.evidence.some(link => link.evidenceId === result.evidenceId)) return;
    if (claim.evidence.length >= 500) throw Error('This claim has reached its evidence limit.');
    mutate(() => claim.evidence.push(claimEvidence({ evidenceId: result.evidenceId, ...roleValues(result) })));
  }

  function renderClaim(claim, container) {
    const noun = hypothesis(claim) ? 'hypothesis' : 'claim';
    const header = el('div', '', 'workspace-actions');
    header.append(statusChip(claim.status), button('Review ' + noun, () => editClaim(claim, noun)),
      button('Delete ' + noun, () => {
        if (confirm('Delete this ' + noun + '? This can be undone.')) mutate(() => {
          detachLinkedClaim(project(), claim.id);
          project().investigationClaims = claims().filter(item => item !== claim);
        });
      }));
    if (hypothesis(claim)) header.append(button('Attach', () => editLink(claim), true));
    container.append(el('h2', claim.title), header);
    const ask = button('Ask Watson',()=>askWatson(claim));
    ask.dataset.watsonAction = '';
    container.append(ask);
    if (claim.rationale) container.append(el('p', claim.rationale, 'statement-words'));
    claim.citations.forEach(citation => {
      const row = el('div', '', 'investigation-actions');
      row.append(citationButton(citation), button('Remove review citation', () => mutate(() => {
        claim.citations = claim.citations.filter(item => item !== citation);
      })));
      container.append(row);
    });
    container.append(button('Add review citation', () => reviewCitation(claim)));
    const origins = new Map();
    const target = link => {
      const record = evidence(link.evidenceId);
      const excerpt = record?.attributes.statement?.excerpts.find(item => item.id === link.excerptId);
      const linked = link.claimId && claims().find(item => item.id === link.claimId);
      const relationship = link.claimId && relationshipClaims().find(item => item.id === link.claimId);
      return {record, excerpt, linked, relationship, citation: link.citation || excerpt?.citation,
        origin: claimLinkOrigin(link, record, excerpt)};
    };
    if (hypothesis(claim)) {
      renderBalance(claim, container, target);
      const counts = el('div', '', 'investigation-controls');
      for (const role of evidenceRoles) {
        const count = claim.evidence.filter(link => link.role === role).length;
        const control = button(count + ' ' + labels[role], () => focusRow(container, '[data-claim-section="' + role + '"]'));
        control.disabled = !count;
        counts.append(control);
      }
      const pending = claim.followUps.filter(item => !item.resolved).length;
      counts.append(button(pending + ' open follow-up' + (pending === 1 ? '' : 's'),
        () => focusRow(container, '[data-claim-section="follow-ups"]')));
      container.append(counts);
    }
    const evidenceHeader = el('div', '', 'workspace-actions');
    evidenceHeader.append(el('h3', 'Evidence'));
    evidenceHeader.append(button('Attach existing evidence', () => attachExistingEvidence(claim), true));
    if (!hypothesis(claim)) evidenceHeader.append(button('Attach evidence', () => editLink(claim)));
    container.append(evidenceHeader);
    for (const link of claim.evidence) {
      const {origin} = target(link);
      if (origin) origins.set(origin, (origins.get(origin) || 0) + 1);
    }
    for (const [origin, count] of origins) if (count > 1) {
      const message = el('p', count + ' evidence links share one source · ');
      message.append(citationButton({sourceId: origin, locator: 'Shared origin'}));
      container.append(message);
    }
    for (const role of evidenceRoles) {
      const links = claim.evidence.filter(link => link.role === role);
      if (!links.length) continue;
      const heading = el('h4', labels[role]);
      heading.dataset.claimSection = role;
      heading.tabIndex = -1;
      container.append(heading);
      for (const link of links) {
        const {record, excerpt, citation, linked, relationship} = target(link);
        const row = el('article', '', 'investigation-entry');
        row.dataset.linkId = link.id;
        row.tabIndex = -1;
        if (excerpt) {
          row.append(el('strong', labels[excerpt.kind]), el('blockquote', excerpt.quote, 'statement-words'));
          if (excerpt.attribution) row.append(el('p', 'Attributed to ' + excerpt.attribution, 'muted'));
          if (excerpt.estimate) row.append(el('p', 'Estimate · ' + excerpt.estimate, 'muted'));
        }
        if (record) row.append(button(record.title, () => openEvidence(record.id)));
        if (linked) row.append(button(linked.title, () => openClaim(linked.id)));
        if (relationship) row.append(button(relationshipTitle(relationship), () => openRelationship(relationship.id)));
        if (citation) row.append(citationButton(citation, excerpt?.quote));
        if (link.originSourceId) row.append(citationButton({sourceId: link.originSourceId, locator: 'Shared origin'}));
        if (link.weight && link.role !== 'context') row.append(el('p', labels[link.weight], 'muted'));
        if (link.explanation) row.append(el('p', link.explanation, 'statement-words'));
        if (link.limitations) row.append(el('p', 'Limitations · ' + link.limitations, 'muted'));
        row.append(button('Edit link', () => editLink(claim, link)), button('Detach', () => mutate(() => {
          claim.evidence = claim.evidence.filter(item => item !== link);
        })));
        container.append(row);
      }
    }
    const questions = el('div', '', 'workspace-actions');
    const followUpHeading = el('h3', 'Open questions and follow-ups');
    followUpHeading.dataset.claimSection = 'follow-ups';
    followUpHeading.tabIndex = -1;
    questions.append(followUpHeading, button('Add follow-up', () => followUp(claim)));
    container.append(questions);
    for (const item of claim.followUps) {
      const row = el('article', '', 'investigation-entry');
      row.append(el('strong', item.resolved ? 'Resolved' : 'Open'), el('p', item.question));
      if (item.citation) row.append(citationButton(item.citation));
      row.append(button('Edit follow-up', () => followUp(claim, item)), button('Remove follow-up', () => mutate(() => {
        claim.followUps = claim.followUps.filter(entry => entry !== item);
      })));
      container.append(row);
    }
  }

  function choiceButton(label, active, action) {
    const control = button(label, action);
    control.setAttribute('aria-pressed', String(active));
    return control;
  }

  function renderSummary(detail, rerender) {
    const items = claims().filter(item => scope === 'all' || hypothesis(item) === (scope === 'hypotheses'));
    const scopes = el('div', '', 'investigation-controls');
    for (const [value, label] of [['all', 'All'], ['claims', 'Claims'], ['hypotheses', 'Hypotheses']]) {
      scopes.append(choiceButton(label, value === scope, () => { scope = value; statusFilter = ''; rerender(); }));
    }
    detail.append(el('h2', 'Case review'), scopes);
    if (!items.length) {
      detail.append(el('p', 'No assertions in this view yet.', 'muted'));
      return;
    }
    const chart = el('div', '', 'investigation-status-chart');
    chart.setAttribute('role', 'group');
    const legend = el('div', '', 'investigation-controls');
    const descriptions = [];
    for (const status of claimStatuses) {
      const count = items.filter(item => item.status === status).length;
      const percentage = count * 100 / items.length;
      const description = count + ' ' + labels[status] + ' (' + new Intl.NumberFormat(undefined, {
        style: 'percent', maximumFractionDigits: 1
      }).format(count / items.length) + ')';
      descriptions.push(description);
      const toggle = origin => {
        statusFilter = statusFilter === status ? '' : status;
        rerender();
        host.querySelector('[data-summary-filter="' + origin + '-' + status + '"]')?.focus();
      };
      if (count) {
        const segment = choiceButton('', statusFilter === status, () => toggle('bar'));
        segment.dataset.summaryFilter = 'bar-' + status;
        segment.dataset.tone = status;
        segment.style.flexBasis = percentage + '%';
        segment.setAttribute('aria-label', description);
        segment.title = description;
        chart.append(segment);
      }
      const filter = choiceButton(description, statusFilter === status, () => toggle('legend'));
      filter.dataset.summaryFilter = 'legend-' + status;
      const swatch = el('span', '', 'investigation-swatch');
      swatch.dataset.tone = status;
      swatch.setAttribute('aria-hidden', 'true');
      filter.prepend(swatch);
      legend.append(filter);
    }
    chart.setAttribute('aria-label', 'Review status distribution. ' + descriptions.join(', '));
    detail.append(chart, legend);
    const table = el('table', '', 'investigation-summary-table');
    const headers = table.createTHead().insertRow();
    for (const label of ['Assertion', 'Status', 'Next follow-up']) {
      const cell = el('th', label);
      cell.scope = 'col';
      headers.append(cell);
    }
    const body = table.createTBody();
    const filtered = items.filter(item => !statusFilter || item.status === statusFilter);
    for (const item of filtered) {
      const row = body.insertRow();
      row.insertCell().append(button(item.title, () => {
        view = hypothesis(item) ? 'hypotheses' : 'claims';
        openClaim(item.id);
      }));
      row.insertCell().append(statusChip(item.status));
      row.insertCell().textContent = item.followUps.find(task => !task.resolved)?.question || '—';
    }
    detail.append(el('h3', 'Assertions (' + filtered.length + ')'));
    if (filtered.length) detail.append(table);
    else detail.append(el('p', 'No assertions with this status.', 'muted'));
  }

  function render(selectedId) {
    if (lastProject !== project().id) {
      lastProject = project().id;
      query = '';
      listStatus = '';
      view = 'claims';
      scope = 'all';
      statusFilter = '';
      previousSelection = null;
    }
    const selected = claims().find(claim => claim.id === selectedId);
    if (selected && selectedId !== previousSelection) view = hypothesis(selected) ? 'hypotheses' : 'claims';
    previousSelection = selectedId;
    const rerender = () => render(selectedId);
    const layout = el('div', '', 'investigation-claims-layout');
    const list = el('div', '', 'investigation-stack'), rows = el('div', '', 'investigation-stack');
    const search = el('input');
    search.type = 'search';
    search.placeholder = 'Search claims';
    search.setAttribute('aria-label', 'Search claims');
    search.value = query;
    const filterMenu = createFilterPopover('claims-filter-popover', {title: 'Claim filters'});
    const statusLabel = el('label', 'State'), statusSelect = el('select');
    statusSelect.append(new Option('Any state',''), ...claimStatuses.map(status=>new Option(labels[status],status)));
    statusSelect.value = listStatus;
    statusLabel.append(statusSelect);
    filterMenu.body.append(statusLabel);
    const chips = el('div'), count = el('p', '', 'muted');
    count.setAttribute('aria-live','polite');
    const clear = () => { query = listStatus = search.value = statusSelect.value = ''; drawRows(); };
    statusSelect.onchange = () => { listStatus = statusSelect.value; drawRows(); };
    const drawRows = () => {
      rows.replaceChildren();
      const records = claims().filter(item => hypothesis(item) === (view === 'hypotheses'));
      const matching = records.filter(item => (!listStatus || item.status === listStatus) &&
        (item.title + ' ' + item.rationale).toLowerCase().includes(query.trim().toLowerCase()));
      filterMenu.setCount(Number(Boolean(listStatus)));
      const noun = view === 'hypotheses' ? 'hypothesis' : 'claim';
      count.textContent = filterResultText(matching.length, records.length, noun);
      renderFilterChips(chips, [
        query.trim() && {label: 'Search · ' + query.trim(), remove: () => { query = search.value = ''; drawRows(); }},
        listStatus && {label: 'State · ' + labels[listStatus], remove: () => { listStatus = statusSelect.value = ''; drawRows(); }},
      ].filter(Boolean), {clear, focusFallback: search});
      for (const claim of matching) {
        const pending = hypothesis(claim) ? claim.followUps.filter(item => !item.resolved).length : 0;
        const row = button(claim.title + ' · ' + labels[claim.status] +
          (pending ? ' · ' + pending + ' open follow-up' + (pending === 1 ? '' : 's') : ''), () => openClaim(claim.id));
        row.dataset.investigationClaim = claim.id;
        if (claim.id === selectedId) row.setAttribute('aria-current', 'true');
        rows.append(row);
      }
      if (!matching.length) {
        rows.append(el('p', query.trim() || listStatus ? 'No matching assertions.' : 'No assertions yet.', 'muted'));
        if (query.trim() || listStatus) rows.append(button('Clear filters', clear));
      }
    };
    search.oninput = () => { query = search.value; drawRows(); };
    const detail = el('section', '', 'investigation-stack investigation-claim-detail');
    const navigation = el('div', '', 'investigation-controls');
    for (const [value, label] of [['summary', 'Summary'], ['claims', 'Claims'], ['hypotheses', 'Hypotheses']]) {
      navigation.append(choiceButton(label, view === value, () => {
        view = value;
        rerender();
        host.querySelector('.investigation-controls [aria-pressed=true]')?.focus();
      }));
    }
    list.append(navigation);
    if (view === 'summary') renderSummary(detail, rerender);
    else {
      const plural = view === 'hypotheses' ? 'hypotheses' : 'claims';
      const noun = view === 'hypotheses' ? 'hypothesis' : 'claim';
      search.placeholder = 'Search ' + plural;
      search.setAttribute('aria-label', search.placeholder);
      const searchBar=el('div','','investigation-controls');
      searchBar.append(search,filterMenu.trigger,filterMenu.panel);
      list.append(button('Add ' + noun, () => editClaim(), true), searchBar, chips, count, rows);
      drawRows();
      if (selected && hypothesis(selected) === (view === 'hypotheses')) renderClaim(selected, detail);
      else detail.append(el('p', 'Select a ' + noun + ' to review its evidence.', 'muted'));
    }
    layout.append(list, detail);
    host.replaceChildren(layout);
  }

  return {render, renderStatement, createStatement: options => editStatement(null, options), openEvidence};
}
