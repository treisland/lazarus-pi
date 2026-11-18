import {previewPairs, relationshipTypes} from './bulk-relationships.mjs';

export function chooseBulkRelationships(project, boardId, {sides, claimOnly, title, mark}) {
  const cards = project.cards.filter(card => card.boardId === boardId);
  const idSet = new Set(sides.flat());
  const sections = project.sections.filter(section => section.boardId === boardId)
    .map(section => ({name: section.title, ids: cards.filter(card => card.sectionId === section.id &&
      !idSet.has(card.id)).map(card => card.id)})).filter(section => section.ids.length);
  const targets = [
    ...sections,
    ...cards.filter(card => !idSet.has(card.id)).map(card => ({name: title(card.id), ids: [card.id]}))
  ];
  const fixed = sides.length === 2;
  let from = fixed ? sides[0] : sides.flat();
  let to = fixed ? sides[1] : [];
  let targetIndex = -1, swapped = false, pairs = [];
  let checked = new Set();
  const dialog = document.createElement('dialog');
  dialog.className = 'bulk-relationship-dialog';
  dialog.setAttribute('aria-labelledby', 'bulk-relationship-title');
  dialog.innerHTML = `
    <form>
      <h2 id="bulk-relationship-title"></h2>
      <label>Relationship <select name="type"></select></label>
      <label hidden>Custom relationship <input name="custom" maxlength="100"></label>
      <label hidden><input type="checkbox" name="symmetric"> Works both ways</label>
      <label>Pairing scope <select name="scope"><option value="between">Between sides</option><option value="within">Within selected cards</option></select></label>
      <label><input type="checkbox" name="sameSide"> Use both selections as sources</label>
      <label>Choose target <select name="target"></select></label>
      <div class="bulk-sides"><p data-sides></p><button type="button" name="swap">Swap sides</button></div>
      <label>Pairings <select name="pairing"><option value="all">All eligible pairs</option><option value="manual">Choose pairs</option></select></label>
      <p role="status" data-summary></p>
      <fieldset data-pairs><legend>Preview pairings</legend><div></div></fieldset>
      <label><input type="checkbox" name="makeClaim"> Create one claim for these connections</label>
      <fieldset data-claim>
        <legend>Claim</legend>
        <label>Statement <textarea name="statement" maxlength="20000"></textarea></label>
        <label>Certainty <select name="certainty"><option>unverified</option><option>confirmed</option><option>disputed</option></select></label>
        <label>Date or period <input name="period" maxlength="200"></label>
        <label>Source <select name="sourceId"></select></label>
        <label>Source locator <input name="locator" maxlength="2000"></label>
      </fieldset>
      <p role="alert" data-error hidden></p>
      <div class="bulk-dialog-actions"><button type="button" name="cancel">Cancel</button><button type="submit" class="primary">Save</button></div>
    </form>`;
  const form = dialog.querySelector('form');
  const field = name => form.elements.namedItem(name);
  const node = selector => dialog.querySelector(selector);
  const option = (select, label, value) => select.add(new Option(label, value));
  node('h2').textContent = claimOnly ? 'Create claim' : fixed ? 'Connect selected sides' : 'Connect to';
  if (claimOnly) option(field('type'), 'Group claim', 'group');
  relationshipTypes.forEach((type, index) => option(field('type'), type.label, index));
  option(field('type'), 'Custom relationship', 'custom');
  option(field('target'), 'Choose a card or section', '');
  targets.forEach((target, index) => option(field('target'), target.name, index));
  option(field('sourceId'), 'No source selected', '');
  project.sources.filter(source => !source.privateNoteId)
    .forEach(source => option(field('sourceId'), source.title, source.id));
  field('makeClaim').checked = claimOnly;
  field('makeClaim').closest('label').hidden = claimOnly;
  // Default to a target for employment and to manual selection for roommates.
  field('scope').value = 'between';
  const settings = () => field('type').value === 'custom'
    ? {label: field('custom').value.trim(), directed: !field('symmetric').checked}
    : field('type').value === 'group' ? {label: 'Group claim', directed: false} : relationshipTypes[Number(field('type').value)];
  const within = () => field('scope').value === 'within';
  const accepted = () => pairs.filter(pair => field('pairing').value === 'all' || checked.has(pair.id));

  function summary() {
    const chosen = accepted();
    const existing = chosen.filter(pair => pair.existing).length;
    node('[data-summary]').textContent = claimOnly ? '' :
      chosen.length - existing + ' new · ' + existing + ' already exist';
  }

  function refresh({reset = false} = {}) {
    const custom = field('type').value === 'custom';
    field('custom').closest('label').hidden = !custom;
    field('symmetric').closest('label').hidden = !custom;
    const settingsNow = settings();
    const internal = within();
    const pool = sides.flat();
    const split = fixed && !field('sameSide').checked;
    const source = split ? sides[0] : pool;
    const target = split ? sides[1] : targets[targetIndex]?.ids || [];
    [from, to] = internal ? [pool, []] : swapped ? [target, source] : [source, target];
    field('scope').closest('label').hidden = claimOnly || settingsNow.directed || pool.length < 2;
    field('sameSide').closest('label').hidden = claimOnly || !fixed || internal;
    field('target').closest('label').hidden = claimOnly || split || internal;
    field('swap').hidden = claimOnly || !settingsNow.directed || !from.length || !to.length;
    field('pairing').closest('label').hidden = claimOnly;
    node('[data-pairs]').hidden = claimOnly;
    node('[data-claim]').hidden = !field('makeClaim').checked;
    field('statement').required = field('makeClaim').checked;
    const names = ids => ids.map(title).join(', ');
    node('[data-sides]').textContent = claimOnly || internal ? names(pool) :
      names(from) + (settingsNow.directed ? ' → ' : ' ↔ ') + (names(to) || 'Choose a target');
    mark(claimOnly ? pool : from, to);
    const tooMany = !claimOnly && from.length * (internal ? from.length : to.length) > 10000;
    pairs = claimOnly || tooMany ? [] : previewPairs(project, boardId, from, to, {...settingsNow, within: internal});
    if (reset) checked = new Set();
    const list = node('[data-pairs] div');
    list.replaceChildren();
    if (tooMany) list.textContent = 'Choose smaller sides to preview the connections.';
    else if (!pairs.length) list.textContent = internal ? 'No eligible pairs.' : 'Choose two different sides.';
    const manual = field('pairing').value === 'manual';
    for (const pair of pairs) {
      const row = document.createElement(manual ? 'label' : 'p');
      if (manual) {
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = checked.has(pair.id);
        checkbox.onchange = () => {
          if (checkbox.checked) checked.add(pair.id);
          else checked.delete(pair.id);
          summary();
        };
        row.append(checkbox);
      }
      row.append(title(pair.from) + (settingsNow.directed ? ' → ' : ' ↔ ') + title(pair.to) +
        (pair.existing ? ' · Already exists' : ''));
      list.append(row);
    }
    summary();
  }

  return new Promise(resolve => {
    let result = null;
    const changeType = () => {
      const {directed} = settings();
      if (directed) field('scope').value = 'between';
      else if (!fixed && sides.flat().length > 1) field('scope').value = 'within';
      field('pairing').value = directed ? 'all' : 'manual';
      swapped = false;
      refresh({reset: true});
    };
    field('type').onchange = field('symmetric').onchange = changeType;
    field('custom').oninput = () => refresh();
    field('scope').onchange = field('sameSide').onchange = () => { swapped = false; refresh({reset: true}); };
    field('target').onchange = () => {
      targetIndex = field('target').value === '' ? -1 : Number(field('target').value);
      swapped = false;
      refresh({reset: true});
    };
    field('swap').onclick = () => { swapped = !swapped; refresh({reset: true}); };
    field('pairing').onchange = field('makeClaim').onchange = () => refresh();
    field('cancel').onclick = () => dialog.close();
    form.onsubmit = event => {
      event.preventDefault();
      const {label, directed} = settings();
      const chosen = accepted();
      const statement = field('statement').value.trim();
      const makeClaim = field('makeClaim').checked;
      const error = !label ? 'Enter a relationship label.' :
        makeClaim && !statement ? 'Enter a claim statement.' :
        !claimOnly && !chosen.length ? 'Choose at least one pair.' :
        !makeClaim && chosen.every(pair => pair.existing) ? 'These connections already exist.' : '';
      if (error) {
        node('[data-error]').textContent = error;
        node('[data-error]').hidden = false;
        return;
      }
      const {certainty, period, sourceId, locator} = Object.fromEntries(new FormData(form));
      const subjectIds = claimOnly ? sides.flat() : [...new Set(chosen.flatMap(pair => [pair.from, pair.to]))];
      result = {label, directed, pairs: chosen, claim: makeClaim ? {
        statement, certainty, period, sourceId, locator, subjects: subjectIds.map(title)
      } : null};
      dialog.close();
    };
    dialog.addEventListener('close', () => {
      dialog.remove();
      mark([], []);
      resolve(result);
    }, {once: true});
    document.body.append(dialog);
    refresh();
    dialog.showModal();
  });
}
