import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addEvidence, blankProject, card, History, timeline } from '../src/core.mjs';
import { newConnection } from '../src/connectors.mjs';
import { applyGumshoeConnections, gumshoeConnectionContext } from '../src/gumshoe-connections-board.mjs';
import { acceptGumshoeClaim } from '../src/gumshoe-claims.mjs';
import { applyGumshoe, gumshoePeopleMatches } from '../src/gumshoe-board.mjs';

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

test('people review can place an existing alias match and link evidence without a duplicate person', () => {
  const project = blankProject();
  const boardId = project.boards[0].id;
  const otherBoard = { id: crypto.randomUUID(), title: 'Other board' };
  project.boards.push(otherBoard);
  const person = card('person');
  person.title = 'Tony Soprano';
  person.attributes.aliases = 'Anthony Soprano';
  const original = addEvidence(project, person, otherBoard.id);
  const note = card('note');
  note.text = 'Anthony Soprano attended the meeting.';
  const supporting = addEvidence(project, note, boardId);
  const draft = { ref: 'D1', kind: 'evidence', cardType: 'person', title: 'Anthony Soprano', text: note.text,
    date: null, supported: true, citations: [{ sourceId: 'S1', quote: note.text }] };
  const [matched] = gumshoePeopleMatches(project, draft);
  assert.equal(matched.id, original.evidenceId);
  const run = { provider: 'ollama', model: 'fixture', drafts: [{ ...draft, personEvidenceId: matched.id }],
    sources: [{ id: 'S1', title: 'Meeting note', evidenceId: supporting.evidenceId, text: note.text }] };
  const after = applyGumshoe(project, boardId, run, [0]);
  assert.equal(after.evidence.filter(item => item.type === 'person').length, 1);
  assert(after.cards.some(item => item.boardId === boardId && item.evidenceId === matched.id));
  assert.deepEqual(after.evidence.find(item => item.id === matched.id).attributes.linkedEvidenceIds, [supporting.evidenceId]);
});

test('new person drafts keep reviewer-edited roles and aliases', () => {
  const project = blankProject();
  const boardId = project.boards[0].id;
  const run = { provider: 'ollama', model: 'fixture', drafts: [{
    ref: 'D1', kind: 'evidence', cardType: 'person', title: 'Dana Price', text: 'Dana Price witnessed the delivery.',
    aliases: ['D. Price'], role: 'Witness', supported: true, date: null, citations: [{ sourceId: 'S1', quote: 'Dana Price witnessed the delivery.' }],
  }], sources: [{ id: 'S1', title: 'Delivery note', text: 'Dana Price witnessed the delivery.' }] };
  const after = applyGumshoe(project, boardId, run, [0]);
  assert.equal(after.evidence[0].type, 'person');
  assert.equal(after.evidence[0].attributes.role, 'Witness');
  assert.equal(after.evidence[0].attributes.aliases, 'D. Price');
  assert.equal(after.evidence[0].attributes.gumshoe.references[0].quote, 'Dana Price witnessed the delivery.');
});

test('new Gumshoe connections exclude existing links and cannot overwrite one created during review', () => {
  const project = blankProject();
  const boardId = project.boards[0].id;
  const [origin, existing, available] = ['Origin', 'Existing', 'Available'].map(title => {
    const item = card('note');
    item.title = title;
    item.text = title + ' evidence text';
    return addEvidence(project, item, boardId);
  });
  const edge = newConnection(boardId, existing.id, origin.id, { label: 'Original link' });
  project.connections.push(edge);
  const context = { project, boardId, selectedKind: 'card', selection: [origin.id] };
  assert.deepEqual(gumshoeConnectionContext(context, 'new', false).candidates.map(item => item.card.id), [available.id]);
  assert.deepEqual(gumshoeConnectionContext(context, 'existing', false).candidates.map(item => item.edge.id), [edge.id]);
  const multi = { ...context, selection: [origin.id, existing.id, available.id] };
  assert.equal(gumshoeConnectionContext(multi, 'new', false).candidates.length, 2);
  const linked = { ...context, selectedKind: 'connection', selection: [edge.id] };
  assert.deepEqual(gumshoeConnectionContext(linked, 'existing', false).candidates.map(item => item.edge.id), [edge.id]);
  const proposal = { target: existing.id, label: 'New relationship', relationshipType: 'supports', reason: 'Verified text', quote: 'Cited passage' };
  assert.deepEqual(applyGumshoeConnections(project, boardId, origin.id, [proposal]).connections, [edge]);
  const revised = applyGumshoeConnections(project, boardId, origin.id, [{ ...proposal, existing: edge }]);
  assert.equal(revised.connections[0].relationshipType, 'supports');
  assert.throws(() => applyGumshoeConnections(revised, boardId, origin.id, [{ ...proposal, existing: edge }]), /changed/);
  const removed = applyGumshoeConnections(project, boardId, origin.id, [{ ...proposal, existing: edge, action: 'remove' }]);
  assert.equal(removed.connections.length, 0);
});

test('an approved claim revision changes existing evidence roles in place', () => {
  const project = blankProject();
  const record = card('note');
  record.text = 'The documented timing changed after the update.';
  const placement = addEvidence(project, record);
  const sources = [{ id: 'S1', evidenceId: placement.evidenceId, text: record.text }];
  const proposal = { supported: true, title: 'A timing hypothesis', kind: 'hypothesis', rationale: 'Read the notice.', gaps: [],
    links: [{ sourceId: 'S1', quote: record.text, role: 'supports' }] };
  const first = acceptGumshoeClaim(project, proposal, sources);
  const existing = first.project.investigationClaims[0];
  const revision = { ...proposal, links: [{ ...proposal.links[0], role: 'contradicts' }] };
  const revised = acceptGumshoeClaim(first.project, revision, sources, existing);
  assert.equal(revised.id, first.id);
  assert.equal(revised.project.investigationClaims.length, 1);
  assert.equal(revised.project.investigationClaims[0].evidence[0].id, existing.evidence[0].id);
  assert.equal(revised.project.investigationClaims[0].evidence[0].role, 'contradicts');
  assert.throws(() => acceptGumshoeClaim(revised.project, proposal, sources, existing), /claim changed/i);
});

for (const model of ['gpt-5', 'gpt-5-mini']) test(model + ' drafts reserve room for structured output and identify a provider token cutoff', async t => {
  const { z } = await import('zod');
  const { runModel } = await import('../electron/gumshoe-model.mjs');
  const requests = [], usage = [];
  let incomplete = true;
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    requests.push(JSON.parse(options.body));
    return Response.json({
      id: 'resp_fixture', object: 'response', created_at: 1760000000, model,
      status: incomplete ? 'incomplete' : 'completed',
      incomplete_details: incomplete ? { reason: 'max_output_tokens' } : null,
      error: null,
      output: incomplete ? [] : [{ type: 'message', id: 'msg_fixture', role: 'assistant', status: 'completed',
        content: [{ type: 'output_text', text: '{"summary":"Verified draft"}', annotations: [] }] }],
      usage: { input_tokens: 12, output_tokens: incomplete ? 12288 : 30, output_tokens_details: { reasoning_tokens: incomplete ? 12288 : 20 } },
    });
  });
  const run = () => runModel({ provider: 'openai', model }, 'fixture', {
    system: 'Draft findings', prompt: 'Fixture', schema: z.object({ summary: z.string() }), onUsage: details => usage.push(details),
  });
  await assert.rejects(run(), /output limit before finishing the structured reply/);
  incomplete = false;
  assert.deepEqual(await run(), { summary: 'Verified draft' });
  assert.deepEqual(usage[1], {inputTokens:12, outputTokens:12288, reasoningTokens:12288});
  assert.equal(requests[0].max_output_tokens, 12288);
  assert.equal(requests[0].reasoning.effort, 'low');
  assert.equal(requests[0].text.format.type, 'json_schema');
});
