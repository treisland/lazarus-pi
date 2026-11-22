export function mountResearchPanels({focusNote, focusWatson}) {
  const panes = {
    note: {element: document.querySelector('#note-dock'), label: 'Quick note', focus: focusNote},
    watson: {element: document.querySelector('#gumshoe-panel'), label: 'Watson', focus: focusWatson},
  };
  const body = document.body;
  const toggle = document.querySelector('#gumshoe-toggle');
  const switcher = document.createElement('nav');
  switcher.id = 'research-panel-switcher';
  switcher.setAttribute('aria-label', 'Research panels');
  switcher.hidden = true;
  let active, workspaceFocus;

  for (const [name, pane] of Object.entries(panes)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = pane.label;
    button.setAttribute('aria-controls', pane.element.id);
    button.addEventListener('click', () => activate(name));
    pane.button = button;
    switcher.append(button);
  }
  body.append(switcher);

  const visible = pane => !pane.element.hidden;
  const bothOpen = () => Object.values(panes).every(visible);
  const compact = () => innerWidth < (panes.watson.element.classList.contains('gumshoe-wide') ? 1410 : 1140);
  const paneFor = target => Object.keys(panes).find(name => panes[name].element.contains(target));

  function render() {
    const combined = bothOpen();
    const stacked = combined && compact();
    body.classList.toggle('research-panels-open', combined);
    body.classList.toggle('research-panels-compact', stacked);
    switcher.hidden = !stacked;
    for (const [name, pane] of Object.entries(panes)) {
      const parked = stacked && name !== active;
      pane.element.toggleAttribute('data-research-panel-parked', parked);
      pane.element.inert = parked;
      pane.button.setAttribute('aria-pressed', String(stacked && !parked));
    }
  }

  function activate(name, open = panes[name].focus) {
    const current = document.activeElement;
    if (current && current !== body && !switcher.contains(current) && !paneFor(current)) workspaceFocus = current;
    closeOtherPopovers(name);
    active = name;
    render();
    const result = open();
    render();
    return result;
  }

  function closeOtherPopovers(name) {
    for (const [key, pane] of Object.entries(panes)) {
      if (key === name) continue;
      for (const popover of pane.element.querySelectorAll(':popover-open')) popover.hidePopover();
    }
  }

  function focusWorkspace() {
    const target = workspaceFocus?.isConnected && workspaceFocus.getClientRects().length
      ? workspaceFocus : document.querySelector('#board-panel:not(.hidden) #viewport') || document.querySelector('#main');
    if (target?.tabIndex < 0 && !target.hasAttribute('tabindex')) target.tabIndex = -1;
    target?.focus({preventScroll: true});
  }

  function handlePanelFocus(event) {
    const name = paneFor(event.target);
    if (name) {
      active = name;
      render();
      return true;
    }
    return false;
  }
  document.addEventListener('research-panel-focus', event => {
    const name = paneFor(event.target);
    if (name) closeOtherPopovers(name);
    handlePanelFocus(event);
  });
  document.addEventListener('focusin', event => {
    if (!handlePanelFocus(event) && !switcher.contains(event.target)) workspaceFocus = event.target;
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || !bothOpen() ||
        (!paneFor(event.target) && !switcher.contains(event.target)) ||
        document.querySelector('dialog[open], :popover-open')) return;
    event.preventDefault();
    event.stopPropagation();
    focusWorkspace();
    if (compact()) {
      active = null;
      render();
    }
  }, true);
  toggle?.addEventListener('click', event => {
    if (!panes.watson.element.inert) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    activate('watson');
  }, true);

  const observer = new MutationObserver(render);
  for (const {element} of Object.values(panes)) observer.observe(element, {attributes: true, attributeFilter: ['hidden', 'class']});
  window.addEventListener('resize', render);
  render();
  return {activate, reset() { active = workspaceFocus = null; render(); }};
}
