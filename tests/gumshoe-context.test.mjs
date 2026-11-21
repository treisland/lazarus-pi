import test from 'node:test';
import assert from 'node:assert/strict';
import { gumshoeContext, gumshoeRequestLinks } from '../src/gumshoe-context.mjs';
import { addEvidence, blankProject, card, reuseEvidence, validateProject } from '../src/core.mjs';
import { connectionModelInput, gumshoeConnectionContext } from '../src/gumshoe-connections-board.mjs';
import { createFieldOption, createRecordField, setRecordField, setRecordReviewStatus } from '../src/record-fields.mjs';
import { assignCardTags, assignSourceTags, assignTags, createCardTag, createTag } from '../src/tags.mjs';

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

test('Watson context uses evidence text and citations without sending case or placement labels', () => {
  const project = blankProject();
  const firstBoard = project.boards[0].id;
  project.boards.push({ id: 'second-board', title: 'Second board', folderId: null });
  const record = card();
  record.title = 'Witness account';
  record.text = 'A witness reported a service interruption.';
  record.citations = [{ sourceId: 'source', locator: 'Paragraph 1' }];
  project.sources.push({ id: 'source', kind: 'reference', title: 'Source record', date: '', url: '',
    description: 'Captured 2026-11-20\n\nThe original source discussed interruptions.', gumshoeVersion: 'saved-source' });
  record.tags = 'case-label-canary';
  const placement = addEvidence(project, record, firstBoard);
  const reused = reuseEvidence(project, placement.evidenceId, 'second-board');
  const caseTag = createTag(project, 'case-tag-canary');
  const firstTag = createCardTag(project, 'first-board-tag-canary');
  const secondTag = createCardTag(project, 'second-board-tag-canary');
  const sourceField = createRecordField(project, { name: 'source-field-canary', scope: 'source', mode: 'single' });
  const evidenceField = createRecordField(project, { name: 'evidence-field-canary', scope: 'note', mode: 'single' });
  const sourceOption = createFieldOption(project, sourceField.id, 'source-option-canary');
  const evidenceOption = createFieldOption(project, evidenceField.id, 'evidence-option-canary');
  assignSourceTags(project, ['source'], caseTag.id);
  assignTags(project, [placement.evidenceId], caseTag.id);
  assignCardTags(project, [placement.id], firstTag.id);
  assignCardTags(project, [reused.id], secondTag.id);
  setRecordField(project, 'source', 'source', sourceField.id, [sourceOption.id]);
  setRecordField(project, 'evidence', placement.evidenceId, evidenceField.id, [evidenceOption.id]);
  setRecordReviewStatus(project, 'source', 'source', 'reviewed');
  setRecordReviewStatus(project, 'evidence', placement.evidenceId, 'reviewed');
  const supporting = addEvidence(project, { ...card(), title: 'Log entry', text: 'The log reports supporting records.' }, firstBoard);
  validateProject(project);
  const metadataIds = [caseTag, firstTag, secondTag, sourceField, evidenceField, sourceOption, evidenceOption].map(item => item.id);
  const first = { project, boardId: firstBoard, selection: [placement.id], selectedKind: 'card' };
  const second = { ...first, boardId: 'second-board', selection: [reused.id] };
  const selected = context => gumshoeContext(context, 'selected', [placement.evidenceId], { explicitContext: true });
  assert.deepEqual(selected(first), selected(second));
  assert.equal(selected(first).sources[0].text, record.text);
  assert.match(selected(first).sources[0].references, /Paragraph 1/);
  assert.equal(gumshoeContext(first, 'case').sources.find(source => source.projectSourceId === 'source').text,
    'The original source discussed interruptions.');
  for (const scope of ['selected', 'board', 'case']) {
    const context = gumshoeContext(first, scope, [placement.evidenceId], { explicitContext: true });
    const payload = JSON.stringify(context);
    assert.doesNotMatch(payload, /canary|reviewStatus|fieldValues|tagIds/i);
    assert.equal(metadataIds.some(id => payload.includes(id)), false);
  }
  const links = gumshoeConnectionContext({ ...first, selection: [placement.id, supporting.id] }, 'new', false);
  const connectionInput = connectionModelInput(links);
  assert.match(connectionInput.origin, /service interruption/);
  assert.match(connectionInput.candidates[0].text, /supporting records/);
  assert.doesNotMatch(JSON.stringify(connectionInput), /canary|reviewStatus|fieldValues|tagIds/i);
  assert.equal(metadataIds.some(id => JSON.stringify(connectionInput).includes(id)), false);
});
