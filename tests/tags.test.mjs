import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleProject,migrateProject,validateProject,duplicateCards,History,audienceProjection,reuseEvidence} from '../src/core.mjs';
import {initializeTags,createTag,editTag,assignTags,mergeTags,deleteTag,matchesTags,tagUsage,assignSourceTags,createCardTag,assignCardTags} from '../src/tags.mjs';
import {initializeRecordFields,createRecordField,createFieldOption,setRecordField,setRecordReviewStatus,matchesRecordFields} from '../src/record-fields.mjs';
import {createRequire} from 'node:module';
import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';
const require=createRequire(import.meta.url),{Store}=require('../electron/storage.cjs');

test('classification follows the canonical record while a card tag follows one placement', async t=>{
 const project=initializeRecordFields(initializeTags(sampleProject()));
 const original=project.cards[0];
 const record=project.evidence.find(evidence=>evidence.id===original.evidenceId);
 const source=project.sources[0];
 const shared=createTag(project,'Case lead');
 const local=createCardTag(project,'Local thread');
 assignTags(project,[record.id],shared.id);
 assignSourceTags(project,[source.id],shared.id);
 assignCardTags(project,[original.id],local.id);
 const reused=reuseEvidence(project,record.id,original.boardId);
 const field=createRecordField(project,{name:'Reliability',scope:'source',mode:'single'});
 const verified=createFieldOption(project,field.id,'Verified');
 const disputed=createFieldOption(project,field.id,'Disputed');
 assert.throws(()=>setRecordField(project,'source',source.id,field.id,[verified.id,disputed.id]));
 assert.throws(()=>setRecordField(project,'evidence',record.id,field.id,[verified.id]));
 setRecordField(project,'source',source.id,field.id,[verified.id]);
 const evidenceState=record.status;
 setRecordReviewStatus(project,'evidence',record.id,'reviewed');
 assert.equal(record.status,evidenceState);
 assert(matchesRecordFields(project,source,'source',{reviewStatus:'reviewed',fieldId:field.id,optionId:verified.id}));
 assert.equal(reused.evidenceId,record.id);
 assert.equal(reused.cardTagIds,undefined);
 validateProject(project);
 const audience=JSON.stringify(audienceProjection(project,project.views[0].id));
 for(const value of [shared.name,local.name,field.name,verified.id]) assert(!audience.includes(value));
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'th-classification-')),store=new Store();
 t.after(async()=>{await store.release();await fs.rm(dir,{recursive:true,force:true});});
 await store.attach(dir,project.id);
 await store.save(project);
 const saved=await store.load(dir);
 assert.deepEqual(saved.recordFields,project.recordFields);
 assert.deepEqual(saved.cards.find(card=>card.id===original.id).cardTagIds,[local.id]);
 assert.deepEqual(saved.sources.find(row=>row.id===source.id).fieldValues,{[field.id]:[verified.id]});
 assert.equal(saved.evidence.find(row=>row.id===record.id).reviewStatus,'reviewed');
});
test('legacy free text migration is lossless, conservative, normalized and idempotent',()=>{const p=sampleProject();p.schemaVersion=2;p.evidence.forEach(e=>delete e.tagIds);p.evidence[0].tags='  One, two; three  ';p.evidence[1].tags='one, TWO; three';const original=structuredClone(p),q=migrateProject(p);assert.deepEqual(p,original);assert.equal(q.tags.length,1);assert.equal(q.tags[0].name,'One, two; three');assert.equal(q.evidence[0].tags,'  One, two; three  ');assert.equal(q.evidence[0].tagIds[0],q.evidence[1].tagIds[0]);assert.deepEqual(migrateProject(q),q);});
test('tag identities, duplicates and malformed assignments are validated',()=>{const p=initializeTags(sampleProject()),t=createTag(p,'  Witness  ');assert.equal(t.name,'Witness');assert.throws(()=>createTag(p,'wITNESS'));assignTags(p,[p.evidence[0].id],t.id);validateProject(p);for(const bad of [q=>q.tags[0].id=q.evidence[0].id,q=>q.evidence[0].tagIds.push(t.id),q=>q.evidence[0].tagIds=['missing'],q=>q.tags[0].color='red']){const q=structuredClone(p);bad(q);assert.throws(()=>validateProject(q));}});
test('tag rename, merge, archive, bulk and deletion preserve independent assignments and undo',()=>{let p=initializeTags(sampleProject());const a=createTag(p,'A'),b=createTag(p,'B'),ids=p.evidence.slice(0,2).map(e=>e.id),h=new History();assignTags(p,ids,a.id);assignTags(p,[ids[1]],b.id);editTag(p,a.id,{name:'Renamed',color:'#5966b6',archived:true});assert.equal(tagUsage(p,a.id),2);h.record(p);mergeTags(p,a.id,b.id);assert.deepEqual(p.evidence[1].tagIds,[b.id]);assert.equal(tagUsage(p,b.id),2);p=h.undo(p);assert(p.tags.some(t=>t.id===a.id&&t.archived));p=h.redo(p);assignTags(p,[ids[0]],b.id,false);assert.deepEqual(p.evidence[1].tagIds,[b.id]);deleteTag(p,b.id);assert.equal(p.tags.length,0);assert(p.evidence.every(e=>!e.tagIds.length));validateProject(p);});
test('tag filters compose inclusion, exclusion, untagged and attribute conditions',()=>{const e={type:'event',status:'Reported',private:false,tagIds:['a','b'],attributes:{dateStart:'2026-01-02',dateEnd:'2026-01-04'}};assert(matchesTags(e,{include:['a','c'],match:'any'}));assert(!matchesTags(e,{include:['a','c'],match:'all'}));assert(!matchesTags(e,{exclude:['b']}));assert(!matchesTags(e,{untagged:true}));assert(matchesTags(e,{dateFrom:'2026-01-03',dateTo:'2026-01-05',type:'event',privacy:'public'}));assert(!matchesTags(e,{dateFrom:'2026-02-01'}));});
test('type filters distinguish existing organizations and locations from people',()=>{
 for(const kind of ['person','organization','location']){
  const record={type:'person',attributes:kind==='person'?{}:{entityKind:kind}};
  for(const filter of ['person','organization','location'])assert.equal(matchesTags(record,{type:filter}),kind===filter);
 }
});

test('reuse and duplication retain tags while audience output excludes organization data',()=>{const p=initializeTags(sampleProject()),t=createTag(p,'PRIVATE_ORGANIZATION_CANARY');assignTags(p,[p.evidence[0].id],t.id);const placed=reuseEvidence(p,p.evidence[0].id,p.boards[0].id);const dupe=duplicateCards(p,[p.cards[0].id]);assert.equal(tagUsage(p,t.id),2);assert.deepEqual(p.evidence.find(e=>e.id===p.cards.find(c=>c.id===dupe[0]).evidenceId).tagIds,[t.id]);assert.equal(placed.evidenceId,p.evidence[0].id);assert(!JSON.stringify(audienceProjection(p,p.views[0].id)).includes('PRIVATE_ORGANIZATION_CANARY'));});
test('tags survive storage recovery and research bundle round trips',async t=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'th-tags-')),store=new Store();t.after(()=>store.release());const p=initializeTags(sampleProject()),tag=createTag(p,'Research',{description:'Useful context'});assignTags(p,[p.evidence[0].id],tag.id);await store.attach(dir,p.id);await store.save(p);editTag(p,tag.id,{name:'Renamed'});await store.save(p);assert.equal((await store.load(dir)).tags[0].name,'Renamed');assert.equal((await store.load(dir,true)).tags[0].name,'Research');const file=path.join(dir,'tags.lpbundle');await store.exportBundle(p,file);const bundle=await store.readBundle(file);assert.deepEqual(bundle.project.tags,p.tags);assert.deepEqual(bundle.project.evidence[0].tagIds,[tag.id]);});

test('long legacy tag text retains every character without producing invalid tag names',()=>{const p=sampleProject();p.schemaVersion=2;delete p.evidence[0].tagIds;delete p.evidence[1].tagIds;p.evidence[0].tags='A'.repeat(1500);p.evidence[1].tags='A'.repeat(1499)+'B';const q=migrateProject(p);assert.equal(q.tags.length,2);assert.equal(q.tags[0].legacyText.length,1500);assert.equal(q.evidence[0].tags.length,1500);assert.notEqual(q.tags[0].name,q.tags[1].name);validateProject(q);});
