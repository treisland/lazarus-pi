import { extractionEventDate } from './watson-extraction.mjs';

const categories = [
  ['quote', 'Quotes', 'Quote'],
  ['person', 'People', 'Person'],
  ['location', 'Locations', 'Location'],
  ['event', 'Events', 'Event'],
];

function node(tag, text, className) {
  const result = document.createElement(tag);
  if (text !== undefined) result.textContent = text;
  if (className) result.className = className;
  return result;
}

function button(text, action, className) {
  const result = node('button', text, className);
  result.type = 'button';
  result.onclick = action;
  return result;
}

function field(text, control) {
  const label = node('label', text);
  control.setAttribute('aria-label', text);
  label.append(control);
  return label;
}

function sourceLocator(snapshot) {
  const locator = snapshot.locator || (snapshot.page ? 'Page ' + snapshot.page : snapshot.captureVersion ? 'Captured version' : 'Source excerpt');
  return Number.isFinite(Date.parse(snapshot.capturedAt))
    ? locator + ' · ' + new Date(snapshot.capturedAt).toLocaleString() : locator;
}

const modelKey = model => JSON.stringify([model.provider, model.model]);

export function mountWatsonExtraction({ listModels, extract, cancelExtraction, getExisting, onPromote, openSettings }) {
  const dialog = node('dialog', undefined, 'watson-extraction-dialog');
  dialog.id = 'watson-extraction-dialog';
  const heading = node('h2', 'Extract evidence with Watson');
  heading.id = 'watson-extraction-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  const header = node('header', undefined, 'watson-extraction-header');
  const title = node('p', undefined, 'watson-extraction-source-title');
  const privateBadge = node('span', 'Private case material', 'watson-extraction-private');
  privateBadge.hidden = true;
  const headingGroup = node('div');
  const source = node('div', undefined, 'watson-extraction-source');
  source.append(title, privateBadge);
  headingGroup.append(heading, source);
  header.append(headingGroup, button('Close', close));
  const body = node('div', undefined, 'watson-extraction-body');
  const status = node('p', undefined, 'watson-extraction-status');
  status.setAttribute('role', 'status');
  dialog.append(header, body, status);
  document.body.append(dialog);

  let session = null;
  const stillOpen = owner => session === owner && dialog.open;

  function report(text = '', state = '') {
    status.dataset.state = state;
    status.textContent = text;
  }

  function close() {
    const cancel = session?.phase === 'extracting';
    session = null;
    if (cancel && cancelExtraction) Promise.resolve().then(cancelExtraction).catch(() => {});
    if (dialog.open) dialog.close();
  }

  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  document.addEventListener('watson-models-changed', () => {
    if (dialog.open && session?.phase === 'setup') loadModels(session);
  });

  function show(snapshot) {
    if (dialog.open) return;
    const owner = {
      snapshot: { ...snapshot }, phase: 'setup', models: [], entries: [], current: null, model: '', place: false, loading: true,
    };
    session = owner;
    title.textContent = owner.snapshot.title;
    privateBadge.hidden = !owner.snapshot.private;
    renderSetup(owner);
    dialog.showModal();
    loadModels(owner);
  }

  function loadModels(owner) {
    const request = Symbol();
    owner.modelLoad = request;
    owner.loading = true;
    report('Checking configured models…');
    Promise.resolve().then(listModels).then(models => {
      if (!stillOpen(owner) || owner.modelLoad !== request || owner.phase !== 'setup') return;
      owner.loading = false;
      owner.models = models;
      if (!models.some(model => modelKey(model) === owner.model)) owner.model = models.length ? modelKey(models[0]) : '';
      renderSetup(owner);
      report(models.length ? '' : 'Connect a model in Watson settings to extract evidence.');
    }).catch(() => {
      if (!stillOpen(owner) || owner.modelLoad !== request || owner.phase !== 'setup') return;
      owner.loading = false;
      renderSetup(owner);
      report('Could not load Watson models. Refresh models to try again.', 'error');
    });
  }

  function renderSetup(owner) {
    const { snapshot } = owner;
    const setup = node('section', undefined, 'watson-extraction-setup');
    const scope = node('p', sourceLocator(snapshot) + ' · ' + snapshot.text.length.toLocaleString() + ' characters');
    const text = node('details', undefined, 'watson-extraction-disclosure');
    text.open = Boolean(body.querySelector('.watson-extraction-disclosure')?.open);
    const excerpt = node('pre', snapshot.text);
    excerpt.tabIndex = 0;
    excerpt.setAttribute('aria-label', 'Text to send');
    text.append(node('summary', 'View text Watson will receive'), excerpt);
    const provider = node('select');
    if (owner.models.length) {
      provider.replaceChildren(...owner.models.map(model => new Option(model.label, modelKey(model))));
      provider.value = owner.model;
    } else {
      provider.append(new Option(owner.loading ? 'Checking models…' : 'No model available', ''));
      provider.disabled = true;
    }
    provider.onchange = () => { owner.model = provider.value; };

    setup.append(node('h3', 'Source context'), scope);
    if (snapshot.truncated) setup.append(node('p', 'The supplied text is limited to the first 10,000 characters.'));
    if (snapshot.captureKind === 'headline') setup.append(node('p', 'This capture contains a headline. Results can only use the supplied text.'));
    if (snapshot.captureKind === 'excerpt') setup.append(node('p', 'This capture contains an excerpt. Results can only use the supplied text.'));
    setup.append(text, field('Model', provider), node('p', 'The selected model receives the text shown above.'));
    const controls = node('footer', undefined, 'watson-extraction-actions');
    const run = button('Extract evidence', async () => {
      const model = owner.models.find(item => modelKey(item) === provider.value);
      if (!model || owner.phase !== 'setup') return;
      owner.phase = 'extracting';
      provider.disabled = run.disabled = true;
      setup.setAttribute('aria-busy', 'true');
      report('Extracting evidence…');
      try {
        const result = await extract({ provider: model.provider, model: model.model, text: snapshot.text }, snapshot);
        if (!stillOpen(owner)) return;
        owner.entries = categories.flatMap(([kind]) => result.items
          .filter(item => item.kind === kind).map(item => ({ item, selected: false, targetId: '', done: false })));
        owner.current = owner.entries[0] ?? null;
        owner.phase = 'review';
        renderReview(owner);
        report(result.discarded ? result.discarded + (result.discarded === 1 ? ' unsupported proposal was omitted.' : ' unsupported proposals were omitted.') : '');
        body.querySelector('.watson-extraction-queue [aria-current="true"], .watson-extraction-empty')?.focus();
      } catch (error) {
        if (!stillOpen(owner)) return;
        owner.phase = 'setup';
        provider.disabled = run.disabled = false;
        setup.removeAttribute('aria-busy');
        report(error.message || 'Watson could not extract evidence. Try again.', 'error');
        run.focus();
      }
    }, 'primary');
    run.disabled = !owner.models.length;
    if (!owner.loading && !owner.models.length) {
      if (openSettings) controls.append(button('Open Watson settings…', openSettings));
      controls.append(button('Refresh models', () => {
        loadModels(owner);
        renderSetup(owner);
      }));
    }
    controls.append(run);
    body.replaceChildren(setup, controls);
  }

  function renderReview(owner) {
    const { snapshot, entries } = owner;
    if (!entries.length) {
      const empty = node('p', 'No supported evidence proposals were found.', 'watson-extraction-empty');
      empty.tabIndex = -1;
      const controls = node('footer', undefined, 'watson-extraction-actions');
      controls.append(button('Back to model selection', () => {
        owner.phase = 'setup';
        renderSetup(owner);
        report();
        body.querySelector('select')?.focus();
      }));
      body.replaceChildren(empty, controls);
      return;
    }

    const split = node('div', undefined, 'watson-extraction-split');
    const queue = node('div', undefined, 'watson-extraction-queue');
    queue.setAttribute('role', 'region');
    queue.setAttribute('aria-label', 'Evidence proposals');
    const detail = node('article', undefined, 'watson-extraction-detail');
    detail.setAttribute('aria-label', 'Selected proposal');
    split.append(queue, detail);

    const footer = node('footer', undefined, 'watson-extraction-actions');
    const place = node('input');
    place.type = 'checkbox';
    place.checked = owner.place;
    place.onchange = () => { owner.place = place.checked; };
    const selectedCount = node('span', undefined, 'watson-extraction-count');
    const add = button('Add to Evidence', async () => {
      const selected = entries.filter(entry => entry.selected && !entry.done);
      if (!selected.length || owner.phase !== 'review') return;
      owner.phase = 'promoting';
      for (const input of body.querySelectorAll('input, select')) input.disabled = true;
      add.disabled = true;
      report('Adding selected evidence…');
      try {
        const result = await onPromote(snapshot, selected.map(({ item, targetId }) => ({ item, targetId: targetId || null })), { place: owner.place });
        if (!stillOpen(owner)) return;
        for (const entry of selected) {
          entry.done = true;
          entry.selected = false;
        }
        const index = entries.indexOf(owner.current);
        if (owner.current?.done) owner.current = entries.slice(index + 1).find(entry => !entry.done)
          ?? entries.find(entry => !entry.done) ?? owner.current;
        owner.phase = 'review';
        renderReview(owner);
        const counts = [result.added && result.added + ' added', result.linked && result.linked + ' linked',
          result.placed && result.placed + ' placed on board'].filter(Boolean);
        report(counts.length ? counts.join(' · ') : 'These items are already in Evidence.', 'success');
        body.querySelector('.watson-extraction-queue [aria-current="true"]')?.focus();
      } catch (error) {
        if (!stillOpen(owner)) return;
        owner.phase = 'review';
        renderReview(owner);
        report(error.message || 'Could not add evidence. Review the selection and try again.', 'error');
        body.querySelector('.watson-extraction-actions .primary')?.focus();
      }
    }, 'primary');
    footer.append(selectedCount, field('Place on current board', place), add);

    const buttons = new Map();
    function updateActions() {
      const pending = entries.some(entry => !entry.done);
      const count = entries.filter(entry => entry.selected && !entry.done).length;
      selectedCount.textContent = pending ? count + ' selected' : 'All proposals reviewed';
      add.disabled = !count;
      place.disabled = !pending;
    }

    function showEntry(entry) {
      owner.current = entry;
      for (const [item, control] of buttons) {
        if (item === entry) control.setAttribute('aria-current', 'true');
        else control.removeAttribute('aria-current');
      }
      const { item } = entry;
      const category = categories.find(([kind]) => kind === item.kind)[2];
      detail.replaceChildren(node('p', category, 'watson-extraction-kind'), node('h3', item.title));
      if (item.kind === 'event') {
        const time = extractionEventDate(item, snapshot);
        detail.append(node('p', time.dateStart ? 'Event date: ' + (time.datePrecision === 'approximate' ? 'about ' : '') + time.dateStart : 'Event date unknown'));
      }
      detail.append(node('p', sourceLocator(snapshot), 'watson-extraction-locator'), node('blockquote', item.passage));
      if (entry.done) detail.append(node('p', 'Added to Evidence', 'watson-extraction-completed'));
      else if (item.kind === 'person' || item.kind === 'location') {
        const records = getExisting(snapshot, item.kind, item.title);
        if (records.length) {
          const target = node('select');
          target.replaceChildren(new Option('Create new evidence', ''), ...records.map(record => new Option(record.title, record.id)));
          target.value = entry.targetId;
          target.onchange = () => { entry.targetId = target.value; };
          detail.append(field('Link to existing evidence', target));
        }
      }
      detail.scrollTop = 0;
    }

    for (const [kind, label] of categories) {
      const items = entries.filter(entry => entry.item.kind === kind);
      if (!items.length) continue;
      const group = node('section', undefined, 'watson-extraction-group');
      group.append(node('h3', label));
      for (const entry of items) {
        const row = node('div', undefined, 'watson-extraction-row');
        const choice = node('input');
        choice.type = 'checkbox';
        choice.checked = entry.selected || entry.done;
        choice.disabled = entry.done;
        choice.setAttribute('aria-label', 'Select ' + entry.item.title);
        choice.onchange = () => { entry.selected = choice.checked; updateActions(); };
        const open = button(entry.item.title, () => {
          if (owner.phase === 'review') showEntry(entry);
        });
        buttons.set(entry, open);
        row.append(choice, open);
        if (entry.done) row.dataset.done = 'true';
        group.append(row);
      }
      queue.append(group);
    }
    queue.onkeydown = event => {
      if (!['ArrowUp', 'ArrowDown'].includes(event.key) || document.activeElement?.tagName !== 'BUTTON' || owner.phase !== 'review') return;
      const controls = [...buttons.values()];
      const index = controls.indexOf(document.activeElement);
      const next = controls[index + (event.key === 'ArrowDown' ? 1 : -1)];
      if (!next) return;
      event.preventDefault();
      next.focus();
      next.click();
    };
    body.replaceChildren(split, footer);
    showEntry(owner.current);
    updateActions();
  }

  return { show, close };
}
