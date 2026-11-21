import assert from 'node:assert/strict';
import test from 'node:test';
import { runGumshoeJob } from '../electron/gumshoe-jobs.mjs';
import { newJob, recordJobRun, validateJobs } from '../src/gumshoe-jobs-model.mjs';
import { jobSourceRules } from '../src/gumshoe-job-trust.mjs';
import { reviewJobCapture } from '../src/gumshoe-jobs-review.mjs';

const signal = new AbortController().signal;
const base = { resources: [], provider: '', goal: '', instructions: '', task: 'capture', output: ['capture'],
  discovery: null, previous: [], targets: [] };
const key = { get: async () => ({ settings: { provider: 'openai', model: 'fixture' }, key: 'fixture-key' }) };
const observed = 'The saved record reports that the hearing is scheduled for December 3.';
const web = 'https://public.example/notice';
const source = (id, rating, verified) => ({
  id, title: id, url: web, assessment: { sourceType: 'official-record', rating, reason: 'Local appraisal only.' },
  fieldValues: { verification: [verified ? 'verified' : 'unverified'] },
  webCaptures: [{ url: web, text: observed }],
});
const caseSources = {
  sources: [source('qualifying', 4, true), source('low-rated', 1, true), source('unverified', 5, false), source('unrated', null, true)],
  recordFields: [{ id: 'verification', name: 'Editorial state', mode: 'single', scope: 'source', semantic: 'source-verification',
    options: [{ id: 'verified', name: 'Confirmed after rename', semantic: 'verified' }, { id: 'unverified', name: 'Unverified' }] }],
};
const resource = id => ({ id: 'resource-' + id, kind: 'source', title: id, value: id });
const discovery = { query: 'permit', domain: '', limit: 4, backend: 'brave', mode: 'web', freshness: 'any' };

test('saved-source rules use current verification and rating, skip discovery, and preserve private capture scope', async () => {
  const project = structuredClone(caseSources);
  project.sources[0].gumshoeJobPrivate = true;
  const request = { ...base, resources: [...project.sources.map(item => resource(item.id)), resource('deleted'),
    { id: 'raw', kind: 'url', title: 'Unlinked URL', value: web, capture: 'direct' }], sourceRules: { verifiedOnly: true, minRating: 4 }, discovery };
  const neverFetch = async () => { assert.fail('A restricted run must neither discover nor fetch the already saved text'); };
  const result = await runGumshoeJob(request, key, signal, () => {}, { project, fetch: neverFetch, fetchPublic: neverFetch });
  assert.deepEqual(result.captures.map(({ text, private: isPrivate }) => ({ text, isPrivate })), [{ text: observed, isPrivate: true }]);
  assert.equal(result.qualifications.qualified, 1);
  assert.equal(result.qualifications.skipped, 6);
  assert.match(result.qualifications.items.find(item => item.resource === 'unrated').reason, /no rating/);
  assert.match(result.qualifications.items.find(item => item.resource === 'Web discovery').reason, /kept for later/);
  assert.equal(result.search, undefined);
  assert.doesNotMatch(JSON.stringify(result), /Local appraisal only/);
  project.sources[0].assessment.rating = 3;
  const next = await runGumshoeJob(request, key, signal, () => {}, { project, fetch: neverFetch, fetchPublic: neverFetch });
  assert.equal(next.captures.length, 0);
  assert.equal(next.qualifications.skipped, 7);
  const job = newJob({ ...request, title: 'Trusted monitoring', schedule: { kind: 'manual' } });
  recordJobRun(job, result);
  assert.match(job.runs[0].summary, /1 qualified · 6 skipped/);
  validateJobs({ gumshoeJobs: { version: 1, jobs: [job] } });
});

test('publisher rules scope provider requests and reject lookalikes, old retries and redirected pages', async () => {
  const seen = [];
  const result = await runGumshoeJob({
    ...base, discovery: { ...discovery, limit: 3 },
    sourceRules: { approvedDomains: ['one.example', 'two.example'] },
    retrySearchURLs: ['https://one.example.attacker.test/old'],
  }, key, signal, () => {}, {
    fetch: async url => {
      const scope = url.searchParams.get('q').match(/site:(.*)$/)?.[1];
      seen.push(['provider', scope]);
      const results = scope === 'one.example'
        ? [{ url: 'https://sub.one.example/ok', title: 'Minutes' }, { url: 'https://notone.example/spoof' }]
        : [{ url: 'https://two.example/redirect', title: 'Alternate minutes' }];
      return new Response(JSON.stringify({ web: { results } }));
    },
    fetchPublic: async (url, options) => {
      seen.push(['capture', url, options.allowedHost]);
      return { url: url.includes('/redirect') ? 'https://outside.example/redirected' : url, body: '<article>' + observed + '</article>' };
    },
  });
  assert.deepEqual(seen, [
    ['provider', 'one.example'], ['provider', 'two.example'],
    ['capture', 'https://sub.one.example/ok', 'one.example'], ['capture', 'https://two.example/redirect', 'two.example'],
  ]);
  assert.equal(result.captures.length, 1);
  assert.equal(result.qualifications.qualified, 1);
  assert.equal(result.qualifications.skipped, 3);
  assert.deepEqual(result.search.retryURLs, []);
});

test('model search gets one approved scope before its network request', async () => {
  let sent;
  const request = { ...base, provider: 'openai', discovery: { ...discovery, backend: 'model' },
    sourceRules: { approvedDomains: ['one.example', 'two.example'] } };
  const io = { searchWithModel: async (_settings, _secret, options) => { sent = options.domain; return []; } };
  await assert.rejects(runGumshoeJob(request, key, signal, () => {}, io), /one approved publisher domain/);
  assert.equal(sent, undefined);
  await runGumshoeJob({ ...request, discovery: { ...request.discovery, domain: 'one.example' } }, key, signal, () => {}, io);
  assert.equal(sent, 'one.example');
  for (const invalid of ['https://one.example', '*.one.example', 'one..example', 'one.example:443']) {
    assert.throws(() => jobSourceRules({ approvedDomains: [invalid] }), /publisher domains/);
  }
});

test('mixed private analysis cannot update public evidence through a proposal citing the public source', async () => {
  const publicSource = source('public', 5, true);
  const privateSource = source('private', 5, true);
  privateSource.url = 'https://public.example/restricted-copy';
  privateSource.gumshoeJobPrivate = true;
  privateSource.webCaptures = [{ url: privateSource.url, text: 'Private detail supplied by a witness.' }];
  const target = { id: 'event-id', type: 'event', title: 'Public hearing', text: 'Original public card.', aliases: '', date: '2026-12-01' };
  const input = { ...base, task: 'evidence', provider: 'ollama', targets: [target], output: ['timeline'],
    sourceRules: { verifiedOnly: true }, resources: [resource(publicSource.id), resource(privateSource.id)] };
  let modelCalls = 0;
  const result = await runGumshoeJob(input, key, signal, () => {}, {
    project: { ...caseSources, sources: [publicSource, privateSource] },
    runModel: async (_settings, _secret, { prompt }) => {
      if (++modelCalls === 2) return { supported: [0] };
      assert.match(prompt, /Private detail supplied by a witness/);
      return { findings: [{ source: 'R0', quote: observed, title: 'Proposed change', reason: 'Private detail mixed into proposed change.',
        action: 'timeline', target: target.id, proposedText: null, date: '2026-12-03' }] };
    },
  });
  assert.equal(result.findings[0].privateContext, true);
  const job = newJob({ ...input, title: 'Mixed context', schedule: { kind: 'manual' } });
  recordJobRun(job, result);
  const publicEvidence = { ...target, private: false, attributes: { dateStart: target.date } };
  const project = { evidence: [publicEvidence], sources: [], boards: [] };
  const finding = job.findings[0];
  const capture = job.captures.find(item => item.key === finding.captureKey);
  assert.equal(capture.versions[0].private, false);
  assert.throws(() => reviewJobCapture(project, job, capture, finding.hash,
    { action: 'timeline', targetId: target.id, finding }), /Private context/);
  assert.equal(publicEvidence.attributes.dateStart, target.date);
  assert.equal(project.sources.length, 0);
});
