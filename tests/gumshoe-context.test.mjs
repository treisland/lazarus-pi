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
