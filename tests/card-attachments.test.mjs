import assert from 'node:assert/strict';
import {test} from 'node:test';
import {addEvidence, audienceProjection, blankProject, card, duplicateCards, migrateProject, reuseEvidence, validateProject} from '../src/core.mjs';
import {removeCardAttachment, setCardAttachment} from '../src/card-attachments.mjs';
import {sourceUsage} from '../src/evidence-lifecycle.mjs';

function fixture() {
 const project = blankProject();
 const image = {id:'photo', kind:'image', title:'Photo', asset:'assets/photo.jpg'};
 const replacement = {id:'scan', kind:'image', title:'Scan', asset:'assets/scan.png'};
 const video = {id:'interview', kind:'url', title:'Interview', url:'https://youtu.be/dQw4w9WgXcQ'};
 project.sources.push(image, replacement, video);
 const placement = addEvidence(project, {...card('event'), sourceId: video.id, citations:[{sourceId:video.id, locator:'Opening'}]});
 const evidence = project.evidence[0];
 return {project, image, replacement, video, placement, evidence};
}

test('attachments share evidence while fit is placement-specific and source usage protects copied assets', () => {
 const {project,image,placement,evidence} = fixture();
 const attachment = setCardAttachment(project,evidence.id,{sourceId:image.id});
 const reused = reuseEvidence(project,evidence.id,project.boards[0].id);
 placement.attachmentMediaFit = {[attachment.id]:{mode:'fill',x:.1,y:.9}};
 const reopened = migrateProject(project);
 assert.deepEqual(reopened.evidence[0].mediaAttachments,[attachment]);
 assert.equal(reopened.cards.find(item=>item.id===reused.id).attachmentMediaFit,undefined);
 const [copyId] = duplicateCards(project,[placement.id]);
 const copy = project.cards.find(item=>item.id===copyId);
 const copyAttachment = project.evidence.find(item=>item.id===copy.evidenceId).mediaAttachments[0];
 assert.notEqual(copyAttachment.id,attachment.id);
 assert.equal(copyAttachment.sourceId,image.id);
 assert.deepEqual(copy.attachmentMediaFit[copyAttachment.id],placement.attachmentMediaFit[attachment.id]);
 assert.deepEqual(sourceUsage(project,image.id),['Card attachment']);
 validateProject(project);
});

test('replacement resets framing and removal keeps the underlying source', () => {
 const {project,image,replacement,video,placement,evidence} = fixture();
 const attachment = setCardAttachment(project,evidence.id,{sourceId:image.id});
 placement.attachmentMediaFit = {[attachment.id]:{mode:'fill',x:.1,y:.9}};
 const updated = setCardAttachment(project,evidence.id,{sourceId:replacement.id,replaceId:attachment.id});
 assert.equal(updated.id,attachment.id);
 assert.equal(placement.attachmentMediaFit,undefined);
 assert.equal(evidence.sourceId,video.id);
 assert.deepEqual(evidence.citations,[{sourceId:video.id,locator:'Opening'}]);
 removeCardAttachment(project,evidence.id,updated.id);
 assert.equal(evidence.mediaAttachments,undefined);
 assert.ok(project.sources.includes(replacement));
 assert.deepEqual(sourceUsage(project,replacement.id),[]);
 validateProject(project);
});

test('video start time is per attachment and saved media stays outside audience projection', () => {
 const {project,video,placement,evidence} = fixture();
 const clipped = setCardAttachment(project,evidence.id,{sourceId:video.id,startTime:763});
 const full = setCardAttachment(project,evidence.id,{sourceId:video.id});
 assert.equal(clipped.startTime,763);
 assert.equal(full.startTime,undefined);
 assert.notEqual(clipped.id,full.id);
 const view = {id:'view',boardId:placement.boardId,chapterId:project.chapters[0].id,cardIds:[placement.id],title:'Event'};
 project.views.push(view);
 assert.equal(audienceProjection(project,view.id).cards[0].mediaAttachments,undefined);
});

test('invalid timestamps, restricted sources and missing fit references are rejected', () => {
 const {project,image,video,placement,evidence} = fixture();
 assert.throws(()=>setCardAttachment(project,evidence.id,{sourceId:image.id,startTime:763}),/start time/);
 assert.throws(()=>setCardAttachment(project,evidence.id,{sourceId:video.id,startTime:-1}),/start time/);
 image.privateNoteId = 'private_note';
 assert.throws(()=>setCardAttachment(project,evidence.id,{sourceId:image.id}),/available/);
 delete image.privateNoteId;
 placement.attachmentMediaFit = {missing:{mode:'fit',x:.5,y:.5}};
 assert.throws(()=>validateProject(project),/Missing attachment/);
});

test('image provenance persists and attached link metadata survives source edits', () => {
 const {project,image,video,evidence} = fixture();
 image.url = 'https://example.org/archive/photo.jpg';
 image.imagePageURL = 'https://example.org/archive/photo';
 setCardAttachment(project,evidence.id,{sourceId:image.id});
 setCardAttachment(project,evidence.id,{sourceId:video.id,startTime:763});
 video.url = '';
 const reopened = migrateProject(project);
 assert.equal(reopened.sources[0].imagePageURL,image.imagePageURL);
 assert.equal(reopened.evidence[0].mediaAttachments[1].startTime,763);
 image.imagePageURL = 'https://account:secret@example.org/archive/photo';
 assert.throws(()=>validateProject(project),/image referring page/);
});

test('reusing a private attachment through a second source record preserves private research', () => {
 const {project,image,evidence} = fixture();
 const privateCard = addEvidence(project,{...card('note'),private:true});
 setCardAttachment(project,privateCard.evidenceId,{sourceId:image.id});
 const alias = {...image,id:'new_provenance',asset:'assets/PHOTO.JPG',url:'https://example.org/photo.jpg'};
 project.sources.push(alias);
 setCardAttachment(project,evidence.id,{sourceId:alias.id});
 assert.equal(evidence.private,true);
 validateProject(project);
});
