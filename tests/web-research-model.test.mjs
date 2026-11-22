import assert from 'node:assert/strict';
import test from 'node:test';
import {blankProject, migrateProject, validateProject} from '../src/core.mjs';
import {savedWebContext} from '../src/gumshoe-context.mjs';
import {
  createResearchMonitor, dueResearchMonitors, normalizeResearchSearch, recordResearchMonitorResult,
  recordWebSearch, removeResearchMonitor, reviewResearchFinding, saveResearchSource,
  setResearchMonitorScheduled, validateWebResearch, webResearchState,
} from '../src/web-research-model.mjs';

const now = Date.parse('2026-11-22T12:00:00.000Z');
const minutes = count => count * 60000;
const search = {backend: 'brave', query: 'harbor records', limit: 10};
const article = {url: 'https://example.org/log?utm_source=provider#page', title: 'Harbor log',
  description: 'The vessel arrived at six.', reportedDate: 'November 22'};
const normalizedURL = 'https://example.org/log';

test('recent browser searches are case-local, normalized, bounded, and portable', () => {
  const project = blankProject('Research case');
  const desktopResearch = structuredClone(project.research);
  assert.deepEqual(webResearchState(project).recentSearches, []);
  assert.equal(project.webResearch, undefined);
  const original = recordWebSearch(project, {...search, query: '  harbor records ', domain: 'EXAMPLE.org'}, [
    article, {...article, url: normalizedURL}, {...article, url: 'https://example.org/log?token=do-not-store'},
    {...article, url: 'javascript:alert(1)'},
  ], now);
  assert.equal(original.search.domain, 'example.org');
  assert.equal(original.search.query, 'harbor records');
  assert.deepEqual(original.results, [{...article, url: normalizedURL}]);
  for (let offset = 1; offset <= 20; offset++) recordWebSearch(project, search, [], now + offset);
  assert.equal(webResearchState(project).recentSearches.length, 20);
  assert.equal(webResearchState(project).recentSearches.some(row => row.id === original.id), false);
  assert.deepEqual(project.research, desktopResearch);
  assert.deepEqual(migrateProject(project).webResearch, project.webResearch);
  validateWebResearch(project);
  assert.throws(() => normalizeResearchSearch({...search, backend: 'firecrawl', mode: 'news'}), /unavailable/);
});

test('manual and scheduled runs queue new or changed results and keep review dispositions', () => {
  const project = blankProject('Harbor monitor');
  const monitor = createResearchMonitor(project, {...search, intervalMinutes: 15}, now);
  assert.deepEqual(dueResearchMonitors(project, now + minutes(30)), []);
  setResearchMonitorScheduled(project, monitor.id, true, now);
  assert.deepEqual(dueResearchMonitors(project, now + minutes(14)), []);
  assert.deepEqual(dueResearchMonitors(project, now + minutes(15)).map(row => row.id), [monitor.id]);
  assert.deepEqual(recordResearchMonitorResult(project, monitor.id, {results: [article]}, now + minutes(15)),
    {added: 1, limited: false});
  const first = webResearchState(project).findings[0];
  assert.equal(first.state, 'pending');
  reviewResearchFinding(project, first.id, 'reviewed', now + minutes(16));
  assert.equal(first.reviewedAt, new Date(now + minutes(16)).toISOString());
  assert.equal(recordResearchMonitorResult(project, monitor.id,
    {results: [{...article, url: normalizedURL, reportedDate: 'Yesterday'}]}, now + minutes(30)).added, 0);
  assert.equal(first.state, 'reviewed');
  assert.equal(recordResearchMonitorResult(project, monitor.id,
    {results: [{...article, description: 'The port corrected the arrival to seven.'}]}, now + minutes(45)).added, 1);
  const latest = webResearchState(project).findings[0];
  assert.equal(latest.previousDescription, article.description);
  assert.equal(latest.state, 'pending');
  recordResearchMonitorResult(project, monitor.id, {error: 'Provider unavailable.'}, now + minutes(60));
  assert.equal(monitor.lastError, 'Provider unavailable.');
  assert.deepEqual(dueResearchMonitors(project, now + minutes(65)), []);
  assert.equal(webResearchState(project).findings.length, 2);
  validateWebResearch(project);
  setResearchMonitorScheduled(project, monitor.id, false, now + minutes(60));
  assert.equal(monitor.nextRunAt, null);
  const {source} = saveResearchSource(project, latest);
  reviewResearchFinding(project, latest.id, 'saved', now + minutes(60));
  removeResearchMonitor(project, monitor.id);
  assert.deepEqual(webResearchState(project).findings, []);
  assert.deepEqual(project.sources, [source]);
});

test('saving a reviewed article retains local source metadata and capture provenance', () => {
  const project = blankProject('Reviewed article');
  const {source} = saveResearchSource(project, article);
  source.url = 'https://example.org/log?utm_source=case#old';
  source.title = 'Locally edited title';
  const capture = {url: 'https://example.org/log/full', title: 'Captured harbor log', text: 'Full reviewed article.',
    capturedAt: new Date(now).toISOString(), version: 'a'.repeat(64)};
  const saved = saveResearchSource(project, article, {capture});
  assert.equal(saved.created, false);
  assert.equal(saved.source.title, 'Locally edited title');
  assert.equal(savedWebContext(source).text, capture.text);
  assert.equal(savedWebContext(source).projectSourceId, source.id);
  saveResearchSource(project, article, {capture});
  assert.equal(source.webCaptures.length, 1);
  assert.throws(() => saveResearchSource(project, article, {capture: {...capture, url: 'file:///secret'}}), /unavailable/);
  assert.equal(source.webCaptures.length, 1);
  validateProject(project);
});

test('malformed persisted Research state is rejected before it can schedule or render', () => {
  const project = blankProject('Malformed Research');
  const monitor = createResearchMonitor(project, {...search, intervalMinutes: 15}, now);
  recordResearchMonitorResult(project, monitor.id, {results: [article]}, now + minutes(15));
  const copies = [
    candidate => { candidate.webResearch.monitors[0].intervalMinutes = 1; },
    candidate => { candidate.webResearch.monitors[0].search.query = ' '; },
    candidate => { candidate.webResearch.monitors[0].search.privateCaseData = 'UNRELATED_CASE_DATA'; },
    candidate => { candidate.webResearch.findings[0].url = 'file:///private'; },
    candidate => { candidate.webResearch.findings[0].monitorId = 'missing'; },
    candidate => { candidate.webResearch.findings[0].state = 'arbitrary'; },
  ];
  for (const corrupt of copies) {
    const candidate = structuredClone(project);
    corrupt(candidate);
    assert.throws(() => validateWebResearch(candidate), /Invalid browser Research data/);
  }
});
