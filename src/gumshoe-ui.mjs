import {playDeskEvent} from './desk-audio.mjs';
import {mountWatsonPanelMotion} from './watson-panel-motion.mjs';
import { mountGumshoeConnections } from './gumshoe-link-ui.mjs';
import { icon, labelWithIcon } from './icons.mjs';
import { mountGumshoeVoice } from './gumshoe-voice-ui.mjs';
import { canonicalURL } from './research-watches.mjs';
import { renderGumshoeAnswer } from './gumshoe-answer.mjs';
import { attachGumshoeBriefing } from './gumshoe-briefing.mjs';
import { mountBriefingLibrary } from './gumshoe-briefings-ui.mjs';
import { mountGumshoeSoundtrack } from './gumshoe-soundtrack-ui.mjs';
import { mountBriefingDownloads } from './watson-briefing-downloads.mjs';
import { renderWatsonDraftReview } from './watson-draft-review-ui.mjs';
import { createWatsonDraftsPage, createWatsonDraftQueueRow, setDraftQueueFocus } from './watson-drafts-page.mjs';
import { resolveWatsonDraft, watsonDraftPassages } from './watson-draft-review.mjs';
import { investigationChangeMessage, investigationFreshness, snapshotInvestigationInputs } from './watson-investigation-freshness.mjs';
import { linkPreviewThumbnail } from './source-previews.mjs';
import { gumshoeRequestLinks, publicLink, savedWebContext, watsonContext, watsonSourceContext } from './gumshoe-context.mjs';
import { mountResearchProviderSettings } from './research-provider-settings.mjs';
import { mountWatsonChatHistory } from './watson-chat-history-ui.mjs';
import { appendWatsonTurn, archiveWatsonChat, createWatsonChat, deleteWatsonChat, maxWatsonChats, maxWatsonTurns, renameWatsonChat, sanitizeWatsonTurns } from './watson-chats.mjs';
import { gumshoeAutoBoardSelection, gumshoeDraftNeedsPlacement, gumshoeDraftSize, gumshoePeopleMatches, gumshoePlacements } from './gumshoe-board.mjs';

const stages = { collect: 'Collect sources', draft: 'Draft findings', check: 'Check citations', organize: 'Organize board', prepare: 'Prepare board preview' };
const providerNames = { ollama: 'Ollama', openai: 'OpenAI', anthropic: 'Anthropic' };
const enabledKey = 'lazarus-pi:watson-enabled';
const chatModels = {
  openai: ['gpt-5-mini', 'gpt-5', 'gpt-4.1-mini', 'gpt-4.1'],
  anthropic: ['claude-sonnet-4-6', 'claude-opus-4-6', 'claude-haiku-4-5-20251001'],
};
const presets = {
  'Summarize source': 'Summarize the selected source and explain what it supports.',
  'Compare sources': 'Compare the selected sources. Identify corrections, disagreements, and common sourcing.',
  'Draft timeline': 'Draft a timeline of supported events. Distinguish different meanings of dates.',
};

export function setupGumshoe({ desktop, getContext, getWorkspaceContext, apply, openEvidence, openProjectSource, saveNote, saveVoiceAudio, acceptClaim, openClaim, openJobs, applyConnections, previewConnections, updateBriefings, updateChats, draftsHost, openDrafts, closeDrafts, isDraftsOpen, viewDraftEvidence }) {
  const panel = document.querySelector('#gumshoe-panel');
  const toggle = document.querySelector('#gumshoe-toggle');
  const enabled = () => (!desktop.web || desktop.webParity) && localStorage.getItem(enabledKey) !== 'off';
  document.body.toggleAttribute('data-watson-disabled', !enabled());
  toggle.hidden = !enabled();
  const find = selector => panel.querySelector(selector);
  for (const [selector, name] of [
    ['[data-gumshoe-mode=chat]', 'question'],
    ['[data-open-investigation]', 'compass'],
    ['[data-gumshoe-mode=investigate]', 'boardAdd'],
    ['[data-gumshoe-mode=claims]', 'documentFlag'],
    ['[data-open-claims]', 'documentFlag'],
    ['[data-ready]', 'checklist'],
  ]) labelWithIcon(find(selector), name);
  labelWithIcon(toggle, 'search');
  const status = find('.gumshoe-run-status [role=status]');
  const form = find('form');
  const question = find('[name=gumshoe-question]');
  const provider = find('[name=gumshoe-provider]');
  const modelSwitch = find('[data-model-switch]');
  const settingsProvider = find('[name=gumshoe-settings-provider]');
  const modelChoice = find('[name=gumshoe-model-choice]');
  const customModel = find('[name=gumshoe-model]');
  const testButton = find('[data-test]');
  const connectionStatus = find('[data-connection-status]');
  const modelStatus = find('[data-model-status]');
  let modelLookup = 0, connectionTest = 0;
  let discoveredModels = { port: null, models: [] };
  const runButtons = [...panel.querySelectorAll('[data-gumshoe-mode]')];
  let connections = {}, active = null, result = null, resultContext = null, extraction = null;
  let claimsResult = null, lastReviewTab = null;
  let history = [], historyCase = null, historyCaseKey = null, chatId = null, previousContext = null, visibleContext = null;
  const caseChatDrafts = new Map();

  let activeBriefing;
  let briefingRequest;
  function cancelBriefingRequest() {
    briefingRequest?.cancel();
  }
  const pauseBriefing = () => activeBriefing?.pause();
  const soundtrack = mountGumshoeSoundtrack({ panel, desktop });
  const voice = mountGumshoeVoice({ panel, desktop, getContext, saveAudio: saveVoiceAudio, pauseBriefing,
    applyNarrationVolume: soundtrack.applyNarrationVolume });
  function closeBriefing() {
    activeBriefing?.close(false);
    activeBriefing = undefined;
  }
  let autoplayLatest;
  const settingsDialog = find('[data-gumshoe-settings]');
  function openSettings() {
    if (settingsDialog.open) return;
    pauseBriefing();
    find('[data-setting-tab=connections]').click();
    const loadStatus = find('[data-settings-load-status]');
    loadStatus.textContent = 'Loading saved connections…';
    const sections = [...settingsDialog.querySelectorAll('[data-setting-section]')];
    for (const section of sections) section.inert = true;
    settingsDialog.showModal();
    refreshConnections().then(() => {
      loadStatus.textContent = '';
    }).catch(failure => {
      loadStatus.textContent = failure.message;
    }).finally(() => {
      for (const section of sections) section.inert = false;
    });
  }
  find('[data-open-settings]').onclick = () => openSettings();
  find('[data-connect-model]').onclick = openSettings;
  find('[data-close-settings]').onclick = () => settingsDialog.close();
  const tabs = [...panel.querySelectorAll('[role=tab]')];
  const views = new Map(tabs.map(tab => [tab.id.split('-')[1], find('#' + tab.getAttribute('aria-controls'))]));
  const tabIcons = { chat: 'chat', history: 'history', evidence: 'note', investigation: 'compass',
    connections: 'relationships', claims: 'documentFlag', briefings: 'presentation' };
  for (const tab of tabs) {
    const label = tab.textContent.trim();
    const key = tab.id.split('-')[1];
    const tooltip = element('span', label, 'gumshoe-tab-tooltip');
    tooltip.setAttribute('aria-hidden', 'true');
    tab.setAttribute('aria-label', label);
    tab.innerHTML = icon(tabIcons[key]);
    tab.append(element('span', label, 'gumshoe-tab-label'), tooltip);
  }
  const viewTitle = element('h3', '', 'gumshoe-view-title');
  const viewHeader = element('div', '', 'gumshoe-view-header');
  const newChat = element('button', 'New chat');
  newChat.type = 'button';
  newChat.hidden = true;
  newChat.title = 'Start a new chat. Previous chats stay in History.';
  newChat.onclick = newConversation;
  viewHeader.append(viewTitle, newChat);
  find('.gumshoe-tabs').after(viewHeader);
  const hasComposer = name => ['chat', 'investigation', 'claims'].includes(name);
  const claimsView = views.get('claims');
  const chatMain = views.get('chat');
  const conversationHistory = mountWatsonChatHistory({
    getChats, onNew: newConversation, onOpen(id) {
      selectConversation(id);
      switchTab('chat');
      chatMain.querySelector('[data-conversation]').focus();
    }, onRename: renameConversation,
    onArchive: setConversationArchived, onDelete: removeConversation, canImportLegacy, onImportLegacy: importLegacy,
  });
  views.get('history').append(conversationHistory.element);
  find('[data-conversation]').tabIndex = -1;
  const work = find('[data-gumshoe-work]');
  const composers = new Map();
  const workflowUsage = new Map();
  const completedDrafts = new Map();
  const draftAnnouncement = document.querySelector('#gumshoe-draft-announcement');
  const draftNotice = find('[data-draft-notice]');
  const draftBackground = find('[data-draft-background]');
  const cancelBackgroundDraft = find('[data-cancel-background-draft]');
  const reviewBackgroundDraft = find('[data-review-background-draft]');
  const cancelButton = find('[data-cancel]');
  let currentTab, draftStatus = '', draftReady = false;
  let draftNoticeSeen = false, draftJob = null;
  const composerFields = [...form.querySelectorAll('textarea, input:not([type=search]), [name=gumshoe-scope]')];
  const readComposerFields = () => composerFields.map(field => [field.value, field.checked]);
  const questionField = composerFields.indexOf(question);
  const claimTarget = find('[name=gumshoe-claim-target]');
  const investigationCaseKey = ({project, casePath}) => casePath ? JSON.stringify([project.id, casePath]) : null;
  function refreshDraftStatus() {
    const {project} = getContext();
    const running = active?.mode === 'investigate' && active.caseId === project.id;
    const ready = !running && draftReady && !draftNoticeSeen && resultContext?.mode === 'investigate' && resultContext.caseId === project.id;
    const state = running ? 'running' : ready ? 'ready' : '';
    const board = (running ? active : resultContext)?.boardTitle;
    const message = state ? (running ? 'Watson is drafting' : 'Draft ready') + (board ? ' · '+board : '') : '';
    if (state) toggle.dataset.draftState = state;
    else delete toggle.dataset.draftState;
    toggle.title = message;
    if (message) toggle.setAttribute('aria-describedby', draftAnnouncement.id);
    else toggle.removeAttribute('aria-describedby');
    if (draftAnnouncement.textContent !== message) draftAnnouncement.textContent = message;
    draftNotice.hidden = !state || running && currentTab === 'investigation' || ready && currentTab === 'investigation' && !board;
    find('[data-draft-notice-text]').textContent = running ? message + '. Keep working in this case.'
      : currentTab === 'investigation' && board ? 'Original board · ' + board : message;
    reviewBackgroundDraft.hidden = !ready || currentTab === 'investigation';
    cancelBackgroundDraft.hidden = !running || currentTab === 'investigation';
    cancelBackgroundDraft.disabled = Boolean(active?.cancelled);
    const onDraftTab = running && currentTab === 'investigation';
    draftBackground.hidden = !onDraftTab;
    form.inert = onDraftTab;
    panel.toggleAttribute('data-draft-running', onDraftTab);
    cancelButton.textContent = running ? 'Cancel draft' : 'Cancel';
    cancelButton.disabled = Boolean(active?.cancelled);
  }
  function renderDraftJob() {
    find('[data-save-as-job]')?.remove();
    if (!draftJob) return;
    const save = element('button', 'Save as job');
    labelWithIcon(save, 'clockAdd');
    save.type = 'button';
    save.dataset.saveAsJob = '';
    save.onclick = () => openJobs(structuredClone(draftJob));
    find('[data-ready]').after(save);
  }
  function placeWork() {
    refreshDraftStatus();
    const owner = active ? active.tab : currentTab;
    work.hidden = !hasComposer(currentTab) || currentTab !== owner;
    if (work.hidden) return;
    if (currentTab === 'chat') find('.gumshoe-transcript').append(work);
    else form.before(work);
    renderRunUsage(workflowUsage.get(currentTab));
    if (!active) {
      find('[data-progress]').hidden = true;
      find('[data-ready]').hidden = currentTab !== 'investigation' || !draftReady;
      const job = find('[data-save-as-job]');
      if (job) job.hidden = currentTab !== 'investigation';
      setStatus(currentTab === 'investigation' ? draftStatus : '');
    }
  }
  function switchTab(name, focus = false) {
    if (currentTab !== name) { closeBriefing(); cancelBriefingRequest(); closeContextPopovers(); }
    if (hasComposer(currentTab) && currentTab !== name) {
      composers.set(currentTab, { fields: readComposerFields() });
    }
    for (const tab of tabs) {
      const selected = tab.id === 'gumshoe-' + name + '-tab';
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) viewTitle.textContent = tab.getAttribute('aria-label');
      if (selected && focus) tab.focus();
    }
    for (const [key, view] of views) view.hidden = key !== name;
    if (hasComposer(name) && currentTab !== name) {
      const saved = composers.get(name);
      composerFields.forEach((field, index) => {
        field.value = saved?.fields[index][0] ?? field.defaultValue ?? 'selected';
        field.checked = saved?.fields[index][1] ?? field.defaultChecked;
      });
      views.get(name).append(form);
      investigationBrief(name === 'investigation', name === 'claims');
    }
    if (name === 'connections') find('[data-connection-model]').append(modelSwitch);
    else if (hasComposer(name)) question.closest('label').after(modelSwitch);
    currentTab = name;
    newChat.hidden = name !== 'chat';
    if (name === 'history') conversationHistory.render(chatId);
    renderConversationTitle();
    if (name === 'briefings') library.render(true);
    placeWork();
    refreshContext();
  }
  const linkUI = mountGumshoeConnections({
    view: views.get('connections'), desktop, getContext: () => {
      const context = getContext();
      if (context.selectedKind === 'connection') return context;
      const scope = find('[name=gumshoe-scope]').value;
      const cards = context.project.cards.filter(card => card.boardId === context.boardId);
      if (scope === 'board' || scope === 'case' || scope === 'evidence') {
        const records = new Map(context.project.evidence.map(item => [item.id, item]));
        return { ...context, selectedKind: 'card', selection: cards.filter(card => {
        const item = records.get(card.evidenceId);
        return !item?.private || attachedIds.includes(item.id) || find('[name=gumshoe-private-context]').checked;
      }).map(card => card.id) };
      }
      if (!attachedIds.length) return context;
      return { ...context, selectedKind: 'card', selection: cards.filter(card => attachedIds.includes(card.evidenceId)).map(card => card.id) };
    }, getProvider: () => provider.value,
    includePrivate: () => find('[name=gumshoe-private-context]').checked,
    isVisible: () => !panel.hidden && currentTab === 'connections',
    isBusy: () => Boolean(active), onReviewChanged: updateReviewMenu, apply: applyConnections, preview: previewConnections,
  });
  for (const tab of tabs) tab.onclick = () => switchTab(tab.id.split('-')[1]);
  find('.gumshoe-tabs').onkeydown = event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const index = tabs.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    switchTab(tabs[next].id.split('-')[1], true);
  };
  const contextPopover = find('[data-context-popover]');
  const contextPicker = find('[data-context-picker]');
  const contextTrigger = find('[data-open-context]');
  const pickerTrigger = find('[data-open-context-picker]');
  const pickerSearch = find('[data-context-search]');
  const pickerKind = find('[data-context-picker-kind]');
  const pickerSelection = new Map();
  function closeContextPopovers() {
    for (const popup of [contextPopover, contextPicker]) {
      if (popup.matches(':popover-open')) popup.hidePopover();
    }
  }
  for (const [trigger, popup] of [[contextTrigger, contextPopover], [pickerTrigger, contextPicker]]) {
    popup.addEventListener('beforetoggle', event => {
      if (event.newState !== 'open') return;
      refreshContext();
      if (popup === contextPicker) {
        pickerKind.value = 'all';
        renderContextPicker();
      }
    });
    popup.addEventListener('toggle', event => {
      trigger.setAttribute('aria-expanded', String(event.newState === 'open'));
      if (event.newState === 'open') {
        (popup === contextPicker ? pickerSearch : find('[data-close-context]')).focus();
      } else if (popup === contextPicker) {
        pickerSelection.clear();
        pickerSearch.value = '';
      }
    });
  }
  const transcript = find('.gumshoe-transcript');
  const panelMotion = mountWatsonPanelMotion(panel, transcript);
  const widen = find('[data-widen]');
  widen.addEventListener('pointerdown', event => {
    if (event.button === 0 && form.contains(document.activeElement)) event.preventDefault();
  });
  widen.onclick = () => {
    const expanded = !panel.classList.contains('gumshoe-wide');
    panelMotion.setWide(expanded);
    widen.setAttribute('aria-pressed', String(expanded));
    widen.textContent = expanded ? 'Narrow' : 'Widen';
  };
  const quickAttach = find('[data-quick-attach]');
  const attachSelection = find('[data-attach-selection]');
  const selectedWorkspaceContext = getWorkspaceContext || workspaceContext;
  quickAttach.textContent = attachSelection.textContent = 'Add selection to context';
  quickAttach.onclick = attachSelection.onclick = event => {
    const selection = selectedWorkspaceContext();
    if (selection && addContext(selection) && event.currentTarget === quickAttach) question.focus({ preventScroll: true });
  };
  const reviewMenu = find('[data-review-menu]');
  function updateReviewMenu() {
    const entries = {
      investigation: Boolean(draftReady && result),
      claims: Boolean(pendingClaimReview()),
      connections: linkUI.hasReview(),
    };
    for (const item of reviewMenu.querySelectorAll('[data-review-run]')) item.hidden = !entries[item.dataset.reviewRun];
    reviewMenu.hidden = !Object.values(entries).some(Boolean);
    if (reviewMenu.hidden) reviewMenu.open = false;
  }
  for (const item of reviewMenu.querySelectorAll('[data-review-run]')) item.onclick = () => {
    reviewMenu.open = false;
    switchTab(item.dataset.reviewRun, true);
    if (item.dataset.reviewRun === 'investigation') find('[data-ready]').click();
  };
  find('[data-retry-model]').onclick = () => {
    if (provider.options.length > 1) provider.focus();
    else find('[data-connect-model]').click();
  };
  const responseColor = find('[data-response-color]');
  const colorKey = 'lazarus-pi:gumshoe-response-color';
  function setColor(color) {
    if (/^#[0-9a-f]{6}$/i.test(color)) panel.style.setProperty('--gumshoe-response-color', color);
    else panel.style.removeProperty('--gumshoe-response-color');
    responseColor.value = panel.style.getPropertyValue('--gumshoe-response-color') || '#26837c';
  }
  setColor(localStorage.getItem(colorKey) || '');
  responseColor.oninput = () => { setColor(responseColor.value); localStorage.setItem(colorKey, responseColor.value); };
  find('[data-reset-response-color]').onclick = () => { setColor(''); localStorage.removeItem(colorKey); };
  function element(tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function investigationBrief(open, claims = false) {
    find('[data-investigation-brief]').hidden = !open;
    find('[data-open-investigation]').hidden = open || claims;
    find('[data-claims-brief]').hidden = !claims;
    find('[data-open-claims]').hidden = open || claims;
    find('[data-gumshoe-mode="claims"]').hidden = !claims;
    find('[data-quick-prompts]').hidden = open || claims;
    find('[data-composer-examples]').hidden = open || claims;
    find('[data-workflow-actions]').hidden = open || claims;
    find('[data-workflow-actions]').open = false;
    find('[data-gumshoe-mode="chat"]').hidden = open || claims;
    find('[data-speak-replies]').hidden = open || claims;
    find('[data-gumshoe-mode="investigate"]').hidden = !open;
    find('[data-question-label]').textContent = open ? 'What should Watson focus on? (optional)' : 'Research question';
    question.required = !open && !claims;
    question.placeholder = open ? 'Leave blank to draft a general board' : claims ? 'Optional question about the evidence' : 'What would you like to find out?';
  }
  find('[data-open-investigation]').onclick = () => {
    if (active) return;
    if (!composers.has('investigation')) composers.set('investigation', { fields: composerFields.map(field => [field.value, field.checked]) });
    switchTab('investigation');
    question.focus();
  };
  function openClaimsBrief() {
    switchTab('claims');
    refreshContext();
    question.focus();
  }
  find('[data-open-claims]').onclick = () => { if (!active) openClaimsBrief(); };
  const evidenceDrag = 'application/x-lazarus-gumshoe-evidence';
  let attachedIds = [], attachedSourceIds = [], droppedUrls = [], unavailableLinks = new Set();
  let contextual = false, contextRecords = [], contextLabels = new Map();
  const attachedSources = () => getContext().project.sources.filter(source => attachedSourceIds.includes(source.id) && watsonSourceContext(source));
  function attachSource(id) {
    const source = getContext().project.sources.find(item => item.id === id);
    if (!watsonSourceContext(source)) { error('Select an available source.'); return false; }
    const manual = find('[name=gumshoe-urls]').value;
    if (attachedSourceIds.length >= 9 && !attachedSourceIds.includes(id)) { error('Attach up to nine saved sources.'); return false; }
    try {
      const uncached = [...attachedSources(), source].map(item => watsonSourceContext(item)?.url).filter(Boolean);
      gumshoeRequestLinks([...droppedUrls, ...uncached, manual].join('\n'), []);
    } catch (failure) { error(failure.message); return false; }
    if (!attachedSourceIds.includes(id)) attachedSourceIds.push(id);
    refreshContext();
    return true;
  }
  function attachEvidence(ids) {
    const knownIds = new Set(getContext().project.evidence.map(item => item.id));
    attachedIds = [...new Set([...attachedIds, ...ids.filter(id => knownIds.has(id))])].slice(0, 9);
    refreshContext();
  }
  function workspaceContext() {
    const { project, selection, selectedKind } = getContext();
    if (selectedKind === 'source') return { sourceIds: selection };
    if (selectedKind === 'evidence') return { evidenceIds: selection };
    if (['card', 'board-items'].includes(selectedKind)) return {
      evidenceIds: project.cards.filter(card => selection.includes(card.id)).map(card => card.evidenceId)
    };
    return null;
  }
  panel.addEventListener('dragover', event => {
    if ([...event.dataTransfer.types].some(type => [evidenceDrag, 'text/plain', 'text/uri-list'].includes(type))) event.preventDefault();
  });
  panel.addEventListener('drop', event => {
    const data = event.dataTransfer;
    const evidence = data.getData(evidenceDrag);
    if (evidence) {
      event.preventDefault();
      event.stopPropagation();
      try {
        const payload = JSON.parse(evidence);
        if (payload.caseId === getContext().project.id && Array.isArray(payload.ids)) attachEvidence(payload.ids);
      } catch { error('The dropped evidence could not be read.'); }
      return;
    }
    const links = data.getData('text/uri-list').split(/\r?\n/).filter(line => line && !line.startsWith('#')).join('\n');
    const text = data.getData('text/plain').trim();
    const isLink = links || /^https?:\/\/\S+$/i.test(text);
    if (!isLink && (!text || !contextPopover.matches(':popover-open'))) return;
    event.preventDefault();
    event.stopPropagation();
    if (isLink) {
      try { droppedUrls = gumshoeRequestLinks([...droppedUrls, links || text].join('\n'), []).urls; }
      catch (failure) { error(failure.message); return; }
    } else {
      const field = find('[name=gumshoe-notes]');
      const value = [field.value, text].filter(Boolean).join('\n');
      if (value.length > field.maxLength) { error('The dropped context exceeds this field’s limit.'); return; }
      field.value = value;
    }
    refreshContext();
  });
  function setStatus(message) { status.textContent = message; }
  function error(message) {
    setStatus(message.replace(/^Error invoking remote method '[^']+': Error: /, ''));
    status.scrollIntoView({ block: 'nearest' });
  }
  const contextSources = () => {
    const scope = find('[name=gumshoe-scope]').value;
    const notes = find('[name=gumshoe-notes]').value.trim();
    return watsonContext(getContext(), scope, {
      evidenceIds: attachedIds, sourceIds: attachedSourceIds,
      records: notes ? [...contextRecords, { title: 'Pasted notes', text: notes, private: true }] : contextRecords,
      includePrivate: find('[name=gumshoe-private-context]').checked,
      includeLinkedSources: !contextual || scope !== 'selected',
    });
  };
  const requestLinks = context => gumshoeRequestLinks(
    [...droppedUrls, ...attachedSources().map(source => watsonSourceContext(source).url).filter(Boolean), find('[name=gumshoe-urls]').value].join('\n'), context.urls);
  function sourceDomain(source) {
    const url = publicLink(source.url);
    return url ? new URL(url).hostname : source.fileName || '';
  }
  function itemTitle(label, meta) {
    const text = element('span', '', 'gumshoe-context-item-text');
    const title = element('span', label, 'gumshoe-attachment-title');
    title.title = label;
    text.append(title);
    if (meta) text.append(element('small', meta, 'gumshoe-context-item-meta'));
    return text;
  }
  function renderAttachments() {
    const list = find('[data-attachments-list]');
    const focused = list.contains(document.activeElement) ? document.activeElement.dataset.contextRemove : null;
    list.replaceChildren();
    let attachedCount = 0;
    const add = (id, label, remove, detail = '', meta = '') => {
      attachedCount++;
      const row = element('div', '', 'gumshoe-attachment-row');
      const removeButton = element('button', '×', 'gumshoe-attachment-remove');
      removeButton.type = 'button';
      removeButton.dataset.contextRemove = id;
      removeButton.title = 'Remove ' + label;
      removeButton.setAttribute('aria-label', removeButton.title);
      removeButton.onclick = () => { remove(); refreshContext(); };
      row.append(itemTitle(label, meta));
      if (detail) {
        const badge = element('small', detail, 'gumshoe-attachment-badge');
        badge.title = detail;
        row.append(badge);
      }
      row.append(removeButton);
      list.append(row);
    };
    const { project } = getContext();
    for (const id of attachedIds) {
      const record = project.evidence.find(item => item.id === id);
      if (record) add('e:' + id, contextLabels.get(id) || record.title, () => { attachedIds = attachedIds.filter(item => item !== id); }, record.private ? 'Private evidence' : 'Evidence');
    }
    for (const source of attachedSources()) {
      const saved = savedWebContext(source);
      add('s:' + source.id, contextLabels.get(source.id) || source.title || source.url, () => { attachedSourceIds = attachedSourceIds.filter(id => id !== source.id); },
        saved ? 'Saved capture' : watsonSourceContext(source).url ? 'Will fetch on send' : 'Metadata only', sourceDomain(source));
    }
    for (const [index, record] of contextRecords.entries()) add('r:' + (record.draftId || index), record.title, () => {
      contextRecords = contextRecords.filter(item => item !== record);
    }, record.private ? 'Private' : '', record.references);
    for (const url of droppedUrls) add('u:' + url, url, () => { droppedUrls = droppedUrls.filter(item => item !== url); }, 'Will fetch on send');
    if (!list.childElementCount) list.append(element('p', 'No attached items.', 'gumshoe-context-empty'));
    if (focused) ([...list.querySelectorAll('button')].find(button => button.dataset.contextRemove === focused)
      || list.querySelector('button') || find('[data-close-context]')).focus();
    return attachedCount;
  }
  function renderContextPicker() {
    const query = pickerSearch.value.trim().toLocaleLowerCase();
    const filter = { evidence: 'evidence', sources: 'source', notebook: 'note' }[pickerKind.value];
    const { project } = getContext();
    const items = [
      ...project.evidence.filter(item => !attachedIds.includes(item.id)).map(item => ({
        id: item.id, title: item.title, kind: 'evidence', meta: item.private ? 'Private evidence' : 'Evidence',
      })),
      ...project.sources.filter(item => !attachedSourceIds.includes(item.id) && watsonSourceContext(item)).map(item => ({
        id: item.id, title: item.title, kind: 'source', meta: sourceDomain(item) || 'Source',
      })),
      ...(project.notes || []).filter(item => !item.archived && item.text.trim() && !contextRecords.some(record => record.draftId === item.id)).map(item => ({
        id: item.id, title: item.title, kind: 'note', meta: 'Private notebook note', text: item.text,
      })),
    ].filter(item => (!filter || item.kind === filter) &&
      [item.title, item.meta].some(value => value?.toLocaleLowerCase().includes(query)));
    const list = find('[data-context-picker-list]');
    const status = find('[data-context-picker-status]');
    const apply = find('[data-context-picker-apply]');
    const update = () => {
      const selected = pickerSelection.size;
      status.textContent = selected ? selected + ' selected' : items.length > 60 ? 'Showing 60 of ' + items.length : items.length + ' results';
      apply.disabled = !selected;
    };
    list.replaceChildren(...items.slice(0, 60).map(item => {
      const row = element('label', '', 'gumshoe-context-result');
      const box = element('input');
      const key = item.kind + ':' + item.id;
      box.type = 'checkbox';
      box.checked = pickerSelection.has(key);
      box.onchange = () => {
        if (box.checked) pickerSelection.set(key, item);
        else pickerSelection.delete(key);
        update();
      };
      row.append(box, itemTitle(item.title, item.meta));
      return row;
    }));
    update();
  }
  pickerSearch.oninput = renderContextPicker;
  pickerKind.onchange = renderContextPicker;
  find('[data-context-picker-apply]').onclick = () => {
    const choices = [...pickerSelection.values()];
    const added = addContext({
      evidenceIds: choices.filter(item => item.kind === 'evidence').map(item => item.id),
      sourceIds: choices.filter(item => item.kind === 'source').map(item => item.id),
      records: choices.filter(item => item.kind === 'note').map(item => ({ ...item, private: true, references: 'Notebook' })),
    });
    if (!added) {
      find('[data-context-picker-status]').textContent = 'No items added. Check existing attachments and the per-request limits.';
      return;
    }
    contextPicker.hidePopover();
    pickerTrigger.focus();
  };
  function contextSignature(context, urls) {
    const model = connections[provider.value];
    return JSON.stringify([provider.value, model?.model, model?.port, getContext().boardId,
      find('[name=gumshoe-scope]').value, context.attachments, context.sources, urls, find('[name=gumshoe-notes]').value.trim(),
      context.privateContext, usesFirecrawl()]);
  }
  function refreshContext() {
    refreshDraftStatus();
    if (panel.hidden) return;
    find('[data-gumshoe-mode=chat]').disabled = Boolean(active || currentConversation()?.archived);
    if (currentTab === 'briefings') library.render();
    linkUI.refresh();
    const attachedCount = renderAttachments();
    if (contextPicker.matches(':popover-open')) renderContextPicker();
    updateReviewMenu();
    const { project } = getContext();
    const workspace = selectedWorkspaceContext();
    const canQuickAttach = Boolean(workspace && (
      attachedIds.length < 9 && project.evidence.some(item => workspace.evidenceIds?.includes(item.id) && !attachedIds.includes(item.id)) ||
      attachedSourceIds.length < 9 && project.sources.some(source => workspace.sourceIds?.includes(source.id) &&
        !attachedSourceIds.includes(source.id) && watsonSourceContext(source)) ||
      contextRecords.length < 9 && workspace.records?.some(record => record.text?.trim() &&
        (!record.id || !contextRecords.some(context => context.draftId === record.id)))
    ));
    quickAttach.hidden = !canQuickAttach;
    quickAttach.disabled = attachSelection.disabled = !canQuickAttach || Boolean(active || linkUI.busy());
    const hasPasted = Boolean(find('[name=gumshoe-urls]').value.trim() || find('[name=gumshoe-notes]').value.trim());
    const scope = find('[name=gumshoe-scope]').value;
    const scopeLabel = scope === 'selected' ? '' : find('[name=gumshoe-scope]').selectedOptions[0]?.textContent;
    const context = contextSources();
    if (currentTab === 'claims') {
      const current = claimTarget.value;
      claimTarget.replaceChildren(new Option('Draft new claims', ''),
        ...(getContext().project.investigationClaims || []).map(claim => new Option(claim.title, claim.id)));
      claimTarget.value = [...claimTarget.options].some(option => option.value === current) ? current : '';
    }
    const destination=find('[data-context-destination]');
    destination.hidden=!contextual;
    destination.textContent=(context.privateContext?'Private context · ':'')+(provider.selectedOptions[0]?.textContent
      ? 'Sent when you ask' : 'Choose a model before sending');
    destination.title = provider.selectedOptions[0]?.textContent || '';
    const { sources } = context;
    find('[data-context]').textContent = sources.length + ' readable records selected';
    let links = [], omitted = 0, linkError = '';
    try { ({ urls: links, omitted } = requestLinks(context)); }
    catch (failure) { linkError = failure.message; }
    const failed = links.filter(url => unavailableLinks.has(url));
    const savedCount = sources.filter(source => source.projectSourceId && source.capturedAt).length;
    find('[data-evidence-health]').textContent = linkError || (
      sources.length + ' readable records · ' + links.length + ' URLs to fetch'
      + (savedCount ? ' · ' + savedCount + ' saved captures' : '')
      + (context.omittedRecords ? ' · ' + context.omittedRecords + ' records omitted for this request' : '')
      + (context.excludedPrivate ? ' · ' + context.excludedPrivate + ' private records excluded' : '')
      + (context.excerptedRecords ? ' · ' + context.excerptedRecords + ' records excerpted' : '')
      + (omitted ? ' · ' + omitted + ' URLs exceed the per-run limit' : '')
      + (failed.length ? ' · Unavailable in last run: ' + failed.join(', ') : '')
    );
    find('[data-preset="Compare sources"]').hidden = sources.length + links.length < 2;
    find('[data-preset="Summarize source"]').hidden = sources.length + links.length < 1;
    find('[data-find-people]').hidden = sources.length + links.length < 1 && !find('[name=gumshoe-notes]').value.trim();
    const signature = contextSignature(context, links);
    if (visibleContext !== signature) find('[name=gumshoe-include-previous]').checked = false;
    visibleContext = signature;
    const continuing = Boolean(history.length && previousContext === signature);
    find('[data-continuing]').hidden = !continuing;
    find('[data-previous-option]').hidden = !history.length || continuing;
    const previousPrivate = currentTab === 'chat' && history.length &&
      (continuing || find('[name=gumshoe-include-previous]').checked) && history.at(-1).result.privateContext !== false;
    const scopeExcluded = context.omittedRecords + omitted;
    find('[data-attachment-summary]').textContent = [scopeLabel, attachedCount + ' attached',
      links.length ? links.length + ' to fetch' : '', hasPasted ? 'Pasted context' : '',
      context.privateContext || previousPrivate ? 'Private material included' : '',
      scopeExcluded ? scopeExcluded + ' omitted' : ''].filter(Boolean).join(' · ');
    updateContextEstimate(context, links);
    const option = provider.selectedOptions[0];
    const capture = usesFirecrawl() ? 'Firecrawl Cloud receives the listed URLs.' : 'Links are fetched directly.';
    const model = provider.value === 'ollama' ? 'Ollama receives the included context. Local inference depends on your Ollama configuration.' : option ? option.textContent + ' receives the included context.' : 'Choose a model connection first.';
    find('[data-evidence-disclosure]').textContent = model + ' ' + capture + (omitted ? ' ' + omitted + ' additional links are listed in evidence but will not be fetched in this run.' : '');
  }
  const activeModelKey = 'lazarus-pi:gumshoe-active-model-provider';
  function configured(name) {
    const connection = connections[name];
    return Boolean(connection?.model && (name === 'ollama' || connection.hasKey));
  }
  function renderProviderStatus() {
    find('[data-provider-status-list]').replaceChildren(...Object.entries(providerNames).map(([name, display]) => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = display;
      button.setAttribute('aria-pressed', String(settingsProvider.value === name));
      button.onclick = () => { settingsProvider.value = name; refreshSettings(); settingsProvider.focus(); };
      const state = document.createElement('span');
      const saved = connections[name];
      state.textContent = configured(name) ? saved.model + ' · Configured'
        : saved?.model && name !== 'ollama' ? saved.model + ' · API key required' : 'Set up';
      row.append(button, state);
      return row;
    }));
  }
  async function refreshConnections() {
    const previous = provider.value || localStorage.getItem(activeModelKey);
    connections = await desktop.gumshoeConnections();
    provider.replaceChildren(...Object.entries(providerNames).flatMap(([name, label]) => configured(name)
      ? [new Option(label + ' · ' + connections[name].model, name)] : []));
    if (configured(previous)) provider.value = previous;
    find('[data-model-switch-label]').hidden = !provider.value;
    find('[data-connect-model]').hidden = Boolean(provider.value);
    refreshSettings();
    refreshResearchChoices();
    refreshContext();
  }
  const linkCapture = find('[data-link-capture]');
  function usesFirecrawl() { return linkCapture.value === 'firecrawl'; }
  const openResearchSettings = mountResearchProviderSettings({ desktop, onChange: saved => {
    connections = saved;
    refreshResearchChoices();
    refreshContext();
    document.dispatchEvent(new Event('research-providers-changed'));
  } });
  find('[data-connect-research]').onclick = openResearchSettings;
  function refreshResearchChoices() {
    const previous = linkCapture.value;
    const firecrawl = connections.firecrawl?.hasKey;
    linkCapture.replaceChildren(new Option('Direct download', 'direct'));
    if (firecrawl) linkCapture.add(new Option('Firecrawl Cloud', 'firecrawl'));
    if (firecrawl && previous === 'firecrawl') linkCapture.value = previous;
  }
  function setConnectionStatus(state, message) {
    connectionStatus.dataset.state = state;
    connectionStatus.textContent = message;
    connectionStatus.hidden = !message;
  }
  function selectedModel() {
    return modelChoice.value === '__custom' ? customModel.value.trim() : modelChoice.value;
  }
  function syncModelField() {
    find('[data-custom-model]').hidden = modelChoice.value !== '__custom';
  }
  function setModelOptions(models, choice, custom = false) {
    modelChoice.replaceChildren(...models.map(model => new Option(model, model)), new Option('Custom model…', '__custom'));
    modelChoice.value = custom || (choice && !models.includes(choice)) ? '__custom' : choice || models[0] || '__custom';
    customModel.value = modelChoice.value === '__custom' ? choice || '' : '';
    syncModelField();
  }
  async function loadLocalModels() {
    const lookup = ++modelLookup;
    const port = Number(find('[name=gumshoe-port]').value);
    modelStatus.hidden = false;
    modelStatus.textContent = 'Checking for installed models…';
    try {
      const models = await desktop.gumshoeModels(port);
      if (lookup !== modelLookup || settingsProvider.value !== 'ollama' || port !== Number(find('[name=gumshoe-port]').value)) return;
      discoveredModels = { port, models };
      const current = selectedModel();
      setModelOptions(models, current);
      modelStatus.textContent = models.length ? models.length + ' installed models found.' : 'No installed models found. Enter a custom model ID.';
    } catch {
      if (lookup !== modelLookup || settingsProvider.value !== 'ollama' || port !== Number(find('[name=gumshoe-port]').value)) return;
      modelStatus.textContent = 'Ollama is unavailable. Start it and refresh installed models, or enter a custom model ID.';
    }
    modelStatus.hidden = !modelStatus.textContent;
  }
  function refreshSettings() {
    modelLookup++;
    connectionTest++;
    testButton.disabled = false;
    setConnectionStatus('', '');
    modelStatus.hidden = true;
    const name = settingsProvider.value;
    const current = connections[name];
    const local = name === 'ollama';
    renderProviderStatus();
    find('[name=gumshoe-port]').value = current?.port || 11434;
    find('[name=gumshoe-key]').value = '';
    find('[data-port-field]').hidden = !local;
    find('[data-key-field]').hidden = local;
    find('[data-remove-key]').hidden = local || !current?.hasKey;
    find('[data-list-models]').hidden = !local;
    find('[data-key-status]').textContent = current?.hasKey ? 'Key saved' : '';
    const port = Number(find('[name=gumshoe-port]').value);
    setModelOptions(local && discoveredModels.port === port ? discoveredModels.models : chatModels[name] || [], current?.model);
  }
  async function saveSettings(removeKey) {
    const key = find('[name=gumshoe-key]').value.trim();
    await desktop.saveGumshoeConnection({
      provider: settingsProvider.value, model: selectedModel(), port: find('[name=gumshoe-port]').value,
      key: key || undefined, removeKey,
    });
    document.dispatchEvent(new Event('watson-models-changed'));
    await refreshConnections();
    refreshContext();
    setConnectionStatus('ready', removeKey ? 'Key removed.' : 'Connection saved.');
  }
  function openBriefingSource(source, quote) {
    if (source.projectSourceId) return openProjectSource(source.projectSourceId, { quote, capturedAt: source.capturedAt, captureVersion: source.version });
    if (source.url) return desktop.openResearchURL(source.url);
    if (source.evidenceId) return openEvidence(source.evidenceId);
  }
  function briefingSources(sources) {
    const { project } = getContext();
    const records = new Map(project.sources.map(source => [source.id, source]));
    const evidence = new Map(project.evidence.map(item => [item.id, item]));
    return sources.map(source => {
      const record = records.get(source.projectSourceId || evidence.get(source.evidenceId)?.sourceId);
      const capture = record?.webCaptures?.find(item => (source.version && item.version === source.version)
        || (source.capturedAt && item.capturedAt === source.capturedAt));
      const image = record?.kind === 'image' && (record.asset || record.linked)
        ? { key: 'image:' + (record.asset || record.id), sourceId: record.id, linked: Boolean(record.linked), load: () => desktop.readAsset(record.id) }
        : capture?.thumbnail ? { key: 'image:' + capture.thumbnail, thumbnail: capture.thumbnail, load: async () => capture.thumbnail } : null;
      let fileName = record?.fileName;
      if (!fileName && source.url) {
        try { fileName = new URL(source.url).pathname.split('/').at(-1); } catch {}
      }
      return { ...source, image, fileName, open: quote => image && record.kind === 'image'
        ? openProjectSource(record.id, {}) : openBriefingSource(source, quote) };
    });
  }
  function renderPassages(container, citations, sources) {
    const byId = new Map(sources.map(source => [source.id, source]));
    const groups = new Map();
    for (const citation of citations) {
      const source = byId.get(citation.sourceId);
      if (!source) continue;
      let key = source.evidenceId ? 'evidence:' + source.evidenceId : 'source:' + source.id;
      if (source.url) {
        try { key = canonicalURL(source.url); }
        catch { key = source.url; }
      }
      key = JSON.stringify([key, source.projectSourceId || '', source.evidenceId || '', source.version || '', source.capturedAt || '']);
      if (!groups.has(key)) groups.set(key, { source, quotes: new Map() });
      const group = groups.get(key);
      const quoteKey = citation.quote.replace(/\s+/g, ' ').trim();
      if (!group.quotes.has(quoteKey)) group.quotes.set(quoteKey, citation.quote);
    }
    for (const { source, quotes } of groups.values()) {
      const details = element('details', '', 'gumshoe-citation');
      const count = quotes.size;
      details.append(element('summary', source.title + (count > 1 ? ' · ' + count + ' excerpts' : '')));
      for (const quote of quotes.values()) details.append(element('blockquote', quote));
      if (source.evidenceId) {
        const button = element('button', 'Open evidence');
        button.type = 'button';
        button.onclick = () => openEvidence(source.evidenceId).catch(failure => error(failure.message));
        details.append(button);
      }
      if (source.capturedAt) details.append(element('small', 'Captured ' + new Date(source.capturedAt).toLocaleString()));
      if (source.url || source.projectSourceId) {
        const button = element('button', 'Open source');
        button.type = 'button';
        button.onclick = () => openBriefingSource(source, [...quotes.values()][0]).catch(failure => error(failure.message));
        details.append(button);
      }
      container.append(details);
    }
  }
  function renderHistory() {
    cancelBriefingRequest();
    if (currentTab === 'chat') closeBriefing();
    voice.stop();
    autoplayLatest = null;
    const list = find('[data-conversation]');
    list.replaceChildren();
    conversationHistory.render(chatId);
    renderConversationTitle();
    for (const turn of history) {
      const answer = element('article', '', 'gumshoe-answer');
      const formatted = element('div', '', 'gumshoe-agent-text');
      renderGumshoeAnswer(formatted, turn.result.summary);
      answer.append(element('h3', turn.question), formatted);
      if (!turn.result.citations.length) answer.append(element('p', 'No matching citation. Verify this answer against the sources.', 'gumshoe-warning'));
      renderPassages(answer, turn.result.citations, turn.result.sources);
      const save = element('button', 'Save note');
      save.type = 'button';
      save.onclick = () => {
        try { saveNote(turn.result.summary); setStatus('Saved to Notebook.'); }
        catch (failure) { error(failure.message); }
      };
      if (turn === history.at(-1) && turn.result.followups?.length && !currentConversation()?.archived) {
        const actions = element('div', '', 'gumshoe-actions gumshoe-followups');
        for (const item of turn.result.followups) {
          const follow = element('button', item.label);
          follow.type = 'button';
          follow.onclick = () => {
            if (active) return;
            question.value = item.question;
            if (!find('[data-previous-option]').hidden) question.focus();
            else if (item.action === 'timeline') { switchTab('investigation'); question.value = item.question; question.focus(); }
            else { run('chat'); }
          };
          actions.append(follow);
        }
        answer.append(actions);
      }
      const footer = element('footer','','gumshoe-answer-footer');
      footer.append(save);
      answer.append(footer);
      const getSources = () => briefingSources(turn.result.sources);
      const briefingOptions = {
        answer, formatted, turn, footer, element, narration: voice.briefingAudio, soundtrack, getSources,
        downloadControl: !desktop.web || desktop.webBriefingExport
          ? player => mountBriefingDownloads({ desktop, getProject: () => getContext().project, turn, getSources, ...player }) : undefined,
        activate: activateBriefing,
        renderSources: host => renderPassages(host, turn.result.citations, turn.result.sources),
        async onSave(input) {
          const caseId = getContext().project.id;
          const cited = new Set(input.turn.result.citations.map(citation => citation.sourceId));
          for (const source of input.sources) {
            if (!cited.has(source.id) || !source.image?.linked) continue;
            const data = await source.image.load().catch(() => null);
            if (caseId !== getContext().project.id) return;
            const match = /^data:(image\/(?:png|jpeg|webp|gif));base64,([A-Za-z0-9+/=]+)$/i.exec(data || '');
            if (!match) continue;
            const thumbnail = await linkPreviewThumbnail({ type: match[1], bytes: Uint8Array.from(atob(match[2]), c => c.charCodeAt(0)) });
            if (thumbnail && thumbnail.length <= 42970) source.image.thumbnail = 'data:image/jpeg;base64,' + thumbnail;
          }
          if (caseId === getContext().project.id && await library.save(input)) switchTab('briefings', true);
        },
      };
      attachGumshoeBriefing(briefingOptions);
      if (turn.result.summary.trim()) attachBriefingGenerator(briefingOptions);
      autoplayLatest = voice.attach(answer, turn, footer, pauseBriefing);
      list.append(answer);
    }
  }
  function renderConversationTitle() {
    if (currentTab === 'chat') {
      const title = currentConversation()?.title;
      viewTitle.textContent = title ? 'Chat · ' + title : 'Chat';
    }
  }
  function attachBriefingGenerator(options) {
    const { answer, footer, turn } = options;
    const setup = element('div', '', 'watson-briefing-setup');
    setup.hidden = true;
    const notice = element('p');
    const feedback = element('p');
    feedback.setAttribute('role', 'status');
    const confirm = element('button', 'Generate draft');
    const cancel = element('button', 'Cancel');
    const trigger = element('button', 'Generate briefing');
    for (const button of [trigger, confirm, cancel]) button.type = 'button';
    const draft = element('div');
    const citations = turn.result.citations.map(entry => ({
      title: turn.result.sources.find(source => source.id === entry.sourceId)?.title || 'Source',
      quote: entry.quote,
    }));
    let selection;
    trigger.onclick = () => {
      setup.hidden = false;
      const name = provider.value;
      const model = connections[name]?.model;
      selection = model ? { provider: name, model } : null;
      notice.textContent = selection
        ? 'Send this question, answer, and ' + citations.length + ' cited excerpts to ' + providerNames[name] + ' · ' + model + '.'
          + (turn.result.privateContext ? ' This answer may contain private case information.' : '')
        : 'Save a model connection in Watson settings to generate a briefing.';
      confirm.disabled = !selection;
      (selection ? confirm : cancel).focus();
    };
    cancel.onclick = () => {
      if (briefingRequest?.owner === setup) cancelBriefingRequest();
      setup.hidden = true;
      trigger.focus();
    };
    confirm.onclick = async () => {
      if (!selection || briefingRequest || active || extraction || linkUI.busy()) {
        feedback.textContent = 'Wait for the current Watson run to finish.';
        return;
      }
      const id = crypto.randomUUID();
      const request = { owner: setup, cancelled: false, cancel() {
        if (request.cancelled) return;
        request.cancelled = true;
        feedback.textContent = '';
        void desktop.cancelGumshoeBriefing(id).catch(() => {});
      } };
      briefingRequest = request;
      const caseId = getContext().project.id;
      trigger.disabled = confirm.disabled = true;
      feedback.textContent = 'Generating briefing draft…';
      try {
        const cards = await desktop.generateGumshoeBriefing({ ...selection, question: turn.question,
          summary: turn.result.summary, citations }, id);
        if (request.cancelled || getContext().project.id !== caseId || !answer.isConnected || panel.hidden) return;
        closeBriefing();
        draft.replaceChildren();
        const draftFooter = element('div', '', 'gumshoe-answer-footer');
        draft.append(draftFooter);
        const player = attachGumshoeBriefing({ ...options, answer: draft, footer: draftFooter,
          savedCards: cards, openLabel: 'Review generated briefing' });
        setup.hidden = true;
        feedback.textContent = '';
        player.open();
      } catch (failure) {
        if (!request.cancelled) feedback.textContent = failure.message.replace(/^Error invoking remote method '[^']+': Error: /, '');
      } finally {
        if (briefingRequest === request) briefingRequest = null;
        trigger.disabled = confirm.disabled = false;
      }
    };
    setup.append(notice, confirm, cancel);
    footer.append(trigger);
    footer.after(setup, feedback, draft);
  }
  function activateBriefing(briefing) {
    if (activeBriefing !== briefing) closeBriefing();
    activeBriefing = briefing;
    voice.stop();
  }
  const library = mountBriefingLibrary({
    host: views.get('briefings'), element,
    getProject: () => getContext().project, update: updateBriefings,
    newBriefing() {
      switchTab('chat');
      const latest = find('[data-conversation] .gumshoe-answer:last-child [data-play-briefing]');
      if (latest) {
        latest.focus();
        if (latest.getAttribute('aria-expanded') !== 'true') latest.click();
      } else {
        setStatus('Ask Watson a question to start a briefing.');
        question.focus();
      }
    },
    mountPreview(answer, saved) {
      const formatted = element('details', '', 'watson-saved-transcript');
      const transcript = element('div', '', 'gumshoe-agent-text');
      renderGumshoeAnswer(transcript, saved.summary);
      formatted.append(element('summary', 'Full response'), transcript);
      const footer = element('footer', '', 'gumshoe-answer-footer');
      answer.append(footer, formatted);
      const turn = { question: saved.question, result: { summary: saved.summary, citations: saved.citations, privateContext: saved.privateContext } };
      const getSources = () => saved.sources.map(source => ({
          ...source,
          image: source.image && { ...source.image, async load() {
            if (source.image.thumbnail) return source.image.thumbnail;
            const record = getContext().project.sources.find(item => item.id === source.image.sourceId && item.kind === 'image');
            if (!source.image.linked && record?.asset && 'image:' + record.asset === source.image.key) return desktop.readAsset(record.id);
          } },
          open: quote => source.image?.sourceId && getContext().project.sources.some(item => item.id === source.image.sourceId)
            ? openProjectSource(source.image.sourceId, {}) : openBriefingSource(source, quote),
        }));
      return attachGumshoeBriefing({
        answer, formatted, footer, turn, element, narration: voice.briefingAudio, soundtrack, savedCards: saved.cards,
        presentationTitle: saved.title, presentationSubtitle: saved.subtitle, activate: activateBriefing, getSources,
        downloadControl: !desktop.web || desktop.webBriefingExport
          ? player => mountBriefingDownloads({ desktop, getProject: () => getContext().project, turn, getSources, ...player }) : undefined,
        renderSources: host => renderPassages(host, saved.citations, saved.sources),
      });
    },
  });
  function renderClaims() {
    const review = find('[data-claim-results]');
    review.replaceChildren();
    if (!claimsResult) {
      return;
    }
    const { response, context } = claimsResult;
    review.append(element('h3', context.claim ? 'Suggested claim revision' : 'Proposed claims and hypotheses'));
    if (context.claim) {
      review.append(element('p', 'Current claim · ' + context.claim.title), element('p', context.claim.rationale));
      const { project } = getContext();
      for (const entry of context.claim.evidence) {
        const title = project.evidence.find(item => item.id === entry.evidenceId)?.title
          || project.sources.find(item => item.id === entry.citation?.sourceId)?.title;
        if (title) review.append(element('small', entry.role + ' · ' + title));
      }
    }
    if (!response.claims.length) review.append(element('p', 'No claim proposals were returned for this evidence.'));
    const revision = response.claims.find(proposal => proposal.supported) || response.claims[0];
    for (const proposal of context.claim ? [revision].filter(Boolean) : response.claims) {
      const row = element('article', '', 'gumshoe-draft');
      row.append(element('small', proposal.kind === 'hypothesis' ? 'Open hypothesis' : 'Proposed claim'),
        element('h3', proposal.title), element('p', proposal.rationale));
      for (const [role, label] of [['supports', 'Supports'], ['contradicts', 'Contradicts'], ['context', 'Context']]) {
        const links = proposal.links.filter(link => link.role === role);
        if (!links.length) continue;
        const group = element('section', '');
        group.append(element('strong', label));
        renderPassages(group, links, response.sources);
        row.append(group);
      }
      if (proposal.gaps.length) {
        const gaps = element('ul', '');
        gaps.append(...proposal.gaps.map(gap => element('li', gap)));
        row.append(element('strong', 'What to investigate next'), gaps);
      }
      if (!proposal.supported) {
        row.append(element('p', 'Needs review · ' + proposal.reason, 'gumshoe-warning'));
        if (!context.claim) row.append(element('p', 'You can save this as an open hypothesis and review the evidence in Claims.'));
      }
      const add = element('button', proposal.acceptedId ? 'Open in Claims' : context.claim ? 'Apply claim revision' : proposal.supported ? 'Add to Claims' : 'Save as open hypothesis', 'primary');
      if (!proposal.acceptedId) labelWithIcon(add, context.claim ? 'cardsCheck' : proposal.supported ? 'documentFlag' : 'bookmarkQuestion');
      add.type = 'button';
      add.disabled = !!context.claim && !proposal.supported;
      if (add.disabled) row.append(element('p', 'A revision needs supporting evidence. Add a source and run claim review again.', 'gumshoe-warning'));
      add.onclick = () => {
        try {
          if (proposal.acceptedId) {
            openClaim(proposal.acceptedId);
            hidePanel();
            return;
          }
          proposal.acceptedId = acceptClaim(context, proposal, response.sources);
          renderClaims();
          refreshContext();
          const saved = element('p', context.claim ? 'Claim revision saved.' : proposal.supported ? 'Saved as open in Claims.' : 'Open hypothesis saved in Claims.');
          saved.setAttribute('role', 'status');
          review.prepend(saved);

        } catch (failure) { error(failure.message); }
      };
      const linkedCards = proposal.links.map(link => ({ link, source: response.sources.find(source => source.id === link.sourceId) }))
        .filter(({ source }) => source?.evidenceId);
      if (linkedCards.length) {
        const preview = element('details', '', 'gumshoe-claim-preview');
        preview.append(element('summary', 'Preview board connections'));
        for (const { link, source } of linkedCards) {
          const connection = element('p', '');
          const card = element('button', source.title);
          card.type = 'button';
          card.onclick = () => openEvidence(source.evidenceId).catch(failure => error(failure.message));
          connection.append(card, document.createTextNode(' → ' + link.role + ' → ' + proposal.title));
          preview.append(connection);
        }
        row.append(preview);
      }
      row.append(add);
      review.append(row);
    }
  }
  function renderReview(previous) {
    const current = result;
    const context = resultContext;
    const page = createWatsonDraftsPage({ element, title: 'Watson Drafts', onBack() {
      closeDrafts();
      if (panel.hidden) toggle.click();
      switchTab('investigation', true);
    } });
    const review = page.element;
    draftsHost.replaceChildren(review);
    const reviewNotice = element('p', previous?.message || '');
    reviewNotice.hidden = !previous?.message;
    const originalBoardTitle = context?.boardTitle || getContext().project.boards.find(board => board.id === context?.boardId)?.title;
    if (originalBoardTitle) page.notice.append(element('p', 'Original board · ' + originalBoardTitle));
    page.notice.append(reviewNotice);
    page.footer.prepend(page.summary);
    page.summary.setAttribute('aria-live', 'polite');
    if (previous?.receipt) {
      for (const item of previous.receipt.applied) {
        const line = element('div', '', 'watson-drafts-receipt');
        const name = element('strong', item.openQuestion ? 'Open question added' : 'Draft applied');
        const view = element('button', item.openQuestion ? item.title : 'View evidence');
        view.type = 'button';
        if (item.openQuestion) view.setAttribute('aria-label', 'View question · ' + item.title);
        view.onclick = () => {
          try {
            if (!isDraftsOpen() || draftsHost.firstElementChild !== review) throw Error('Open the current draft review to see this item.');
            viewDraftEvidence({ caseId: previous.receipt.caseId, evidenceId: item.evidenceId });
          } catch (failure) { reviewNotice.hidden = false; reviewNotice.textContent = failure.message; }
        };
        const location = 'Evidence' + (item.boardTitle ? ' · ' + item.boardTitle : '');
        if (item.openQuestion) line.append(name, view, element('span', location));
        else line.append(name, element('span', item.title + ' · ' + location), view);
        page.notice.append(line);
      }
      appendClaimsAction();
    }
    if (!result) {
      page.detail.append(element('p', 'No drafts left to review.'));
      return;
    }
    const optionPanel = page.options;
    const { project: reviewProject, boardId: currentBoardId } = getContext();
    const freshness = investigationFreshness(reviewProject, context.inputSnapshot, result);
    const checks = [];
    const rows = [];
    let focusedRef;
    const proposedLinks = [];
    const map = element('div', '', 'gumshoe-map');
    const cardTypes = ['note', 'source', 'person', 'organization', 'question', 'quote'];
    const titleFor = ref => result.drafts.find(draft => draft.ref === ref)?.title || result.sources.find(source => source.id === ref)?.title || ref;
    if (result.planningFailed) optionPanel.append(element('p', 'Board planning was unavailable. You can still review the evidence drafts.'));
    const selectAll = element('input', '');
    selectAll.type = 'checkbox';
    const selectLabel = element('label', '', 'gumshoe-select-all');
    selectLabel.append(selectAll, document.createTextNode('Select all eligible changes'));
    page.queueHeader.append(selectLabel);
    const note = element('input', '');
    note.type = 'checkbox';
    note.checked = Boolean(previous?.note);
    const noteLabel = element('label', '');
    noteLabel.append(note, document.createTextNode('Save briefing to Notebook'));
    const preview = element('p', '', 'gumshoe-preview');
    preview.id = 'gumshoe-apply-preview';
    preview.setAttribute('aria-live', 'polite');
    const applyButton = element('button', 'Apply selected changes', 'primary');
    labelWithIcon(applyButton, 'cardsCheck');
    applyButton.setAttribute('aria-describedby', preview.id);
    const destination = element('select', '');
    const originalBoard = reviewProject.boards.find(board => board.id === context.boardId);
    const originalDestination = new Option(currentBoardId === context.boardId ? 'Add to current board' : 'Add to original board', 'current');
    originalDestination.disabled = !originalBoard;
    destination.append(new Option('Create new board', 'new'), originalDestination);
    if (previous?.destination && !(previous.destination === 'current' && !originalBoard)) destination.value = previous.destination;
    if (resultContext.autoBoard) {
      const destinationLabel = element('label', 'Destination');
      destinationLabel.append(destination);
      optionPanel.append(destinationLabel);
    }
    const previewProject = () => {
      const { project } = getContext();
      const boardId = resultContext.autoBoard && destination.value === 'new' ? '' : resultContext.boardId;
      return { project, boardId };
    };
    const includeNote = result.summary && !result.briefingSaved;
    const briefingChange = freshness.briefingChanges()[0];
    if (briefingChange) {
      note.disabled = true;
      note.checked = false;
      noteLabel.append(element('small', investigationChangeMessage(briefingChange), 'gumshoe-warning'));
    }
    const eligible = () => checks.filter(check => !check.disabled).concat(includeNote && !note.disabled ? [note] : []);
    selectAll.onchange = () => {
      for (const check of eligible()) check.checked = selectAll.checked;
      updatePreview();
    };
    function updatePreview() {
      const available = eligible();
      const checked = available.filter(check => check.checked).length;
      selectAll.disabled = available.length === 0;
      selectAll.checked = checked > 0 && checked === available.length;
      selectAll.indeterminate = checked > 0 && checked < available.length;
      const selected = checks.filter(check => check.checked);
      const count = selected.length;
      const questions = selected.filter(check => result.drafts[Number(check.value)]?.humanReview === 'open-question').length;
      const { project, boardId } = previewProject();
      const selectedRefs = new Set(selected.map(check => result.drafts[Number(check.value)].ref));
      for (const source of result.sources) {
        if (project.cards.some(card => card.boardId === boardId && card.evidenceId === source.evidenceId)) selectedRefs.add(source.id);
      }
      for (const { link, check, dependency } of proposedLinks) {
        check.disabled = Boolean(freshness.linkChanges(link).length) || !selectedRefs.has(link.from) || !selectedRefs.has(link.to);
        dependency.hidden = !check.disabled;
        if (check.disabled) check.checked = false;
      }
      const linksSelected = proposedLinks.filter(item => item.check.checked).length;
      const selectedTypes = [count - questions && (count - questions) + ' draft' + (count - questions === 1 ? '' : 's'),
        questions && questions + ' open question' + (questions === 1 ? '' : 's'),
        linksSelected && linksSelected + ' connection' + (linksSelected === 1 ? '' : 's'), note.checked && '1 briefing'].filter(Boolean);
      page.summary.textContent = selectedTypes.length ? new Intl.ListFormat().format(selectedTypes) + ' selected' : 'No changes selected';
      applyButton.disabled = !selectedTypes.length;
      if (!count && !proposedLinks.some(item => item.check.checked)) {
        map.replaceChildren();
        preview.textContent = note.checked ? 'The briefing will be saved to Notebook.' : available.length ? 'Select an eligible draft, connection, or briefing to apply.' : 'No drafts are ready to add. Check the review reasons above.';
        return;
      }
      try {
        const toPlace = selected.map(check => result.drafts[Number(check.value)]).filter(draft => gumshoeDraftNeedsPlacement(project, boardId, draft));
        const additions = toPlace.length;
        const slots = gumshoePlacements(project, boardId, toPlace.map(draft => gumshoeDraftSize(project, draft)));
        const cards = selected.map(check => result.drafts[Number(check.value)]);
        const links = proposedLinks.filter(item => item.check.checked).map(item => item.link);
        for (const ref of new Set(links.flatMap(link => [link.from, link.to]))) {
          if (!cards.some(card => card.ref === ref)) cards.push({ ref, title: titleFor(ref), cardType: 'Existing card' });
        }
        renderBoardMap(map, cards.map(card => ({ ...card, type: card.cardType || card.kind })), links);
        preview.textContent = slots.length + ' board placements · ' + (count - additions) + ' existing records updated · ' + links.length + ' connections';
      } catch (failure) {
        preview.textContent = failure.message;
        applyButton.disabled = true;
      }
    }
    for (const [index, draft] of result.drafts.entries()) {
      const row = element('article', '', 'gumshoe-draft');
      const isCurrentDraft = () => enabled() && isDraftsOpen() && draftsHost.firstElementChild === review
        && review.contains(row) && result === current && resultContext === context && result?.drafts[index] === draft
        && getContext().project.id === context.caseId;
      const check = element('input', '');
      check.type = 'checkbox';
      check.value = index;
      check.dataset.draftRef = draft.ref;
      const target = draft.targetEvidenceId && getContext().project.evidence.find(item => item.id === draft.targetEvidenceId);
      const privateConflict = target && result.privateContext && !target.private;
      const staleNotice = element('p', '', 'gumshoe-warning');
      function updateFreshness() {
        const changes = freshness.draftChanges(draft);
        staleNotice.hidden = !changes.length;
        staleNotice.replaceChildren();
        for (const change of changes) {
          const line = element('span', investigationChangeMessage(change));
          if (!change.removed) {
            const open = element('button', change.kind === 'source' ? 'Review source' : 'Review evidence');
            open.type = 'button';
            open.onclick = () => Promise.resolve().then(() => change.kind === 'source'
              ? openProjectSource(change.id, {}) : openEvidence(change.id))
              .catch(failure => { reviewNotice.hidden = false; reviewNotice.textContent = failure.message; });
            line.append(' ', open);
          }
          staleNotice.append(line);
        }
        return Boolean(changes.length);
      }
      const stale = updateFreshness();
      check.disabled = !draft.supported || privateConflict || stale;
      check.checked = !check.disabled && Boolean(previous?.selected.has(draft.ref));
      check.onchange = updatePreview;
      checks.push(check);
      check.setAttribute('aria-label', draft.title);
      const kind = draft.targetEvidenceId ? 'Timeline correction' : draft.kind === 'event' ? 'New timeline event' : 'New evidence';
      row.append(element('small', kind), element('p', draft.date ? (draft.targetEvidenceId ? (draft.previousDate || 'Date unknown') + ' → ' : '') + draft.date + ' · ' + draft.text : draft.text));
      row.append(staleNotice);
      const sourcePane = element('div');
      if (privateConflict) row.append(element('p', 'Private context cannot update a public event. Run again with public sources or use a private event.', 'gumshoe-warning'));
      if (!draft.supported && !stale) {
        const run = result;
        const context = resultContext;
        const currentProject = () => {
          if (!isCurrentDraft()) {
            throw Error('Open this draft in its original case to review it.');
          }
          return getContext().project;
        };
        const rerender = (message, selectedRef) => {
          const state = reviewState(message);
          if (selectedRef) state.selected.add(selectedRef);
          renderReview(state);
          const selected = [...draftsHost.querySelectorAll('[data-draft-ref]')].find(input => input.dataset.draftRef === selectedRef);
          selected?.focus({ preventScroll: true });
        };
        const resolve = (action, fields) => {
          const resolved = resolveWatsonDraft(currentProject(), run, index, { ...fields, action });
          run.drafts[index] = resolved.draft;
          run.sources = resolved.sources;
          rerender(action === 'question' ? 'Open question ready to add.' : 'Reviewed draft ready to add.', draft.ref);
        };
        const project = getContext().project;
        const sameCase = project.id === context.caseId;
        const targets = !sameCase || draft.kind !== 'event' ? [] : project.evidence
          .filter(item => item.type === 'event' && (!run.privateContext || item.private))
          .map(item => ({ id: item.id, title: item.title, date: item.attributes?.dateStart || '' }));
        row.append(renderWatsonDraftReview({ element, draft, reason: draft.reason, sourcePane,
          passages: sameCase ? watsonDraftPassages(project, run, index) : [], targets,
          findPassages: query => watsonDraftPassages(currentProject(), run, index, query),
          onOpenPassage: item => { currentProject(); return openBriefingSource(item.source, item.quote); },
          onSave: fields => resolve('confirm', fields), onQuestion: fields => resolve('question', fields),
          onDismiss() {
            currentProject();
            run.drafts.splice(index, 1);
            run.connections = (run.connections || []).filter(link => link.from !== draft.ref && link.to !== draft.ref);
            rerender('Draft dismissed.');
          },
        }));
      } else if (draft.humanReview) {
        row.append(element('p', draft.humanReview === 'open-question' ? 'Open question · Ready to add' : 'Reviewed · Ready to add'));
      }
      if (draft.personDraft || draft.cardType === 'person') {
        const { project } = getContext();
        const privateEvidence = result.privateContext || draft.citations.some(citation => {
          const source = result.sources.find(item => item.id === citation.sourceId);
          const stored = project.sources.find(item => item.id === source?.projectSourceId);
          return source?.private || stored?.gumshoeJobPrivate || stored?.privateNoteId
            || project.evidence.some(item => item.id === source?.evidenceId && item.private);
        });
        const allMatches = gumshoePeopleMatches(project, draft);
        const matches = privateEvidence ? allMatches.filter(person => person.private) : allMatches;
        const selector = element('select', '');
        selector.setAttribute('aria-label', 'Action for ' + draft.title);
        if (matches.length > 1) selector.append(new Option('Choose a matching person or create a separate record', ''));
        selector.append(new Option('Add new Person card', 'new'));
        for (const person of matches) {
          const placed = project.cards.some(card => card.boardId === resultContext.boardId && card.evidenceId === person.id);
          selector.append(new Option((placed ? 'Attach evidence to ' : 'Place existing person · ') + person.title, person.id));
        }
        selector.value = matches.some(person => person.id === draft.personEvidenceId) ? draft.personEvidenceId
          : draft.personChoice === 'new' ? 'new' : matches.length === 1 ? matches[0].id : matches.length > 1 ? '' : 'new';
        const role = element('input', '');
        role.placeholder = 'Optional role in this investigation';
        role.setAttribute('aria-label', 'Role for ' + draft.title);
        role.value = draft.role || '';
        role.maxLength = 100;
        role.oninput = () => { if (isCurrentDraft()) draft.role = role.value.trim(); };
        const update = () => {
          draft.personChoice = selector.value;
          draft.personEvidenceId = selector.value === 'new' ? null : selector.value || null;
          check.disabled = !draft.supported || privateConflict || !selector.value || updateFreshness();
          if (check.disabled) check.checked = false;
          role.disabled = Boolean(draft.personEvidenceId);
        };
        if (matches.length > 1) row.append(element('p', 'Choose which Person record to use, or create a new card.', 'gumshoe-warning'));
        if (matches.length < allMatches.length) row.append(element('p', 'Private context can only be added to a private Person record.', 'gumshoe-warning'));
        selector.onchange = () => { if (isCurrentDraft()) { update(); updatePreview(); } };
        update();
        row.append(selector, role);
        if (draft.aliases?.length) row.append(element('p', 'Aliases · ' + draft.aliases.join(', ')));
      } else if (draft.kind !== 'event' && draft.humanReview !== 'open-question') {
        const type = element('select', '');
        type.setAttribute('aria-label', 'Card type for ' + draft.title);
        type.append(...cardTypes.map(value => new Option(value[0].toUpperCase() + value.slice(1), value)));
        type.value = draft.cardType || 'note';
        type.onchange = () => { if (isCurrentDraft()) { draft.cardType = type.value; updatePreview(); } };
        row.append(type);
      }
      if (draft.citations.length) renderPassages(sourcePane, draft.citations, result.sources);
      if (!sourcePane.childElementCount) sourcePane.append(element('p', 'No cited passage.'));
      const queued = createWatsonDraftQueueRow({ element, title: draft.title, check,
        status: stale ? 'Changed since drafting' : check.disabled ? 'Needs review' : draft.humanReview === 'open-question' ? 'Ready to add as open question' : 'Ready to add',
        focused: false, onFocus: () => focusDraft(draft.ref) });
      rows.push({ ref: draft.ref, title: draft.title, row, sourcePane, queued });
      page.queue.append(queued);
    }
    if (result.connections?.length) {
      const graph = element('section', '', 'gumshoe-graph-review');
      graph.append(element('h3', 'Suggested connections'), element('p', 'Select both cards to enable a connection. You can apply cards without adding lines.'));
      for (const link of result.connections) {
        const row = element('article', '', 'gumshoe-draft');
        const check = element('input', '');
        check.type = 'checkbox';
        check.onchange = updatePreview;
        const label = element('label', '');
        label.append(check, document.createTextNode(titleFor(link.from) + ' → ' + titleFor(link.to)));
        const name = element('input', '');
        name.maxLength = 80;
        name.value = link.label;
        const savedLink = previous?.links.get(link);
        if (savedLink) { name.value = savedLink.label; check.checked = savedLink.checked; }
        name.setAttribute('aria-label', 'Connection label');
        row.append(label, name, element('p', link.reason));
        graph.append(row);
        const change = freshness.linkChanges(link)[0];
        const dependency = element('small', change ? investigationChangeMessage(change) : 'Select both endpoint drafts or place their evidence on this board first.');
        row.append(dependency);
        proposedLinks.push({ link, check, name, dependency });
      }
      optionPanel.append(graph);
    }
    applyButton.type = 'button';
    function reviewState(message) {
      return { message, destination: destination.value, note: note.checked, focusedRef, receipt: previous?.receipt,
        selected: new Set(checks.filter(check => check.checked && !check.disabled).map(check => check.dataset.draftRef)),
        links: new Map(proposedLinks.map(({ link, check, name }) => [link, { label: name.value, checked: check.checked }])) };
    }
    function appendClaimsAction() {
      const next = element('button', 'Develop claims from this evidence');
      next.type = 'button';
      next.onclick = () => {
        closeDrafts();
        if (panel.hidden) toggle.click();
        switchTab('claims');
        refreshContext();
        question.focus();
      };
      page.footer.append(next);
    }
    applyButton.onclick = () => {
      try {
        if (!isDraftsOpen() || draftsHost.firstElementChild !== review || result !== current || resultContext !== context) {
          throw Error('Open the current review queue before applying drafts.');
        }
        const indices = checks.filter(check => check.checked && !check.disabled).map(check => Number(check.value));
        const savedRefs = new Set(indices.map(index => result.drafts[index].ref));
        const newBoard = resultContext.autoBoard && destination.value === 'new';
        const links = proposedLinks.filter(item => item.check.checked).map(({ link, name }) => ({ ...link, label: name.value.trim() || link.label }));
        const receipt = apply({ ...resultContext, newBoard }, result, indices, note.checked, links);
        if (result.drafts.some(draft => !savedRefs.has(draft.ref))) {
          const state = reviewState('Selected drafts saved. Remaining drafts are available below.');
          result.drafts = result.drafts.filter(draft => !savedRefs.has(draft.ref));
          result.connections = (result.connections || []).filter(link => !savedRefs.has(link.from) && !savedRefs.has(link.to)
            && !state.links.get(link)?.checked);
          result.briefingSaved ||= note.checked;
          state.note = false;
          if (newBoard) resultContext = { ...resultContext, boardId: receipt.boardId, autoBoard: false };
          draftStatus = 'Selected drafts saved to the case.';
          renderReview({ ...state, receipt });
          setStatus(draftStatus);
          return;
        }
        result = null;
        draftReady = false;
        refreshContext();
        draftStatus = 'Selected drafts saved to the case.';
        find('[data-ready]').hidden = true;
        setStatus('Selected drafts saved to the case.');
        renderReview({ receipt, message: 'Selected drafts saved to the case.' });
      } catch (failure) { reviewNotice.hidden = false; reviewNotice.textContent = failure.message; }
    };
    note.onchange = updatePreview;
    if (includeNote) optionPanel.append(noteLabel);
    optionPanel.append(map, preview);
    page.footer.append(applyButton);
    function focusDraft(ref) {
      const selected = rows.find(item => item.ref === ref) || rows[0];
      focusedRef = selected?.ref;
      rows.forEach(item => setDraftQueueFocus(item.queued, item === selected));
      page.setDetailTitle(selected?.title || 'Draft details');
      page.detail.replaceChildren(selected?.row || element('p', 'No drafts left to review.'));
      page.source.replaceChildren(selected?.sourcePane || element('p', 'Select a draft to review its sources.'));
    }
    focusDraft(previous?.focusedRef);
    function selectCitedDrafts() {
      const { project, boardId } = previewProject();
      const { indices, links } = gumshoeAutoBoardSelection(project, boardId, result);
      for (const check of checks) check.checked = !check.disabled && indices.includes(Number(check.value));
      for (const { check, link } of proposedLinks) check.checked = links.includes(link);
      updatePreview();
    }
    destination.onchange = selectCitedDrafts;
    if (resultContext.autoBoard && !previous) selectCitedDrafts();
    else updatePreview();
  }
  function renderBoardMap(host, cards, links) {
    const visible = cards.slice(0, 12);
    host.replaceChildren();
    if (!visible.length) return;
    const graph = element('div', '', 'gumshoe-map-grid');
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 200 ' + Math.ceil(visible.length / 2) * 48);
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    const points = new Map(visible.map((card, index) => [card.ref, [index % 2 === 0 ? 72 : 128, 24 + Math.floor(index / 2) * 48]]));
    for (const link of links || []) {
      if (!points.has(link.from) || !points.has(link.to)) continue;
      const [x1, y1] = points.get(link.from), [x2, y2] = points.get(link.to);
      const line = document.createElementNS(svg.namespaceURI, 'line');
      for (const [key, value] of Object.entries({ x1, y1, x2, y2 })) line.setAttribute(key, value);
      line.setAttribute('pathLength', '1');
      svg.append(line);
    }
    graph.append(svg);
    for (const card of visible) {
      const tile = element('span', '', 'gumshoe-plan-tile');
      tile.append(element('small', card.type), element('strong', card.title));
      graph.append(tile);
    }
    host.append(graph);
  }
  const tokenDisplay = value => Number.isFinite(value) ? value.toLocaleString() : 'Unavailable';
  let estimateContext;
  function updateContextEstimate(context, urls) {
    if (context) estimateContext = { context, urls };
    else if (estimateContext) ({ context, urls } = estimateContext);
    else return;
    const previous = history.at(-1);
    const includePrior = currentTab === 'chat' && previous && (previousContext === visibleContext || find('[name=gumshoe-include-previous]').checked);
    const payload = JSON.stringify(context.sources).length + question.value.length
      + (includePrior ? previous.question.length + previous.result.summary.length : 0);
    const approximate = Math.ceil(payload / 4).toLocaleString();
    find('[data-context-estimate]').textContent = 'Estimated input · ~' + approximate + ' tokens' + (urls.length ? ' plus fetched pages' : '') + ' and workflow instructions';
  }
  function renderRunUsage(run) {
    const details = find('[data-run-details]');
    const rows = run?.usage ? [...run.usage.values()] : [];
    details.hidden = !rows.length;
    const host = find('[data-run-usage]');
    const expanded = new Set([...host.querySelectorAll('details[open]')].map(row => row.dataset.step));
    host.replaceChildren();
    if (!rows.length) return;
    const sum = key => {
      const known = rows.filter(row => Number.isFinite(row[key]));
      if (!known.length) return 'Unavailable';
      return tokenDisplay(known.reduce((total, row) => total + row[key], 0)) + (known.length < rows.length ? ' reported' : '');
    };
    const latest = rows.at(-1);
    details.querySelector('summary').textContent = run === active
      ? 'Run details · ' + stages[latest.step] + ' · ~' + tokenDisplay(latest.estimatedInput) + ' input'
      : 'Run details · ' + sum('inputTokens') + ' input · ' + sum('outputTokens') + ' output';
    for (const usage of rows) {
      const row = element('details', '', 'gumshoe-usage-row');
      row.dataset.step = usage.step;
      row.open = expanded.has(usage.step);
      const input = Number.isFinite(usage.inputTokens) ? tokenDisplay(usage.inputTokens)
        : usage.settled ? 'Unavailable' : '~' + tokenDisplay(usage.estimatedInput);
      const output = Number.isFinite(usage.outputTokens) ? tokenDisplay(usage.outputTokens)
        : usage.settled ? 'Unavailable' : 'Pending';
      const limit = Number.isFinite(usage.outputLimit) ? ' / ' + tokenDisplay(usage.outputLimit) : '';
      row.append(element('summary', stages[usage.step] + ' · ' + usage.provider + ' · ' + usage.model),
        element('p', input + ' input · ' + output + limit + ' output tokens'),
        element('small', 'Estimated input breakdown · ~' + tokenDisplay(usage.instructionEstimate) + ' instructions · ~' + tokenDisplay(usage.payloadEstimate) + ' step context'));
      if (Number.isFinite(usage.reasoningTokens)) row.append(element('p', tokenDisplay(usage.reasoningTokens) + ' reasoning tokens included in output'));
      host.append(row);
    }
  }
  function progress({ stage, count, failures = 0, text, cards, connections, ...usage }) {
    if (!active || active.cancelled) return;
    if (stage === 'usage') {
      active.usage.set(usage.step, usage);
      if (currentTab === active.tab) renderRunUsage(active);
      return;
    }
    if (stage === 'answer' && active.mode === 'chat') {
      linkUI.refresh();
      const nearEnd = !panel.hidden && panelMotion.nearBottom();
      renderGumshoeAnswer(find('[data-stream-answer]'), text);
      find('[data-chat-wait]').hidden = true;
      if (nearEnd) transcript.scrollTop = transcript.scrollHeight;
      return;
    }
    if (!stages[stage]) return;
    if (active.mode === 'chat') {
      if (stage === 'check' && find('[data-stream-answer]').textContent) setStatus('Checking citations…');
      return;
    }
    find('[data-progress]').dataset.activeStage = stage;
    if (cards?.length) {
      const tiles = find('[data-tiles]');
      tiles.replaceChildren(...cards.slice(0, 6).map(card => {
        const tile = element('span', '', 'gumshoe-tile gumshoe-plan-tile');
        tile.append(element('small', card.type), element('strong', card.title));
        return tile;
      }));
      if (stage === 'prepare') renderBoardMap(tiles, cards, connections);
    }
    const order = Object.keys(stages);
    for (const step of panel.querySelectorAll('[data-stage]')) {
      const position = order.indexOf(step.dataset.stage);
      step.dataset.state = position < order.indexOf(stage) ? 'done' : step.dataset.stage === stage ? 'active' : 'waiting';
    }
    setStatus(stages[stage] + (Number.isFinite(count) ? ' · ' + count : '') + (failures ? ' · ' + failures + ' unavailable' : ''));
  }
  desktop.onGumshoeProgress(progress);
  async function run(mode, { concise = false } = {}) {
    if (!enabled()) return;
    if (extraction) { error('Wait for the current source extraction to finish.'); return; }
    const boardDraft = mode === 'investigate';
    if (active || briefingRequest || linkUI.busy()) return;
    if (mode === 'chat') {
      const chat = currentConversation();
      if (chat?.archived) { error('Restore this chat before continuing it.'); return; }
      if (chat?.turns.length >= maxWatsonTurns) { error('This chat is full. Start a new chat to keep this transcript.'); return; }
      if (!chat && getChats().length >= maxWatsonChats) { error('This case has reached its Watson chat limit.'); return; }
    }
    if (!boardDraft && !form.reportValidity()) return;
    if (!provider.value) { error('Save a connection in Watson settings first.'); return; }
    const context = getContext();
    const claim = mode === 'claims' && context.project.investigationClaims?.find(item => item.id === claimTarget.value);
    const selected = contextSources();
    closeContextPopovers();
    const { sources } = selected;
    const pastedNotes = find('[name=gumshoe-notes]').value.trim();
    let urls;
    try { ({ urls } = requestLinks(selected)); }
    catch (failure) { error(failure.message); return; }
    const signature = contextSignature(selected, urls);
    if (!sources.length && !urls.length) { error(mode === 'claims' ? 'Choose case evidence with readable text or a source link before drafting claims.' : 'Select evidence, paste text, or add a link.'); return; }
    const inputSnapshot = boardDraft ? snapshotInvestigationInputs(context.project, sources, urls) : null;
    const submittedQuestion = question.value;
    const brief = submittedQuestion.trim() || (mode === 'claims' ? 'What claims or alternative hypotheses does this case evidence support?' : boardDraft
      ? 'Build a board from this material. Create distinct cited cards for key people, events, evidence, and open questions, then connect the cards where the sources establish a specific relationship.' : '');
    const previous = history.at(-1);
    const includePrevious = mode === 'chat' && Boolean(previous) && (previousContext === signature || find('[name=gumshoe-include-previous]').checked);
    const prompt = claim ? ('Re-evaluate this existing claim and propose at most one revision if the included evidence warrants a change. Keep uncertainty explicit.\n' + JSON.stringify({ title: claim.title, kind: claim.kind, rationale: claim.rationale }) + '\n' + brief).slice(0, 6000) : includePrevious ? (brief + '\n\nPrevious exchange for context only:\n' + previous.question + '\n' + previous.result.summary).slice(0, 6000) : brief;
    find('[data-ready]').hidden = true;
    find('[name=gumshoe-include-previous]').checked = false;
    const draftRun = ['investigate', 'people'].includes(mode);
    if (draftRun) {
      draftJob = null;
      draftNoticeSeen = false;
      find('[data-save-as-job]')?.remove();
      result = resultContext = null;
      draftReady = false;
      draftsHost.replaceChildren();
    }
    const firecrawl = usesFirecrawl();
    const runProvider = provider.value;
    const boardTitle = context.project.boards.find(board => board.id === context.boardId)?.title;
    const operation = { mode, tab: currentTab, chatId, caseId: context.project.id, boardTitle, usage: new Map() };
    workflowUsage.set(currentTab, operation);
    active = operation;
    panel.classList.add('gumshoe-workflow-running');
    placeWork();
    find('[data-progress]').hidden = mode === 'chat';
    find('[data-pending]').hidden = mode !== 'chat';
    find('[data-pending-question]').textContent = brief;
    if (mode === 'chat' && !panel.hidden) playDeskEvent('watson.chat.waiting');
    find('[data-partial-warning]').hidden = find('[data-retry-actions]').hidden = true;
    find('[data-stream-answer]').textContent = '';
    find('[data-chat-wait]').hidden = false;
    setStatus('');
    const tiles = find('[data-tiles]');
    tiles.replaceChildren();
    find('[data-cancel]').hidden = false;
    if (panel.hidden) linkUI.refresh();
    else refreshContext();
    transcript.scrollTop = transcript.scrollHeight;
    runButtons.forEach(button => button.disabled = true);
    const started = performance.now();
    progress({ stage: 'collect', count: sources.length });
    try {
      if (mode !== 'chat') playDeskEvent('watson.investigation.started');
      const response = await desktop.runGumshoe({ mode, style: voice.style(), provider: runProvider, question: concise ? prompt.slice(0, 5880) + '\n\nAnswer in at most 120 words. Include only the most relevant findings and citations.' : prompt, urls, sources, privateContext: selected.privateContext || Boolean(includePrevious && previous.result.privateContext !== false), firecrawl });
      if (active !== operation || operation.cancelled || getContext().project.id !== context.project.id) return;
      const followReply = !panel.hidden && panelMotion.nearBottom();
      unavailableLinks = new Set(response.failures);
      recordRun(mode, response.provider, 'Ready', started, response.sources.length, response.drafts.length);
      if (mode === 'chat') {
        if (operation.chatId !== chatId) return;
        saveChatTurn({ question: brief, result: { summary: response.summary, privateContext: Boolean(response.privateContext), followups: response.followups, citations: response.citations, sources: response.sources.map(({ id, title, url, evidenceId, projectSourceId, capturedAt, version }) => ({ id, title, url, evidenceId, projectSourceId, capturedAt, version })) } });
        previousContext = signature;
        renderHistory();
      }
      find('[data-pending]').hidden = true;
      refreshContext();
      const completedContext = { caseId: context.project.id, boardId: context.boardId, boardTitle, mode, claim: claim ? structuredClone(claim) : null };
      if (draftRun) {
        result = response;
        resultContext = boardDraft ? { ...completedContext, caseKey: investigationCaseKey(context), autoBoard: true, inputSnapshot } : completedContext;
        draftReady = true;
        lastReviewTab = 'investigation';
      }
      if (mode === 'claims') {
        claimsResult = { response, context: completedContext };
        lastReviewTab = 'claims';
        renderClaims();
        if (currentTab === 'claims') claimsView.scrollTop = 0;
      }
      for (const step of panel.querySelectorAll('[data-stage]')) step.dataset.state = 'done';
      if (mode !== 'investigate') tiles.replaceChildren();
      delete find('[data-progress]').dataset.activeStage;
      const misses = response.failures.length ? ' · ' + response.failures.length + ' links unavailable' : '';
      setStatus((mode === 'investigate' || mode === 'people' ? 'Draft ready to review' : mode === 'chat' ? '' : 'Claims ready to review') + misses);
      const ready = find('[data-ready]');
      ready.hidden = !['investigate', 'people'].includes(mode);
      if (mode === 'investigate') {
        draftJob = {
          goal: brief, provider: response.provider,
          resources: [...urls.map(value => ({ kind: 'url', title: new URL(value).hostname, value, capture: firecrawl ? 'firecrawl' : 'direct' })),
            ...sources.filter(item => item.evidenceId).map(item => ({ kind: 'evidence', title: item.title, value: item.evidenceId })),
            ...(pastedNotes ? [{ kind: 'text', title: 'Pasted notes', value: pastedNotes }] : [])],
        };
        renderDraftJob();
      }
      if (draftRun) draftStatus = 'Draft ready to review' + misses;
      if (currentTab === operation.tab) {
        if (question.value === submittedQuestion) question.value = '';
      } else {
        const savedQuestion = composers.get(operation.tab)?.fields[questionField];
        if (savedQuestion?.[0] === submittedQuestion) savedQuestion[0] = '';
      }
      playDeskEvent(mode === 'chat' ? 'watson.chat.reply.completed' : 'watson.investigation.completed');
      if (mode === 'chat' && currentTab === 'chat' && followReply) find('[data-conversation]').lastElementChild?.scrollIntoView({ block: 'start' });
      if (mode === 'chat' && !panel.hidden && currentTab === 'chat') autoplayLatest?.();
    } catch (failure) {
      if (active === operation && !operation.cancelled) {
        recordRun(mode, runProvider, 'Interrupted', started);
        find('[data-progress]').hidden = true;
        const partial = mode === 'chat' && Boolean(find('[data-stream-answer]').textContent.trim());
        find('[data-pending]').hidden = !partial;
        find('[data-chat-wait]').hidden = true;
        find('[data-partial-warning]').hidden = find('[data-retry-actions]').hidden = !partial;
        find('[data-retry-chat]').onclick = () => {
          question.value = brief;
          void run('chat', { concise: true });
        };
        error(failure.message);
        if (draftRun) draftStatus = status.textContent;
        playDeskEvent('alert.actionable.shown');
      }
    } finally {
      if (active === operation) {
        active = null;
        for (const row of operation.usage.values()) row.settled = true;
        if (currentTab === operation.tab && !operation.cancelled) renderRunUsage(operation);
        panel.classList.remove('gumshoe-workflow-running');
        find('[data-cancel]').hidden = true;
        runButtons.forEach(button => button.disabled = false);
        if (currentTab !== operation.tab || draftRun) placeWork();
        refreshContext();
        linkUI.refresh();
      }
    }
  }
  function recordRun(mode, providerName, outcome, started, sourceCount, draftCount) {
    const key = 'lazarus-pi:gumshoe-diagnostics';
    try {
      const entries = JSON.parse(localStorage.getItem(key) || '[]');
      entries.push({ mode, provider: providerName, outcome, durationMs: Math.round(performance.now() - started),
        sourceCount, draftCount, at: new Date().toISOString() });
      localStorage.setItem(key, JSON.stringify(entries.slice(-50)));
    } catch { /* Diagnostics must not interrupt an investigation. */ }
  }
  find('[data-diagnostics]').onclick = () => {
    const output = find('[data-log]');
    output.hidden = !output.hidden;
    if (output.hidden) return;
    try {
      const entries = JSON.parse(localStorage.getItem('lazarus-pi:gumshoe-diagnostics') || '[]');
      output.textContent = entries.length ? JSON.stringify(entries, null, 2) : 'No run diagnostics yet.';
    } catch { output.textContent = 'Diagnostics unavailable.'; }
  };
  function getChats() {
    return getContext().project.watsonChats || [];
  }
  function currentConversation() {
    return getChats().find(chat => chat.id === chatId);
  }
  function latestConversation() {
    return getChats().filter(chat => !chat.archived).sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))[0];
  }
  function saveChatTurn(turn) {
    const current = currentConversation();
    const updated = current ? appendWatsonTurn(current, turn) : createWatsonChat([turn]);
    updateChats(historyCase, current ? getChats().map(chat => chat.id === current.id ? updated : chat) : [...getChats(), updated]);
    chatId = updated.id;
    history = updated.turns;
  }
  function cancelCurrentRun() {
    if (active?.mode === 'investigate' && !active.cancelled) {
      const operation = active;
      operation.cancelled = true;
      draftStatus = 'Draft cancelled. Review the brief and try again.';
      setStatus(draftStatus);
      refreshDraftStatus();
      void desktop.cancelGumshoe().catch(failure => {
        if (active !== operation) return;
        operation.cancelled = false;
        error(failure.message);
        draftStatus = status.textContent;
        refreshDraftStatus();
      });
      return;
    }
    if (active?.mode === 'chat') {
      active.cancelled = true;
      find('[data-pending]').hidden = true;
      find('[data-stream-answer]').textContent = '';
      find('[data-cancel]').hidden = true;
      workflowUsage.delete('chat');
      renderRunUsage(null);
      setStatus('Reply cancelled.');
    }
    void desktop.cancelGumshoe().catch(failure => error(failure.message));
  }
  function clearConversationComposer() {
    if (active?.mode === 'chat' && !active.cancelled) {
      active.cancelled = true;
      void desktop.cancelGumshoe().catch(() => {});
    }
    composers.delete('chat');
    if (form.parentElement === chatMain) {
      question.value = '';
      find('[name=gumshoe-urls]').value = '';
      find('[name=gumshoe-notes]').value = '';
      find('[name=gumshoe-scope]').value = 'selected';
      find('[name=gumshoe-private-context]').checked = false;
      find('[name=gumshoe-include-previous]').checked = false;
    }
    attachedIds = [];
    attachedSourceIds = [];
    contextRecords = [];
    contextLabels.clear();
    droppedUrls = [];
    unavailableLinks.clear();
    contextual = true;
    previousContext = visibleContext = null;
    workflowUsage.delete('chat');
    renderRunUsage(null);
    find('[data-pending]').hidden = true;
    find('[data-stream-answer]').textContent = '';
    if (!active || active.cancelled) find('[data-cancel]').hidden = true;
    find('[data-partial-warning]').hidden = find('[data-retry-actions]').hidden = true;
    setStatus(currentConversation()?.archived ? 'Restore this chat before continuing it.' : '');
  }
  function selectConversation(id) {
    const chat = getChats().find(item => item.id === id);
    if (!chat || chat.id === chatId) return;
    chatId = chat.id;
    history = chat.turns;
    clearConversationComposer();
    renderHistory();
    refreshContext();
  }
  function leaveArchivedConversation() {
    if (!currentConversation()?.archived) return;
    chatId = null;
    history = [];
    clearConversationComposer();
    renderHistory();
  }
  function newConversation() {
    const chat = createWatsonChat();
    updateChats(historyCase, [...getChats(), chat]);
    selectConversation(chat.id);
    switchTab('chat');
    question.focus();
  }
  function reviseConversation(id, transform) {
    updateChats(historyCase, getChats().map(chat => chat.id === id ? transform(chat) : chat));
    conversationHistory.render(chatId);
    renderConversationTitle();
    refreshContext();
  }
  function renameConversation(id, title) {
    reviseConversation(id, chat => renameWatsonChat(chat, title));
  }
  function setConversationArchived(id, archived) {
    const chat = getChats().find(item => item.id === id);
    if (!chat || chat.archived === archived) return;
    reviseConversation(id, chat => archiveWatsonChat(chat, archived));
    playDeskEvent(archived ? 'items.archive.succeeded' : 'items.restore.succeeded');
    if (id !== chatId) return;
    if (archived) clearConversationComposer();
    else setStatus('');
    renderHistory();
    refreshContext();
  }
  function removeConversation(id) {
    if (!getChats().some(chat => chat.id === id)) return;
    updateChats(historyCase, deleteWatsonChat(getChats(), id));
    playDeskEvent('items.delete.succeeded');
    if (id !== chatId) { conversationHistory.render(chatId); return; }
    const next = latestConversation();
    chatId = null;
    history = [];
    if (next) { selectConversation(next.id); return; }
    clearConversationComposer();
    renderHistory();
    refreshContext();
  }
  function legacyTurns() {
    if (!historyCase || getChats().some(chat => chat.legacy)) return [];
    try {
      const value = localStorage.getItem('lazarus-pi:gumshoe:' + historyCase);
      return value?.length <= 1_000_000 ? sanitizeWatsonTurns(JSON.parse(value)) : [];
    } catch { return []; }
  }
  function canImportLegacy() {
    return legacyTurns().length > 0;
  }
  function importLegacy() {
    const turns = legacyTurns();
    if (!turns.length) return;
    const chat = createWatsonChat(turns, { title: 'Previous chat', legacy: true });
    updateChats(historyCase, [...getChats(), chat]);
    selectConversation(chat.id);
  }
  function rememberChatDraft() {
    if (!historyCaseKey) return;
    const fields = currentTab === 'chat' ? readComposerFields() : composers.get('chat')?.fields;
    if (!fields) return;
    caseChatDrafts.delete(historyCaseKey);
    const hasDraft = fields.some(([value, checked], index) => {
      const field = composerFields[index];
      if (field.type === 'checkbox') return checked !== field.defaultChecked;
      if (field.name === 'gumshoe-scope') return value !== 'selected';
      return Boolean(value.trim());
    }) || attachedIds.length || attachedSourceIds.length || contextRecords.length || droppedUrls.length || usesFirecrawl();
    if (hasDraft) {
      caseChatDrafts.set(historyCaseKey, structuredClone({
        chatId, fields, attachedIds, attachedSourceIds, contextRecords, contextLabels, droppedUrls, contextual,
        linkCapture: linkCapture.value,
      }));
    } else if (chatId) caseChatDrafts.set(historyCaseKey, {chatId});
  }
  function reset() {
    panelMotion.reset();
    rememberChatDraft();
    if (draftReady && result && resultContext?.mode === 'investigate' && resultContext.caseKey) {
      completedDrafts.delete(resultContext.caseKey);
      completedDrafts.set(resultContext.caseKey, {result, resultContext, draftStatus, draftNoticeSeen, draftJob});
      if (completedDrafts.size > 3) completedDrafts.delete(completedDrafts.keys().next().value);
    }
    const nextCase = getContext();
    const nextCaseKey = investigationCaseKey(nextCase);
    const cachedDraft = completedDrafts.get(nextCaseKey);
    completedDrafts.delete(nextCaseKey);
    draftsHost.replaceChildren();
    soundtrack.stopPreview();
    cancelBriefingRequest();
    void cancelSourceExtraction();
    library.reset();
    voice.reset();
    if (active) desktop.cancelGumshoe().catch(() => {});
    panel.classList.remove('gumshoe-workflow-running');
    active = result = resultContext = previousContext = claimsResult = lastReviewTab = null;
    if (settingsDialog.open) settingsDialog.close();
    renderClaims();
    currentTab = undefined;
    draftReady = Boolean(cachedDraft);
    draftStatus = cachedDraft?.draftStatus || '';
    draftNoticeSeen = cachedDraft?.draftNoticeSeen || false;
    draftJob = cachedDraft?.draftJob || null;
    result = cachedDraft?.result || null;
    resultContext = cachedDraft?.resultContext || null;
    if (cachedDraft) lastReviewTab = 'investigation';
    composers.clear();
    workflowUsage.clear();
    find('[data-run-details]').open = false;
    claimTarget.value = '';
    linkUI.reset();
    form.reset();
    find('[name=gumshoe-urls]').value = '';
    find('[name=gumshoe-notes]').value = '';
    linkCapture.value = 'direct';
    renderDraftJob();
    find('[name=gumshoe-scope]').value = 'selected';
    find('[name=gumshoe-private-context]').checked = false;
    attachedIds = [];
    attachedSourceIds = [];
    contextual = false;
    contextRecords = [];
    contextLabels.clear();
    droppedUrls = [];
    unavailableLinks.clear();
    historyCase = nextCase.project.id;
    historyCaseKey = nextCaseKey;
    const savedDraft = caseChatDrafts.get(nextCaseKey);
    caseChatDrafts.delete(nextCaseKey);
    const savedChat = savedDraft?.chatId && getChats().find(chat => chat.id === savedDraft.chatId && !chat.archived);
    const restoreDraft = savedDraft && (!savedDraft.chatId || savedChat);
    const initial = restoreDraft ? savedChat : latestConversation();
    chatId = initial?.id ?? null;
    history = initial?.turns ?? [];
    contextual = Boolean(initial);
    visibleContext = null;
    if (restoreDraft && savedDraft.fields) {
      const evidenceIds = new Set(nextCase.project.evidence.map(item => item.id));
      const sourceIds = new Set(nextCase.project.sources.filter(source => watsonSourceContext(source)).map(source => source.id));
      composers.set('chat', {fields: savedDraft.fields});
      attachedIds = savedDraft.attachedIds.filter(id => evidenceIds.has(id));
      attachedSourceIds = savedDraft.attachedSourceIds.filter(id => sourceIds.has(id));
      contextRecords = savedDraft.contextRecords.filter(record => !record.projectSourceId || sourceIds.has(record.projectSourceId));
      contextLabels = savedDraft.contextLabels;
      droppedUrls = savedDraft.droppedUrls;
      contextual = savedDraft.contextual;
      if ([...linkCapture.options].some(option => option.value === savedDraft.linkCapture)) linkCapture.value = savedDraft.linkCapture;
    }
    switchTab('chat');
    find('[data-pending]').hidden = true;
    find('[data-log]').hidden = true;
    find('[data-cancel]').hidden = find('[data-progress]').hidden = find('[data-ready]').hidden = true;
    runButtons.forEach(button => button.disabled = false);
    conversationHistory.reset();
    renderHistory();
    setStatus('');
    refreshContext();
  }
  function hidePanel() {
    closeContextPopovers();
    soundtrack.stopPreview();
    cancelBriefingRequest();
    closeBriefing();
    voice.stop(); panelMotion.setOpen(false); toggle.setAttribute('aria-expanded', 'false'); previewConnections([]);
  }
  let chatReturnFocus;
  function dismissChat() {
    if (!panel.hidden) playDeskEvent('workspace.panel.closed');
    hidePanel();
    const origin = chatReturnFocus;
    chatReturnFocus = null;
    (origin?.isConnected && origin.getClientRects().length ? origin : toggle).focus({preventScroll: true});
  }
  find('[data-close-gumshoe]').onclick = dismissChat;
  function revealPanel() {
    const context = getContext();
    if (historyCase !== context.project.id || historyCaseKey !== investigationCaseKey(context)) reset();
    const wasHidden = panel.hidden;
    panelMotion.setOpen(true);
    toggle.setAttribute('aria-expanded', 'true');
    panel.dispatchEvent(new Event('research-panel-focus', { bubbles: true }));
    if (!wasHidden) return;
    if (currentTab === 'briefings') library.render(true);
    refreshConnections().catch(failure => error(failure.message));
  }
  toggle.onclick = () => {
    if (!enabled()) return;
    if (!panel.hidden) { hidePanel(); playDeskEvent('workspace.panel.closed'); return; }
    revealPanel();
    playDeskEvent('workspace.panel.opened');
    if (currentTab === 'chat') question.focus({preventScroll:true});
    else find('[role=tab][aria-selected=true]').focus({preventScroll:true});
  };
  function focusChat({returnFocus} = {}) {
    if (!enabled() || settingsDialog.open) return false;
    const wasHidden = panel.hidden;
    revealPanel();
    if (wasHidden) playDeskEvent('workspace.panel.opened');
    chatReturnFocus = returnFocus;
    closeContextPopovers();
    switchTab('chat');
    question.focus({ preventScroll: true });
    return true;
  }
  question.addEventListener('input', () => updateContextEstimate());
  find('[name=gumshoe-include-previous]').addEventListener('change', refreshContext);
  form.onsubmit = event => { event.preventDefault(); run(event.submitter?.dataset.gumshoeMode || 'chat'); };
  const sendChat = find('[data-gumshoe-mode=chat]');
  sendChat.setAttribute('aria-keyshortcuts', 'Shift+Enter');
  sendChat.title = 'Ask Watson (Shift+Enter)';
  question.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || !event.shiftKey || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey || currentTab !== 'chat') return;
    event.preventDefault();
    if (!event.repeat && !sendChat.disabled) form.requestSubmit(sendChat);
  });
  find('[data-find-people]').onclick = () => {
    if (active || linkUI.busy()) return;
    if (currentTab !== 'investigation') {
      if (!composers.has('investigation')) composers.set('investigation', { fields: composerFields.map(field => [field.value, field.checked]) });
      switchTab('investigation');
    }
    question.value = 'Find the people named in this evidence who are relevant to the investigation.';
    void run('people');
  };
  for (const button of panel.querySelectorAll('[data-preset]')) button.onclick = () => {
    question.value = presets[button.dataset.preset];
    question.focus();
  };
  find('[name=gumshoe-private-context]').onchange = find('[name=gumshoe-scope]').onchange = linkCapture.onchange = refreshContext;
  find('[name=gumshoe-urls]').oninput = find('[name=gumshoe-notes]').oninput = refreshContext;
  provider.onchange = () => {
    localStorage.setItem(activeModelKey, provider.value);
    refreshContext();
  };
  settingsProvider.onchange = refreshSettings;
  find('[data-save]').onclick = () => saveSettings(false).catch(failure => error(failure.message));
  find('[data-remove-key]').onclick = () => saveSettings(true).catch(failure => error(failure.message));
  function clearConnectionTest() {
    connectionTest++;
    testButton.disabled = false;
    setConnectionStatus('', '');
  }
  modelChoice.onchange = () => { syncModelField(); clearConnectionTest(); if (modelChoice.value === '__custom') customModel.focus(); };
  customModel.oninput = find('[name=gumshoe-key]').oninput = clearConnectionTest;
  find('[name=gumshoe-port]').oninput = () => {
    modelLookup++;
    modelStatus.hidden = true;
    setModelOptions([], selectedModel());
    clearConnectionTest();
  };
  testButton.onclick = async () => {
    const name = settingsProvider.value;
    const saved = connections[name];
    if (!saved || saved.model !== selectedModel() || (name === 'ollama' && saved.port !== Number(find('[name=gumshoe-port]').value)) || find('[name=gumshoe-key]').value.trim()) {
      setConnectionStatus('attention', 'Save these connection settings before testing.');
      return;
    }
    const attempt = ++connectionTest;
    testButton.disabled = true;
    setConnectionStatus('testing', 'Testing ' + saved.model + '…');
    try {
      await desktop.testGumshoe(name);
      if (attempt === connectionTest) setConnectionStatus('ready', 'Connection ready.');
    } catch (failure) {
      if (attempt === connectionTest) setConnectionStatus('failed', failure.message.replace(/^Error invoking remote method '[^']+': Error: /, ''));
    } finally {
      if (attempt === connectionTest) testButton.disabled = false;
    }
  };
  find('[data-list-models]').onclick = () => void loadLocalModels();
  find('[data-cancel]').onclick = cancelCurrentRun;
  cancelBackgroundDraft.onclick = cancelCurrentRun;
  function reviewInvestigationDraft() {
    const {project} = getContext();
    if (!result || !resultContext || project.id !== resultContext.caseId) {
      error('Return to the original case to review these drafts.');
      return;
    }
    if (!resultContext.autoBoard && !project.boards.some(board => board.id === resultContext.boardId)) {
      error('The original board is no longer available.');
      return;
    }
    openDrafts();
    if (!isDraftsOpen()) return;
    if (!draftsHost.firstElementChild) renderReview();
    draftNoticeSeen = true;
    refreshDraftStatus();
    hidePanel();
    const heading = draftsHost.querySelector('h1,h2');
    if (heading) { heading.tabIndex = -1; heading.focus(); }
  }
  find('[data-ready]').onclick = reviewInvestigationDraft;
  reviewBackgroundDraft.onclick = reviewInvestigationDraft;
  panel.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || settingsDialog.open) return;
    const popup = contextPicker.matches(':popover-open') ? contextPicker
      : contextPopover.matches(':popover-open') ? contextPopover : null;
    if (popup) {
      event.preventDefault();
      event.stopPropagation();
      popup.hidePopover();
      (popup === contextPicker ? pickerTrigger : contextTrigger).focus();
      return;
    }
    dismissChat();
    event.stopPropagation();
  });
  function close() {
    chatReturnFocus = null;
    reset();
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  }
  function openConnections(existing = false) {
    if (!enabled()) return;
    revealPanel();
    switchTab('connections', true);
    find(existing ? '[data-link-mode=existing]' : '[data-link-mode=new]').click();
  }
  function pendingClaimReview() { return claimsResult?.response.claims.some(proposal => !proposal.acceptedId); }
  function openWorkflow(workflow) {
    if (!enabled()) return;
    if (workflow === 'chat') return focusChat();
    revealPanel();
    if (active) return;
    if (workflow === 'review') {
      if (pendingClaimReview() && (lastReviewTab === 'claims' || !draftReady || !result)) switchTab('claims', true);
      else if (draftReady && result) {
        switchTab('investigation', true);
        find('[data-ready]').click();
      }
      return;
    }
    if (workflow === 'generate') {
      switchTab('investigation');
      const draft = contextSources();
      let hasContext;
      try { hasContext = draft.sources.length || requestLinks(draft).urls.length; }
      catch (failure) { error(failure.message); return; }
      if (!hasContext) {
        const { project, selection, selectedKind } = getContext();
        if (selectedKind === 'source') {
          for (const id of selection) if (!attachSource(id)) return;
        } else {
          const ids = selectedKind === 'evidence' ? selection
            : ['card', 'board-items'].includes(selectedKind)
              ? project.cards.filter(card => selection.includes(card.id)).map(card => card.evidenceId) : [];
          if (ids.length) attachEvidence(ids);
        }
      }
      refreshConnections().then(() => run('investigate')).catch(failure => error(failure.message));
    } else if (workflow === 'claims') openClaimsBrief();
  }
  function addContext({ evidenceIds = [], sourceIds = [], records = [], labels = [] } = {}) {
    if (!enabled() || active || linkUI.busy()) return 0;
    const origin = document.activeElement;
    if (panel.hidden) toggle.click();
    leaveArchivedConversation();
    if (currentTab !== 'chat' && !hasComposer(currentTab)) switchTab('chat');
    const before = attachedIds.length + attachedSourceIds.length + contextRecords.length;
    for (const [id, label] of labels) contextLabels.set(id, label);
    if (evidenceIds.length) attachEvidence(evidenceIds);
    for (const id of new Set(sourceIds)) if (!attachedSourceIds.includes(id)) attachSource(id);
    for (const { id, sourceId, title, text, private: isPrivate, references, capturedAt, captureVersion } of records) {
      if (!text?.trim() || contextRecords.length >= 9 || (id && contextRecords.some(record => record.draftId === id))) continue;
      const source = sourceId && getContext().project.sources.find(item => item.id === sourceId);
      contextRecords.push({
        draftId: id, title: (title || 'Attached context').slice(0, 200), text: text.slice(0, 10000),
        private: Boolean(isPrivate || source?.privateNoteId || source?.gumshoeJobPrivate), capturedAt,
        ...(source ? { projectSourceId: source.id } : {}),
        ...(/^[a-f0-9]{64}$/.test(captureVersion || '') ? { version: captureVersion } : {}),
        references: [references, text.length > 10000 ? 'First 10,000 characters' : ''].filter(Boolean).join(' · ').slice(0, 600),
      });
    }
    refreshContext();
    if (origin?.isConnected && !panel.contains(origin)) origin.focus({ preventScroll: true });
    return attachedIds.length + attachedSourceIds.length + contextRecords.length - before;
  }
  function askContext({evidenceIds=[],sourceIds=[],records=[],labels=[]}) {
    if (!enabled() || active || linkUI.busy()) return false;
    revealPanel();
    leaveArchivedConversation();
    switchTab('chat');
    contextual=true;
    contextLabels=new Map(labels);
    attachedIds=[...new Set(evidenceIds)].slice(0,9);
    const available = new Map(getContext().project.sources.map(source => [source.id, source]));
    const urls = new Set();
    attachedSourceIds = [...new Set(sourceIds)].filter(id => {
      const context = watsonSourceContext(available.get(id));
      if (!context) return false;
      if (!context.url || urls.has(context.url)) return true;
      if (urls.size >= 5) return false;
      urls.add(context.url);
      return true;
    }).slice(0, 9);
    contextRecords=records.map(({title,text,private:isPrivate,references,capturedAt})=>({
      title:title.slice(0,200),text:text.slice(0,10000),private:isPrivate,capturedAt,
      references:[references,text.length>10000?'First 10,000 characters':''].filter(Boolean).join(' · ').slice(0,600)
    }));
    droppedUrls=[];
    find('[name=gumshoe-urls]').value='';
    find('[name=gumshoe-notes]').value='';
    find('[name=gumshoe-scope]').value='selected';
    find('[name=gumshoe-private-context]').checked=false;
    find('[name=gumshoe-include-previous]').checked=false;
    refreshContext();
    question.focus();
    return true;
  }
  function askCapture(capture, version) {
    if (!capture || !version?.text?.trim()) return false;
    const date = new Date(version.at);
    const capturedAt = Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
    const references = [
      capturedAt && 'Captured ' + capturedAt,
      version.hash && 'Version ' + version.hash,
      version.contentKind === 'excerpt' && 'Search excerpt',
      version.contentKind === 'headline' && 'Headline only',
      publicLink(capture.url),
    ].filter(Boolean).join(' · ');
    return askContext({ records: [{ title: capture.title || 'Source capture', text: version.text,
      private: Boolean(version.private), capturedAt, references }] });
  }
  function setEnabled(value) {
    if (!value && isDraftsOpen()) closeDrafts();
    localStorage.setItem(enabledKey, value ? 'on' : 'off');
    document.body.toggleAttribute('data-watson-disabled', !value);
    toggle.hidden = !value;
    if (!value) {
      void cancelSourceExtraction();
      if (active) active.cancelled = true;
      if (active || linkUI.busy()) void desktop.cancelGumshoe().catch(() => {});
      find('[data-pending]').hidden = true;
      hidePanel();
    }
  }
  async function listExtractionModels() {
    if (!enabled()) return [];
    const saved = await desktop.gumshoeConnections();
    const preferred = provider.value || localStorage.getItem(activeModelKey);
    return Object.entries(providerNames).flatMap(([name, label]) => {
      const model = saved[name]?.model;
      return model && (name === 'ollama' || saved[name].hasKey)
        ? [{ provider: name, model, label: label + ' · ' + model }] : [];
    }).sort((left, right) => Number(right.provider === preferred) - Number(left.provider === preferred));
  }
  async function extractSource(input) {
    if (!enabled()) throw new Error('Enable Watson in Settings to extract source items.');
    if (active || linkUI.busy() || extraction || briefingRequest) throw new Error('Wait for the current Watson run to finish.');
    const operation = { cancelled: false, id: crypto.randomUUID() };
    extraction = operation;
    try {
      const result = await desktop.extractGumshoeSource(input, operation.id);
      if (operation.cancelled) throw new Error('Source extraction cancelled.');
      return result;
    } catch (error) {
      throw new Error(error.message.replace(/^Error invoking remote method '[^']+': Error: /, ''));
    } finally {
      if (extraction === operation) extraction = null;
    }
  }
  async function cancelSourceExtraction() {
    if (!extraction || extraction.cancelled) return;
    extraction.cancelled = true;
    await desktop.cancelGumshoeSourceExtraction(extraction.id).catch(() => {});
  }
  function suspendForResearch() {
    const caseId = getContext().project.id;
    const tab = currentTab;
    const trigger = document.activeElement;
    hidePanel();
    return () => {
      if (!enabled() || getContext().project.id !== caseId) return;
      if (panel.hidden) toggle.click();
      if (currentTab !== tab && tab) switchTab(tab, true);
      if (trigger?.isConnected && panel.contains(trigger)) trigger.focus();
    };
  }
  return { reset, close, dismissChat, refreshContext, openConnections, openWorkflow, focusChat, addContext, askContext, askCapture, openSettings, openResearchSettings, enabled, setEnabled, suspendForResearch,
    listExtractionModels, extractSource, cancelSourceExtraction,
    hasReview: () => Boolean(draftReady && result || pendingClaimReview()), busy: () => Boolean(active || extraction || briefingRequest),
    hasEvidence: () => {
      const context = contextSources();
      try { return Boolean(context.sources.length || requestLinks(context).urls.length || find('[name=gumshoe-notes]').value.trim()); }
      catch { return false; }
    } };
}
