export function renderWatsonDraftReview({
  element, draft, reason, passages = [], findPassages, targets = [], onSave, onQuestion, onDismiss, onOpenPassage, sourcePane,
}) {
  const review = element('section', '', 'watson-draft-review');
  const sourceControls = sourcePane ? element('div', '', 'watson-draft-review-source') : null;
  const guidance = element('p', '', 'watson-draft-review-reason');
  const mainReason = reason || draft.reason || 'Watson could not verify this draft.';
  guidance.append(element('strong', 'Needs review'), document.createTextNode(' · '),
    element('span', mainReason));
  const issues = [...new Set((draft.reviewIssues || []).map(issue => issue.message))]
    .filter(message => message && message !== mainReason);
  review.append(guidance);
  if (issues.length) {
    const list = element('ul', '', 'watson-draft-review-issues');
    for (const message of issues) list.append(element('li', message));
    review.append(list);
  }
  const form = element('form', '', 'watson-draft-review-form');
  if (sourceControls) form.id = 'watson-draft-form-' + crypto.randomUUID();
  const scope = sourceControls || form;
  const nextSteps = element('p', sourcePane
    ? 'Check the draft against a source passage before staging it. Applying staged decisions is a separate step.'
    : 'Check the draft against a source passage before saving it as evidence.', 'watson-draft-review-help');
  const attachField = (label, control, className) => {
    const field = element('label', '', className);
    field.append(element('span', label), control);
    return field;
  };
  const title = element('input');
  title.value = draft.title || '';
  title.maxLength = 200;
  title.required = true;
  const text = element('textarea');
  text.value = draft.text || '';
  text.maxLength = 20000;
  text.rows = 3;
  text.required = true;
  form.append(nextSteps, attachField('Draft title', title), attachField('Draft text', text));

  const event = draft.kind === 'event';
  const date = element('input');
  date.name = 'date';
  date.placeholder = 'YYYY-MM-DD';
  date.maxLength = 10;
  date.value = draft.date || '';
  const precision = element('select');
  precision.append(new Option('Exact', 'exact'), new Option('Approximate', 'approximate'));
  if (sourcePane) precision.append(new Option('Unknown', 'unknown'));
  const certainty = [...precision.options].find(option => option.value === draft.datePrecision);
  precision.value = certainty?.value || 'exact';
  const target = element('select');
  const dateHelp = element('small', '', 'watson-draft-review-help');
  if (event) {
    target.append(new Option('New timeline event', ''));
    for (const item of targets) {
      target.append(new Option(item.date ? item.title + ' · ' + item.date : item.title, item.id));
    }
    if (targets.some(item => item.id === draft.targetEvidenceId)) target.value = draft.targetEvidenceId;
    const dateFields = element('div', '', 'watson-draft-review-date');
    dateFields.append(attachField('Event date', date), attachField('Date certainty', precision));
    form.append(dateFields, attachField('Save as', target), dateHelp);
  }

  const passage = element('select');
  if (sourceControls) passage.setAttribute('form', form.id);
  const passageById = new Map();
  function setPassages(items) {
    passageById.clear();
    passage.replaceChildren(new Option(items.length ? 'Choose a source passage' : 'No source passages available', ''));
    for (const item of items) {
      passageById.set(item.id, item);
      const excerpt = item.quote.replace(/\s+/g, ' ').trim();
      const preview = excerpt.length > 72 ? excerpt.slice(0, 69).trimEnd() + '…' : excerpt;
      passage.append(new Option([item.title, preview].filter(Boolean).join(' · '), item.id));
    }
    passage.disabled = !items.length;
  }
  setPassages(passages);
  const passagePreview = element('figure', '', 'watson-draft-review-passage');
  passagePreview.hidden = true;
  const locator = element('figcaption');
  const quote = element('blockquote');
  passagePreview.append(locator, quote);
  const status = element('p', '', 'watson-draft-review-status');
  status.setAttribute('role', 'status');
  const sourceStatus = sourcePane ? element('p', '', 'watson-draft-review-status') : status;
  if (sourcePane) sourceStatus.setAttribute('role', 'status');
  const openPassage = element('button', 'Open cited capture');
  openPassage.type = 'button';
  openPassage.hidden = true;
  openPassage.onclick = async () => {
    try { await onOpenPassage(passageById.get(passage.value)); }
    catch (error) { sourceStatus.textContent = error.message; }
  };
  passagePreview.append(openPassage);
  const actions = element('div', '', 'watson-draft-review-actions');
  if (findPassages) {
    const query = element('input');
    query.type = 'search';
    query.maxLength = 600;
    if (sourceControls) query.setAttribute('form', form.id);
    const search = element('button', 'Find passage');
    search.type = 'button';
    search.onclick = () => {
      try {
        const items = findPassages(query.value);
        setPassages(items);
        sync();
        sourceStatus.textContent = items.length ? 'Choose a matching source passage.' : 'No source passage matched.';
        if (items.length) passage.focus();
      } catch (error) { sourceStatus.textContent = error.message; }
    };
    query.onkeydown = event => {
      if (event.key === 'Enter') { event.preventDefault(); search.click(); }
    };
    scope.append(attachField('Find text in sources', query), search);
  }
  const save = element('button', sourcePane ? 'Mark ready to add' : 'Save reviewed draft', 'primary');
  save.type = 'submit';
  const question = element('button', sourcePane ? 'Stage as open question' : 'Save as Open question');
  const dismiss = element('button', 'Dismiss draft', 'secondary');
  question.type = dismiss.type = 'button';
  actions.append(save, question, dismiss);
  scope.append(attachField(sourcePane ? 'Selected replacement passage' : 'Source passage', passage), passagePreview);
  form.append(status, actions);
  if (sourceControls) {
    sourceControls.append(sourceStatus);
    sourcePane.append(sourceControls);
    review.append(form);
  } else {
    const disclosure = element('details');
    disclosure.append(element('summary', 'Review blocked draft'), form);
    review.append(disclosure);
  }

  let busy = false;
  function sync() {
    const selected = passageById.get(passage.value);
    openPassage.hidden = !(onOpenPassage && (selected?.source?.projectSourceId || selected?.source?.url));
    passagePreview.hidden = !selected;
    locator.textContent = selected ? [
      selected.title,
      selected.locator || (selected.source?.capturedAt && 'Captured ' + selected.source.capturedAt.slice(0, 10)),
    ].filter(Boolean).join(' · ') : '';
    quote.textContent = selected?.quote || '';
    date.required = Boolean(target.value);
    dateHelp.textContent = target.value ? 'Enter the corrected date from an independent source passage.' : 'Leave the date blank if the source does not establish one.';
    precision.disabled = !date.value.trim();
    save.disabled = busy || !selected;
    question.disabled = dismiss.disabled = busy;
  }

  function values() {
    return {
      title: title.value.trim(), text: text.value.trim(),
      date: event ? date.value.trim() : '', datePrecision: event && date.value.trim() ? precision.value : 'unknown',
      passageId: passage.value, targetId: event ? target.value : '',
    };
  }

  async function run(action, value) {
    if (busy) return;
    status.textContent = '';
    busy = true;
    form.setAttribute('aria-busy', 'true');
    sync();
    try {
      await action(value);
    } catch (error) {
      status.textContent = error.message;
    } finally {
      busy = false;
      form.removeAttribute('aria-busy');
      sync();
    }
  }
  form.addEventListener('input', sync);
  form.addEventListener('change', sync);
  if (sourceControls) passage.addEventListener('change', sync);
  form.onsubmit = event => {
    event.preventDefault();
    const value = values();
    if (!value.title || !value.text) {
      status.textContent = 'Enter a title and draft text.';
      (!value.title ? title : text).focus();
    } else if (value.date && (!/^\d{4}-\d{2}-\d{2}$/.test(value.date)
      || !Number.isFinite(Date.parse(value.date)) || new Date(value.date).toISOString().slice(0, 10) !== value.date)) {
      status.textContent = 'Enter a valid event date in YYYY-MM-DD format.';
      date.focus();
    } else if (value.passageId) {
      void run(onSave, value);
    }
  };
  question.onclick = () => {
    if (!title.reportValidity() || !text.reportValidity()) return;
    const value = values();
    if (!value.title || !value.text) {
      status.textContent = 'Enter a title and draft text.';
      (!value.title ? title : text).focus();
      return;
    }
    void run(onQuestion, { ...value, date: '', datePrecision: 'unknown', targetId: '' });
  };
  dismiss.onclick = () => { void run(onDismiss); };
  sync();
  return review;
}
