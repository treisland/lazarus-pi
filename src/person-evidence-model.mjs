import {card,addEvidenceRecord} from './core.mjs';
import {createNote} from './notes-model.mjs';
export const evidenceEntities=p=>p.evidence.filter(e=>e.type==='person');
export const audioRecord=(p,e)=>!!e&&['audio','source'].includes(e.type)&&!e.attributes?.noteId&&p.sources.some(s=>s.id===e.sourceId&&s.kind==='audio'&&!s.privateNoteId);
export function associatedEntityIds(p,id){const e=p.evidence.find(e=>e.id===id);return [...new Set([...(e?.attributes?.associatedEntityIds||[]),...evidenceEntities(p).filter(target=>target.id!==id&&(target.attributes.linkedEvidenceIds?.includes(id)||target.attributes.attachedAudioEvidenceIds?.includes(id))).map(target=>target.id)])];}
export function associateEvidence(p,id,entityIds){
 const e=p.evidence.find(e=>e.id===id);if(!e)throw Error('Evidence unavailable.');
 if(!Array.isArray(entityIds)||entityIds.length>100||new Set(entityIds).size!==entityIds.length||entityIds.some(entityId=>entityId===id||!evidenceEntities(p).some(e=>e.id===entityId)))throw Error('Choose valid people, organizations or places.');
 e.attributes.associatedEntityIds=[...entityIds];for(const target of evidenceEntities(p)){if(target.attributes.attachedAudioEvidenceIds?.includes(id))target.attributes.attachedAudioEvidenceIds=target.attributes.attachedAudioEvidenceIds.filter(value=>value!==id);if(!entityIds.includes(target.id)&&target.attributes.linkedEvidenceIds?.includes(id))target.attributes.linkedEvidenceIds=target.attributes.linkedEvidenceIds.filter(value=>value!==id);}
 for(const target of p.evidence)if(target.attributes.pinnedAudioEvidenceIds?.includes(id)&&!audioEvidenceFor(p,target.id).some(e=>e.id===id))target.attributes.pinnedAudioEvidenceIds=target.attributes.pinnedAudioEvidenceIds.filter(value=>value!==id);
 return e;
}
export function audioEvidenceFor(p,id){const target=p.evidence.find(e=>e.id===id);return p.evidence.filter(e=>e.id!==id&&audioRecord(p,e)&&(e.attributes?.associatedEntityIds?.includes(id)||target?.attributes.attachedAudioEvidenceIds?.includes(e.id)||target?.attributes.linkedEvidenceIds?.includes(e.id)));}
export function pinAudioEvidence(p,targetId,audioId,pinned){const target=p.evidence.find(e=>e.id===targetId);if(!target||!audioEvidenceFor(p,targetId).some(e=>e.id===audioId))throw Error('Associate this audio before pinning it.');const ids=new Set(target.attributes.pinnedAudioEvidenceIds||[]);if(pinned)ids.add(audioId);else ids.delete(audioId);target.attributes.pinnedAudioEvidenceIds=[...ids];}
export function sourceEvidence(p,sourceId){const source=p.sources.find(s=>s.id===sourceId);return source?p.evidence.find(e=>e.sourceId===sourceId&&['image','audio','source'].includes(e.type)&&!e.attributes.noteId&&(source.kind!=='audio'||e.attributes.audioStart===undefined)):null;}
export function evidenceFromSource(p,sourceId){
 const source=p.sources.find(s=>s.id===sourceId);if(!source||source.privateNoteId)throw Error('Private voice notes stay in Notebook. Choose a regular evidence source.');
 let e=sourceEvidence(p,sourceId);if(e)return e;
 const c=card(source.kind==='image'?'image':source.kind==='audio'?'audio':'source',0,0);c.title=source.title;c.sourceId=source.id;c.citations=[{sourceId:source.id,locator:'Original source'}];if(source.kind==='video')c.attributes.mediaKind='video';return addEvidenceRecord(p,c);
}
export function attachAudio(p,targetId,source,{mode='evidence',title='',pin=true}={}){
 const target=p.evidence.find(e=>e.id===targetId);if(!target||source?.kind!=='audio'||!['evidence','private'].includes(mode))throw Error('Choose an audio file and an evidence card.');
 const existing=p.sources.find(s=>s.id===source.id);source=existing||structuredClone(source);if(source.kind!=='audio')throw Error('Choose an audio source.');if(mode==='evidence'&&source.privateNoteId)throw Error('A private voice recording cannot become public evidence through attachment.');
 if(!existing){source.importedAt??=new Date().toISOString();p.sources.push(source);}
 if(mode==='private'){const note=createNote(p,{title:(title.trim()||source.title).slice(0,200),context:{evidenceId:target.id}});note.audioSourceIds=[source.id];if(pin)note.pinnedEvidenceIds=[target.id];if(!existing)source.privateNoteId=note.id;return {note,source};}
 const before=!!sourceEvidence(p,source.id),e=evidenceFromSource(p,source.id);if(!before&&title.trim())e.title=title.trim().slice(0,200);
 if(target.type==='person')associateEvidence(p,e.id,[...new Set([...associatedEntityIds(p,e.id),target.id])]);else target.attributes.attachedAudioEvidenceIds=[...new Set([...(target.attributes.attachedAudioEvidenceIds||[]),e.id])];
 pinAudioEvidence(p,target.id,e.id,!!pin);return {evidence:e,source};
}
export function focusedEvidence(p,entityId,{relationships=false,archived=false}={}){
 const entity=evidenceEntities(p).find(e=>e.id===entityId);if(!entity)return [];
 const rows=new Map(),byId=new Map(p.evidence.map(e=>[e.id,e])),sourceById=new Map(p.sources.map(s=>[s.id,s]));
 const add=(key,row,reason)=>{if(!rows.has(key))rows.set(key,{...row,reasons:[]});const current=rows.get(key);if(!current.reasons.includes(reason))current.reasons.push(reason);};
 const category=e=>e.type==='note'||e.type==='quote'||e.type==='question'?'note':e.type==='image'?'image':sourceById.get(e.sourceId)?.kind==='audio'?'audio':sourceById.get(e.sourceId)?.kind==='video'?'video':'document';
 const addEvidence=(e,reason)=>{if(e&&e.id!==entityId&&(archived||!e.attributes.archived))add('e:'+e.id,{id:e.id,kind:'evidence',category:category(e),title:e.title,text:e.text,status:e.status,sourceId:e.sourceId,private:!!e.private||!!e.attributes.noteId,record:e},reason);};
 for(const e of p.evidence)if(e.attributes.statement?.personId===entityId||e.attributes.associatedEntityIds?.includes(entityId)||entity.attributes.linkedEvidenceIds?.includes(e.id)||entity.attributes.attachedAudioEvidenceIds?.includes(e.id))addEvidence(e,'Linked directly to '+entity.title);
 const claims=(p.relationshipClaims||[]).filter(c=>c.fromEvidenceId===entityId||c.toEvidenceId===entityId);
 for(const claim of claims){const title=(byId.get(claim.fromEvidenceId)?.title||'Unknown')+' '+claim.type+(claim.directed?' → ':' — ')+(byId.get(claim.toEvidenceId)?.title||'Unknown');add('c:'+claim.id,{id:claim.id,kind:'claim',category:'relationship',title,text:claim.notes||'',status:claim.certainty,record:claim},'Relationship involving '+entity.title);if(relationships){for(const id of claim.supportingEvidenceIds)addEvidence(byId.get(id),'Supports '+title);for(const id of claim.contradictingEvidenceIds)addEvidence(byId.get(id),'Contradicts '+title);for(const ci of claim.citations){const source=sourceById.get(ci.sourceId);if(source&&!source.privateNoteId){const e=p.evidence.find(e=>e.sourceId===source.id&&['image','audio','source'].includes(e.type)&&!e.attributes.noteId&&(source.kind!=='audio'||e.attributes.audioStart===undefined));if(e)addEvidence(e,'Cited by '+title);else add('s:'+source.id,{id:source.id,kind:'source',category:['audio','image','video'].includes(source.kind)?source.kind:'document',title:source.title,text:source.description||'',status:'',sourceId:source.id,record:source},'Cited by '+title);}}}}
 const included=new Set([...rows.values()].filter(r=>r.kind==='evidence').map(r=>r.id));
 for(const note of p.notes||[]){if(note.archived&&!archived)continue;const direct=note.links.some(l=>l.evidenceId===entityId),indirect=relationships&&note.links.some(l=>included.has(l.evidenceId));if(!direct&&!indirect)continue;const reason=direct?'Note linked to '+entity.title:'Note linked to associated relationship evidence';add('n:'+note.id,{id:note.id,kind:'note',category:'note',title:note.title,text:note.text,status:'',private:true,record:note},reason);for(const id of note.audioSourceIds){const source=sourceById.get(id);if(source)add('v:'+id,{id,kind:'voice',category:'audio',title:note.audioSourceIds.length===1?note.title:source.title,text:note.audioSourceIds.length===1?source.title:note.title,status:'',private:true,sourceId:id,noteId:note.id,record:source},'Private voice note · '+note.title);}}
 return [...rows.values()];
}
export function validateEvidenceAssociations(p){
 const ids=new Set(evidenceEntities(p).map(e=>e.id));for(const e of p.evidence){for(const key of ['associatedEntityIds','attachedAudioEvidenceIds','pinnedAudioEvidenceIds']){const values=e.attributes?.[key];if(values===undefined)continue;if(!Array.isArray(values)||values.length>100||new Set(values).size!==values.length||values.some(id=>typeof id!=='string'||id===e.id||!(key==='associatedEntityIds'?ids.has(id):p.evidence.some(a=>a.id===id&&audioRecord(p,a)))))throw Error('Invalid evidence associations or audio pins.');}if(e.attributes?.pinnedAudioEvidenceIds?.some(id=>!audioEvidenceFor(p,e.id).some(a=>a.id===id)))throw Error('Missing pinned audio association.');}
}
