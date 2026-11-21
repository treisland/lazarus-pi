import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { addEvidence, blankProject, card } from '../src/core.mjs';
import { applyGumshoe } from '../src/gumshoe-board.mjs';
import { resolveWatsonDraft, watsonDraftPassages } from '../src/watson-draft-review.mjs';

function reviewFixture() {
  const project = blankProject('Review fixture');
  const boardId = project.boards[0].id;
  const sourceCard = card('note');
  sourceCard.text = 'The hearing is on\nMarch 18, 2026.';
  const source = { id: 'S1', title: sourceCard.title, text: sourceCard.text, evidenceId: addEvidence(project, sourceCard, boardId).evidenceId };
  const run = { provider: 'ollama', model: 'fixture', sources: [source], drafts: [{
    kind: 'evidence', cardType: 'note', supported: true, humanReview: 'confirmed',
    title: 'Hearing date', text: 'Check the hearing date.', citations: [{ sourceId: 'S1', quote: source.text }],
  }] };
  return { project, boardId, run };
}

test('human-confirmed writes preserve the exact cited passage and reject an outdated source', () => {
  const { project, boardId, run } = reviewFixture();
  const applied = applyGumshoe(project, boardId, run, [0]);
  assert.equal(applied.evidence.at(-1).attributes.gumshoe.references[0].quote, run.sources[0].text);
  assert.equal(applied.evidence.at(-1).private, true);
  project.evidence[0].text = 'The hearing moved.';
  assert.throws(() => applyGumshoe(project, boardId, run, [0]), /passage changed or is unavailable/i);
  assert.equal(project.evidence.length, 1);
});

test('live private source cannot amend either kind of public target', () => {
  const { project, boardId, run } = reviewFixture();
  project.evidence[0].private = true;
  const person = addEvidence(project, card('person'), boardId);
  const event = addEvidence(project, card('event'), boardId);
  const [draft] = run.drafts;
  run.drafts = [
    { ...draft, cardType: 'person', personEvidenceId: person.evidenceId },
    { ...draft, kind: 'event', targetEvidenceId: event.evidenceId, previousDate: '', date: '2026-03-18' },
  ];
  const preserved = structuredClone(project);
  assert.throws(() => applyGumshoe(project, boardId, run, [0]), /private context.*public Person/i);
  assert.throws(() => applyGumshoe(project, boardId, run, [1]), /private context.*public event/i);
  assert.deepEqual(project, preserved);
});

test('open questions remain new, undated, private, and uncited', () => {
  const { project, boardId, run } = reviewFixture();
  const draft = { ...run.drafts[0], humanReview: 'open-question', cardType: 'question', citations: [] };
  run.drafts = [draft];
  const question = applyGumshoe(project, boardId, run, [0]).evidence.at(-1);
  assert.equal(question.type, 'question');
  assert.equal(question.private, true);
  assert.equal(question.status, 'Open question');
  assert.deepEqual(question.citations, []);
  assert.equal(question.attributes.dateStart, '');
  run.drafts = [{ ...draft, citations: [{ sourceId: 'S1', quote: run.sources[0].text }] }];
  assert.equal(applyGumshoe(project, boardId, run, [0]).evidence.at(-1).attributes.gumshoe.references[0].quote, run.sources[0].text);
  for (const invalid of [{ date: '2026-03-18' }, { personEvidenceId: 'person-id' }]) {
    run.drafts = [{ ...draft, ...invalid }];
    assert.throws(() => applyGumshoe(project, boardId, run, [0]), /open questions must be new and undated/i);
  }
});

test('timeline confirmation preserves the reviewer’s existing non-date fields', () => {
  const { project, boardId, run } = reviewFixture();
  const event = card('event');
  event.title = 'Canonical event';
  event.text = 'Manually researched background.';
  event.status = 'Reviewed';
  Object.assign(event.attributes, { dateStart:'2026-03-15', timeStart:'09:00', timeZone:'UTC', location:'Courtroom 2' });
  const { evidenceId } = addEvidence(project, event, boardId);
  run.drafts = [{ ...run.drafts[0], kind:'event', targetEvidenceId:evidenceId, previousDate:'2026-03-15', date:'2026-03-18', datePrecision:'exact' }];
  const applied = applyGumshoe(project, boardId, run, [0]).evidence.find(item => item.id === evidenceId);
  assert.equal(applied.attributes.dateStart, '2026-03-18');
  for (const field of ['title', 'text', 'status', 'private']) assert.equal(applied[field], event[field]);
  for (const field of ['timeStart', 'timeZone', 'location']) assert.equal(applied.attributes[field], event.attributes[field]);
  project.evidence.at(-1).attributes.dateStart = '2026-03-16';
  assert.throws(() => applyGumshoe(project, boardId, run, [0]), /timeline event changed/i);
});

test('apply receipts identify the actual evidence in apply order and publish only after validation', () => {
  const { project, boardId, run } = reviewFixture();
  const event = card('event');
  event.title = 'Existing timeline event';
  event.attributes.dateStart = '2026-03-15';
  const { evidenceId } = addEvidence(project, event, boardId);
  run.drafts = [
    { ...run.drafts[0], ref:'event', kind:'event', targetEvidenceId:evidenceId, previousDate:'2026-03-15', date:'2026-03-18' },
    { ...run.drafts[0], ref:'question', title:'Which record confirms the date?', humanReview:'open-question', cardType:'question', citations:[] },
  ];
  const receipt = [];
  const result = applyGumshoe(project, boardId, run, [1, 0], [], receipt);
  const question = result.evidence.at(-1);
  assert.deepEqual(receipt, [
    { ref:'question', evidenceId:question.id, title:question.title, openQuestion:true },
    { ref:'event', evidenceId, title:event.title, openQuestion:false },
  ]);
  assert.notEqual(result.cards.at(-1).id, receipt[0].evidenceId);
  project.evidence.find(item => item.id === evidenceId).attributes.dateStart = '2026-03-16';
  const failedReceipt = [];
  assert.throws(() => applyGumshoe(project, boardId, run, [1, 0], [], failedReceipt), /timeline event changed/i);
  assert.deepEqual(failedReceipt, []);
  assert.equal(project.evidence.some(item => item.title === question.title), false);
});

test('a normalized model quote resolves to the literal saved capture and fails if that capture disappears', () => {
  const { project, boardId, run } = reviewFixture();
  const capturedAt = '2026-03-03T10:20:00Z';
  const title = 'Docket notice';
  const url = 'https://example.test/docket';
  const text = 'The hearing is on\nMarch 18, 2026.';
  const version = createHash('sha256').update(text).digest('hex');
  project.sources.push({ id:'saved-docket', kind:'url', url, title, author:'', date:'', description:'',
    webCaptures:[{ title, url, text, version, capturedAt }] });
  run.sources = [{ id:'S1', projectSourceId:'saved-docket', title, text, version, capturedAt }];
  const prior = { ...run.drafts[0], supported:false, humanReview:undefined, citations:[{ sourceId:'S1', quote:text.replace('\n', ' ') }] };
  run.drafts = [prior];
  const [passage] = watsonDraftPassages(project, run, 0);
  assert.equal(passage.quote, text);
  const { draft, sources } = resolveWatsonDraft(project, run, 0, { action:'confirm', title:prior.title, text:prior.text, passageId:passage.id });
  const reviewed = { ...run, drafts:[draft], sources };
  const outcome = applyGumshoe(project, boardId, reviewed, [0]);
  assert.deepEqual(outcome.evidence.at(-1).citations, [{ sourceId:'saved-docket', locator:text, captureVersion:version }]);
  project.sources[0].webCaptures = [];
  assert.throws(() => applyGumshoe(project, boardId, reviewed, [0]), /cited passage changed/i);
});
