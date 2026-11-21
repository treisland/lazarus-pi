import assert from 'node:assert/strict';
import test from 'node:test';
import { planBriefingEvidence } from '../src/gumshoe-briefing-evidence.mjs';

test('a captured image remains the same exhibit across consecutive distinct details', () => {
  const image = { key: 'saved-register' };
  const sources = [{ id: 'S1', image }, { id: 'S2', image }];
  const citations = [
    { sourceId: 'S1', quote: 'The permit was filed on May 4.' },
    { sourceId: 'S2', quote: 'The receipt was logged on May 10.' },
  ];
  const cards = ['The permit was filed on May 4.', 'The receipt was logged on May 10.',
    'The receipt was logged on May 10.', 'Some unrelated finding', 'The permit was filed on May 4.'];
  const { assignments, exhibits, references } = planBriefingEvidence(cards, citations, sources);
  assert.equal(exhibits.length, 1);
  assert.deepEqual(exhibits[0].moments, [0, 1]);
  assert.equal(assignments[0].exhibit, assignments[1].exhibit);
  assert.equal(assignments[1].quote, citations[1].quote);
  assert.equal(assignments[2], undefined);
  assert.equal(references[2].exhibit, exhibits[0]);
  assert.equal(references[3], undefined);
  assert.equal(references[4].exhibit, exhibits[0]);
});

test('cited code and quotes are distinct and unmatched passages stay available for review', () => {
  const sources = [{ id: 'S1', fileName: 'calendar.js' }, { id: 'S2' }];
  const code = 'const days = 6;\nreturn days;';
  const quote = 'The date in the record is approximate.';
  const citations = [
    { sourceId: 'S1', quote: code },
    { sourceId: 'S2', quote },
    { sourceId: 'S2', quote },
    { sourceId: 'S9', quote: 'Unknown source.' },
  ];
  const { assignments, exhibits } = planBriefingEvidence(['The calendar uses a six-day interval [S1].', 'Summary without a citation.'], citations, sources);
  assert.equal(assignments[0].exhibit.kind, 'code');
  assert.equal(assignments[0].quote, code);
  assert.equal(assignments[1], undefined);
  assert.deepEqual(exhibits.map(item => item.kind), ['code', 'quote']);
});
