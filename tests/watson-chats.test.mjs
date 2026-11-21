import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import storage from '../electron/storage.cjs';
import { audienceProjection, History, sampleProject, validateProject } from '../src/core.mjs';
import {
  appendWatsonTurn, archiveWatsonChat, createWatsonChat, deleteWatsonChat, maxWatsonTurns,
  renameWatsonChat, sanitizeWatsonTurns,
} from '../src/watson-chats.mjs';

function turn(question = 'What changed?') {
  return { question, result: {
    summary: 'The council moved the hearing.',
    privateContext: true,
    citations: [{ sourceId: 'S1', quote: 'The hearing was moved to Monday.' }],
    followups: [{ label: 'Review the new date', question: 'What is the new date?', action: 'ask' }],
    sources: [{ id: 'S1', title: 'Council notice', url: 'https://example.com/notice#schedule',
      capturedAt: '2025-04-06T12:00:00Z', version: 'a'.repeat(64), text: 'Full source text stays out of chat history.' },
    { id: 'S2', title: 'Unrelated attachment kept out of saved history' }],
  } };
}

test('saved turns retain the exact cited passage and bounded provenance, without attached source bodies', () => {
  const sourceTurn = turn();
  sourceTurn.result.sources[0].url = 'https://example.com/notice?token=discard';
  sourceTurn.result.citations.push({ sourceId: 'S3', quote: 'Discard quote without a matching source.' });
  const [saved] = sanitizeWatsonTurns([sourceTurn]);
  assert.deepEqual(saved.result.citations, [sourceTurn.result.citations[0]]);
  assert.deepEqual(saved.result.sources, [{ id: 'S1', title: 'Council notice', capturedAt: '2025-04-06T12:00:00Z', version: 'a'.repeat(64) }]);
  const project = sampleProject();
  project.watsonChats = [createWatsonChat([sourceTurn])];
  validateProject(project);
  for (const changes of [
    p => { p.watsonChats[0].id = p.evidence[0].id; },
    p => { p.watsonChats[0].turns[0].result.sources[0].text = 'This field is outside the chat schema.'; },
    p => { p.watsonChats[0].turns[0].result.citations[0].sourceId = 'missing'; },
    p => { p.watsonChats[0].turns[0].result.sources[0].url = 'https://example.com?authorization=discard'; },
  ]) {
    const invalid = structuredClone(project);
    changes(invalid);
    assert.throws(() => validateProject(invalid), /Invalid Watson chat/);
  }
});

test('chat lifecycle keeps independent transcripts, bounds retention, and stays outside project Undo and Redo', () => {
  const project = sampleProject(), history = new History();
  let one = createWatsonChat();
  one = appendWatsonTurn(one, turn());
  assert.equal(one.title, 'What changed?');
  for (let i = 1; i < maxWatsonTurns; i++) one = appendWatsonTurn(one, turn('Question ' + i));
  assert.equal(one.turns.length, maxWatsonTurns);
  assert.equal(one.turns.at(-1).question, 'Question ' + (maxWatsonTurns - 1));
  assert.throws(() => appendWatsonTurn(one, turn()), /Start a new chat/);
  assert.equal(one.turns[0].question, 'What changed?');
  const two = archiveWatsonChat(renameWatsonChat(createWatsonChat([turn('Legacy question')], { legacy:true }), 'Older case discussion'), true);
  project.watsonChats = [one, two];
  history.record(project);
  assert.equal(history.past[0].watsonChats, undefined);
  project.title = 'Board edited';
  project.watsonChats = deleteWatsonChat(project.watsonChats, one.id);
  const previous = history.undo(project);
  assert.equal(previous.title, 'The Harbor Archive');
  assert.deepEqual(previous.watsonChats, [two]);
  previous.watsonChats = [archiveWatsonChat(two, false)];
  const restored = history.redo(previous);
  assert.equal(restored.title, 'Board edited');
  assert.deepEqual(restored.watsonChats, previous.watsonChats);
  validateProject(restored);
});

test('case saves and portable backups retain chats, while audience projections omit them', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'lazarus-watson-chats-'));
  const store = new storage.Store();
  t.after(async () => { await store.release(); await rm(dir, { recursive: true, force: true }); });
  const project = sampleProject();
  const privateQuestion = 'Question reserved for the private case chat.';
  project.watsonChats = [createWatsonChat([turn(privateQuestion)])];
  await store.attach(dir, project.id);
  await store.save(project);
  assert.deepEqual((await store.load(dir)).watsonChats, project.watsonChats);
  const bundle = join(dir, 'backup.lpbundle');
  await store.exportBundle(project, bundle);
  assert.deepEqual((await store.readBundle(bundle)).project.watsonChats, project.watsonChats);
  assert(!JSON.stringify(audienceProjection(project, project.views[0].id)).includes(privateQuestion));
});
