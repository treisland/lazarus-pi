import assert from 'node:assert/strict';
import test from 'node:test';
import { addEvidenceRecord, blankProject, card, validateProject } from '../src/core.mjs';
import { extractionEventDate, extractionTargets, promoteSourceExtraction } from '../src/watson-extraction.mjs';

test('source extraction only promotes reviewed, verified passages and optionally places records once', () => {
  const project = blankProject();
  const sourceId = crypto.randomUUID();
  project.sources.push({id: sourceId,title:'Field notes',kind:'reference',description:'',date:'2025-01-18',url:''});
  const existing = addEvidenceRecord(project, {...card('person'),title:'Eleanor Byrne'});
  existing.reviewStatus = 'reviewed';
  const passage = 'Eleanor Byrne said, “Keep the lights on.” A meeting in River Park was expected around 2025-01-22.';
  const snapshot = {sourceId,private:false,text:passage,page:2, captureVersion:'a'.repeat(64),publicationDate:'2025-01-18'};
  const proposal = (kind,title,quote,date) => {
    const start=passage.indexOf(quote);
    return {kind,title,passage:quote,start,end:start+quote.length,date};
  };
  const items = [
    {item:proposal('quote','Keep the lights on','Keep the lights on.')},
    {item:proposal('person','Eleanor Byrne','Eleanor Byrne said, “Keep the lights on.”'),targetId:existing.id},
    {item:proposal('location','River Park','A meeting in River Park was expected around 2025-01-22.')},
    {item:proposal('event','A meeting in River Park','A meeting in River Park was expected around 2025-01-22.','2025-01-22')},
  ];
  const boardId=project.boards[0].id;
  assert.deepEqual(promoteSourceExtraction(project,snapshot,items,{boardId}),{added:3,linked:1,placed:0});
  for (const evidence of project.evidence) {
    assert.equal(evidence.reviewStatus ?? 'unreviewed', evidence.id === existing.id ? 'reviewed' : 'unreviewed');
    assert.deepEqual(evidence.tagIds, []);
    assert.deepEqual(evidence.fieldValues ?? {}, {});
  }
  assert.equal(project.evidence.find(item=>item.type==='event').attributes.datePrecision,'approximate');
  assert.equal(project.evidence.find(item=>item.type==='quote').text,'Keep the lights on.');
  assert.equal(project.evidence.find(item=>item.attributes.entityKind==='location').title,'River Park');
  assert.deepEqual(existing.citations[0],{sourceId,locator:'Eleanor Byrne said, “Keep the lights on.”',page:2,captureVersion:'a'.repeat(64)});
  assert.deepEqual(promoteSourceExtraction(project,snapshot,items,{boardId,place:true}),{added:0,linked:0,placed:4});
  assert.deepEqual(promoteSourceExtraction(project,snapshot,items,{boardId,place:true}),{added:0,linked:0,placed:0});
  assert.equal(extractionTargets(project,{private:true},'person','Eleanor Byrne').length,0);
  assert.throws(()=>promoteSourceExtraction(project,snapshot,[{item:{...items[0].item,end:12}}]),/matches/);
  assert.throws(()=>promoteSourceExtraction(project,snapshot,[{item:proposal('person','Elean','Eleanor Byrne')}]),/entity name/);
  assert.throws(()=>promoteSourceExtraction(project,snapshot,[{item:proposal('quote','Uncited title','Keep the lights on.')}]),/matches/);
  validateProject(project);
});

test('source extraction leaves unsupported and publication dates unresolved', () => {
  assert.deepEqual(extractionEventDate({date:'2025-01-22',passage:'Published on 2025-01-22.'}),{});
  assert.deepEqual(extractionEventDate({date:'2025-01-22',passage:'A meeting was reported.'}),{});
  assert.deepEqual(extractionEventDate({date:'2025-01-22',passage:'2025-01-22 meeting.'},{publicationDate:'2025-01-22'}),{});
});
