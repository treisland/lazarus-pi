import assert from 'node:assert/strict';
import test from 'node:test';
import { addEvidenceRecord, blankProject, card } from '../src/core.mjs';
import { resolveWatsonDraft, verifiedWatsonCitation, watsonDraftPassages } from '../src/watson-draft-review.mjs';

const title = 'Recheck the hearing date';
const correction = 'The hearing was held around December 3, 2026.';
const date = '2026-12-03';
const initial = '2026-12-01';
const timestamp = '2026-12-05T12:00:00.000Z';
const version = 'a'.repeat(64);

function fixture() {
  const project = blankProject();
  const record = addEvidenceRecord(project, { ...card('event'), title: 'County hearing' });
  record.attributes.dateStart = initial;
  const source = { id: 'S1', title: 'County minutes', text: correction, url: 'https://example.test/minutes' };
  const run = { sources: [source], privateContext: false, drafts: [{
    ref: 'D1', title, text: 'The county minutes report an approximate hearing date.',
    kind: 'event', date, supported: false, targetEvidenceId: record.id, previousDate: initial,
    citations: [{ sourceId: source.id, quote: correction }],
  }] };
  return { project, record, run };
}

test('human resolution uses an exact independent passage and respects supported timeline uncertainty', () => {
  const { project, record, run } = fixture();
  const [passage] = watsonDraftPassages(project, run, 0);
  const decision = { action: 'confirm', title, text: correction, passageId: passage.id, date, targetId: record.id };
  assert.throws(() => resolveWatsonDraft(project, run, 0, { ...decision, datePrecision: 'exact' }), /certainty/);
  assert.throws(() => resolveWatsonDraft(project, run, 0, { ...decision, date: '2026-12-15' }), /written/);
  const result = resolveWatsonDraft(project, run, 0, decision);
  assert.equal(result.draft.targetEvidenceId, record.id);
  assert.equal(result.draft.previousDate, initial);
  assert.equal(result.draft.datePrecision, 'approximate');
  assert.equal(result.draft.humanReview, 'confirmed');
  assert.deepEqual(result.draft.citations, [{ sourceId: 'S1', quote: correction }]);
  assert.equal(record.attributes.dateStart, initial);
  assert.equal(run.drafts[0].supported, false);
  record.attributes.dateStart = '2026-12-02';
  assert.throws(() => resolveWatsonDraft(project, run, 0, decision), /event changed/);
  record.attributes.dateStart = initial;
  run.sources[0].private = true;
  assert.throws(() => resolveWatsonDraft(project, run, 0, decision), /public event/);
  run.sources[0].private = false;
  run.sources[0].evidenceId = record.id;
  record.text = correction;
  assert.throws(() => resolveWatsonDraft(project, run, 0, decision), /independent/);
});

test('exact passage search reaches later saved text and rejects rejected or replaced snapshots', () => {
  const { project, run } = fixture();
  const body = 'One long statement. Two long statements. Three long statements. Four long statements. Five long statements.\n' + correction.replace('around ', 'around\n');
  const source = { id: 'minutes', title: 'Filed minutes', kind: 'url', url: 'https://example.test/filed',
    webCaptures: [{ version, capturedAt: timestamp, text: body }] };
  project.sources.push(source);
  const [passage] = watsonDraftPassages(project, run, 0, correction).filter(item => item.sourceId.startsWith('saved:'));
  assert.equal(passage.quote, correction.replace('around ', 'around\n'));
  const result = resolveWatsonDraft(project, run, 0, { action: 'confirm', title, text: correction, date, passageId: passage.id });
  assert.equal(result.sources.at(-1).projectSourceId, source.id);
  assert.equal(result.sources.at(-1).version, version);
  assert.equal(result.draft.citations[0].quote, passage.quote);
  assert.equal(verifiedWatsonCitation(project, result.sources.at(-1), correction), null);
  source.webCaptures[0].text = body.replace('hearing', 'meeting');
  assert.throws(() => resolveWatsonDraft(project, run, 0, { action: 'confirm', title, text: correction, date, passageId: passage.id }), /exact source/);
  source.webCaptures[0].text = body;
  source.webCaptures[0].version = 'b'.repeat(64);
  assert.throws(() => resolveWatsonDraft(project, run, 0, { action: 'confirm', title, text: correction, date, passageId: passage.id }), /exact source/);
});

test('open questions are separate undated records, and Person confirmations start with a new record', () => {
  const { project, record, run } = fixture();
  const options = { action: 'question', title, text: 'When was the event held?', date, targetId: record.id };
  const question = resolveWatsonDraft(project, run, 0, options).draft;
  assert.equal(question.cardType, 'question');
  assert.equal(question.kind, 'evidence');
  assert.equal(question.humanReview, 'open-question');
  assert.equal(question.targetEvidenceId, undefined);
  assert.equal(question.date, null);
  assert.deepEqual(question.citations, []);
  run.drafts[0] = { ...run.drafts[0], kind: 'evidence', personDraft: true, personEvidenceId: 'stale-person' };
  const [passage] = watsonDraftPassages(project, run, 0);
  const person = resolveWatsonDraft(project, run, 0, { action: 'confirm', title, text: correction, passageId: passage.id }).draft;
  assert.equal(person.personChoice, 'new');
  assert.equal(person.personEvidenceId, undefined);
});
