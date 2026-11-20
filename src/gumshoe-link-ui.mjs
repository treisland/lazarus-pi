import { connectionEvidenceText, connectionModelInput, gumshoeConnectionContext } from './gumshoe-connections-board.mjs';

export function mountGumshoeConnections({ view, desktop, getContext, getProvider, includePrivate, isVisible, isBusy, apply, preview }) {
  const find = selector => view.querySelector(selector);
  const generate = find('[data-analyze-links]'), cancel = find('[data-cancel-links]'), commit = find('[data-apply-links]');
  const results = find('[data-link-results]'), footer = find('[data-link-footer]'), status = find('[data-link-status]');
  let mode = 'new', pending, review, contextKey;
  function clear() {
    review = undefined;
    results.replaceChildren();
    footer.hidden = true;
    status.textContent = '';
    preview([]);
  }
  function refresh() {
    const context = getContext(), { origin, candidates } = gumshoeConnectionContext(context, mode, includePrivate());
    const key = JSON.stringify([context.project.id, context.boardId, origin?.id, mode, getProvider(), includePrivate()]);
    if (contextKey !== key) { contextKey = key; clear(); }
    find('[data-connection-card]').textContent = origin?.title || 'Select an evidence card';
    find('[data-link-scope]').textContent = !origin ? 'Select one card on the board to get started.'
      : candidates.length ? candidates.length + ' candidate' + (candidates.length === 1 ? '' : 's') + ' on this board · ' + (getProvider() || 'Choose a model in settings')
      : mode === 'new' ? 'There are no unlinked candidates in this context.' : 'There are no direct, editable links for this card. Claim-backed links are reviewed in Claims.';
    generate.disabled = !origin || !candidates.length || !getProvider() || Boolean(pending) || isBusy();
    if (review) preview(isVisible() ? review.rows.filter(row => !row.existing).map(row => [review.origin, row.target]) : []);
    return { context, origin, candidates };
  }
  for (const button of view.querySelectorAll('[data-link-mode]')) button.onclick = () => {
    mode = button.dataset.linkMode;
    for (const sibling of view.querySelectorAll('[data-link-mode]')) sibling.setAttribute('aria-pressed', String(button === sibling));
    refresh();
  };
  function render({ rows }) {
    const heading = document.createElement('h3');
    heading.textContent = mode === 'existing' ? 'Suggested revisions' : 'Suggested connections';
    results.replaceChildren(heading);
    for (const row of rows) {
      const item = document.createElement('article');
      item.className = 'gumshoe-draft gumshoe-link-proposal';
      const label = document.createElement('label'), choose = document.createElement('input');
      choose.type = 'checkbox';
      label.append(choose, ' ', row.title);
      const detail = document.createElement('p');
      detail.textContent = (row.existing ? (row.existing.label || 'Unlabeled') + ' → ' : '') + row.label + ' · ' + row.reason;
      const quote = document.createElement('blockquote');
      quote.textContent = row.quote;
      const relationship = document.createElement('small');
      relationship.className = 'gumshoe-link-relationship';
      relationship.textContent = row.relationshipType.replace('-', ' ');
      item.append(label, relationship, detail, quote);
      row.chosen = () => choose.checked;
      if (row.existing) {
        const action = document.createElement('select');
        action.setAttribute('aria-label', 'Change for ' + row.title);
        action.append(new Option('Revise link', 'revise'), new Option('Remove link', 'remove'));
        action.onchange = () => { row.action = action.value; };
        item.append(action);
      }
      choose.onchange = () => { commit.disabled = !rows.some(item => item.chosen()); };
      results.append(item);
    }
    footer.hidden = !rows.length;
    commit.disabled = true;
    status.textContent = rows.length ? 'Review the evidence and select changes to apply.' : 'No supported changes found.';
  }
  generate.onclick = async () => {
    if (pending || isBusy()) return;
    const { context, origin, candidates } = refresh();
    if (!origin || !candidates.length || !getProvider()) return;
    clear();
    const operation = { key: contextKey };
    pending = operation;
    cancel.hidden = false;
    refresh();
    status.textContent = 'Reviewing evidence…';
    try {
      const { links } = await desktop.runGumshoe({ mode: 'connections', provider: getProvider(), ...connectionModelInput({ origin, candidates }) });
      if (pending !== operation || contextKey !== operation.key) return;
      const rows = links.flatMap(link => {
        const target = candidates[Number(link.ref.slice(1)) - 1];
        return target ? [{ ...link, title: target.card.title, target: target.card.id, targetText: connectionEvidenceText(target.card), originText: connectionEvidenceText(origin), existing: target.edge && structuredClone(target.edge) }] : [];
      });
      review = { caseId: context.project.id, boardId: context.boardId, origin: origin.id, rows };
      render(review);
    } catch (error) {
      if (pending === operation && contextKey === operation.key) status.textContent = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
    } finally {
      if (pending === operation) { pending = undefined; cancel.hidden = true; refresh(); }
    }
  };
  cancel.onclick = () => void desktop.cancelGumshoe().catch(error => { status.textContent = error.message; });
  commit.onclick = () => {
    if (!review) return;
    const selected = review.rows.filter(row => row.chosen()).map(({ chosen, ...row }) => row);
    if (!selected.length) return;
    try {
      apply(review, selected);
      const ids = new Set(selected.map(row => row.ref));
      review.rows = review.rows.filter(row => !ids.has(row.ref));
      render(review);
      status.textContent = 'Saved ' + selected.length + (selected.length === 1 ? ' connection change.' : ' connection changes.');
      refresh();
    } catch (error) { status.textContent = error.message; }
  };
  return {
    refresh, busy: () => Boolean(pending),
    reset: () => {
      if (pending) void desktop.cancelGumshoe().catch(() => {});
      pending = undefined;
      cancel.hidden = true;
      view.querySelector('[data-link-mode=new]').click();
      clear();
    },
  };
}
