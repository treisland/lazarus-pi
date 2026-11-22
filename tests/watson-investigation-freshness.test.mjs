import assert from 'node:assert/strict';
import test from 'node:test';
import {assertInvestigationDraftFreshness, investigationFreshness, snapshotInvestigationInputs} from '../src/watson-investigation-freshness.mjs';

function fixture() {
  const caseSource = {id:'web',title:'Gate register',kind:'url',url:'https://example.com/register',description:'Register index',
    webCaptures:[{version:'a'.repeat(64),text:'The gate locked at 8 PM.',capturedAt:'2026-01-01T00:00:00.000Z'}]};
  const witness = {id:'witness',title:'Witness statement',type:'note',text:'I noticed the light turn off.',citations:[],attributes:{}};
  const event = {id:'event',title:'Gate locks',type:'event',text:'Previous estimate.',citations:[],attributes:{dateStart:'2026-01-01'}};
  const project = {id:'case',sources:[caseSource],evidence:[witness,event]};
  const sources = [
    {id:'S1',projectSourceId:caseSource.id,version:caseSource.webCaptures[0].version},
    {id:'S2',evidenceId:witness.id},
  ];
  const drafts = [
    {ref:'D1',citations:[{sourceId:'S1'}]},
    {ref:'D2',citations:[{sourceId:'S2'}]},
    {ref:'D3',targetEvidenceId:event.id,citations:[{sourceId:'S2'}]},
  ];
  return {project,sources,drafts,caseSource,witness,event};
}

test('a newer capture invalidates only drafts that cite its source and related connections', ()=>{
  const {project,sources,drafts,caseSource}=fixture();
  const snapshot=snapshotInvestigationInputs(project,sources,[]);
  caseSource.webCaptures.push({version:'b'.repeat(64),text:'The gate locked at 9 PM.',capturedAt:'2026-01-02T00:00:00.000Z'});
  const run={sources,drafts};
  const freshness=investigationFreshness(project,snapshot,run);
  assert.deepEqual(freshness.draftChanges(drafts[0]),[{kind:'source',id:'web',title:'Gate register',removed:false}]);
  assert.deepEqual(freshness.draftChanges(drafts[1]),[]);
  assert.equal(freshness.linkChanges({from:'D1',to:'S2'}).length,1);
  assert.equal(freshness.linkChanges({from:'D2',to:'S2'}).length,0);
  assert.throws(()=>assertInvestigationDraftFreshness(project,snapshot,run,[0],[],false),/Source changed since drafting: Gate register/);
  assert.throws(()=>assertInvestigationDraftFreshness(project,snapshot,run,[],[{from:'D1',to:'S2'}],false),/Source changed/);
  assert.throws(()=>assertInvestigationDraftFreshness(project,snapshot,run,[],[],true),/Source changed/);
  assert.doesNotThrow(()=>assertInvestigationDraftFreshness(project,snapshot,run,[1],[],false));
});

test('a selected URL retains saved-source identity when the fetch redirects', ()=>{
  const {project,caseSource}=fixture();
  const snapshot=snapshotInvestigationInputs(project,[],[caseSource.url]);
  const sources=[{id:'S1',requestedUrl:caseSource.url,url:'https://example.net/final'}];
  const drafts=[{ref:'D1',citations:[{sourceId:'S1'}]}];
  caseSource.description='Updated description';
  assert.equal(investigationFreshness(project,snapshot,{sources,drafts}).draftChanges(drafts[0])[0].id,caseSource.id);
  project.sources=[];
  assert.equal(investigationFreshness(project,snapshot,{sources,drafts}).draftChanges(drafts[0])[0].removed,true);
});

test('evidence inputs and timeline targets are checked independently of board changes', ()=>{
  const {project,sources,drafts,witness,event}=fixture();
  const snapshot=snapshotInvestigationInputs(project,sources,[]);
  const run={sources,drafts};
  project.cards=[{evidenceId:witness.id,boardId:'another-board'}];
  assert.doesNotThrow(()=>assertInvestigationDraftFreshness(project,snapshot,run,[1,2],[],false));
  event.attributes.dateStart='2026-01-02';
  const freshness=investigationFreshness(project,snapshot,run);
  assert.equal(freshness.draftChanges(drafts[1]).length,0);
  assert.equal(freshness.draftChanges(drafts[2])[0].id,event.id);
  witness.private=true;
  assert.equal(investigationFreshness(project,snapshot,run).draftChanges(drafts[1])[0].id,witness.id);
});
