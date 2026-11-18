import {addEvidenceRecord, card} from './core.mjs';
import {
  claimEvidence, claimFollowUp, claimStatuses, detachInvestigationEvidence, evidenceRoles,
  excerptKinds, investigationClaim, statementDetails, statementExcerpt
} from './investigation-claims.mjs';

const labels = {firsthand: 'Firsthand', secondhand: 'Secondhand', unclear: 'Unclear', supports: 'Supports',
  contradicts: 'Contradicts', context: 'Provides context', open: 'Open', supported: 'Supported',
  disputed: 'Disputed', contradicted: 'Contradicted'};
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

export function mountInvestigationClaims({host, project, mutate, form, run, openSource, openEvidence, openClaim}) {
  let query = '', lastProject = null;
  const button = (label, action, primary = false) => {
    const node = el('button', label, primary ? 'primary' : 'secondary');
    node.type = 'button';
    node.onclick = () => run(action);
    return node;
  };
  const claims = () => project().investigationClaims || [];
  const source = id => project().sources.find(item => item.id === id);
  const evidence = id => project().evidence.find(item => item.id === id);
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

  async function editClaim(claim = null) {
    const result = await form(claim ? 'Review claim' : 'Add claim', [
      field('title', 'Assertion', claim?.title, {required: true, max: 500}),
      choose('status', 'Review status', claim?.status || 'open', claimStatuses.map(value => option(value))),
      area('rationale', 'Review rationale', claim?.rationale)
    ], 'Save claim', values => requireText(values.title, 'an assertion', 500));
    if (!result) return;
    if (!claim && claims().length >= 5000) throw Error('The project has reached its claim limit.');
    const next = claim || investigationClaim(result.title.trim());
    mutate(() => {
      Object.assign(next, result, {title: result.title.trim()});
      if (!claim) (project().investigationClaims ??= []).push(next);
    });
    openClaim(next.id);
  }

  async function editLink(claim, link = null) {
    const recordOptions = [option('', 'Cite a source directly'),
      ...project().evidence.map(item => option(item.id, item.title))];
    const result = await form(link ? 'Edit evidence link' : 'Attach evidence', [
      ...(!link ? [choose('evidenceId', 'Evidence record', '', recordOptions)] : []),
      ...(!link?.evidenceId ? citationFields(link?.citation) : []),
      ...roleFields(link || claimEvidence({}))
    ], 'Save evidence link', values => {
      if (!values.evidenceId && !link?.evidenceId) readCitation(values, true);
    });
    if (!result) return;
    const evidenceId = link?.evidenceId || result.evidenceId || null;
    const values = {...roleValues(result), evidenceId, citation: evidenceId ? null : readCitation(result, true)};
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

  function renderClaim(claim, container) {
    const header = el('div', '', 'workspace-actions');
    header.append(el('strong', labels[claim.status]), button('Review claim', () => editClaim(claim)),
      button('Delete claim', () => {
        if (confirm('Delete this claim? This can be undone.')) mutate(() => {
          project().investigationClaims = claims().filter(item => item !== claim);
        });
      }));
    container.append(el('h2', claim.title), header);
    if (claim.rationale) container.append(el('p', claim.rationale, 'statement-words'));
    claim.citations.forEach(citation => {
      const row = el('div', '', 'investigation-actions');
      row.append(citationButton(citation), button('Remove review citation', () => mutate(() => {
        claim.citations = claim.citations.filter(item => item !== citation);
      })));
      container.append(row);
    });
    container.append(button('Add review citation', () => reviewCitation(claim)));
    const evidenceHeader = el('div', '', 'workspace-actions');
    evidenceHeader.append(el('h3', 'Evidence'), button('Attach evidence', () => editLink(claim), true));
    container.append(evidenceHeader);
    const origins = new Map();
    const target = link => {
      const record = evidence(link.evidenceId);
      const excerpt = record?.attributes.statement?.excerpts.find(item => item.id === link.excerptId);
      return {record, excerpt, citation: link.citation || excerpt?.citation, origin: excerpt?.originSourceId ||
        link.citation?.sourceId || excerpt?.citation?.sourceId || record?.sourceId};
    };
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
      container.append(el('h4', labels[role]));
      for (const link of links) {
        const {record, excerpt, citation} = target(link);
        const row = el('article', '', 'investigation-entry');
        if (excerpt) {
          row.append(el('strong', labels[excerpt.kind]), el('blockquote', excerpt.quote, 'statement-words'));
          if (excerpt.attribution) row.append(el('p', 'Attributed to ' + excerpt.attribution, 'muted'));
          if (excerpt.estimate) row.append(el('p', 'Estimate · ' + excerpt.estimate, 'muted'));
        }
        if (record) row.append(button(record.title, () => openEvidence(record.id)));
        if (citation) row.append(citationButton(citation, excerpt?.quote));
        if (link.explanation) row.append(el('p', link.explanation, 'statement-words'));
        if (link.limitations) row.append(el('p', 'Limitations · ' + link.limitations, 'muted'));
        row.append(button('Edit link', () => editLink(claim, link)), button('Detach', () => mutate(() => {
          claim.evidence = claim.evidence.filter(item => item !== link);
        })));
        container.append(row);
      }
    }
    const questions = el('div', '', 'workspace-actions');
    questions.append(el('h3', 'Open questions and follow-ups'), button('Add follow-up', () => followUp(claim)));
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

  function render(selectedId) {
    if (lastProject !== project().id) { lastProject = project().id; query = ''; }
    const layout = el('div', '', 'investigation-claims-layout');
    const list = el('div', '', 'investigation-stack'), rows = el('div', '', 'investigation-stack');
    const search = el('input');
    search.type = 'search';
    search.placeholder = 'Search claims';
    search.setAttribute('aria-label', 'Search claims');
    search.value = query;
    const drawRows = () => {
      rows.replaceChildren();
      for (const claim of claims().filter(item => (item.title + ' ' + item.rationale).toLowerCase().includes(query.trim().toLowerCase()))) {
        const row = button(claim.title + ' · ' + labels[claim.status], () => openClaim(claim.id));
        row.dataset.investigationClaim = claim.id;
        if (claim.id === selectedId) row.setAttribute('aria-current', 'true');
        rows.append(row);
      }
      if (!rows.childElementCount) rows.append(el('p', query ? 'No matching claims.' : 'No claims yet.', 'muted'));
    };
    search.oninput = () => { query = search.value; drawRows(); };
    list.append(button('Add claim', () => editClaim(), true), search, rows);
    drawRows();
    const detail = el('section', '', 'investigation-stack investigation-claim-detail');
    const selected = claims().find(claim => claim.id === selectedId);
    if (selected) renderClaim(selected, detail);
    else detail.append(el('p', 'Select a claim to review its evidence.', 'muted'));
    layout.append(list, detail);
    host.replaceChildren(layout);
  }

  return {render, renderStatement, createStatement: options => editStatement(null, options), openEvidence};
}
