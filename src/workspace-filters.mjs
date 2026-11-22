export function createFilterPopover(id, {label = 'Filters', title = 'Filters'} = {}) {
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.className = 'workspace-filter-trigger';
  const panel = document.createElement('section');
  panel.id = id;
  panel.className = 'workspace-filter-popover';
  panel.popover = 'auto';
  panel.setAttribute('aria-label', title);
  panel.addEventListener('keydown', event => {
    if (['Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete', 'Backspace'].includes(event.key)) {
      event.stopPropagation();
    }
  });
  trigger.popoverTargetElement = panel;
  const anchor = '--' + id;
  trigger.style.setProperty('anchor-name', anchor);
  panel.style.setProperty('position-anchor', anchor);
  const heading = document.createElement('h3');
  heading.textContent = title;
  const body = document.createElement('div');
  body.className = 'workspace-filter-body';
  panel.append(heading, body);
  function setCount(count) {
    trigger.textContent = count ? label + ' (' + count + ')' : label;
    trigger.classList.toggle('has-active-filters', Boolean(count));
  }
  setCount(0);
  return {trigger, panel, body, setCount};
}

export function renderFilterChips(host, entries, {clear, focusFallback} = {}) {
  const focused = host.contains(document.activeElement) ? document.activeElement.dataset.filterChip : undefined;
  host.classList.add('workspace-filter-chips');
  host.replaceChildren();
  host.hidden = !entries.length;
  for (const {label, remove} of entries) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'workspace-filter-chip';
    chip.dataset.filterChip = label;
    chip.textContent = label + ' ×';
    chip.setAttribute('aria-label', 'Remove filter ' + label);
    chip.onclick = remove;
    host.append(chip);
  }
  if (entries.length && clear) {
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.className = 'workspace-filter-clear';
    reset.dataset.filterChip = 'clear';
    reset.textContent = 'Clear all';
    reset.onclick = clear;
    host.append(reset);
  }
  if (focused) {
    const next = [...host.children].find(chip => chip.dataset.filterChip === focused) || host.firstElementChild
      || focusFallback || host.parentElement?.querySelector('.workspace-filter-trigger, input[type=search]');
    next?.focus({preventScroll: true});
  }
}

export function filterResultText(visible, total, noun = 'record') {
  const count = visible === total ? String(visible) : visible + ' of ' + total;
  const plural = noun === 'hypothesis' ? 'hypotheses' : noun + 's';
  return count + ' ' + ((visible === total ? visible : total) === 1 ? noun : plural);
}
