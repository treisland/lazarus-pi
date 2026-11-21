import { sourceAssessmentTypes } from './source-assessment.mjs';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(label, action) {
  const node = element('button', label);
  node.type = 'button';
  node.onclick = action;
  return node;
}

function recordGroup(title, label, action) {
  const section = element('section', null, 'person-statements-group');
  section.setAttribute('aria-label', title);
  const header = element('header', null, 'person-statements-heading');
  header.append(element('h3', title));
  if (action) header.append(button(label, action));
  const list = element('ul', null, 'person-statements-list');
  section.append(header, list);
  return { section, list, header };
}

export function createPersonStatementsUI({
  getProject, getGeneration = () => 0, getRows, setLink, openSource, openStatement, createStatement,
}) {
  let dialog;
  function ownerCheck() {
    const caseId = getProject().id;
    const generation = getGeneration();
    return () => getProject().id === caseId && getGeneration() === generation;
  }

  function focusLink(personId, kind) {
    document.querySelector('[data-person-statements-for="' + CSS.escape(personId) + '"] [data-link-person-material="' + kind + '"]')?.focus();
  }

  function linkMaterial(personId, kind, trigger) {
    if (!trigger.isConnected) return;
    const ownsCurrentCase = ownerCheck();
    const current = getRows(personId);
    const alreadyLinked = new Set((kind === 'source' ? current.sources : current.statements).map(item => item.id));
    const available = kind === 'source'
      ? getProject().sources.filter(item => !item.privateNoteId)
      : getProject().evidence.filter(item => ['statement', 'quote'].includes(item.type) && !item.attributes?.archived);
    const candidates = available.filter(item => !alreadyLinked.has(item.id));
    dialog?.close();
    const modal = element('dialog', null, 'person-statements-dialog');
    modal.setAttribute('aria-labelledby', 'person-statements-dialog-title');
    const title = element('h2', 'Link existing ' + kind);
    title.id = 'person-statements-dialog-title';
    const form = element('form');
    const search = element('input');
    search.type = 'search';
    const searchLabel = element('label', 'Find ' + (kind === 'source' ? 'sources' : 'statements and quotes'));
    searchLabel.append(search);
    const select = element('select');
    const selectionLabel = element('label', kind === 'source' ? 'Source' : 'Statement or quote');
    selectionLabel.append(select);
    const status = element('p', null, 'muted');
    status.setAttribute('role', 'status');
    const actions = element('div', null, 'workspace-actions');
    const confirm = element('button', 'Link ' + kind, 'primary');
    confirm.type = 'submit';
    actions.append(button('Cancel', () => modal.close()), confirm);
    form.append(searchLabel, selectionLabel, status, actions);
    modal.append(title, form);
    function draw() {
      const chosen = select.value;
      const query = search.value.trim().toLowerCase();
      const matches = candidates.filter(item => (item.title || '').toLowerCase().includes(query));
      select.replaceChildren(new Option(matches.length ? 'Choose a ' + kind : 'No matching records', ''));
      for (const item of matches) {
        const details = kind === 'source'
          ? [item.author, item.date, item.url]
          : [item.attributes?.statement?.speaker, item.attributes?.statement?.interviewDate];
        const label = [item.title, ...details, item.private || item.gumshoeJobPrivate ? 'Private' : ''].filter(Boolean).join(' · ');
        select.append(new Option(label, item.id));
      }
      select.value = matches.some(item => item.id === chosen) ? chosen : '';
      select.disabled = !matches.length;
      confirm.disabled = !select.value;
      status.textContent = matches.length ? '' : 'There are no matching records available to link.';
    }
    search.oninput = draw;
    select.onchange = () => { confirm.disabled = !select.value; };
    form.onsubmit = async event => {
      event.preventDefault();
      if (!select.value || confirm.disabled || !modal.open) return;
      confirm.disabled = true;
      try {
        if (!ownsCurrentCase() || !trigger.isConnected || dialog !== modal) throw Error('The case or person view changed. Reopen this dialog to link a record.');
        await setLink(personId, kind, select.value);
        modal.close();
      } catch (failure) {
        status.textContent = failure.message;
      } finally {
        confirm.disabled = !select.value;
      }
    };
    modal.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      modal.close();
    });
    modal.addEventListener('close', () => {
      modal.remove();
      if (dialog === modal) dialog = null;
      if (trigger.isConnected) trigger.focus();
      else if (ownsCurrentCase()) focusLink(personId, kind);
    }, { once: true });
    dialog = modal;
    document.body.append(modal);
    draw();
    modal.showModal();
    search.focus();
  }

  function render(host, personId) {
    const ownsCurrentCase = ownerCheck();
    const { statements, sources } = getRows(personId);
    const workspace = element('div', null, 'person-statements');
    workspace.dataset.personStatementsFor = personId;
    const scoped = action => event => {
      if (workspace.isConnected && ownsCurrentCase()) action(event);
    };
    const statementGroup = recordGroup('Statements', 'Link existing statement', scoped(event => linkMaterial(personId, 'statement', event.currentTarget)));
    const sourceGroup = recordGroup('Sources', 'Link existing source', scoped(event => linkMaterial(personId, 'source', event.currentTarget)));
    statementGroup.header.querySelector('button').dataset.linkPersonMaterial = 'statement';
    sourceGroup.header.querySelector('button').dataset.linkPersonMaterial = 'source';
    if (createStatement) statementGroup.header.append(button('Add witness statement', scoped(() => createStatement(personId))));
    workspace.append(statementGroup.section, sourceGroup.section);
    function appendRecord(group, item, kind, open) {
      const row = element('li', null, 'person-statements-record');
      row.dataset.personMaterial = kind + ':' + item.id;
      const rowHeader = element('div', null, 'person-statements-record-header');
      const title = button(item.title, scoped(() => open(item.id)));
      title.className = 'person-statements-title';
      rowHeader.append(title);
      if (item.linked) {
        const remove = button('Unlink', async () => {
          if (!workspace.isConnected || !ownsCurrentCase()) return;
          remove.disabled = true;
          notice.textContent = '';
          try {
            await setLink(personId, kind, item.id, false);
            if (!remove.isConnected) focusLink(personId, kind);
          }
          catch (failure) { notice.textContent = failure.message; }
          finally { remove.disabled = false; }
        });
        remove.setAttribute('aria-label', 'Unlink ' + item.title);
        rowHeader.append(remove);
      }
      const notice = element('p', null, 'muted');
      notice.setAttribute('role', 'status');
      const assessment = item.assessment;
      const metadata = [
        kind === 'statement' ? (item.type === 'quote' ? 'Quote' : 'Statement') : '',
        item.private || item.gumshoeJobPrivate ? 'Private' : '',
        sourceAssessmentTypes[assessment?.sourceType],
        assessment?.rating ? 'Reliability ' + assessment.rating + '/5' : '',
      ].filter(Boolean);
      row.append(rowHeader);
      if (metadata.length) row.append(element('small', metadata.join(' · '), 'muted'));
      if (assessment?.reason) row.append(element('p', assessment.reason, 'person-statements-excerpt muted'));
      if (kind === 'statement' && item.text) row.append(element('p', item.text, 'person-statements-excerpt'));
      if (kind === 'statement') {
        const citations = [...(item.citations || [])];
        if (item.sourceId && !citations.some(citation => citation.sourceId === item.sourceId)) citations.unshift({ sourceId: item.sourceId });
        const sources = getProject().sources;
        for (const citation of citations) {
          const source = sources.find(source => source.id === citation.sourceId && !source.privateNoteId);
          if (!source) continue;
          const label = [source.title, citation.locator].filter(Boolean).join(' · ');
          row.append(button(label, scoped(() => openSource(source.id, citation))));
        }
      }
      row.append(notice);
      group.list.append(row);
    }
    statements.forEach(item => appendRecord(statementGroup, item, 'statement', openStatement));
    sources.forEach(item => appendRecord(sourceGroup, item, 'source', openSource));
    if (!statements.length) statementGroup.list.replaceWith(element('p', 'No statements linked to this person.', 'muted'));
    if (!sources.length) sourceGroup.list.replaceWith(element('p', 'No sources linked to this person.', 'muted'));
    host.append(workspace);
  }
  return { render, close: () => dialog?.close() };
}
