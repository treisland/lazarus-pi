function make(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, action, className) {
  const node = make('button', text, className);
  node.type = 'button';
  node.onclick = action;
  return node;
}

function timestamp(value) {
  const date = new Date(value || '');
  return Number.isFinite(date.valueOf()) ? date : null;
}

export function mountWatsonChatHistory({ getChats, onNew, onOpen, onRename, onArchive, onDelete, canImportLegacy, onImportLegacy }) {
  const history = make('aside', undefined, 'watson-chat-history');
  history.setAttribute('aria-label', 'Watson chat history');
  const content = make('div', undefined, 'watson-chat-history-content');
  content.id = 'watson-chat-history-content';
  const toggle = button('', () => {
    explicitExpansion = content.hidden;
    expand(explicitExpansion);
    if (explicitExpansion) search.focus();
  }, 'watson-chat-history-toggle');
  toggle.setAttribute('aria-controls', content.id);
  toggle.setAttribute('aria-label', 'Chat history');
  const toggleLabel = make('span', 'Chat history');
  toggle.append(toggleLabel);
  const header = make('header', undefined, 'watson-chat-history-header');
  const heading = make('h3', 'Chat history', 'watson-chat-history-heading');
  const newChat = button('New chat', () => run(async () => {
    const owner = scope;
    await onNew();
    if (owner !== scope) return;
    archive = false;
    search.value = '';
    paint();
  }));
  header.append(heading, newChat);
  const search = make('input');
  search.type = 'search';
  search.placeholder = 'Search chats';
  search.setAttribute('aria-label', 'Search chats');
  search.oninput = () => paint();
  const views = make('div', undefined, 'watson-chat-history-views');
  views.setAttribute('role', 'group');
  views.setAttribute('aria-label', 'Chat status');
  const selectView = value => { archive = value; paint(); };
  const activeView = button('Active', () => selectView(false));
  const archivedView = button('Archived', () => selectView(true));
  views.append(activeView, archivedView);
  const list = make('ul', undefined, 'watson-chat-history-list');
  const status = make('p', undefined, 'watson-chat-history-status');
  status.setAttribute('role', 'status');
  const legacy = button('Import previous chats', () => confirm(null, 'import'), 'watson-chat-import');
  legacy.hidden = true;
  content.append(header, search, views, list, legacy);
  history.append(toggle, content, status);

  const menu = make('div', undefined, 'watson-chat-actions');
  menu.setAttribute('popover', 'auto');
  menu.setAttribute('role', 'group');
  menu.setAttribute('aria-label', 'Chat actions');
  history.append(menu);
  const confirmation = make('dialog', undefined, 'watson-chat-confirmation');
  confirmation.id = 'watson-chat-confirmation';
  confirmation.setAttribute('aria-labelledby', 'watson-chat-confirmation-title');
  document.body.append(confirmation);
  let activeId = null, archive = false, menuOwner = null, explicitExpansion = null, scope = 0;
  let observedWorkspace = null;
  const resize = new ResizeObserver(([entry]) => {
    const wide = entry.contentRect.width >= 640;
    history.dataset.wide = String(wide);
    expand(explicitExpansion ?? wide);
  });

  function expand(open) {
    content.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
    history.dataset.expanded = String(open);
    updateToggleTitle();
  }

  function updateToggleTitle() {
    const current = activeId ? getChats().find(chat => chat.id === activeId) : null;
    toggleLabel.textContent = content.hidden && current ? 'Chat history · ' + current.title : 'Chat history';
  }
  expand(false);

  async function run(action) {
    const owner = scope;
    status.textContent = '';
    try { await action(); }
    catch (error) { if (owner === scope) status.textContent = error.message; }
  }

  function focusRow(id) {
    const target = [...list.querySelectorAll('[data-chat-title]')].find(node => node.dataset.chatTitle === id);
    (target || list.querySelector('[data-chat-title]') || search).focus();
  }

  function dismissMenu(restore = false) {
    if (!menu.matches(':popover-open')) return;
    menu.hidePopover();
    if (restore) menuOwner?.focus();
    menuOwner = null;
  }

  menu.onkeydown = event => {
    const controls = [...menu.querySelectorAll('button')];
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      dismissMenu(true);
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key) || !controls.length) return;
    event.preventDefault();
    const current = controls.indexOf(document.activeElement);
    const index = event.key === 'Home' ? 0 : event.key === 'End' ? controls.length - 1
      : (current + (event.key === 'ArrowDown' ? 1 : -1) + controls.length) % controls.length;
    controls[index].focus();
  };

  function confirm(chat, action) {
    const isRename = action === 'rename';
    const isImport = action === 'import';
    const actionText = isRename ? 'Rename chat' : isImport ? 'Import previous chats' : 'Delete chat';
    const owner = scope;
    const heading = make('h2', actionText);
    heading.id = 'watson-chat-confirmation-title';
    const form = make('form');
    const error = make('p');
    error.setAttribute('role', 'status');
    const title = make('input');
    title.type = 'text';
    title.maxLength = 120;
    title.required = true;
    title.value = chat?.title ?? '';
    title.setAttribute('aria-label', 'Chat title');
    if (isRename) {
      const label = make('label', 'Chat title');
      label.append(title);
      form.append(label);
    } else if (isImport) {
      form.append(make('p', 'Your earlier chat history is stored on this device. Importing adds it to this saved case and includes it in future case backups.'));
    } else form.append(make('p', 'Permanently delete “' + chat.title + '” from this case?'));
    const controls = make('footer');
    const cancel = button('Cancel', () => confirmation.close());
    const save = make('button', isRename ? 'Save name' : actionText, isRename || isImport ? 'primary' : 'watson-chat-delete');
    save.type = 'submit';
    controls.append(cancel, save);
    form.append(error, controls);
    form.onsubmit = async event => {
      event.preventDefault();
      if (owner !== scope) return;
      save.disabled = true;
      try {
        if (isImport) await onImportLegacy();
        else if (isRename) await onRename(chat.id, title.value.trim());
        else await onDelete(chat.id);
        if (owner !== scope || !confirmation.open) return;
        confirmation.close();
        paint();
        focusRow(isRename ? chat.id : isImport ? activeId : null);
        status.textContent = isRename ? 'Chat renamed.' : isImport ? 'Previous chats imported.' : 'Chat deleted.';
      } catch (failure) {
        if (owner !== scope || !confirmation.open) return;
        error.textContent = failure.message;
        save.disabled = false;
      }
    };
    confirmation.replaceChildren(heading, form);
    confirmation.showModal();
    (isRename ? title : cancel).focus();
    if (isRename) title.select();
  }

  function openMenu(chat, trigger) {
    if (menu.matches(':popover-open') && trigger === menuOwner) { dismissMenu(true); return; }
    dismissMenu();
    menuOwner = trigger;
    const label = chat.archived ? 'Restore' : 'Archive';
    menu.replaceChildren(
      button('Rename', () => { dismissMenu(true); confirm(chat, 'rename'); }),
      button(label, () => {
        dismissMenu();
        run(async () => {
          const owner = scope;
          await onArchive(chat.id, !chat.archived);
          if (owner !== scope) return;
          paint();
          focusRow(chat.id);
          status.textContent = chat.archived ? 'Chat restored.' : 'Chat archived.';
        });
      }),
      button('Delete chat', () => { dismissMenu(true); confirm(chat, 'delete'); }, 'watson-chat-delete'),
    );
    menu.showPopover({ source: trigger });
    const bounds = trigger.getBoundingClientRect();
    const menuRect = menu.getBoundingClientRect();
    const left = Math.max(8, Math.min(bounds.right - menuRect.width, innerWidth - menuRect.width - 8));
    const top = bounds.bottom + menuRect.height + 12 <= innerHeight
      ? bounds.bottom + 4 : Math.max(8, bounds.top - menuRect.height - 4);
    menu.style.left = left + 'px';
    menu.style.top = top + 'px';
    menu.firstElementChild?.focus();
  }

  function paint() {
    dismissMenu();
    activeView.setAttribute('aria-pressed', String(!archive));
    archivedView.setAttribute('aria-pressed', String(archive));
    legacy.hidden = !(canImportLegacy?.() && onImportLegacy);
    const query = search.value.trim().toLocaleLowerCase();
    const results = getChats()
      .filter(chat => Boolean(chat.archived) === archive && chat.title.toLocaleLowerCase().includes(query))
      .sort((first, second) => (timestamp(second.updatedAt)?.valueOf() ?? 0) - (timestamp(first.updatedAt)?.valueOf() ?? 0));
    const focusedId = list.contains(document.activeElement) ? document.activeElement.dataset.chatTitle : '';
    const scroll = list.scrollTop;
    list.replaceChildren(...results.map(chat => {
      const row = make('li', undefined, 'watson-chat-history-row');
      const title = button('', () => run(async () => { await onOpen(chat.id); }), 'watson-chat-history-open');
      title.dataset.chatTitle = chat.id;
      title.setAttribute('aria-label', chat.title);
      if (chat.id === activeId) title.setAttribute('aria-current', 'true');
      title.title = chat.title;
      title.append(make('strong', chat.title));
      const date = timestamp(chat.updatedAt);
      if (date) {
        const time = make('time', date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
        time.dateTime = date.toISOString();
        title.append(time);
      }
      const actions = button('⋯', () => openMenu(chat, actions), 'watson-chat-history-more');
      actions.setAttribute('aria-label', 'Actions for ' + chat.title);
      actions.onkeydown = event => {
        if (event.key !== 'ArrowDown') return;
        event.preventDefault();
        openMenu(chat, actions);
      };
      row.append(title, actions);
      return row;
    }));
    if (!results.length) list.append(make('li', query ? 'No matching chats.' : archive ? 'No archived chats.' : 'No chats in this case yet.', 'watson-chat-history-empty'));
    list.scrollTop = scroll;
    if (focusedId) focusRow(focusedId);
  }

  function render(currentId) {
    activeId = currentId;
    updateToggleTitle();
    const workspace = history.parentElement;
    if (workspace && observedWorkspace !== workspace) {
      resize.disconnect();
      observedWorkspace = workspace;
      resize.observe(workspace);
    }
    paint();
  }

  function reset() {
    scope++;
    activeId = null;
    explicitExpansion = null;
    expand(history.dataset.wide === 'true');
    archive = false;
    search.value = '';
    status.textContent = '';
    dismissMenu();
    if (confirmation.open) confirmation.close();
    paint();
  }

  return { element: history, render, reset };
}
