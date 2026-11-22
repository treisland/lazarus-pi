import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {dueJobs, newJob, recordJobRun, rememberResearchSearch, reviewedJobVersion, validateJobs} from '../src/gumshoe-jobs-model.mjs';
import {createResearchMonitor, recordResearchMonitorResult, recordWebSearch, reviewResearchFinding} from '../src/web-research-model.mjs';
import {migrateWebResearch} from '../src/web-research-migration.mjs';

const at = Date.parse('2026-07-01T00:00:00Z');
const search = {backend: 'brave', query: 'Local archives', domain: 'example.org', limit: 3, mode: 'news', freshness: 'week'};
const result = {url: 'https://example.org/news', title: 'Archive opens', description: 'The archive opens in July.', reportedDate: '2026-07-01'};

test('imports browser monitors and review history without rescheduling checks or replacing native searches', async () => {
  const project = {};
  const native = {...search, query: 'Native search'};
  rememberResearchSearch(project, native, {results: [], limitReached: false});
  recordWebSearch(project, search, [result], at);
  const monitor = createResearchMonitor(project, {...search, title: 'Archive monitor', intervalMinutes: 45, scheduled: true}, at);
  recordResearchMonitorResult(project, monitor.id, {results: [result]}, at + 1000);
  const [first] = project.webResearch.findings;
  reviewResearchFinding(project, first.id, 'saved', at + 2000);
  const updated = {...result, description: 'The archive opens in August.'};
  recordResearchMonitorResult(project, monitor.id, {results: [updated]}, at + 3000);
  const original = structuredClone(project.webResearch);

  assert.equal(await migrateWebResearch(project), true);
  assert.deepEqual(project.webResearch, original);
  validateJobs(project);
  assert.deepEqual(project.gumshoeJobs.searchHistory.map(entry => entry.query), [native.query, search.query]);
  assert.deepEqual(project.gumshoeJobs.searchHistory[1].snapshot.results, [result]);
  const [job] = project.gumshoeJobs.jobs;
  assert.equal(job.title, 'Archive monitor');
  assert.deepEqual(job.discovery, search);
  assert.deepEqual(job.schedule, {kind: 'interval', every: 45, unit: 'minutes'});
  assert.equal(job.nextRunAt, monitor.nextRunAt);
  assert.deepEqual(dueJobs(project, at + 86400000), []);
  const [capture] = job.captures;
  assert.equal(reviewedJobVersion(capture).text, result.description);
  assert.deepEqual(capture.versions.map(entry => entry.text), [result.description, updated.description]);
  assert.equal(capture.versions.at(-1).hash, createHash('sha256').update(updated.description).digest('hex'));
  const reopened = JSON.parse(JSON.stringify(project));
  assert.equal(await migrateWebResearch(reopened), false);
  assert.deepEqual(reopened, project);

  reopened.gumshoeJobs.jobs.splice(0, 1);
  assert.equal(await migrateWebResearch(reopened), false);
  assert.deepEqual(reopened.gumshoeJobs.jobs, []);
  assert.deepEqual(reopened.webResearch, original);
});

test('leaves overflow in legacy data until a slot becomes available', async () => {
  const project = {gumshoeJobs: {version: 1, jobs: Array.from({length: 100}, () => newJob({
    title: 'Existing job', goal: search.query, task: 'web', discovery: search, output: ['capture'], resources: [], schedule: {kind: 'manual'},
  }))}};
  const monitor = createResearchMonitor(project, search, at);
  recordResearchMonitorResult(project, monitor.id, {results: [{...result, description: ''}]}, at + 1000);
  assert.equal(await migrateWebResearch(project), false);
  assert.equal(project.webResearch.findings.length, 1);
  project.gumshoeJobs.jobs.pop();
  assert.equal(await migrateWebResearch(project), true);
  assert.equal(project.gumshoeJobs.jobs.length, 100);
  const [capture] = project.gumshoeJobs.jobs.at(-1).captures;
  assert.equal(capture.reviewed, null);
  assert.equal(capture.versions[0].contentKind, 'headline');
  assert.equal(capture.versions[0].text, result.title);
});

test('keeps more than 80 findings reviewable and imports later static-mode findings incrementally', async () => {
  const project = {};
  const monitor = createResearchMonitor(project, {...search, limit: 20}, at);
  const results = Array.from({length: 82}, (_, index) => ({...result, url: `https://example.org/news/${index}`}));
  for (let index = 0; index < 82; index += 20) {
    recordResearchMonitorResult(project, monitor.id, {results: results.slice(index, index + 20)}, at + index);
  }
  assert.equal(await migrateWebResearch(project), true);
  assert.deepEqual(project.gumshoeJobs.jobs.map(job => job.captures.length), [80, 2]);
  const originalIds = project.gumshoeJobs.jobs.map(job => job.id);
  const later = {...result, description: 'The archive is open now.'};
  recordResearchMonitorResult(project, monitor.id, {results: [later]}, at + 1000);
  assert.equal(await migrateWebResearch(project), true);
  assert.deepEqual(project.gumshoeJobs.jobs.map(job => job.id), originalIds);
  assert.deepEqual(project.gumshoeJobs.jobs.map(job => job.captures.length), [80, 3]);
  assert.equal(await migrateWebResearch(project), false);
});

test('keeps a title-only edit pending after a reviewed version with the same excerpt', async () => {
  const project = {};
  const monitor = createResearchMonitor(project, search, at);
  recordResearchMonitorResult(project, monitor.id, {results: [result]}, at);
  const [first] = project.webResearch.findings;
  reviewResearchFinding(project, first.id, 'reviewed', at + 1000);
  const title = 'Archive branch opens';
  recordResearchMonitorResult(project, monitor.id, {results: [{...result, title}]}, at + 2000);
  assert.equal(await migrateWebResearch(project), true);
  const [capture] = project.gumshoeJobs.jobs[0].captures;
  const [baseline, latest] = capture.versions;
  assert.equal(reviewedJobVersion(capture), baseline);
  assert.equal(latest.text, `${title}\n\n${result.description}`);
  assert.notEqual(latest.hash, baseline.hash);
  assert.equal(latest.searchExcerpt, result.description);
  assert.equal(project.webResearch.findings[0].previousTitle, result.title);
  assert.equal(await migrateWebResearch(project), false);

  const [job] = project.gumshoeJobs.jobs;
  const body = 'The archive branch opens next month with a new reference collection.';
  const captured = {url: result.url, title, text: body, contentKind: 'article',
    hash: createHash('sha256').update(body).digest('hex')};
  for (const offset of [3000, 4000]) {
    recordJobRun(job, {captures: [{...captured, at: new Date(at + offset).toISOString()}], errors: [], checked: 1}, at + offset);
  }
  assert.equal(capture.versions.length, 3);
  assert.equal(capture.versions.at(-1).contentKind, 'article');
  assert.match(job.runs[0].summary, /1 repeated captures skipped/);
});
