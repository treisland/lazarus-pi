import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addEvidence, audienceProjection, blankProject, captureView, card, deleteEvidence, validateProject } from '../src/core.mjs';
import { jobsState, newJob } from '../src/gumshoe-jobs-model.mjs';
import { reviewJobCapture } from '../src/gumshoe-jobs-review.mjs';
import { runGumshoeJob } from '../electron/gumshoe-jobs.mjs';
import { createFieldOption, createRecordField, initializeRecordFields, renameFieldOption, renameRecordField, retireFieldOption, setRecordField } from '../src/record-fields.mjs';
import { isVerifiedSource, personProvidedMaterial, setMaterialProvider, setSourceAssessment, validateSourceAssessments } from '../src/source-assessment.mjs';

function fixture() {
  const project = initializeRecordFields(blankProject('Source assessment review'));
  const board = project.boards[0].id;
  const person = addEvidence(project, card('person'), board).evidenceId;
  const quote = addEvidence(project, card('quote'), board).evidenceId;
  const source = { id:'source-record', kind:'url', title:'Recorded interview', url:'https://records.example.org/interview', author:'', date:'', description:'' };
  project.sources.push(source);
  return { project, person, quote, source };
}

test('assessments use typed case records and reject noncanonical source types and ratings', () => {
  const { project, quote, source } = fixture();
  const value = { sourceType:'interview', rating:4, reason:'Full recording reviewed.' };
  setSourceAssessment(project, 'source', source.id, value);
  setSourceAssessment(project, 'statement', quote, { sourceType:'statement', rating:null, reason:'Source independence unresolved.' });
  assert.deepEqual(validateProject(project).sources[0].assessment, value);
  assert.throws(() => setSourceAssessment(project, 'source', source.id, { ...value, sourceType:['interview'] }), /source type/i);
  assert.throws(() => setSourceAssessment(project, 'source', source.id, { ...value, rating:'4' }), /rating/i);
  assert.throws(() => setSourceAssessment(project, 'other', quote, value), /source or statement/i);
  assert.deepEqual(source.assessment, value);
});

test('material links require exact typed case references and cannot incorporate private notebook sources', () => {
  const { project, person, quote, source } = fixture();
  setMaterialProvider(project, person, 'source', source.id);
  setMaterialProvider(project, person, 'statement', quote);
  setMaterialProvider(project, person, 'source', source.id);
  assert.equal(personProvidedMaterial(project, person).sources.length, 1);
  assert.equal(personProvidedMaterial(project, person).statements.length, 1);
  assert.throws(() => setMaterialProvider(project, person, 'statement', source.id), /material is no longer/i);
  assert.throws(() => setMaterialProvider(project, person, 'source', 'other-case-source'), /material is no longer/i);
  assert.equal(project.materialProviders.length, 2);
  project.materialProviders.push({ ...project.materialProviders[0] });
  assert.throws(() => validateSourceAssessments(project), /duplicate/i);
  project.materialProviders.pop();
  source.privateNoteId = 'private-note';
  assert.throws(() => validateSourceAssessments(project), /invalid material provider link/i);
});

test('minimum-rating metadata and unrelated field labels cannot stand in for active source verification', () => {
  const { project, source } = fixture();
  setSourceAssessment(project, 'source', source.id, { sourceType:'official-record', rating:5, reason:'Highly rated by the reviewer.' });
  const unrelated = createRecordField(project, { name:'Publication state', scope:'source', mode:'single' });
  const matchingLabel = createFieldOption(project, unrelated.id, 'Verified');
  setRecordField(project, 'source', source.id, unrelated.id, [matchingLabel.id]);
  const verification = project.recordFields.find(field => field.name === 'Verification' && field.scope === 'source');
  const verified = verification.options.find(option => option.name === 'Verified');
  assert.equal(isVerifiedSource(project, source), false);
  setRecordField(project, 'source', source.id, verification.id, [verified.id]);
  assert.equal(isVerifiedSource(project, source), true);
  renameRecordField(project, verification.id, 'Reviewed classification');
  renameFieldOption(project, verification.id, verified.id, 'Researcher confirmed');
  assert.equal(isVerifiedSource(project, source), true);
  retireFieldOption(project, verification.id, verified.id);
  assert.equal(isVerifiedSource(project, source), false);
});

test('permanent evidence deletion prunes linked material references without deleting their other records', () => {
  const { project, person, quote, source } = fixture();
  setMaterialProvider(project, person, 'source', source.id);
  setMaterialProvider(project, person, 'statement', quote);
  deleteEvidence(project, quote);
  assert.deepEqual(project.materialProviders, [{ personId:person, kind:'source', materialId:source.id }]);
  validateProject(project);
  deleteEvidence(project, person);
  assert.deepEqual(project.materialProviders, []);
  assert.equal(project.sources[0].id, source.id);
  validateProject(project);
});

test('notes and attribution from a private source are scoped to the investigation projection', () => {
  const { project, person, source } = fixture();
  const placement = project.cards.find(item => item.evidenceId === person);
  const personRecord = project.evidence.find(item => item.id === person);
  source.gumshoeJobPrivate = true;
  source.title = 'Private source title fixture';
  setSourceAssessment(project, 'source', source.id, { sourceType:'interview', rating:2, reason:'Private reviewer rationale fixture.' });
  setMaterialProvider(project, person, 'source', source.id);
  personRecord.citations.push({ sourceId:source.id, locator:'Private locator fixture' });
  const view = { id:crypto.randomUUID(), boardId:placement.boardId, chapterId:project.chapters[0].id, cardIds:[placement.id], title:'Projected case view', notes:'', reveal:false };
  project.views.push(view);
  captureView(project, view);
  validateProject(project);
  const visible = audienceProjection(project, view.id);
  assert.equal(visible.cards.length, 1);
  assert.deepEqual(visible.cards[0].citations, []);
  assert.doesNotMatch(JSON.stringify(visible), /Private (source title|reviewer rationale|locator) fixture/);
});

test('persisted source rules and qualifying outcomes are validated on case reopen', () => {
  const { project, source } = fixture();
  const job = newJob({ title:'Records to review', task:'capture', goal:'Review records', instructions:'', schedule:{ kind:'manual' },
    output:['capture'], resources:[{ kind:'source', value:source.id, title:source.title }],
    sourceRules:{ verifiedOnly:true, minRating:3, approvedDomains:[] } });
  job.runs.push({ at:'2026-09-22T11:00:00Z', status:'complete', summary:'One saved source qualified.',
    qualifications:{ qualified:1, skipped:0, items:[{ resource:source.title, outcome:'qualified', reason:'Verified.' }] } });
  jobsState(project).jobs.push(job);
  validateProject(project);
  const imported = structuredClone(project);
  imported.gumshoeJobs.jobs[0].sourceRules.minRating = '3';
  assert.throws(() => validateProject(imported), /minimum rating/i);
  imported.gumshoeJobs.jobs[0].sourceRules = job.sourceRules;
  imported.gumshoeJobs.jobs[0].runs[0].qualifications.skipped = -1;
  assert.throws(() => validateProject(imported), /invalid run source qualifications/i);
});

test('a public citation does not authorize public changes from a private research context', () => {
  const { project, source } = fixture();
  const event = addEvidence(project, card('event')).evidenceId;
  const claim = { id:'case-claim' };
  project.investigationClaims = [claim];
  const quote = 'The meeting was reported in a public bulletin.';
  const version = { hash:'a'.repeat(64), at:'2026-09-22T11:00:00Z', text:quote, private:false };
  const capture = { key:source.url, url:source.url, title:source.title, versions:[version] };
  const finding = { captureKey:capture.key, hash:version.hash, captureAt:version.at, quote, privateContext:true };
  const before = structuredClone(project);
  for (const action of ['timeline', 'update']) {
    assert.throws(() => reviewJobCapture(project, {}, capture, version.hash, { action, targetId:event, finding }), /private context/i);
  }
  assert.throws(() => reviewJobCapture(project, {}, capture, version.hash, { action:'claims', targetId:claim.id, finding }), /private context/i);
  assert.deepEqual(project, before);
});

test('publisher eligibility scopes collection and never verifies the discovered capture', async () => {
  const { project } = fixture();
  const publisher = 'records.example.org';
  const endpoint = 'https://' + publisher + '/notices/next';
  const discoveredTitle = 'Published meeting notice';
  const requests = [];
  const previous = [], targets = [], resources = [];
  const job = { task:'web', instructions:'', goal:'Monitor meetings', provider:'', output:['capture'],
    discovery:{ backend:'brave', query:'meeting notice', domain:'example.org', limit:2 },
    sourceRules:{ approvedDomains:[publisher] }, resources, previous, targets };
  const result = await runGumshoeJob(job, { get: async () => ({ key:'fixture-key' }) }, new AbortController().signal, () => {}, {
    project,
    fetch:async (url, options) => {
      assert.equal(url.searchParams.get('q'), 'meeting notice site:' + publisher);
      assert.equal(options.redirect, 'error');
      return Response.json({ web:{ results:[{ url:endpoint, title:discoveredTitle }] } });
    },
    fetchPublic:async (url, options) => {
      requests.push({ url, allowedHost:options.allowedHost });
      return { url:endpoint, body:'<article><p>The notice gives separate times for the public hearings and includes details for submitting comments to the public clerk.</p></article>' };
    },
  });
  assert.deepEqual(requests, [{ url:endpoint, allowedHost:publisher }]);
  assert.equal(result.qualifications.qualified, 1);
  assert.equal(result.captures.length, 1);
  assert.equal(result.captures[0].assessment, undefined);
  assert.equal(result.captures[0].fieldValues, undefined);
});
