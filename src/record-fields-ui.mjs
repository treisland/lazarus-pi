import {
  RECORD_FIELD_SCOPES, createFieldOption, createRecordField, fieldsForRecord, mergeFieldOptions,
  renameFieldOption, renameRecordField, retireFieldOption, setRecordField, setRecordReviewStatus,
} from './record-fields.mjs';

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, action, className) {
  const control = element('button', text, className);
  control.type = 'button';
  control.onclick = action;
  return control;
}

function label(text, control) {
  const field = element('label', text);
  control.setAttribute('aria-label', text);
  field.append(control);
  return field;
}

function options(choices, value) {
  const control = element('select');
  control.replaceChildren(...choices.map(([id, title]) => new Option(title, id)));
  control.value = value;
  return control;
}

function nameField(value = '') {
  const control = element('input');
  control.type = 'text';
  control.required = true;
  control.maxLength = 100;
  control.value = value;
  return control;
}

function submit(text, form, onSubmit, prominent = true) {
  const control = element('button', text, prominent ? 'primary' : undefined);
  control.type = 'submit';
  form.onsubmit = event => { event.preventDefault(); onSubmit(); };
  return control;
}

const optionLabel = option => option.name + (option.retired ? ' (retired)' : '');
const reviewStatuses = [['unreviewed', 'Unreviewed'], ['reviewed', 'Reviewed']];
const fieldModes = [['single', 'Single select'], ['multiple', 'Multi-select']];
const modeLabel = mode => fieldModes.find(([id]) => id === mode)?.[1] || '';
const scopes = () => Object.entries(RECORD_FIELD_SCOPES);

export function mountRecordFields({ getProject, apply }) {
  const dialog = element('dialog', undefined, 'record-fields-dialog');
  dialog.id = 'record-fields-dialog';
  const heading = element('h2', 'Custom fields');
  heading.id = 'record-fields-dialog-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  const header = element('header', undefined, 'record-fields-header');
  const status = element('p', undefined, 'record-fields-status');
  status.setAttribute('role', 'status');
  const workspace = element('div', undefined, 'record-fields-workspace');
  const list = element('div', undefined, 'record-fields-list');
  const editor = element('section', undefined, 'record-fields-editor');
  list.setAttribute('role', 'region');
  list.setAttribute('aria-label', 'Field definitions');
  workspace.append(list, editor);
  header.append(heading, button('Close', () => dialog.close()));
  dialog.append(header, workspace, status);
  document.body.append(dialog);

  let fieldId = '', optionId = '', creating = false, ownerId = null;
  function report(text = '', state = '') {
    status.dataset.state = state;
    status.textContent = text;
  }

  function update(change, message, target) {
    try {
      if (getProject().id !== ownerId) throw Error('The case changed. Reopen custom fields.');
      apply(change);
      paint();
      report(message, 'success');
      dialog.querySelector(target)?.focus();
    } catch (error) {
      report(error.message, 'error');
    }
  }

  function openManager() {
    if (dialog.open) return;
    const project = getProject();
    ownerId = project.id;
    fieldId = project.recordFields?.[0]?.id || '';
    optionId = '';
    creating = false;
    report();
    paint();
    dialog.showModal();
    list.querySelector('.record-field-new')?.focus();
  }

  function selectField(id) {
    fieldId = id;
    optionId = '';
    creating = false;
    report();
    paint();
    list.querySelector('[aria-current="true"]')?.focus();
  }

  function paint() {
    const fields = getProject().recordFields || [];
    const current = fields.find(field => field.id === fieldId);
    const start = button('New field', () => {
      creating = true;
      report();
      paint();
      editor.querySelector('input')?.focus();
    }, creating ? 'record-field-new' : 'primary record-field-new');
    if (creating) start.setAttribute('aria-current', 'true');
    list.replaceChildren(start);
    for (const field of fields) {
      const item = button('', () => selectField(field.id), 'record-field-row');
      if (field === current && !creating) item.setAttribute('aria-current', 'true');
      item.append(element('strong', field.name), element('small', RECORD_FIELD_SCOPES[field.scope] + ' · ' + modeLabel(field.mode)));
      list.append(item);
    }
    editor.replaceChildren();
    if (creating) newFieldForm();
    else if (current) fieldEditor(current);
    else editor.append(element('p', 'Add a field to capture the same information across records of one type.'));
  }

  function newFieldForm() {
    const form = element('form', undefined, 'record-fields-form');
    const name = nameField();
    const scope = options(scopes(), scopes()[0]?.[0]);
    const mode = options(fieldModes, 'single');
    form.append(element('h3', 'New field'), label('Field name', name), label('Record type', scope), label('Selection type', mode),
      submit('Create field', form, () => update(project => {
        const field = createRecordField(project, { name: name.value, scope: scope.value, mode: mode.value });
        fieldId = field.id;
        optionId = '';
        creating = false;
      }, 'Field created.', '.record-field-new-option')));
    editor.append(form);
  }

  function fieldEditor(field) {
    const form = element('form', undefined, 'record-fields-inline');
    const name = nameField(field.name);
    form.append(label('Field name', name), submit('Save name', form, () => update(project => {
      renameRecordField(project, field.id, name.value);
    }, 'Field name saved.', '.record-fields-editor input'), false));
    editor.append(element('h3', field.name), element('p', RECORD_FIELD_SCOPES[field.scope] + ' · ' + modeLabel(field.mode)), form);

    const add = element('form', undefined, 'record-fields-inline');
    const optionName = nameField();
    optionName.className = 'record-field-new-option';
    add.append(label('New option name', optionName), submit('Add option', add, () => update(project => {
      optionId = createFieldOption(project, field.id, optionName.value).id;
    }, 'Option added.', '.record-field-new-option')));
    editor.append(element('h3', 'Options'), add);
    if (!field.options.length) return;
    const choices = element('div', undefined, 'record-field-options');
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Field options');
    for (const option of field.options) {
      const control = button(optionLabel(option), () => {
        optionId = option.id;
        report();
        paint();
        editor.querySelector('[aria-current="true"]')?.focus();
      });
      if (option.id === optionId) control.setAttribute('aria-current', 'true');
      choices.append(control);
    }
    editor.append(choices);
    const selected = field.options.find(option => option.id === optionId);
    if (selected) optionEditor(field, selected);
  }

  function optionEditor(field, option) {
    const section = element('section', undefined, 'record-field-option-editor');
    const rename = element('form', undefined, 'record-fields-inline');
    const name = nameField(option.name);
    rename.append(label('Option name', name), submit('Save option name', rename, () => update(project => {
      renameFieldOption(project, field.id, option.id, name.value);
    }, 'Option name saved.', '.record-field-option-editor input'), false));
    const retire = button(option.retired ? 'Restore option' : 'Retire option', () => update(project => {
      retireFieldOption(project, field.id, option.id, !option.retired);
    }, option.retired ? 'Option restored.' : 'Option retired. Existing selections are kept.', '.record-field-options [aria-current="true"]'));
    section.append(rename, retire);

    const targets = field.options.filter(other => other.id !== option.id && !other.retired);
    if (targets.length) {
      const merge = element('form', undefined, 'record-fields-inline');
      const destination = options([['', 'Choose an option'], ...targets.map(other => [other.id, other.name])], '');
      destination.required = true;
      const mergeButton = submit('Merge option', merge, () => update(project => {
        mergeFieldOptions(project, field.id, option.id, destination.value);
        optionId = destination.value;
      }, 'Option selections merged.', '.record-field-options [aria-current="true"]'), false);
      mergeButton.disabled = true;
      destination.onchange = () => { mergeButton.disabled = !destination.value; };
      merge.append(label('Merge into', destination), mergeButton);
      section.append(merge, element('p', 'Existing selections move to the chosen option. The original option is removed.'));
    }
    editor.append(section);
  }

  function render(kind, id) {
    const project = getProject();
    const record = (kind === 'source' ? project.sources : project.evidence).find(item => item.id === id);
    if (!record) return null;
    const area = element('section', undefined, 'inspector-block record-fields-inspector');
    area.setAttribute('aria-label', 'Record fields');
    area.dataset.recordFieldsId = id;
    area.dataset.recordFieldsKind = kind;
    const feedback = element('p', undefined, 'record-fields-value-status');
    feedback.setAttribute('role', 'status');
    const updateValue = (control, change, reset) => {
      const restoreFocus = document.activeElement === control;
      try {
        if (getProject().id !== project.id) throw Error('The case changed. Reopen the record.');
        apply(change);
        feedback.textContent = '';
        if (restoreFocus && !control.isConnected) {
          const selector = '[data-record-fields-id="' + CSS.escape(id) + '"][data-record-fields-kind="' + kind + '"]';
          const input = '[data-record-field-focus="' + CSS.escape(control.dataset.recordFieldFocus) + '"]';
          [...document.querySelectorAll(selector + ' ' + input)].find(node => node.getClientRects().length)?.focus({ preventScroll: true });
        }
      }
      catch (error) { reset(); feedback.textContent = error.message; }
    };
    const review = options(reviewStatuses, record.reviewStatus || 'unreviewed');
    review.dataset.recordFieldFocus = 'review';
    review.onchange = () => updateValue(review, p => setRecordReviewStatus(p, kind, id, review.value), () => {
      review.value = record.reviewStatus || 'unreviewed';
    });
    area.append(label('Review status', review));
    const fields = fieldsForRecord(project, record, kind);
    if (fields.length) area.append(element('h3', 'Custom fields'));
    for (const field of fields) {
      const assigned = record.fieldValues?.[field.id] || [];
      const choices = field.options.filter(option => !option.retired || assigned.includes(option.id));
      if (field.mode === 'single') {
        const control = options([['', 'No selection'], ...choices.map(option => [option.id, optionLabel(option)])], assigned[0] || '');
        control.dataset.recordFieldFocus = field.id;
        for (const option of choices.filter(option => option.retired)) {
          [...control.options].find(choice => choice.value === option.id).disabled = true;
        }
        control.onchange = () => updateValue(control, p => setRecordField(p, kind, id, field.id, control.value ? [control.value] : []), () => {
          control.value = assigned[0] || '';
        });
        area.append(label(field.name, control));
      } else {
        const group = element('fieldset', undefined, 'record-fields-multiple');
        group.append(element('legend', field.name));
        for (const option of choices) {
          const check = element('input');
          check.type = 'checkbox';
          check.value = option.id;
          check.dataset.recordFieldFocus = field.id + '/' + option.id;
          check.checked = assigned.includes(option.id);
          const row = label(optionLabel(option), check);
          row.className = 'record-fields-check';
          check.onchange = () => updateValue(check, p => {
            const selected = [...group.querySelectorAll('input:checked')].map(item => item.value);
            setRecordField(p, kind, id, field.id, selected);
          }, () => { check.checked = assigned.includes(option.id); });
          group.append(row);
        }
        if (!choices.length) group.append(element('p', 'No active options'));
        area.append(group);
      }
    }
    area.append(button('Manage custom fields…', openManager), feedback);
    return area;
  }

  function renderFilters(kind, filter, onChange) {
    const area = element('div', undefined, 'record-fields-filters');
    area.setAttribute('role', 'group');
    area.setAttribute('aria-label', 'Record filters');
    area.dataset.recordFilterKind = kind;
    const changeFilter = (control, patch) => {
      const restoreFocus = document.activeElement === control;
      onChange(patch);
      if (restoreFocus && !control.isConnected) {
        const selector = '[data-record-filter-kind="' + kind + '"] [data-record-filter-input="' + control.dataset.recordFilterInput + '"]';
        [...document.querySelectorAll(selector)].find(node => node.getClientRects().length)?.focus({ preventScroll: true });
      }
    };
    const review = options([['', 'Any review status'], ...reviewStatuses], filter.reviewStatus || '');
    review.dataset.recordFilterInput = 'review';
    review.onchange = () => changeFilter(review, { reviewStatus: review.value });
    area.append(label('Review status', review));
    const fields = (getProject().recordFields || []).filter(field => (field.scope === 'source') === (kind === 'source'));
    if (!fields.length) return area;
    const field = options([['', 'Any field'], ...fields.map(item => [item.id, item.name + ' · ' + RECORD_FIELD_SCOPES[item.scope]])], filter.fieldId || '');
    field.dataset.recordFilterInput = 'field';
    field.onchange = () => changeFilter(field, { fieldId: field.value, optionId: '' });
    const current = fields.find(item => item.id === filter.fieldId);
    const option = options([['', current ? 'Any option' : 'Choose a field'], ...(current?.options || [])
      .map(item => [item.id, optionLabel(item)])], filter.optionId || '');
    option.disabled = !current;
    option.dataset.recordFilterInput = 'option';
    option.onchange = () => changeFilter(option, { optionId: option.value });
    area.append(label('Custom field', field), label('Field option', option));
    return area;
  }

  return { openManager, close: () => { if (dialog.open) dialog.close(); }, render, renderFilters };
}
