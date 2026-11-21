import test from 'node:test';
import assert from 'node:assert/strict';
import { gumshoeContext, gumshoeRequestLinks } from '../src/gumshoe-context.mjs';

test('selected cards provide linked and cited URLs even without evidence text', () => {
  const project = {
    cards: [{ id: 'placement', boardId: 'board', evidenceId: 'evidence' }, { id: 'other', boardId: 'board', evidenceId: 'private' }],
    evidence: [
      { id: 'evidence', title: 'Vendor statement', sourceId: 'primary', citations: [{ sourceId: 'supporting' }], text: '' },
      { id: 'private', title: 'Private note', private: true, citations: [], text: 'See [report](https://example.com/report).' },
    ],
    sources: [{ id: 'primary', url: 'https://example.com/advisory#history' }, { id: 'supporting', url: 'https://example.com/disclosure' }],
  };
  const current = { project, boardId: 'board', selection: ['placement'], selectedKind: 'card' };
  const urls = ['https://example.com/advisory', 'https://example.com/disclosure'];
  assert.deepEqual(gumshoeContext(current, 'selected'), { sources: [], urls, privateContext: false });
  assert.deepEqual(gumshoeContext(current, 'board').urls, urls);
  assert.deepEqual(gumshoeContext(current, 'board', ['private']).urls, ['https://example.com/report', ...urls]);
  const privateContext = gumshoeContext({ ...current, selection: ['other'] }, 'selected');
  assert.deepEqual(privateContext.urls, ['https://example.com/report']);
  assert.equal(privateContext.privateContext, true);
  assert.deepEqual(gumshoeRequestLinks('https://example.com/disclosure', urls), { urls: [...urls].reverse(), omitted: 0 });
});

test('case context prioritizes new and updated evidence and uses accepted job snapshots', () => {
  const records = Array.from({ length: 12 }, (_, index) => ({
    id: 'e' + index, title: 'Card ' + index, text: 'Case note ' + index, citations: [],
  }));
  records[0].attributes = { gumshoeContextUpdatedAt: '2026-11-20T08:00:00Z' };
  records[0].citations.push({ sourceId: 'accepted' }, { sourceId: 'private' });
  records.push({ id: 'private-card', title: 'Private new evidence', text: 'Private transcript', private: true, citations: [] });
  const project = { cards: [], evidence: records, sources: [
    { id: 'accepted', title: 'Updated advisory', gumshoeVersion: 'new', description: 'Captured 2026-11-20\n\nThe updated date is November 10.' },
    { id: 'private', title: 'Private job capture', gumshoeVersion: 'new', gumshoeJobPrivate: true, description: 'Captured 2026-11-20\n\nPrivate underlying material.' },
  ] };
  const current = { project, boardId: 'board', selection: [], selectedKind: 'card' };
  const normal = gumshoeContext(current, 'case');
  assert.equal(normal.sources[0].evidenceId, 'e0');
  assert.equal(normal.sources[1].projectSourceId, 'accepted');
  assert.match(normal.sources[1].text, /November 10/);
  assert(normal.sources.some(source => source.evidenceId === 'e11'));
  assert(!normal.sources.some(source => source.title.includes('Private')));
  assert.equal(normal.privateContext, false);
  const privateContext = gumshoeContext(current, 'case', [], { includePrivate: true });
  assert(privateContext.sources.some(source => source.projectSourceId === 'private'));
  assert(privateContext.sources.some(source => source.evidenceId === 'private-card'));
  assert.equal(privateContext.privateContext, true);
});

test('a saved search excerpt keeps its exact text and distinct provenance without refetching the linked page', () => {
  const excerpt = 'The proposal remains open for comments.';
  const project = {
    cards: [], evidence: [{ id: 'note', title: 'Permit', sourceId: 'capture', citations: [], text: '' }],
    sources: [{ id: 'capture', title: 'County notice', url: 'https://example.com/permit', gumshoeVersion: 'excerpt',
      gumshoeCaptureKind: 'excerpt', description: 'Captured 2026-11-20\n\nSearch excerpt\n' + excerpt }],
  };
  const context = gumshoeContext({ project, boardId: 'board', selection: ['note'], selectedKind: 'evidence' }, 'selected');
  assert.equal(context.sources[0].text, excerpt);
  assert.equal(context.sources[0].references, 'Search excerpt · Article text unavailable');
  assert.deepEqual(context.urls, []);
});

test('named attachments survive context shaping and keep their change identity in all case evidence', () => {
  const record = (id, locator) => ({ id, title: id, text: '', citations: [{ sourceId: 'shared', locator }] });
  const project = { cards: [], sources: [{ id: 'shared', title: 'Shared report', url: 'https://example.com/report' }],
    evidence: Array.from({ length: 12 }, (_, index) => record('Card ' + index, 'Section ' + index)) };
  const context = { project, boardId: 'board', selection: [], selectedKind: 'card' };
  const options = { explicitContext: true };
  const attached = gumshoeContext(context, 'selected', ['Card 0', 'Card 1'], options);
  assert.deepEqual(attached.sources.map(source => source.evidenceId), ['Card 0', 'Card 1']);
  assert.equal(attached.urls.length, 1);
  assert.match(attached.sources[0].references, /Section 0/);
  project.evidence[0].citations[0].locator = 'Revised section';
  assert.notDeepEqual(gumshoeContext(context, 'selected', ['Card 0', 'Card 1'], options).attachments, attached.attachments);
  assert.equal(gumshoeContext(context, 'case', [], options).sources.length, 12);
});
