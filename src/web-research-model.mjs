import {canonicalURL, validPublicURL} from './research-watches.mjs';

const VERSION = 1;
const MAX_RECENT = 20;
const MAX_MONITORS = 30;
const MAX_RESULTS = 20;
const MAX_SEEN = 40;
const MAX_FINDINGS = 240;
const MIN_INTERVAL = 15;
const MAX_INTERVAL = 43200;
const MINUTE = 60000;
const findingsStates = ['pending', 'reviewed', 'saved'];
const providers = ['brave', 'firecrawl'];
const freshnessOptions = ['any', 'hour', 'day', 'week'];
const exactDomain = /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}$/i;

const bounded = (value, max) => typeof value === 'string' && value.length <= max;
const timestamp = value => bounded(value, 40) && Number.isFinite(Date.parse(value));
const identity = value => typeof value === 'string' && /^[a-z0-9_-]{1,200}$/i.test(value);
const clip = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
const id = () => crypto.randomUUID();
const iso = value => new Date(value).toISOString();
const emptyState = () => ({version: VERSION, recentSearches: [], monitors: [], findings: []});

export function webResearchState(project) {
  return project.webResearch ?? emptyState();
}

function writableState(project) {
  return project.webResearch ??= emptyState();
}

export function normalizeResearchSearch(input) {
  const backend = input?.backend;
  const query = typeof input?.query === 'string' ? input.query.trim() : '';
  const domain = typeof input?.domain === 'string' ? input.domain.trim().toLowerCase() : '';
  const limit = Number(input?.limit ?? 10);
  const mode = input?.mode ?? 'web';
  const freshness = input?.freshness ?? 'any';
  if (!providers.includes(backend)) throw Error('Choose a Research provider.');
  if (!query || query.length > 300) throw Error('Enter a search query of up to 300 characters.');
  if (domain && (domain.length > 200 || !exactDomain.test(domain))) throw Error('Enter a domain such as example.org.');
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_RESULTS) throw Error('Choose between 1 and 20 results.');
  if (!['web', 'news'].includes(mode) || !freshnessOptions.includes(freshness) ||
    (mode === 'news' && backend !== 'brave') || (freshness === 'hour' && backend !== 'firecrawl')) {
    throw Error('These search options are unavailable for the selected provider.');
  }
  return {backend, query, domain, limit, mode, freshness};
}

function normalizeResult(result) {
  if (!bounded(result?.url, 4000) || !validPublicURL(result.url)) return null;
  const url = canonicalURL(result.url);
  if (!bounded(url, 4000) || !validPublicURL(url)) return null;
  return {url, title: clip(result.title, 200) || new URL(url).hostname.slice(0, 200),
    description: clip(result.description, 600), reportedDate: clip(result.reportedDate, 100)};
}

function normalizeResults(results) {
  const list = new Map();
  for (const entry of Array.isArray(results) ? results.slice(0, MAX_RESULTS) : []) {
    const result = normalizeResult(entry);
    if (result && !list.has(result.url)) list.set(result.url, result);
  }
  return [...list.values()];
}

export function recordWebSearch(project, input, results, now = Date.now()) {
  const search = normalizeResearchSearch(input);
  const state = writableState(project);
  const row = {id: id(), search, results: normalizeResults(results).slice(0, search.limit), at: iso(now)};
  state.recentSearches = [row, ...state.recentSearches].slice(0, MAX_RECENT);
  return row;
}

export function createResearchMonitor(project, input, now = Date.now()) {
  const search = normalizeResearchSearch(input);
  const intervalMinutes = Number(input.intervalMinutes ?? 60);
  if (!Number.isInteger(intervalMinutes) || intervalMinutes < MIN_INTERVAL || intervalMinutes > MAX_INTERVAL) {
    throw Error('Choose a monitor interval between 15 and 43,200 minutes.');
  }
  const state = writableState(project);
  if (state.monitors.length >= MAX_MONITORS) throw Error('This case already has 30 research monitors.');
  const scheduled = input.scheduled === true;
  const monitor = {
    id: id(), title: clip(input.title, 200) || search.query.slice(0, 200), search, intervalMinutes,
    scheduled, nextRunAt: scheduled ? iso(now + intervalMinutes * MINUTE) : null,
    lastRunAt: null, lastError: '', seen: [],
  };
  state.monitors.unshift(monitor);
  return monitor;
}

export function dueResearchMonitors(project, now = Date.now()) {
  return webResearchState(project).monitors.filter(monitor => monitor.scheduled && Date.parse(monitor.nextRunAt) <= now)
    .sort((a, b) => a.nextRunAt.localeCompare(b.nextRunAt));
}

function monitorById(project, monitorId) {
  const monitor = webResearchState(project).monitors.find(row => row.id === monitorId);
  if (!monitor) throw Error('This research monitor is unavailable.');
  return monitor;
}

export function setResearchMonitorScheduled(project, monitorId, scheduled, now = Date.now()) {
  const monitor = monitorById(project, monitorId);
  monitor.scheduled = scheduled === true;
  monitor.nextRunAt = monitor.scheduled ? iso(now + monitor.intervalMinutes * MINUTE) : null;
  return monitor;
}

export function removeResearchMonitor(project, monitorId) {
  const monitor = monitorById(project, monitorId);
  const state = writableState(project);
  state.monitors = state.monitors.filter(row => row.id !== monitor.id);
  state.findings = state.findings.filter(row => row.monitorId !== monitor.id);
}

export function recordResearchMonitorResult(project, monitorId, outcome, now = Date.now()) {
  const monitor = monitorById(project, monitorId);
  const state = writableState(project);
  const at = iso(now);
  monitor.lastRunAt = at;
  monitor.nextRunAt = monitor.scheduled ? iso(now + monitor.intervalMinutes * MINUTE) : null;
  monitor.lastError = clip(outcome?.error, 1000);
  if (monitor.lastError) return {added: 0, limited: false};
  let added = 0, limited = false;
  const seen = new Map(monitor.seen.map(result => [result.url, result]));
  for (const result of normalizeResults(outcome?.results).slice(0, monitor.search.limit)) {
    const previous = seen.get(result.url);
    if (!previous || previous.title !== result.title || previous.description !== result.description) {
      if (state.findings.length >= MAX_FINDINGS) {
        const oldestReviewed = state.findings.findLastIndex(finding => finding.state !== 'pending');
        if (oldestReviewed < 0) {
          limited = true;
          continue;
        }
        state.findings.splice(oldestReviewed, 1);
      }
      state.findings.unshift({id: id(), monitorId, ...result, previousDescription: previous?.description ?? '',
        previousTitle: previous?.title ?? '', at, reviewedAt: null, state: 'pending'});
      added++;
    }
    seen.delete(result.url);
    seen.set(result.url, result);
  }
  monitor.seen = [...seen.values()].slice(-MAX_SEEN);
  return {added, limited};
}

export function reviewResearchFinding(project, findingId, state, now = Date.now()) {
  const finding = webResearchState(project).findings.find(row => row.id === findingId);
  if (!finding) throw Error('This research finding is unavailable.');
  if (!findingsStates.includes(state)) throw Error('Choose a valid review disposition.');
  finding.state = state;
  finding.reviewedAt = state === 'pending' ? null : iso(now);
  return finding;
}

export function saveResearchSource(project, input, {capture} = {}) {
  const result = normalizeResult(input);
  if (!result) throw Error('This result has no valid source link.');
  const existing = project.sources.find(source => source.kind === 'url' && !source.privateNoteId &&
    !source.gumshoeJobPrivate && bounded(source.url, 4000) && validPublicURL(source.url) &&
    canonicalURL(source.url) === result.url);
  const source = existing ?? {id: id(), kind: 'url', url: result.url, title: result.title,
    description: result.description, date: '', author: ''};
  const requestedUrl = new URL(source.url);
  requestedUrl.hash = '';
  if (capture && (!bounded(capture.url, 3000) || !validPublicURL(capture.url) ||
    !bounded(capture.title, 200) || !bounded(capture.text, 10000) || !capture.text.trim() ||
    !timestamp(capture.capturedAt) || !/^[a-f0-9]{64}$/.test(capture.version) || requestedUrl.href.length > 3000)) {
    throw Error('This article capture is unavailable.');
  }
  if (capture && !source.webCaptures?.some(entry => entry.version === capture.version)) {
    const {url, title, text, capturedAt, version} = capture;
    source.webCaptures = [...(source.webCaptures ?? []), {url, title, text, capturedAt, version, requestedUrl: requestedUrl.href}].slice(-8);
  }
  if (!existing) project.sources.push(source);
  return {source, created: !existing};
}

function validResult(result) {
  return result && bounded(result.url, 4000) && validPublicURL(result.url) &&
    canonicalURL(result.url) === result.url && bounded(result.title, 200) && result.title.trim() &&
    bounded(result.description, 600) && bounded(result.reportedDate, 100);
}

function validSearch(search) {
  try {
    const fields = Object.entries(normalizeResearchSearch(search));
    return Object.keys(search).length === fields.length && fields.every(([key, value]) => search[key] === value);
  } catch {
    return false;
  }
}

function validList(list, max, validEntry, uniqueKey) {
  return Array.isArray(list) && list.length <= max && list.every(validEntry) &&
    new Set(list.map(entry => entry[uniqueKey])).size === list.length;
}

export function validateWebResearch(project) {
  if (project?.webResearch === undefined) return;
  const state = project.webResearch;
  const fail = () => { throw Error('Invalid browser Research data.'); };
  if (!state || state.version !== VERSION ||
    !validList(state.recentSearches, MAX_RECENT, row => row && identity(row.id) && timestamp(row.at) &&
      validSearch(row.search) && validList(row.results, row.search.limit, validResult, 'url'), 'id') ||
    !validList(state.monitors, MAX_MONITORS, row => row && identity(row.id) && bounded(row.title, 200) &&
      row.title.trim() && validSearch(row.search) && Number.isInteger(row.intervalMinutes) &&
      row.intervalMinutes >= MIN_INTERVAL && row.intervalMinutes <= MAX_INTERVAL && typeof row.scheduled === 'boolean' &&
      (row.scheduled ? timestamp(row.nextRunAt) : row.nextRunAt === null) &&
      (row.lastRunAt === null || timestamp(row.lastRunAt)) && bounded(row.lastError, 1000) &&
      validList(row.seen, MAX_SEEN, validResult, 'url'), 'id')) fail();
  const monitorIds = new Set(state.monitors.map(monitor => monitor.id));
  if (!validList(state.findings, MAX_FINDINGS, row => validResult(row) && identity(row.id) &&
    monitorIds.has(row.monitorId) && bounded(row.previousDescription, 600) && bounded(row.previousTitle, 200) &&
    timestamp(row.at) && findingsStates.includes(row.state) &&
    (row.state === 'pending' ? row.reviewedAt === null : timestamp(row.reviewedAt)), 'id')) fail();
}
