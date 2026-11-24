import {playDeskEvent} from './desk-audio.mjs';
import {
  createResearchMonitor, dueResearchMonitors, normalizeResearchSearch, recordResearchMonitorResult,
  recordWebSearch, removeResearchMonitor, reviewResearchFinding, setResearchMonitorScheduled,
} from './web-research-model.mjs';
import {canonicalURL, validPublicURL} from './research-watches.mjs';

const modes = {web: 'Web', news: 'News'};
const ages = {any: 'Any time', hour: 'Past hour', day: 'Past day', week: 'Past week'};
const providers = {brave: 'Brave Search', firecrawl: 'Firecrawl'};
const EMPTY = {recentSearches: [], monitors: [], findings: []};
const fmt = date => date ? new Date(date).toLocaleString() : '';

function el(tag, text, attributes = {}) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
  return element;
}

function field(label, control) {
  const element = el('label', label);
  element.append(control);
  return element;
}

function options(select, entries, previous = select.value) {
  select.replaceChildren(...entries.map(([value, title]) => el('option', title, {value})));
  if (entries.some(([value]) => value === previous)) select.value = previous;
}

function describe({backend, query, domain, mode, freshness, limit}) {
  return [providers[backend], '“' + query + '”', domain && 'Domain ' + domain,
    modes[mode], ages[freshness], 'Up to ' + limit + ' results'].filter(Boolean).join(' · ');
}

function monitorAuthorization(monitor) {
  return JSON.stringify({search: normalizeResearchSearch(monitor.search), intervalMinutes: monitor.intervalMinutes});
}

export function mountWebResearch({host, getProject, getCaseId = () => getProject()?.id, onChange, saveSource, onOpenSource, isCaseOpen}) {
  const stylesheet = el('link', undefined, {rel: 'stylesheet', href: new URL('./web-research.css', import.meta.url).href});
  document.head.append(stylesheet);
  host.classList.add('web-research');
  const heading = el('h2', 'Research'), tabs = el('nav', undefined, {'aria-label': 'Research sections'});
  const notice = el('p', 'Checking search providers…', {role: 'status'});
  const status = el('p', '', {role: 'status', 'data-web-research-status': ''});
  const token = el('input', undefined, {type: 'password', maxlength: '256', autocomplete: 'off'});
  const auth = el('div', undefined, {class: 'web-research-auth', hidden: ''});
  const body = el('div', undefined, {class: 'web-research-body'});
  const searchForm = el('form', undefined, {class: 'web-research-search', autocomplete: 'off'});
  const backend = el('select', undefined, {name: 'backend'});
  const query = el('input', undefined, {type: 'search', name: 'query', maxlength: '300', required: ''});
  const domain = el('input', undefined, {name: 'domain', maxlength: '200', placeholder: 'example.org'});
  const mode = el('select', undefined, {name: 'mode'});
  const freshness = el('select', undefined, {name: 'freshness'});
  const disclosure = el('p', undefined, {class: 'web-research-disclosure'});
  const submit = el('button', 'Search now', {type: 'submit', class: 'primary'});
  const resultsView = el('section', undefined, {'aria-label': 'Search results'});
  const historyView = el('section', undefined, {'aria-label': 'Recent searches'});
  const captureView = el('section', undefined, {'aria-label': 'Article capture'});
  const searchView = el('section', undefined, {'aria-label': 'Search'});
  const monitorsView = el('section', undefined, {'aria-label': 'Monitors'});
  const reviewView = el('section', undefined, {'aria-label': 'Research review'});
  const reviewFilter = el('select', undefined, {name: 'findingStatus'});
  options(reviewFilter, [['pending', 'Pending'], ['reviewed', 'Reviewed'], ['saved', 'Saved'], ['all', 'All findings']]);
  reviewFilter.onchange = () => review();
  const reviewResults = el('div', undefined, {class: 'web-research-review-results'});
  reviewView.append(el('h3', 'Review findings'), field('Finding status', reviewFilter), reviewResults);
  const tickets = new Map();
  let selectedTab = 'search', capabilities = null, current = null, captured = null, pending = null;
  let scheduleEnabled = false, hasScheduleLease = false, scheduleRelease = null, scheduleAttempt = 0;
  let clock = null, activeCase = '', statusRequest = null, monitorDialog = null, scheduleDialog = null;
  let approvedSearches = new Map();

  const state = () => getProject()?.webResearch || EMPTY;
  const key = () => token.value.trim();
  function message(text, error = false) {
    status.textContent = text;
    status.classList.toggle('is-error', error);
  }
  function button(label, action) {
    const control = el('button', label, {type: 'button'});
    control.onclick = () => Promise.resolve().then(action).catch(error => message(error.message, true));
    return control;
  }
  function stopSchedule() {
    scheduleAttempt++;
    scheduleEnabled = hasScheduleLease = false;
    approvedSearches.clear();
    scheduleRelease?.();
    scheduleRelease = null;
    updateSchedule();
  }
  function activateSchedule(approved) {
    const attempt = ++scheduleAttempt;
    approvedSearches = approved;
    scheduleEnabled = true;
    hasScheduleLease = !navigator.locks;
    updateSchedule();
    if (!navigator.locks) { checkSchedule(); return; }
    void navigator.locks.request('lazarus-pi-research:' + activeCase, {ifAvailable: true}, lock => {
      if (attempt !== scheduleAttempt) return;
      if (!lock) { stopSchedule(); message('Scheduled checks are active in another tab for this case.', true); return; }
      hasScheduleLease = true;
      return new Promise(resolve => { scheduleRelease = resolve; checkSchedule(); });
    }).catch(() => {
      if (attempt === scheduleAttempt) {
        stopSchedule();
        message('Scheduled checks could not be enabled in this tab.', true);
      }
    });
  }
  const schedule = button('Enable scheduled checks in this session', () => {
    if (scheduleEnabled) { stopSchedule(); return; }
    if (!key()) throw Error('Enter your Research access token first.');
    const monitors = state().monitors.filter(monitor => monitor.scheduled &&
      capabilities?.providers.includes(monitor.search.backend));
    if (!monitors.length) throw Error('Schedule at least one monitor with an available provider first.');
    const snapshot = new Map(monitors.map(monitor => [monitor.id, monitorAuthorization(monitor)]));
    const dialog = el('dialog', undefined, {'aria-label': 'Review scheduled searches', class: 'web-research-dialog'});
    scheduleDialog = dialog;
    const list = el('ul');
    for (const monitor of monitors) {
      list.append(el('li', monitor.title + ' · ' + describe(monitor.search) + ' · Every ' + monitor.intervalMinutes + ' minutes'));
    }
    dialog.append(el('h3', 'Review scheduled searches'),
      el('p', 'Each provider receives the query and settings shown whenever its monitor becomes due in this open tab.'),
      list, button('Cancel', () => dialog.close()), button('Approve scheduled searches', () => {
        dialog.close();
        activateSchedule(snapshot);
      }));
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      if (scheduleDialog === dialog) scheduleDialog = null;
      dialog.remove();
    }, {once: true});
    dialog.showModal();
  });
  function updateSchedule() {
    schedule.textContent = scheduleEnabled ? 'Stop scheduled checks in this session' : 'Enable scheduled checks in this session';
    schedule.setAttribute('aria-pressed', String(scheduleEnabled));
    schedule.disabled = !capabilities?.available;
  }
  token.oninput = () => {
    stopSchedule();
    updateDisclosure();
  };
  auth.append(field('Research access token', token), schedule);
  const configFields = el('div', undefined, {class: 'web-research-fields'});
  configFields.append(field('Provider', backend), field('Search query', query), field('Domain (optional)', domain),
    field('Search type', mode), field('Date range', freshness));
  searchForm.append(configFields, disclosure, submit);
  searchView.append(searchForm, resultsView, captureView, historyView);
  body.append(searchView, monitorsView, reviewView);
  host.append(heading, notice, auth, tabs, status, body);

  for (const [id, label] of [['search', 'Search'], ['monitors', 'Monitors'], ['review', 'Review']]) {
    const item = button(label, () => show(id));
    item.dataset.webResearchTab = id;
    tabs.append(item);
  }

  function show(id) {
    selectedTab = id;
    for (const tab of tabs.children) {
      if (tab.dataset.webResearchTab === id) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    searchView.hidden = id !== 'search';
    monitorsView.hidden = id !== 'monitors';
    reviewView.hidden = id !== 'review';
    refresh();
  }

  function syncOptions() {
    options(mode, Object.entries(modes).filter(([id]) => id !== 'news' || backend.value === 'brave'));
    options(freshness, Object.entries(ages).filter(([id]) => id !== 'hour' || backend.value === 'firecrawl'));
    updateDisclosure();
  }
  function updateDisclosure() {
    submit.disabled = !capabilities?.available || Boolean(pending) || !key();
    const target = providers[backend.value];
    disclosure.textContent = target
      ? target + ' receives this query, the optional domain, and these search settings. Search does not send case contents.'
      : 'Configure a Research provider on this host to run a search.';
  }
  backend.onchange = syncOptions;

  async function discover() {
    if (statusRequest) return;
    const controller = new AbortController();
    statusRequest = controller;
    notice.textContent = 'Checking search providers…';
    try {
      const reply = await fetch('/api/research/status', {cache: 'no-store', redirect: 'error',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)])});
      const next = reply.ok ? await reply.json() : null;
      if (controller.signal.aborted) return;
      const available = Array.isArray(next?.providers) ? next.providers.filter(value => Object.hasOwn(providers, value)) : [];
      capabilities = {available: next?.available === true && available.length > 0, providers: available, capture: next?.capture === true};
    } catch {
      if (controller.signal.aborted) return;
      capabilities = {available: false, providers: [], capture: false};
    } finally {
      if (statusRequest === controller) statusRequest = null;
    }
    auth.hidden = !capabilities.available;
    options(backend, capabilities.providers.map(value => [value, providers[value]]));
    notice.textContent = capabilities.available
      ? 'Search and review stay with this investigation. Scheduled checks run in a visible tab with this case open and scheduling enabled.'
      : 'Research search is unavailable on this host. Saved searches, monitors, and findings remain available.';
    if (!capabilities.available) notice.append(' ', el('a', 'Set up Watson and Research', {
      href: './web-service-setup.html', target: '_blank', rel: 'noopener',
    }));
    syncOptions();
    updateSchedule();
    refresh();
  }

  async function request(action, payload, apply, failure) {
    if (pending) return;
    if (!key()) throw Error('Enter your Research access token first.');
    if (!capabilities?.available) throw Error('Research providers are unavailable on this host.');
    const controller = new AbortController(), caseId = getCaseId();
    pending = controller;
    const stillHere = () => !controller.signal.aborted && isCaseOpen() && getCaseId() === caseId;
    message(action === 'search' ? 'Searching…' : 'Fetching article text…');
    updateDisclosure();
    try {
      const reply = await fetch('/api/research/' + action, {
        method: 'POST', headers: {'Content-Type': 'application/json', Authorization: 'Bearer ' + key()},
        body: JSON.stringify(payload), cache: 'no-store', redirect: 'error',
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(45000)]),
      });
      const data = await reply.json();
      if (!stillHere()) return;
      if (!reply.ok) {
        if (reply.status === 401 || reply.status === 403) stopSchedule();
        throw Error(typeof data?.error === 'string' ? data.error : 'Research request failed.');
      }
      await apply(data);
    } catch (error) {
      if (!stillHere()) return;
      const reason = error.name === 'TimeoutError' ? 'The Research request timed out.' : error.message;
      if (failure) {
        try { failure(reason); } catch {}
      }
      message(reason, true);
    } finally {
      if (pending === controller) {
        pending = null;
        updateDisclosure();
        refresh();
      }
    }
  }
  function rememberTickets(rows) {
    for (const result of rows) {
      if (typeof result.captureTicket === 'string' && typeof result.url === 'string' && validPublicURL(result.url)) {
        const url = canonicalURL(result.url);
        tickets.delete(url);
        tickets.set(url, {url: result.url, ticket: result.captureTicket});
      }
    }
    while (tickets.size > 100) tickets.delete(tickets.keys().next().value);
  }
  async function search(input) {
    const settings = normalizeResearchSearch(input);
    if (!capabilities?.providers.includes(settings.backend)) throw Error('This provider is not configured on the host.');
    await request('search', settings, data => {
      if (!Array.isArray(data.results)) throw Error('Research returned an invalid result list.');
      rememberTickets(data.results);
      onChange(project => { current = recordWebSearch(project, settings, data.results); });
      captured = null;
      message(data.results.length ? data.results.length + ' results found.' : 'No results found.');
    });
  }
  searchForm.onsubmit = event => {
    event.preventDefault();
    const settings = {...Object.fromEntries(new FormData(searchForm)), limit: 10};
    void search(settings).catch(error => message(error.message, true));
  };

  function newMonitor(settings) {
    const dialog = el('dialog', undefined, {'aria-label': 'Save search as monitor', class: 'web-research-dialog'});
    monitorDialog = dialog;
    const form = el('form', undefined, {method: 'dialog'});
    const title = el('input', undefined, {maxlength: '120', value: settings.query.slice(0,120)});
    const interval = el('input', undefined, {type: 'number', min: '15', max: '43200', value: '60', required: ''});
    const scheduled = el('input', undefined, {type: 'checkbox'});
    const error = el('p', '', {role: 'alert', class: 'is-error'});
    const cancel = button('Cancel', () => dialog.close());
    form.append(el('h3', 'Save search as monitor'), el('p', describe(settings)), field('Monitor name', title),
      field('Check interval in minutes', interval), field('Schedule this query while the case is open', scheduled),
      el('p', 'Scheduled checks send the query and settings shown above whenever the monitor is due and this session is enabled.'),
      error, cancel, el('button', 'Save monitor', {type: 'submit', class: 'primary'}));
    dialog.append(form);
    document.body.append(dialog);
    dialog.addEventListener('close', () => {
      if (monitorDialog === dialog) monitorDialog = null;
      dialog.remove();
    }, {once: true});
    form.onsubmit = event => {
      event.preventDefault();
      try {
        onChange(project => createResearchMonitor(project, {...settings, title: title.value,
          intervalMinutes: Number(interval.value), scheduled: scheduled.checked}));
        dialog.close();
        show('monitors');
        message('Monitor saved.');
      } catch (cause) { error.textContent = cause.message; }
    };
    dialog.showModal();
  }
  async function runMonitor(monitor) {
    if (!capabilities?.providers.includes(monitor.search.backend)) {
      const error = 'This monitor’s provider is unavailable.';
      onChange(project => recordResearchMonitorResult(project, monitor.id, {error}));
      refresh();
      throw Error(error);
    }
    await request('search', normalizeResearchSearch(monitor.search), data => {
      if (!Array.isArray(data.results)) throw Error('Research returned an invalid result list.');
      if (!state().monitors.some(item => item.id === monitor.id)) { message('Monitor removed. Results were discarded.'); return; }
      rememberTickets(data.results);
      let result;
      onChange(project => { result = recordResearchMonitorResult(project, monitor.id, {results: data.results}); });
      const summary = result.added ? result.added + ' findings ready to review.' : 'Monitor finished with no changed results.';
      message(result.limited ? 'The review queue is full. Review findings before running this monitor again.' : summary, result.limited);
      if (result.limited) playDeskEvent('alert.actionable.shown');
    }, error => {
      if (state().monitors.some(item => item.id === monitor.id)) {
        onChange(project => recordResearchMonitorResult(project, monitor.id, {error}));
      }
    });
  }
  function checkSchedule() {
    if (!scheduleEnabled || !hasScheduleLease || document.visibilityState !== 'visible' ||
      !key() || !isCaseOpen() || pending || !capabilities?.available) return;
    const project = getProject();
    if (!project?.webResearch) return;
    const monitor = dueResearchMonitors(project).find(item => capabilities.providers.includes(item.search.backend) &&
      approvedSearches.get(item.id) === monitorAuthorization(item));
    if (monitor) void runMonitor(monitor).catch(error => message(error.message, true));
  }

  async function keep(result, finding = null, capture = null) {
    const caseId = getCaseId();
    const id = await saveSource({...result, ...(capture && {capture})}, finding?.id);
    if (!id || !isCaseOpen() || getCaseId() !== caseId) return;
    message(capture ? 'Captured article saved to Sources.' : 'Saved to Sources.');
    if (onOpenSource) status.append(' ', button('View source', () => onOpenSource(id)));
    refresh();
  }
  async function captureArticle(result, finding) {
    const approval = tickets.get(result.url);
    if (!approval) throw Error('Run the search again to get a current article capture link.');
    if (!confirm('Send this result URL to Firecrawl to fetch article text?\n\n' + approval.url)) return;
    await request('capture', approval, data => {
      if (typeof data.text !== 'string' || !data.text.trim()) throw Error('The article has no readable text.');
      captured = {result, finding, capture: data};
      message('Review the article text before saving it.');
      show('search');
      captureView.scrollIntoView({block: 'nearest'});
      captureView.querySelector('h3')?.focus();
    });
  }

  function resultTile(result, finding = null) {
    const article = el('article', undefined, {class: 'web-research-tile'});
    const tools = el('div', undefined, {class: 'web-research-actions'});
    article.append(el('h4', result.title), el('p', result.url, {class: 'web-research-meta'}));
    if (result.reportedDate) article.append(el('p', result.reportedDate, {class: 'web-research-meta'}));
    if (finding) {
      const monitor = state().monitors.find(item => item.id === finding.monitorId);
      const label = finding.previousDescription || finding.previousTitle ? 'Changed result' : 'New result';
      article.append(el('p', [label, monitor?.title, fmt(finding.at)].filter(Boolean).join(' · '), {class: 'web-research-meta'}));
    }
    if (result.previousDescription || result.previousTitle) {
      const before = el('details');
      before.append(el('summary', 'Previous excerpt'), el('p', result.previousTitle), el('p', result.previousDescription));
      article.append(before);
    }
    if (result.description) article.append(el('p', result.description));
    if (validPublicURL(result.url)) tools.append(el('a', 'Open original', {href: result.url, target: '_blank', rel: 'noopener noreferrer', referrerpolicy: 'no-referrer'}));
    if (!finding || finding.state !== 'saved') tools.append(button('Save to Sources', () => keep(result, finding)));
    if (capabilities?.capture && tickets.has(result.url)) tools.append(button('Fetch article text', () => captureArticle(result, finding)));
    if (finding && finding.state === 'pending') tools.append(button('Mark reviewed', () => {
      onChange(project => reviewResearchFinding(project, finding.id, 'reviewed'));
      message('Finding marked reviewed.');
      refresh();
    }));
    if (finding?.state && finding.state !== 'pending') tools.append(el('span', finding.state === 'saved' ? 'Saved' : 'Reviewed'));
    article.append(tools);
    return article;
  }

  function searchResults() {
    resultsView.replaceChildren();
    if (!current) return;
    resultsView.append(el('h3', 'Results'), el('p', describe(current.search)), button('Save as monitor…', () => newMonitor(current.search)));
    if (!current.results.length) resultsView.append(el('p', 'No results found.'));
    for (const result of current.results) resultsView.append(resultTile(result));
  }
  function history() {
    historyView.replaceChildren(el('h3', 'Recent searches'));
    if (!state().recentSearches.length) historyView.append(el('p', 'Previous searches will appear here.'));
    for (const row of state().recentSearches) {
      const item = el('article', undefined, {class: 'web-research-tile'});
      const actions = el('div', undefined, {class: 'web-research-actions'});
      actions.append(button('View results', () => { current = row; captured = null; refresh(); resultsView.scrollIntoView({block: 'nearest'}); }),
        button('Run again', () => search(row.search)), button('Save as monitor…', () => newMonitor(row.search)));
      item.append(el('h4', row.search.query), el('p', [fmt(row.at), describe(row.search)].filter(Boolean).join(' · ')), actions);
      historyView.append(item);
    }
  }
  function renderCapture() {
    captureView.replaceChildren();
    if (!captured) return;
    captureView.append(el('h3', 'Article capture', {tabindex: '-1'}),
      el('h4', captured.capture.title || captured.result.title),
      el('p', captured.capture.url, {class: 'web-research-meta'}),
      el('p', captured.capture.text, {class: 'web-research-captured-text'}),
      button('Save captured article to Sources', () => keep(captured.result, captured.finding, captured.capture)),
      button('Dismiss capture', () => { captured = null; renderCapture(); }));
  }
  function monitors() {
    monitorsView.replaceChildren(el('h3', 'Monitors'));
    if (!state().monitors.length) monitorsView.append(el('p', 'Save a search as a monitor to run it again or schedule checks.'));
    for (const monitor of state().monitors) {
      const tile = el('article', undefined, {class: 'web-research-tile', id:'web-monitor-'+monitor.id, tabindex:'-1'});
      tile.append(el('h4', monitor.title), el('p', describe(monitor.search)),
        el('p', monitor.scheduled ? 'Scheduled every ' + monitor.intervalMinutes + ' minutes' : 'Manual checks'));
      if (monitor.scheduled && scheduleEnabled && approvedSearches.get(monitor.id) !== monitorAuthorization(monitor)) {
        tile.append(el('p', 'Restart scheduled checks to review this monitor for the session.'));
      }
      if (monitor.lastRunAt) tile.append(el('p', 'Last checked ' + fmt(monitor.lastRunAt)));
      if (monitor.lastError) tile.append(el('p', monitor.lastError, {class: 'is-error'}));
      const actions = el('div', undefined, {class: 'web-research-actions'});
      actions.append(button('Run now', () => runMonitor(monitor)),
        button(monitor.scheduled ? 'Pause schedule' : 'Enable schedule', () => {
          onChange(project => setResearchMonitorScheduled(project, monitor.id, !monitor.scheduled));
          refresh();
        }), button('Remove monitor…', () => {
          if (!confirm('Remove this monitor and its findings? Sources you saved will stay in the investigation.')) return;
          onChange(project => removeResearchMonitor(project, monitor.id));
          refresh();
          playDeskEvent('items.delete.succeeded');
        }));
      tile.append(actions);
      monitorsView.append(tile);
    }
  }
  function review() {
    const findings = state().findings;
    const shown = findings.filter(finding => reviewFilter.value === 'all' || finding.state === reviewFilter.value);
    reviewResults.replaceChildren(...shown.map(result => resultTile(result, result)));
    if (!shown.length) reviewResults.append(el('p', findings.length ? 'No findings match this status.' : 'Results found by your monitors appear here for review.'));
  }
  function refresh() {
    if (selectedTab === 'search') { searchResults(); history(); renderCapture(); }
    else if (selectedTab === 'monitors') monitors();
    else review();
  }
  function reset() {
    pending?.abort();
    statusRequest?.abort();
    pending = statusRequest = capabilities = current = captured = null;
    clearInterval(clock);
    clock = null;
    activeCase = '';
    stopSchedule();
    monitorDialog?.close();
    scheduleDialog?.close();
    tickets.clear();
    token.value = '';
    auth.hidden = true;
    reviewFilter.value = 'pending';
    searchForm.reset();
    message('');
    show('search');
    updateSchedule();
    updateDisclosure();
  }
  function open() {
    const id = getCaseId();
    if (id !== activeCase) { reset(); activeCase = id; }
    if (!clock) clock = setInterval(checkSchedule, 15000);
    refresh();
    if (!capabilities) void discover();
  }
  updateSchedule();
  updateDisclosure();
  show('search');
  function openMonitor(id) {
    open();
    show('monitors');
    const tile = document.getElementById('web-monitor-'+id);
    tile?.scrollIntoView({block:'nearest'});
    tile?.focus({preventScroll:true});
  }
  return {open, openMonitor, reset, refresh};
}
