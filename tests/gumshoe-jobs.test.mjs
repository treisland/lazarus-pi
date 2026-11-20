import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addEvidence, blankProject, card, validateProject } from '../src/core.mjs';
import { dueJobs, jobsState, newJob, nextJobRun, recordJobRun, recoverJobs } from '../src/gumshoe-jobs-model.mjs';
import { reviewJobCapture } from '../src/gumshoe-jobs-review.mjs';

function jobFor(project, options = {}) {
  const job = newJob({ title: 'Advisory watch', task: 'changes', goal: 'Flag a corrected date', provider: 'ollama', instructions: '',
    output: ['timeline', 'evidence'], schedule: { kind: 'manual', time: '08:00' },
    resources: [{ kind: 'url', title: 'Advisory', value: 'https://example.com/advisory', capture: 'direct' }],
    ...options });
  jobsState(project).jobs.push(job);
  return job;
}

const advisoryUrl = 'https://example.com/advisory';
const timestamp = '2026-11-19T18:00:00Z';
const material = (version, url = advisoryUrl) => ({
  key: url, url, title: 'Vendor advisory', hash: String(version), at: timestamp, text: 'The vendor reported November ' + version + '.',
});
const result = (capture, finding) => ({
  checked: 1, errors: [], captures: [capture], findings: finding ? [finding] : [], analyzed: [{ key: capture.key, hash: capture.hash }],
});

test('three observed revisions share one review item and preserve the reviewed baseline', () => {
  const project = blankProject();
  const board = project.boards[0].id;
  const entry = card('event');
  entry.attributes.dateStart = '2026-11-12';
  const target = addEvidence(project, entry, board).evidenceId;
  const job = jobFor(project);
  const first = material(12);
  recordJobRun(job, result(first));
  reviewJobCapture(project, job, job.captures[0], first.hash, { action: 'dismiss' });
  for (const day of [11, 10, 9]) {
    const capture = material(day);
    recordJobRun(job, result(capture, { action: 'timeline', target, hash: capture.hash, captureKey: capture.key,
      quote: capture.text, title: 'Correct the date', reason: 'Vendor corrected the date', proposedText: null,
      date: '2026-11-' + String(day).padStart(2, '0'), previous: '', previousDate: '2026-11-12' }));
  }
  assert.equal(job.captures.length, 1);
  assert.equal(job.captures[0].versions.length, 4);
  assert.equal(job.captures[0].reviewed, '12');
  assert.equal(job.findings.length, 1);
  const proposal = job.findings[0];
  reviewJobCapture(project, job, job.captures[0], proposal.hash, { action: 'timeline', targetId: target, finding: proposal });
  assert.equal(project.evidence[0].attributes.dateStart, '2026-11-09');
  assert.deepEqual(project.evidence[0].attributes.jobPreviousDates, ['2026-11-12']);
  assert.equal(project.cards.length, 1);
  validateProject(project);
});

test('two distinct stories attach to a canonical Person and replay cannot duplicate the attachments', () => {
  const project = blankProject();
  const person = card('person');
  person.title = 'Tony Soprano';
  const target = addEvidence(project, person).evidenceId;
  const job = jobFor(project);
  for (const url of ['https://example.com/episode', 'https://example.com/cast']) {
    const item = material(10, url);
    recordJobRun(job, result(item));
    const capture = job.captures.find(entry => entry.key === url);
    reviewJobCapture(project, job, capture, item.hash, { action: 'attach', targetId: target });
    recordJobRun(job, result(item));
    reviewJobCapture(project, job, capture, item.hash, { action: 'attach', targetId: target });
    assert.equal(capture.versions.length, 1);
  }
  assert.equal(project.sources.length, 2);
  assert.equal(project.evidence[0].citations.length, 2);
  assert.equal(project.cards.length, 1);
  validateProject(project);
});

test('schedule skips weekends, pauses, and recovers an interrupted run', () => {
  const now = +new Date(2026, 10, 20, 10);
  const schedule = { kind: 'weekdays', time: '08:00' };
  const next = new Date(nextJobRun(schedule, now));
  assert.equal(next.getDay(), 1);
  assert.equal(next.getHours(), 8);
  const project = blankProject(), job = jobFor(project, { schedule });
  job.nextRunAt = new Date(now - 1000).toISOString();
  assert.equal(dueJobs(project, now).length, 1);
  job.paused = true;
  assert.deepEqual(dueJobs(project, now), []);
  job.startedAt = timestamp;
  recoverJobs(project, now);
  assert.equal(job.startedAt, null);
  assert.equal(job.runs[0].status, 'interrupted');
  validateProject(project);
});

test('collector combines feed excerpts, Firecrawl pages and scoped search with model proposals', async () => {
  const { runGumshoeJob } = await import('../electron/gumshoe-jobs.mjs');
  const target = 'person-tony';
  const quote = 'Anthony Tony Soprano attended the meeting.';
  const input = {
    goal: 'Find relevant material for Tony', task: 'evidence', model: 'fixture-local',
    instructions: 'Prefer a known alias', provider: 'ollama', output: ['evidence'],
    resources: [
      { id: 'rss', kind: 'rss', value: 'https://example.com/feed', title: 'Recaps' },
      { id: 'page', kind: 'url', value: 'https://example.com/cast', title: 'Cast', capture: 'firecrawl' },
    ],
    discovery: { query: 'Tony Soprano', domain: 'example.com', limit: 2 },
    previous: [], targets: [{ id: target, title: 'Tony Soprano', type: 'person', aliases: 'Anthony Soprano', text: 'The Sopranos', date: '' }],
  };
  const requested = [];
  const fetched = [];
  const connections = { get: async name => {
    requested.push(name);
    return { settings: { provider: name, model: 'other', port: 11434 }, key: 'synthetic' };
  } };
  const output = await runGumshoeJob(input, connections, new AbortController().signal, undefined, {
    fetchPublic: async value => {
      fetched.push(value);
      return { url: value, body: value.endsWith('/feed')
        ? '<rss><channel><item><link>https://example.com/episode</link><title>Recap</title><description>' + quote + '</description></item></channel></rss>'
        : '<p>Another account mentions Tony.</p>' };
    },
    capture: async (url, key) => {
      assert.equal(key, 'synthetic');
      return { url, title: 'Cast', text: 'Tony is also known as Anthony Soprano.' };
    },
    fetch: async url => {
      assert.equal(url.hostname, 'api.search.brave.com');
      assert.match(url.searchParams.get('q'), /site:example.com/);
      return new Response(JSON.stringify({ web: { results: [{ url: 'https://example.com/extra' }, { url: 'https://elsewhere.test/no' }] } }));
    },
    runModel: async (settings, key, options) => {
      assert.equal(settings.model, 'fixture-local');
      const parsed = JSON.parse(options.prompt);
      if (Array.isArray(parsed)) { assert.equal(parsed.length, 1); return { supported: [0] }; }
      assert.equal(parsed.instructions, 'Prefer a known alias');
      assert.equal(parsed.targets[0].aliases, 'Anthony Soprano');
      return { findings: [
        { source: 'R0', quote, title: 'Match Tony Soprano', reason: 'Shared alias and context', action: 'attach', target, proposedText: null, date: null },
        { source: 'R0', quote: 'An invented quote', title: 'Invalid', action: 'attach', target },
      ] };
    },
  });
  assert.deepEqual(requested, ['firecrawl', 'brave', 'ollama']);
  assert.deepEqual(fetched, ['https://example.com/feed', 'https://example.com/extra']);
  assert.equal(output.captures.length, 3);
  assert.equal(output.findings.length, 1);
  assert.equal(output.findings[0].target, target);
  assert.equal(output.analyzed.length, 3);
});

test('interval schedules use elapsed time and schedule again after a run', () => {
  const now = Date.parse(timestamp);
  const project = blankProject();
  for (const [unit, elapsed] of [['minutes', 60000], ['hours', 3600000], ['days', 86400000]]) {
    const schedule = { kind: 'interval', every: 2, unit };
    const job = jobFor(project, { schedule });
    assert.equal(Date.parse(nextJobRun(schedule, now)), now + 2 * elapsed);
    recordJobRun(job, { checked: 0, captures: [], errors: [] }, now + 5000);
    assert.equal(Date.parse(job.nextRunAt), now + 5000 + 2 * elapsed);
  }
  assert.throws(() => nextJobRun({ kind: 'interval', every: 0, unit: 'hours' }), /interval/);
  validateProject(project);
});

test('web crawl jobs can discover through Firecrawl or an OpenAI model without seed resources', async () => {
  const { runGumshoeJob } = await import('../electron/gumshoe-jobs.mjs');
  const project = blankProject();
  const connections = { get: async provider => ({ settings: { provider, model: 'fixture-model' }, key: 'synthetic' }) };
  for (const backend of ['firecrawl', 'model']) {
    const provider = backend === 'model' ? 'openai' : '';
    const discovery = { backend, query: 'Acme news', domain: 'example.com', limit: 2 };
    const job = jobFor(project, { task: 'web', provider, output: ['capture'], resources: [], discovery });
    const hits = [{ title: 'Outside scope', url: 'https://elsewhere.test/record' }, { title: 'Advisory', url: advisoryUrl }];
    const output = await runGumshoeJob({ ...job, previous: [], targets: [] }, connections, new AbortController().signal, undefined, {
      fetch: async (url, options) => {
        assert.equal(backend, 'firecrawl');
        assert.equal(url.href, 'https://api.firecrawl.dev/v2/search');
        assert.deepEqual(JSON.parse(options.body).includeDomains, ['example.com']);
        return new Response(JSON.stringify({ data: { web: hits } }));
      },
      searchWithModel: async (settings, key, options) => {
        assert.equal(backend, 'model');
        assert.equal(settings.provider, 'openai');
        assert.equal(key, 'synthetic');
        assert.equal(options.domain, 'example.com');
        return hits;
      },
      fetchPublic: async (url, options) => {
        assert.equal(url, advisoryUrl);
        assert.equal(options.allowedHost, 'example.com');
        return { url, body: '<p>Captured advisory text.</p>' };
      },
    });
    assert.equal(output.captures.length, 1);
    assert.equal(output.captures[0].url, advisoryUrl);
    assert.equal(output.errors.length, 0);
  }
  validateProject(project);
});
