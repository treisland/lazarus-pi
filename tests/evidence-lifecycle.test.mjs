import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleProject,card,addEvidence,deleteEvidence,removeCard,validateProject,History,audienceProjection,captureView,clone} from '../src/core.mjs';
import {createNote,noteExcerpt,deleteNote,pinNoteToEvidence} from '../src/notes-model.mjs';
import {evidenceUsage,sourceUsage,setEvidenceArchived} from '../src/evidence-lifecycle.mjs';
import {newClaim,addClaim,placeClaim} from '../src/relationship-claims.mjs';
test('unplaced evidence remains protected by notes, inline links and pins while citations retain their source',()=>{
 const p=sampleProject(),c=card('note',0,0);c.title='Unplaced';addEvidence(p,c,p.boards[0].id);const id=p.cards.at(-1).evidenceId;removeCard(p,c.id);assert.equal(evidenceUsage(p,id).unused,true);
 const n=createNote(p,{context:{evidenceId:id}});assert.equal(evidenceUsage(p,id).unused,false);n.links=[];n.text='Review [['+id+'|evidence]]';assert.equal(evidenceUsage(p,id).unused,false);n.text='';p.evidence.find(e=>e.id===id).citations=[{sourceId:p.sources[0].id,locator:'Page 1'}];assert.equal(evidenceUsage(p,id).unused,true);assert(sourceUsage(p,p.sources[0].id).length);n.pinnedEvidenceIds=[id];assert.equal(evidenceUsage(p,id).unused,false);
});
test('delete everywhere detaches note links and pins while Undo restores canonical identities',()=>{
 const p=sampleProject(),id=p.evidence[0].id,n=createNote(p,{context:{evidenceId:id,sourceId:p.sources[0].id}});n.text='[['+id+'|Witness]]';pinNoteToEvidence(p,n.id,id,true);const h=new History();h.record(p);const sourceCount=p.sources.length;deleteEvidence(p,id);assert(!p.evidence.some(e=>e.id===id));assert.equal(n.links[0].evidenceId,undefined);assert.equal(n.pinnedEvidenceIds.length,0);assert.equal(n.text,'Witness (evidence deleted)');assert.equal(p.sources.length,sourceCount);validateProject(p);assert(h.undo(p).evidence.some(e=>e.id===id));
});
test('archive preserves records and provenance, and deleting a note retains privacy of excerpts and recordings',()=>{
 const p=sampleProject(),id=p.evidence[0].id,n=createNote(p,{context:{evidenceId:id}});n.text='Private observation';const excerpt=noteExcerpt(p,n.id,n.text,p.boards[0].id),clip={id:crypto.randomUUID(),kind:'audio',title:'Private recording',asset:'assets/note.wav',privateNoteId:n.id};p.sources.push(clip);n.audioSourceIds.push(clip.id);setEvidenceArchived(p,id,true);assert(p.evidence.find(e=>e.id===id).attributes.archived);setEvidenceArchived(p,id,false);deleteNote(p,n.id);assert(!p.notes.some(note=>note.id===n.id));assert.equal(clip.noteOwnerDeleted,true);assert.deepEqual(sourceUsage(p,clip.id),[]);const e=p.evidence.find(e=>e.attributes.noteId===n.id);e.private=false;p.views[0].cardIds.push(excerpt.id);captureView(p,p.views[0]);validateProject(p);assert(!JSON.stringify(audienceProjection(p,p.views[0].id)).includes('Private observation'));
});
test('unused review protects every supported reference and media provenance path',()=>{
 const p=sampleProject(),c=card('note',0,0);addEvidence(p,c,p.boards[0].id);const id=p.cards.at(-1).evidenceId;removeCard(p,c.id);
 for(const reference of [q=>q.evidence[0].attributes.linkedEvidenceIds=[id],q=>q.research={watches:[{evidenceId:id}],findings:[]},q=>q.relationshipClaims=[{fromEvidenceId:id,toEvidenceId:q.evidence[0].id,supportingEvidenceIds:[],contradictingEvidenceIds:[]}],q=>q.notebook='[['+id+']]']){const q=clone(p);reference(q);assert.equal(evidenceUsage(q,id).unused,false);}
 const source={id:crypto.randomUUID(),kind:'image',title:'Media',asset:'assets/media.png'};p.sources.push(source);assert.deepEqual(sourceUsage(p,source.id),[]);
 for(const reference of [q=>q.evidence[0].sourceId=source.id,q=>q.evidence[0].attributes.portraitSourceId=source.id,q=>q.evidence[0].citations.push({sourceId:source.id}),q=>q.evidence[0].attributes.mediaReplacementReview={previousSourceId:source.id},q=>q.connections[0].citations=[{sourceId:source.id}],q=>q.relationshipClaims=[{citations:[{sourceId:source.id}]}],q=>createNote(q,{context:{sourceId:source.id}}),q=>createNote(q).audioSourceIds.push(source.id),q=>q.views[0].narration={sourceId:source.id}]){const q=clone(p);reference(q);assert(sourceUsage(q,source.id).length);}
});
test('deleting a shared entity clears claims on every board and saved connector layouts',()=>{
 const p=sampleProject(),a=card('person',10,10),b=card('person',300,10);addEvidence(p,a,p.boards[0].id);addEvidence(p,b,p.boards[0].id);const aid=p.cards.find(c=>c.id===a.id).evidenceId,bid=p.cards.find(c=>c.id===b.id).evidenceId;
 const board={...clone(p.boards[0]),id:crypto.randomUUID(),title:'Second board'};p.boards.push(board);const claim=addClaim(p,newClaim(aid,bid,{type:'Knows'})),one=placeClaim(p,claim.id,p.boards[0].id),two=placeClaim(p,claim.id,board.id);
 const view=p.views[0];view.cardIds.push(one.from,one.to);captureView(p,view);assert(view.connectionLayout.some(c=>c.id===one.id));const usage=evidenceUsage(p,aid);assert.equal(usage.placements,2);assert.equal(usage.claims,1);assert.equal(usage.connections,2);deleteEvidence(p,aid);assert(!p.connections.some(c=>[one.id,two.id].includes(c.id)));assert(!view.connectionLayout.some(c=>[one.id,two.id].includes(c.id)));assert(!p.relationshipClaims.some(c=>c.id===claim.id));assert(p.evidence.some(e=>e.id===bid));validateProject(p);
});
