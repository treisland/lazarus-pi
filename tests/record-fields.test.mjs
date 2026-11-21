import assert from 'node:assert/strict';
import test from 'node:test';
import { audienceProjection, sampleProject, validateProject } from '../src/core.mjs';
import { initializeRecordFields, mergeFieldOptions, retireFieldOption, setRecordField } from '../src/record-fields.mjs';
import { createCardTag } from '../src/tags.mjs';

test('classification rejects imported field identities reserved by object maps', () => {
  for (const name of ['__proto__', 'constructor', 'toString']) {
    const project = initializeRecordFields(sampleProject());
    project.recordFields[0].id = name;
    assert.throws(() => validateProject(project), /Invalid classification field/);
  }
});

test('starter classifications keep legacy identities unambiguous and persist after initialization', () => {
  const project = sampleProject();
  project.tags.push({ id: 'field-person-role', name: 'Legacy tag', color: '#247665', description: '',
    archived: false, createdAt: '2025-01-10T00:00:00Z' });
  validateProject(project);
  initializeRecordFields(project);
  assert.notEqual(project.recordFields[0].id, project.tags[0].id);
  assert.deepEqual(project.recordFields.find(field => field.scope === 'source' && field.name === 'Verification')
    .options.map(option => option.name), ['Verified', 'Disputed', 'Unverified']);
  const original = structuredClone(project.recordFields);
  initializeRecordFields(project);
  assert.deepEqual(project.recordFields, original);
  validateProject(project);
});

test('a placement tag cannot be assigned by importing it on a canonical record', () => {
  for (const kind of ['evidence', 'sources']) {
    const project = sampleProject();
    const tag = createCardTag(project, 'Local exception');
    project[kind][0].cardTagIds = [tag.id];
    assert.throws(() => validateProject(project), /Card-only tag assignments belong on placements/);
  }
});

test('field merges retain existing assignments, enforce retirement, and exclude classification metadata from the audience', () => {
  const project = initializeRecordFields(sampleProject());
  const source = project.sources[0];
  const provenance = project.recordFields.find(field => field.scope === 'source');
  const [first, second, third] = provenance.options;
  second.name = 'Private provenance classification';
  setRecordField(project, 'source', source.id, provenance.id, [first.id]);
  retireFieldOption(project, provenance.id, first.id);
  assert.throws(() => setRecordField(project, 'source', project.sources[1].id, provenance.id, [first.id]), /Retired/);
  assert.deepEqual(source.fieldValues[provenance.id], [first.id]);
  mergeFieldOptions(project, provenance.id, first.id, second.id);
  assert.deepEqual(source.fieldValues[provenance.id], [second.id]);
  assert.throws(() => setRecordField(project, 'source', source.id, provenance.id, [second.id, third.id]), /Choose one/);
  validateProject(project);
  const projection = JSON.stringify(audienceProjection(project, project.views[0].id));
  assert(!projection.includes(second.name));
  assert(!projection.includes(second.id));
});
