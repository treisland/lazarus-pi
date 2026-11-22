import test from 'node:test';
import assert from 'node:assert/strict';
import { watsonContext } from '../src/gumshoe-context.mjs';

const publicURL = 'https://example.com/public';
const privateURL = 'https://example.com/private-job-canary';
const setup = () => ({
  boardId: 'board',
  selectedKind: 'card',
  selection: ['selected-placement'],
  project: {
    cards: [{ id: 'selected-placement', boardId: 'board', evidenceId: 'public-card' }],
    evidence: [
      { id: 'private-card', title: 'Private card', text: 'PRIVATE_EVIDENCE_CANARY', private: true, citations: [] },
      { id: 'public-card', title: 'Public card', text: 'PUBLIC_EVIDENCE_CANARY', citations: [{ sourceId: 'private-source' }] },
    ],
    sources: [
      { id: 'public-source', kind: 'url', title: 'Public source', url: publicURL },
      { id: 'private-source', kind: 'url', title: 'Private job source', url: privateURL, gumshoeJobPrivate: true },
    ],
    notes: [{ id: 'note', title: 'Notebook note', text: 'PRIVATE_NOTE_CANARY', archived: false, links: [], audioSourceIds: [] }],
  },
});

test('Watson attached-only scope does not disclose incidental board selection', () => {
  const context = watsonContext(setup(), 'selected');
  assert.deepEqual(context.sources, []);
  assert.deepEqual(context.urls, []);
});

test('Watson broad scopes omit private records and linked private URLs by default', () => {
  for (const scope of ['board', 'case', 'sources', 'evidence', 'notebook']) {
    const context = watsonContext(setup(), scope);
    const included = JSON.stringify({ sources: context.sources, urls: context.urls });
    assert(!included.includes('PRIVATE_EVIDENCE_CANARY'), scope);
    assert(!included.includes('PRIVATE_NOTE_CANARY'), scope);
    assert(!included.includes(privateURL), scope);
    assert.equal(context.privateContext, false, scope);
  }
  const context = watsonContext(setup(), 'case');
  assert(context.sources.some(source => source.text?.includes('PUBLIC_EVIDENCE_CANARY')));
  assert(context.urls.includes(publicURL));
});

test('Watson broad scopes include explicitly attached private evidence without disclosing unrelated notes', () => {
  const context = watsonContext(setup(), 'case', { evidenceIds: ['private-card'] });
  assert(context.sources.some(source => source.text?.includes('PRIVATE_EVIDENCE_CANARY')));
  assert(!context.sources.some(source => source.text?.includes('PRIVATE_NOTE_CANARY')));
  assert.equal(context.privateContext, true);
});

test('Watson Notebook scope requires opt-in before sending note text', () => {
  const context = watsonContext(setup(), 'notebook', { includePrivate: true });
  assert(context.sources.some(source => source.text?.includes('PRIVATE_NOTE_CANARY')));
  assert.equal(context.privateContext, true);
});

test('Watson prioritizes an explicitly attached passage within the case request budget', () => {
  const live = setup();
  live.project.evidence.push(...Array.from({ length: 60 }, (_, index) => ({
    id: 'record-' + index, title: 'Record ' + index, text: 'a'.repeat(10000), citations: [],
  })));
  const text = 'The door was recorded closed at 9:32 PM.';
  const context = watsonContext(live, 'case', {
    records: [{ title: 'Notebook passage', text, private: true, references: 'Page 2' }],
  });
  assert.equal(context.sources[0].text, text);
  assert.equal(context.sources[0].references, 'Page 2');
  assert(context.sources.length <= 50);
  assert(context.sources.reduce((count, item) => count + item.text.length, 0) <= 160000);
  assert(context.omittedRecords > 0);
  assert.equal(context.privateContext, true);
});
