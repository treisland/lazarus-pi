import { createSavedBriefing, maxBriefings } from './gumshoe-briefings-model.mjs';

export function mountBriefingLibrary({ host, element, getProject, update, mountPreview, newBriefing }) {
  let selectedId, controller, renderedRecords, busy = false;
  const empty = [];
  const button = (label, action) => {
    const node = element('button', label);
    node.type = 'button';
    node.onclick = action;
    return node;
  };
  const header = element('header', '', 'watson-library-header');
  const create = button('New briefing', newBriefing);
  header.append(element('h3', 'Case briefings'), create);
  const grid = element('div', '', 'watson-library-grid');
  const list = element('nav', '', 'watson-library-list');
  list.setAttribute('aria-label', 'Saved briefings');
  const detail = element('section', '', 'watson-library-detail');
  const status = element('p', '', 'watson-library-status');
  status.setAttribute('role', 'status');
  grid.append(list, detail);
  host.append(header, status, grid);

  function render(force = false) {
    if (host.hidden) return;
    const records = getProject().briefings || empty;
    if (!force && renderedRecords === records) return;
    renderedRecords = records;
    controller?.close(false);
    controller = undefined;
    const ordered = [...records].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    const selected = ordered.find(record => record.id === selectedId) || ordered[0];
    selectedId = selected?.id;
    list.replaceChildren();
    detail.replaceChildren();
    for (const item of ordered) {
      const row = button(item.title, () => {
        selectedId = item.id;
        status.textContent = '';
        render(true);
        list.querySelector('[aria-current=true]')?.focus();
      });
      row.setAttribute('aria-current', String(item === selected));
      list.append(row);
    }
    if (!selected) {
      detail.append(element('p', 'Save a completed Watson reply to keep its cards and evidence here.'));
      return;
    }
    const title = element('h3', selected.title);
    const updated = element('time', new Date(selected.updatedAt).toLocaleString());
    updated.dateTime = selected.updatedAt;
    const actions = element('div', '', 'watson-controls');
    const rename = button('Rename', () => { form.hidden = false; name.focus(); name.select(); });
    const duplicate = button('Duplicate', () => {
      const now = new Date().toISOString();
      const id = crypto.randomUUID();
      const copy = { ...structuredClone(selected), id, title: selected.title.slice(0, 193).trimEnd() + ' (copy)', createdAt: now, updatedAt: now };
      void change([...records, copy], id, 'Briefing duplicated.');
    });
    duplicate.disabled = records.length >= maxBriefings;
    const remove = button('Delete', () => {
      if (confirm('Delete “' + selected.title + '” from this case?')) {
        void change(records.filter(item => item !== selected), undefined, 'Briefing deleted.');
      }
    });
    actions.append(rename, duplicate, remove);
    const form = element('form', '', 'watson-rename-form');
    form.hidden = true;
    const field = element('label', 'Briefing title');
    const name = element('input');
    name.required = true;
    name.maxLength = 200;
    name.value = selected.title;
    field.append(name);
    const submit = element('button', 'Save title');
    submit.type = 'submit';
    form.append(field, submit, button('Cancel', () => { form.hidden = true; rename.focus(); }));
    form.onsubmit = event => {
      event.preventDefault();
      const value = name.value.trim();
      if (!value) { status.textContent = 'Enter a briefing title.'; name.focus(); return; }
      if (value === selected.title) { form.hidden = true; rename.focus(); return; }
      const refreshed = { ...selected, title: value, updatedAt: new Date().toISOString() };
      void change(records.map(item => item === selected ? refreshed : item), selected.id, 'Briefing renamed.');
    };
    const preview = element('article', '', 'watson-library-preview');
    detail.append(title, updated, actions, form, preview);
    controller = mountPreview(preview, selected);
    controller?.open();
  }

  async function change(next, id, message) {
    if (busy) return;
    busy = true;
    const caseId = getProject().id;
    const previous = selectedId;
    selectedId = id;
    try {
      await update(caseId, next);
      if (getProject().id === caseId) status.textContent = message;
    } catch (error) {
      if (getProject().id === caseId) {
        selectedId = previous;
        status.textContent = error.message;
      }
    } finally {
      busy = false;
      if (getProject().id === caseId) {
        render(true);
        (list.querySelector('[aria-current=true]') || create).focus();
      }
    }
  }

  async function save(input) {
    const project = getProject();
    const records = project.briefings || empty;
    if (records.length >= maxBriefings) throw Error('This case has reached the saved briefing limit.');
    const briefing = createSavedBriefing(input);
    await update(project.id, [...records, briefing]);
    if (getProject().id === project.id) {
      selectedId = briefing.id;
      status.textContent = 'Briefing saved to this case.';
      return briefing.id;
    }
  }

  function reset() {
    controller?.close(false);
    controller = undefined;
    renderedRecords = undefined;
    selectedId = undefined;
    status.textContent = '';
    list.replaceChildren();
    detail.replaceChildren();
  }

  return { render, save, reset };
}
