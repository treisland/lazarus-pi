import { connectionEvidenceText, connectionModelInput, gumshoeConnectionContext } from './gumshoe-connections-board.mjs';
import { labelWithIcon } from './icons.mjs';

export function mountGumshoeConnections({ view, desktop, getContext, getProvider, includePrivate, isVisible, isBusy, onReviewChanged, apply, preview }) {
  const find = selector => view.querySelector(selector);
  const generate = find('[data-analyze-links]'), cancel = find('[data-cancel-links]'), commit = find('[data-apply-links]');
  const results = find('[data-link-results]'), footer = find('[data-link-footer]'), status = find('[data-link-status]');
  labelWithIcon(find('[data-link-mode=new]'), 'suggestLink');
  labelWithIcon(find('[data-link-mode=existing]'), 'reviewLink');
  labelWithIcon(commit, 'cardsCheck');
  let mode = 'new', pending, review, contextKey;
  function clear() {
    review = undefined;
    results.replaceChildren();
    footer.hidden = true;
    status.textContent = '';
    preview([]);
    onReviewChanged();
  }
  function refresh() {
    const context = getContext(), { origin, origins, candidates, privateExcluded } = gumshoeConnectionContext(context, mode, includePrivate());
    const key = JSON.stringify([context.project.id, context.boardId, context.selectedKind, context.selection, origins.map(card => card.id), mode, getProvider(), includePrivate()]);
    if (contextKey !== key) { contextKey = key; clear(); }
    find('[data-connection-card]').textContent = origins.length > 1 ? origins.length + ' evidence cards' : origin?.title || 'Select evidence';
    find('[data-link-scope]').textContent = !origin ? 'Select cards on the board. Shift-click to add cards to the selection.'
      : candidates.length ? candidates.length + ' candidate' + (candidates.length === 1 ? '' : 's') + (origins.length > 1 ? ' within the selection' : ' on this board')
      : mode === 'new' ? 'There are no unlinked candidates in this context.' : 'No existing connections in this selection.';
    if (privateExcluded) find('[data-link-scope]').textContent += ' Private candidates are hidden. Change this in Evidence.';
    const actionLabel = mode === 'existing' ? 'Review connections' : 'Suggest connections';
    if (generate.textContent !== actionLabel || !generate.querySelector('svg')) {
      labelWithIcon(generate, mode === 'existing' ? 'reviewLink' : 'suggestLink', actionLabel);
    }
    generate.disabled = !candidates.length || (mode === 'new' && !getProvider()) || Boolean(pending) || isBusy();
    view.classList.toggle('gumshoe-review-running', Boolean(pending));
    if (review) preview(isVisible() ? review.rows.filter(row => !row.existing).map(row => [row.origin, row.target]) : []);
    return { context, origin, origins, candidates };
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
    function updateApply() {
      commit.disabled = !rows.some(item => item.chosen());
      find('#gumshoe-link-apply-reason').textContent = commit.disabled ? 'Select a connection change to apply.' : '';
    }
    for (const row of rows) {
      const item = document.createElement('article');
      item.className = 'gumshoe-draft gumshoe-link-proposal';
      const label = document.createElement('label'), choose = document.createElement('input');
      choose.type = 'checkbox';
      choose.disabled = row.readonly || Boolean(row.existing && !row.action);
      label.append(choose, ' ', row.title);
      const detail = document.createElement('p');
      detail.textContent = !row.label ? (row.existing.label || 'Unlabeled') + ' · ' + row.reason : (row.existing ? (row.existing.label || 'Unlabeled') + ' → ' : '') + row.label + ' · ' + row.reason;
      const quote = document.createElement('blockquote');
      quote.textContent = row.quote;
      const relationship = document.createElement('small');
      relationship.className = 'gumshoe-link-relationship';
      relationship.textContent = row.relationshipType?.replace('-', ' ') || '';
      item.append(label, relationship, detail, quote);
      if (row.readonly) item.append('Edit this claim-linked or branched relationship on the board.');
      row.chosen = () => choose.checked;
      if (row.existing && !row.readonly) {
        const action = document.createElement('select');
        action.setAttribute('aria-label', 'Change for ' + row.title);
        action.append(new Option('Keep current link', ''));
        if (row.label) action.append(new Option('Revise link', 'revise'));
        action.append(new Option('Remove link', 'remove'));
        action.value = row.action || '';
        action.onchange = () => {
          row.action = action.value;
          choose.disabled = !row.action;
          if (choose.disabled) choose.checked = false;
          choose.onchange();
        };
        item.append(action);
      }
      choose.onchange = updateApply;
      results.append(item);
    }
    footer.hidden = !rows.length;
    updateApply();
    onReviewChanged();
    status.textContent = rows.length ? 'Review the evidence and select changes to apply.' : 'No supported changes found.';
  }
  generate.onclick = async () => {
    if (pending || isBusy()) return;
    const { context, origin, candidates } = refresh();
    if (!origin || !candidates.length || (mode === 'new' && !getProvider())) return;
    clear();
    const operation = { key: contextKey };
    pending = operation;
    cancel.hidden = false;
    refresh();
    status.textContent = 'Reviewing evidence…';
    try {
      const modelCandidates = candidates.filter(item => connectionEvidenceText(item.origin).trim() && connectionEvidenceText(item.card).trim().length >= 8);
      let links = [], failure = '';
      if (getProvider() && modelCandidates.length) {
        try {
          ({ links } = await desktop.runGumshoe({ mode: 'connections', provider: getProvider(), ...connectionModelInput({ origin, candidates: modelCandidates }) }));
        } catch (error) {
          failure = error.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
        }
      }
      if (pending !== operation || contextKey !== operation.key) return;
      const proposals = new Map(links.map(link => [modelCandidates[Number(link.ref.slice(1)) - 1], link]));
      const rows = candidates.flatMap((item, index) => {
        const { origin: from, card, edge, readonly } = item, link = proposals.get(item);
        if (!edge && !link) return [];
        return [{ ...link, ref: String(index), title: context.selection.length > 1 ? from.title + ' → ' + card.title : card.title,
          origin: from.id, target: card.id, originText: connectionEvidenceText(from), targetText: connectionEvidenceText(card),
          existing: edge && structuredClone(edge), readonly, action: edge && link ? 'revise' : '',
          reason: link?.reason || 'No revision suggested.',
        }];
      });
      review = { caseId: context.project.id, boardId: context.boardId, rows };
      render(review);
      if (failure) status.textContent = failure;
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
    refresh, hasReview: () => Boolean(review?.rows.length), busy: () => Boolean(pending),
    reset: () => {
      if (pending) void desktop.cancelGumshoe().catch(() => {});
      pending = undefined;
      cancel.hidden = true;
      view.querySelector('[data-link-mode=new]').click();
      clear();
    },
  };
}
