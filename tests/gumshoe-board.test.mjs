import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addEvidence, blankProject, card, History, timeline } from '../src/core.mjs';
import { applyGumshoe } from '../src/gumshoe-board.mjs';

test('cited corrections update an existing event atomically and preserve its position', () => {
  const original = blankProject('Acme');
  const boardId = original.boards[0].id;
  const event = card('event', 100, 200);
  Object.assign(event.attributes, { dateStart: '2026-11-12', dateEnd: '2026-11-13', timeStart: '09:00', timeEnd: '10:00', timeZone: 'UTC', location: 'Acme', datePrecision: 'range' });
  event.title = 'Availability';
  const placement = addEvidence(original, event, boardId);
  const quote = 'Available November 10, 2026.';
  const result = { provider: 'ollama', model: 'test', drafts: [
    { kind: 'event', supported: true, date: '2026-11-10', title: 'Availability correction',
      text: 'The updated advisory gives a new date.', citations: [{ sourceId: 'S1', quote }],
      targetEvidenceId: placement.evidenceId, previousDate: '2026-11-12' },
  ], sources: [{ id: 'S1', title: 'Acme advisory', url: 'https://example.test/advisory',
    text: quote, version: 'version-2', capturedAt: '2026-11-19T08:00:00Z' }] };
  const history = new History();
  history.record(original);
  const next = applyGumshoe(original, boardId, result, [0]);
  assert.equal(timeline(next, boardId)[0].attributes.dateStart, '2026-11-10');
  assert.deepEqual(Object.fromEntries(['dateEnd', 'timeStart', 'timeEnd', 'timeZone', 'location', 'datePrecision'].map(key => [key, next.evidence[0].attributes[key]])),
    { dateEnd: '2026-11-13', timeStart: '09:00', timeEnd: '10:00', timeZone: 'UTC', location: 'Acme', datePrecision: 'range' });
  assert.throws(() => applyGumshoe(original, boardId, { ...result, privateContext: true }, [0]), /private context/i);
  assert.deepEqual(next.cards, original.cards);
  assert.equal(next.evidence[0].attributes.gumshoe.references[0].quote, quote);
  assert.equal(next.evidence[0].citations[0].sourceId, next.sources[0].id);
  assert.deepEqual(history.undo(next), original);
  assert.throws(() => applyGumshoe(next, boardId, result, [0]), /changed since/);
});
