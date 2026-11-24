import {connectionIds} from './branching-connections.mjs';
import {investigationUsesSource} from './investigation-claims.mjs';
const inlineReference=(text,id)=>typeof text==='string'&&[...text.matchAll(/\[\[([-\w]+)(?:\|[^\]]*)?\]\]/g)].some(m=>m[1]===id);
export function evidenceUsage(p,id){
 const placements=p.cards.filter(c=>c.evidenceId===id),ids=new Set(placements.map(c=>c.id));
 const claims=(p.relationshipClaims||[]).filter(c=>c.fromEvidenceId===id||c.toEvidenceId===id||c.supportingEvidenceIds.includes(id)||c.contradictingEvidenceIds.includes(id));
 const notes=(p.notes||[]).filter(n=>n.links.some(l=>l.evidenceId===id)||n.pinnedEvidenceIds?.includes(id)||inlineReference(n.text,id));
 const linked=p.evidence.filter(e=>e.id!==id&&[...(e.attributes?.linkedEvidenceIds||[]),...(e.attributes?.associatedEntityIds||[]),...(e.attributes?.attachedAudioEvidenceIds||[]),...(e.attributes?.pinnedAudioEvidenceIds||[])].includes(id));
 const views=p.views.filter(v=>v.cardIds.some(id=>ids.has(id))),bookmarks=(p.bookmarks||[]).filter(b=>ids.has(b.cardId));
 const research=[...(p.research?.watches||[]),...(p.research?.findings||[])].filter(r=>r.evidenceId===id),e=p.evidence.find(e=>e.id===id);
 const reasons=[placements.length&&placements.length+' board placements',claims.length&&claims.length+' relationship claims',notes.length&&notes.length+' linked notes',linked.length&&linked.length+' evidence references',views.length&&views.length+' story views',bookmarks.length&&bookmarks.length+' bookmarks',research.length&&research.length+' research references',(inlineReference(p.notebook,id)&&!notes.length)&&'Notebook reference',e?.attributes?.noteId&&!e.attributes.noteOwnerDeleted&&'Notebook excerpt',e?.attributes?.associatedEntityIds?.length&&'Explicit entity associations'];
 const investigationClaims=(p.investigationClaims||[]).filter(claim=>claim.evidence.some(link=>link.evidenceId===id));
 const statements=p.evidence.filter(record=>record.type==='statement'&&record.attributes.statement.personId===id);
 if(investigationClaims.length)reasons.push(investigationClaims.length+' investigation claims');
 if(statements.length)reasons.push(statements.length+' witness statements');
 return {linked:linked.length+statements.length,removedClaims:claims.filter(c=>c.fromEvidenceId===id||c.toEvidenceId===id).length,placements:placements.length,connections:p.connections.filter(c=>connectionIds(c).some(id=>ids.has(id))).length,claims:claims.length+investigationClaims.length,notes:notes.length,views:views.length,bookmarks:bookmarks.length,research:research.length,reasons:reasons.filter(Boolean),unused:!reasons.some(Boolean)};
}
export function unusedEvidence(p){return p.evidence.map(e=>({id:e.id,title:e.title,text:e.text,archived:!!e.attributes?.archived,...evidenceUsage(p,e.id)}));}
export function sourceUsage(p,id){
 const reasons=[];const add=(condition,label)=>{if(condition)reasons.push(label);};
 add(p.evidence.some(e=>e.sourceId===id||e.attributes?.portraitSourceId===id||e.citations.some(c=>c.sourceId===id)||[e.attributes?.mediaReplacementReview?.previousSourceId,e.attributes?.mediaReplacementReview?.newSourceId].includes(id)),'Evidence, portrait or citation');
 add(p.evidence.some(e=>e.mediaAttachments?.some(attachment=>attachment.sourceId===id)),'Card attachment');
 add(p.connections.some(c=>c.citations?.some(ci=>ci.sourceId===id))||(p.relationshipClaims||[]).some(c=>c.citations.some(ci=>ci.sourceId===id)),'Connection or claim citation');
 add((p.notes||[]).some(n=>n.audioSourceIds.includes(id)||n.links.some(l=>l.sourceId===id)),'Notebook recording or context');
 add((p.bulkRelationshipClaims||[]).some(claim=>claim.sourceId===id),'Bulk relationship claim citation');
 add(investigationUsesSource(p,id),'Witness statement or investigation claim citation');
 add(p.views.some(v=>v.narration?.sourceId===id),'Story narration');
 add(p.materialProviders?.some(link=>link.kind==='source'&&link.materialId===id),'Provided source');
 return reasons;
}
export function setEvidenceArchived(p,id,value){const e=p.evidence.find(e=>e.id===id);if(!e)throw Error('Evidence unavailable.');e.attributes={...e.attributes,archived:!!value};}
export function deletionSummary(p,id){const e=p.evidence.find(e=>e.id===id),u=evidenceUsage(p,id);return 'Delete “'+(e?.title||'Evidence')+'” everywhere?\n\n'+u.placements+' board placements · '+u.connections+' connections · '+u.claims+' affected claims ('+u.removedClaims+' removed) · '+u.views+' story views · '+u.notes+' linked notes · '+u.bookmarks+' bookmarks · '+u.research+' research references · '+u.linked+' evidence references.\n\nEndpoint claims and connections are removed; supporting/contradicting references on other claims are detached. Linked note text and source files stay saved; deleted evidence links are detached. This cannot be undone and clears Undo history.';}
