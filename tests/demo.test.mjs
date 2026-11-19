import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import os from 'node:os';import path from 'node:path';import {inflateSync} from 'node:zlib';import {createRequire} from 'node:module';
import {createDemo,illustration,demoPDF} from '../scripts/create-demo.mjs';import {validateProject,audienceProjection,evidenceFor,allCards} from '../src/core.mjs';import {claimNeighborhood} from '../src/relationship-claims.mjs';
import {hierarchyPlan} from '../src/people.mjs';
import {deleteEvidence, reuseEvidence, captureView} from '../src/core.mjs';
import {evidenceUsage, sourceUsage} from '../src/evidence-lifecycle.mjs';
import {defaultStoryAppearance,presenterProjection} from '../src/presenter-card.mjs';
const require=createRequire(import.meta.url),{Store}=require('../electron/storage.cjs');

test('image presentation uses evidence details and inherits or overrides Story appearance',()=>{
 const presenter={layout:'split',cameraSide:'left',format:'image',headline:'',detail:'',hold:false};
 const card={title:'IMG_1406.JPG',text:'The east gate was open.'};
 const appearance={...defaultStoryAppearance,imageShape:'circle'};
 const output=presenterProjection({presenter},card,appearance).presenter;
 assert.equal(output.headline,'');
 assert.equal(output.detail,card.text);
 assert.equal(output.appearance.imageShape,'circle');
 presenter.headline='The gate at dusk';
 presenter.detail='Looking east';
 presenter.imageShape='landscape';
 const override=presenterProjection({presenter},card,appearance).presenter;
 assert.equal(override.headline,presenter.headline);
 assert.equal(override.detail,presenter.detail);
 assert.equal(override.appearance.imageShape,'landscape');
});

test('presenter overrides stay linked to one card and disappear when the evidence becomes private',async t=>{
 const parent=await fs.mkdtemp(path.join(os.tmpdir(),'th-demo-presenter-'));
 t.after(()=>fs.rm(parent,{recursive:true,force:true}));
 const {project}=await createDemo({output:path.join(parent,'Harbor')});
 const [opening,first,hold,callback]=project.views;
 assert.equal(opening.presenter.layout,'presenter');
 assert.deepEqual(first.cardIds,callback.cardIds);
 assert.equal(hold.presenter.hold,true);
 const data=audienceProjection(project,callback.id);
 assert.equal(data.presenter.headline,'9:32 is what the register records.');
 assert.equal(data.presenter.duration,undefined);
 const item=evidenceFor(project,first.cardIds[0]);
 item.private=true;
 const revoked=audienceProjection(project,callback.id);
 assert.equal(revoked.cards.length,0);
 assert.equal(revoked.presenter.headline,'');
 assert.equal(revoked.presenter.detail,'');
});

test('newsroom claims retain their private evidence and sources without exposing them to the audience', async () => {
 const parent=await fs.mkdtemp(path.join(os.tmpdir(),'th-demo-claims-'));
 const {project}=await createDemo({output:path.join(parent,'Harbor')});
 const statement=project.evidence.find(item=>item.type==='statement');
 const nurse=statement.attributes.statement.personId;
 const [firsthand,secondhand]=statement.attributes.statement.excerpts;
 assert.equal(firsthand.kind,'firsthand');
 assert.equal(secondhand.kind,'secondhand');
 const open=project.investigationClaims.find(claim=>claim.status==='open');
 assert.equal(open.evidence[0].citation.sourceId,secondhand.originSourceId);
 assert.equal(open.evidence[1].excerptId,secondhand.id);
 assert.equal(open.followUps[0].resolved,false);
 assert.equal(evidenceUsage(project,statement.id).unused,false);
 assert(sourceUsage(project,statement.sourceId).length);
 const view=project.views.find(view=>!view.presenter);
 const placement=reuseEvidence(project,statement.id,view.boardId);
 const publicRecord=project.evidence.find(item=>item.title==='A reported open gate');
 publicRecord.citations.push({sourceId:statement.sourceId,locator:'PRIVATE TRANSCRIPT LOCATOR'});
 view.cardIds.push(placement.id);
 captureView(project,view);
 validateProject(project);
 const presentation=JSON.stringify(audienceProjection(project,view.id));
 for(const value of [statement.title,statement.attributes.statement.speaker,firsthand.quote,secondhand.quote,'PRIVATE TRANSCRIPT LOCATOR']){
  assert(!presentation.includes(value));
 }
 deleteEvidence(project,nurse);
 assert.equal(statement.attributes.statement.personId,null);
 deleteEvidence(project,statement.id);
 assert.equal(open.evidence.length,1);
 validateProject(project);
});
test('fresh demo covers every implemented model and preserves privacy by default',async()=>{const parent=await fs.mkdtemp(path.join(os.tmpdir(),'th-demo-model-')),result=await createDemo({output:path.join(parent,'Harbor')}),p=result.project;validateProject(p);assert.equal(p.schemaVersion,3);assert.equal(p.boards.length,4);assert(p.folders.some(f=>f.parentId));assert(p.sections.length);assert(p.junctions.length);assert(p.connections.some(c=>c.fromDetail));assert(p.connections.every(c=>c.from&&c.to));assert(p.relationshipClaims.length>=5);const root=p.evidence.find(e=>e.title==='Eleanor Hayes').id;assert(claimNeighborhood(p,root,2).entities.length>claimNeighborhood(p,root,1).entities.length);assert(p.connections.filter(c=>c.claimId===p.relationshipClaims[0].id).length===2);assert(p.notes.some(n=>n.pinned)&&p.notes.some(n=>n.archived));assert(p.evidence.some(e=>!p.cards.some(c=>c.evidenceId===e.id)));assert(p.evidence.filter(e=>e.type==='event').length>=3);assert(p.tags.some(t=>t.archived));assert.equal(p.bookmarks.length,3);const shared=p.cards.find(c=>p.cards.filter(x=>x.evidenceId===c.evidenceId).length>1);assert(shared);const reused=p.cards.find(c=>c.id!==shared.id&&c.evidenceId===shared.evidenceId);assert.notEqual(shared.boardId,reused.boardId);assert.equal(evidenceFor(p,shared.id).id,evidenceFor(p,reused.id).id);const people=p.boards.find(b=>b.kind==='people'),plan=hierarchyPlan(p,people.id);assert(plan.cycles>=1);assert(plan.multipleParents>=1);assert(p.evidence.some(e=>e.attributes.portraitSourceId));assert(p.evidence.some(e=>e.attributes.linkedEvidenceIds?.length));const tone=p.sources.find(s=>s.kind==='audio');assert.equal(tone.audioResearch.markers.length,2);assert.equal(tone.audioResearch.transcript.cues.length,2);assert(p.notebook.includes('PRIVATE_NOTEBOOK_CANARY'));assert(p.notebook.includes('[['));assert(p.research.watches.every(w=>w.paused));assert.equal(p.research.runs[0].status,'fixture');assert(p.research.findings[0].excerpt.includes('No network retrieval'));for(const v of p.views){assert(v.connectionLayout);const serialized=JSON.stringify(audienceProjection(p,v.id));assert(!serialized.includes('PRIVATE_'));assert(!serialized.includes('audioResearch'));assert(!serialized.includes('watchIds'));assert(!serialized.includes('portraitSourceId'));}assert(p.views.at(-1).narration.approved===false);});
test('demo assets are deterministic, visible geometric PNGs, valid PDF and audible PCM rather than empty cards',async()=>{assert.deepEqual(illustration(),illustration());assert.deepEqual(illustration(true),illustration(true));for(const portrait of [false,true]){const png=illustration(portrait);assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);const chunks=[];for(let offset=8;offset<png.length;){const size=png.readUInt32BE(offset),kind=png.toString('ascii',offset+4,offset+8);if(kind==='IDAT')chunks.push(png.subarray(offset+8,offset+8+size));offset+=12+size;}const pixels=inflateSync(Buffer.concat(chunks));assert(new Set(pixels).size>15);assert(png.readUInt32BE(16)>=240);}assert(demoPDF().includes('/Count 2'));assert(demoPDF().includes('FICTIONAL ORAL HISTORY'));const parent=await fs.mkdtemp(path.join(os.tmpdir(),'th-demo-media-')),result=await createDemo({output:path.join(parent,'Harbor')}),tone=result.project.sources.find(s=>s.kind==='audio'),wav=await fs.readFile(path.join(result.dir,tone.asset));assert.equal(wav.toString('ascii',0,4),'RIFF');assert.equal(wav.readUInt32LE(24),16000);let peak=0;for(let n=44;n<wav.length;n+=2)peak=Math.max(peak,Math.abs(wav.readInt16LE(n)));assert(peak>5000);assert.equal((wav.length-44)/32000,8);});
test('demo generation refuses overwrite and storage/bundles retain all linked models and source bytes',async t=>{const parent=await fs.mkdtemp(path.join(os.tmpdir(),'th-demo-store-')),output=path.join(parent,'Harbor'),{project:p,bundlePath}=await createDemo({output,bundle:true}),before=await fs.readFile(path.join(output,'project.json'));await assert.rejects(()=>createDemo({output}),/already exists/);assert.deepEqual(await fs.readFile(path.join(output,'project.json')),before);const store=new Store();t.after(()=>store.release());const loaded=await store.load(output);assert.deepEqual(loaded,p);await store.attach(output,p.id);const bundle=await store.readBundle(bundlePath);assert.deepEqual(bundle.assets.map(asset=>asset.path).sort(),p.sources.filter(source=>source.asset).map(source=>source.asset).sort());assert.deepEqual(bundle.project,p);for(const a of bundle.assets)assert.deepEqual(Buffer.from(a.data,'base64'),await fs.readFile(path.join(output,a.path)));assert.equal(allCards(bundle.project).length,p.cards.length);});
