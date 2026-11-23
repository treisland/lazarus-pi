import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addEvidence, blankProject, card, validateProject } from '../src/core.mjs';
import { dueJobs, jobsState, newJob, nextJobRun, recordJobRun, recoverJobs } from '../src/gumshoe-jobs-model.mjs';
import { reviewJobCapture } from '../src/gumshoe-jobs-review.mjs';
import { leadJobInput, leadScope } from '../src/saved-research.mjs';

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

test('a saved lead collects search excerpts without fetching results and retains provenance through Review', async () => {
  const { runGumshoeJob } = await import('../electron/gumshoe-jobs.mjs');
  const lead = { id: 'saved-lead', kind: 'source', originId: 'local-source', terms: 'county permit',
    refinement: 'public meeting', provider: 'brave', crawl: null };
  const project = blankProject();
  const job = newJob(leadJobInput(lead, { kind: 'manual' }));
  Object.assign(jobsState(project), { jobs: [job], savedLeads: [lead] });
  const output = await runGumshoeJob({ ...job, previous: [], targets: [] }, { get: async () => ({ key: 'fixture' }) },
    new AbortController().signal, undefined, {
      fetch: async url => {
        assert.equal(new URL(url).searchParams.get('q'), 'county permit public meeting');
        return Response.json({ web: { results: [{ url: advisoryUrl, title: 'Public hearing',
          description: 'The hearing reviewed a county permit at the November meeting.' }] } });
      },
      fetchPublic: async () => assert.fail('A search-only request cannot fetch result pages.'),
    });
  assert.deepEqual(output.errors, []);
  recordJobRun(job, output);
  assert.equal(job.runs[0].researchScope, leadScope(lead));
  assert.equal(project.sources.length, 0);
  const [capture] = job.captures;
  reviewJobCapture(project, job, capture, capture.versions[0].hash, { action: 'capture' });
  assert.equal(project.sources[0].url, advisoryUrl);
  assert.equal(project.sources[0].gumshoeCaptureAt, capture.versions[0].at);
  assert.equal(project.sources[0].savedResearchId, lead.id);
  assert.equal(project.sources[0].savedResearchScope, leadScope(lead));
  validateProject(project);
  job.discovery.query = 'unapproved';
  assert.throws(() => validateProject(project), /approved scope/);
});

test('an approved crawl follows only same-origin links up to its page limit', async () => {
  const { runGumshoeJob } = await import('../electron/gumshoe-jobs.mjs');
  const seed = 'https://example.com/start';
  const lead = { id: 'crawl', kind: 'link', originId: seed, terms: 'County permits',
    refinement: '', provider: 'brave', crawl: { url: seed, pages: 2 } };
  const job = newJob(leadJobInput(lead, { kind: 'manual' }));
  const calls = [];
  const output = await runGumshoeJob({ ...job, previous: [], targets: [] }, {},
    new AbortController().signal, undefined, {
      fetchPublic: async (url, { allowedOrigin, budget }) => {
        calls.push(url);
        assert.equal(allowedOrigin, 'https://example.com');
        assert.equal(budget.limit, 2);
        return { url, body: '<article><p>The county released the permit review after the public meeting.</p>' +
          '<a href="https://outside.test">Outside</a><a href="/second">Next</a><a href="/third">More</a></article>' };
      },
    });
  assert.deepEqual(calls, [seed, 'https://example.com/second']);
  assert.deepEqual(output.captures.map(capture => capture.url), calls);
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

test('review binds repeating capture text to its observation and retains private provenance', () => {
  const project = blankProject(), job = jobFor(project);
  const original = material(10);
  const changed = { ...material(11), at: '2026-11-20T18:00:00Z' };
  const returned = { ...original, at: '2026-11-21T18:00:00Z', private: true };
  for (const capture of [original, changed, returned]) recordJobRun(job, result(capture), Date.parse(capture.at));
  const capture = job.captures[0];
  assert.deepEqual(job.runs[0].reviewItems, [{ key: capture.key, hash: returned.hash, captureAt: returned.at }]);
  reviewJobCapture(project, job, capture, original.hash, { action: 'capture', versionAt: original.at });
  assert.equal(capture.reviewedAt, original.at);
  reviewJobCapture(project, job, capture, returned.hash, { action: 'capture', versionAt: returned.at });
  assert.equal(capture.reviewedAt, returned.at);
  assert.deepEqual(project.sources.map(source => source.gumshoeJobPrivate), [false, true]);
  project.sources[0].description = 'Edited source description.';
  reviewJobCapture(project, job, capture, original.hash, { action: 'capture', versionAt: original.at });
  assert.equal(project.sources.length, 2);
  assert.equal(capture.reviewedAt, returned.at);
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

test('an unchanged pasted resource skips analysis until a manual reanalysis is requested', async () => {
  const { runGumshoeJob } = await import('../electron/gumshoe-jobs.mjs');
  const job = jobFor(blankProject(), {
    resources: [{ kind: 'text', title: 'Pasted advisory', value: 'The release date is November 20.' }],
  });
  const connections = { get: async () => ({ settings: { provider: 'ollama', model: 'fixture', port: 11434 } }) };
  let modelCalls = 0;
  const io = { runModel: async () => { modelCalls++; return { findings: [] }; } };
  const run = (previous, reanalyze) => runGumshoeJob({ ...job, previous: previous.map(item => ({ ...item, text: '' })), targets: [], reanalyze },
    connections, new AbortController().signal, undefined, io);
  const first = await run([]);
  recordJobRun(job, first);
  assert.equal(modelCalls, 1);

  const repeated = await run(first.analyzed);
  recordJobRun(job, repeated);
  assert.equal(modelCalls, 1);
  assert.equal(job.runs[0].status, 'complete');
  assert.match(job.runs[0].summary, /Model analysis skipped because the source text is unchanged/);

  recordJobRun(job, await run(first.analyzed, true));
  assert.equal(modelCalls, 2);
  assert.equal(job.captures[0].versions.length, 1);
  assert.match(job.runs[0].summary, /No material changes proposed/);
  validateProject({ ...blankProject(), gumshoeJobs: { version: 1, jobs: [job] } });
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

test('YouTube transcript watch waits for captions, deduplicates revisions, and attaches them to the original video card', async () => {
  const { runGumshoeJob } = await import('../electron/gumshoe-jobs.mjs');
  const { transcriptJumpURL } = await import('../src/youtube-transcripts.mjs');
  const project = blankProject();
  const video = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  const short = 'https://youtu.be/dQw4w9WgXcQ?t=20';
  const source = { id: crypto.randomUUID(), title: 'Vendor briefing', kind: 'url', url: short };
  project.sources.push(source);
  const link = card('source');
  link.sourceId = source.id;
  addEvidence(project, link);
  const job = jobFor(project, { task: 'capture', output: ['capture'], resources: [{ kind: 'url', capture: 'transcript', title: source.title, value: short }] });
  const description = '# Vendor briefing\n## Description\n\n```\n## Transcript\nThis is only a description.\n```';
  const connections = { get: async name => { assert.equal(name, 'firecrawl'); return { key: 'fixture' }; } };
  const run = (text, fail = false) => runGumshoeJob({ ...job, previous: [], targets: [] }, connections, new AbortController().signal, undefined, {
    capture: async (url, key, _signal, options) => {
      assert.equal(url, video);
      assert.equal(key, 'fixture');
      assert.equal(options.fullMarkdown, true);
      if (fail) throw new Error('Provider error');
      return { url, title: source.title, text };
    },
  });
  const waiting = await run(description);
  assert.deepEqual(waiting.waitingForCaptions, [source.title]);
  assert.equal(waiting.captures.length, 0);
  recordJobRun(job, waiting);
  assert.match(job.runs[0].summary, /Waiting for captions/);
  const spoken = 'The rollout begins on Tuesday.';
  const result = await run(description + '\n\n## Transcript\n\n[01:04] ' + spoken);
  recordJobRun(job, result);
  assert.match(job.runs[0].summary, /Transcript ready/);
  assert.equal(transcriptJumpURL(video, result.captures[0].text, spoken), video + '&t=64s');
  assert.equal(transcriptJumpURL(video, spoken, spoken), null);
  recordJobRun(job, await run(description + '\n\n## Transcript\n[01:04]  ' + spoken));
  assert.equal(job.captures[0].versions.length, 1);
  const savedTranscript = reviewJobCapture(project, job, job.captures[0], result.captures[0].hash, { action: 'capture' });
  assert.equal(project.evidence.length, 1);
  assert.equal(project.evidence[0].sourceId, source.id);
  assert.equal(project.evidence[0].citations.some(item => item.sourceId === savedTranscript), false);
  reviewJobCapture(project, job, job.captures[0], result.captures[0].hash, { action: 'attach', targetId: project.evidence[0].id });
  assert.equal(project.sources.find(item => item.id === project.evidence[0].citations[0].sourceId).youtubeTranscript, '[01:04] ' + spoken);
  validateProject(project);
  const failed = await run('', true);
  assert.equal(failed.waitingForCaptions.length, 0);
  assert.match(failed.errors[0].message, /Transcript capture failed/);
});

test('Brave News preview applies freshness and preserves provider dates', async () => {
  const { searchWatson, monitoringFreshness } = await import('../electron/gumshoe-search.mjs');
  const connections = { get: async () => ({ key: 'fixture-key' }) };
  const signal = new AbortController().signal;
  const result = await searchWatson(
    { backend: 'brave', query: 'permit', domain: '', limit: 5, mode: 'news', freshness: 'day' }, connections, signal,
    async url => {
      assert.equal(url.pathname, '/res/v1/news/search');
      assert.equal(url.searchParams.get('q'), 'permit');
      assert.equal(url.searchParams.get('freshness'), 'pd');
      return Response.json({ results: [
        { url: 'https://example.com/notice', title: 'Filing', page_age: '2026-11-20' },
        { url: 'https://example.com/notice?utm_source=feed', title: 'Duplicate' },
      ] });
    },
  );
  assert.equal(result.matches, 2);
  assert.equal(result.results.length, 1);
  assert.equal(result.results[0].reportedDate, '2026-11-20');
  assert.equal(monitoringFreshness('hour', '2026-11-20T08:00:00Z', Date.parse('2026-11-20T09:00:00Z')), 'day');
  assert.equal(monitoringFreshness('week', '2026-11-01T08:00:00Z', Date.parse('2026-11-20T09:00:00Z')), 'any');
});

test('discovery keeps failed captures eligible after the hit leaves search results', async () => {
  const { runGumshoeJob } = await import('../electron/gumshoe-jobs.mjs');
  const discovery = { backend: 'brave', query: 'permit', domain: 'example.com', limit: 1 };
  const input = { resources: [], provider: '', goal: 'Find permits', instructions: '', task: 'web', output: ['capture'], discovery, previous: [], targets: [] };
  const connections = { get: async () => ({ key: 'fixture-key' }) };
  const signal = new AbortController().signal;
  const url = 'https://example.com/permit';
  const run = (hits, fetchPublic, params = {}) => runGumshoeJob({ ...input, ...params }, connections, signal, undefined, {
    fetch: async () => Response.json({ web: { results: hits } }),
    fetchPublic,
  });
  const failed = await run([{ url }], async () => { throw new Error('Unavailable'); });
  assert.equal(failed.search.failed, 1);
  assert.equal(failed.search.limitReached, true);
  assert.deepEqual(failed.search.retryURLs, [url]);
  const fetchPage = async url => ({ url, body: '<p>A new county permit was filed yesterday.</p>' });
  const retried = await run([], fetchPage, { retrySearchURLs: failed.search.retryURLs });
  assert.equal(retried.search.matches, 0);
  assert.equal(retried.search.newLinks, 1);
  assert.deepEqual(retried.search.retryURLs, []);
  const unchanged = await run([{ url }], fetchPage, {
    previous: [{ key: url, hash: '', capturedHash: retried.captures[0].hash, text: '' }],
  });
  assert.equal(unchanged.search.unchanged, 1);
  assert.equal(unchanged.search.updated, 0);
});

test('blocked discovery keeps the search excerpt and later stores article text as a separate snapshot', async () => {
  const { runGumshoeJob } = await import('../electron/gumshoe-jobs.mjs');
  const url = 'https://example.com/new-permit';
  const title = 'County publishes a new permit';
  const excerpt = 'The planning office posted a public notice on Monday.';
  const article = 'The office will accept comments until Friday. The permit hearing is next Tuesday.';
  const discovery = { backend: 'brave', query: 'permit', domain: 'example.com', limit: 1 };
  const input = { resources: [], provider: '', goal: 'Find permits', instructions: '', task: 'web', output: ['capture'], discovery, targets: [] };
  const connections = { get: async () => ({ key: 'fixture-key' }) };
  const signal = new AbortController().signal;
  const run = (fetchPublic, previous = []) => runGumshoeJob({ ...input, previous }, connections, signal, undefined, {
    fetch: async () => Response.json({ web: { results: [{ url, title, description: excerpt }] } }), fetchPublic,
  });
  const job = newJob({ ...input, title: 'Permit watch', schedule: {kind:'manual'} });
  const thin = await run(async () => ({ url, body: '<main><h1>' + title + '</h1></main>' }));
  assert.equal(thin.search.failed, 1);
  assert.deepEqual(thin.search.retryURLs, [url]);
  assert.equal(thin.captures[0].contentKind, 'excerpt');
  assert.equal(thin.captures[0].text, excerpt);
  recordJobRun(job, thin);
  const older = job.captures[0].versions[0];
  const full = await run(async () => ({ url, body: '<main><p>Unrelated page menu</p><article>' + article + '</article></main>' }),
    [{ key: url, hash: '', capturedHash: older.hash, text: '' }]);
  assert.equal(full.search.failed, 0);
  recordJobRun(job, full);
  assert.equal(job.captures[0].versions[0].searchExcerpt, excerpt);
  assert.deepEqual(job.captures[0].versions.map(item => [item.contentKind, item.text]), [['excerpt', excerpt], ['article', article]]);
});
