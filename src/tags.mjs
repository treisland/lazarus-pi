import {evidenceType} from './people.mjs';
const uid=()=>crypto.randomUUID();
export const tagKey=name=>String(name).normalize('NFKC').trim().toLocaleLowerCase('en-US');
export function initializeTags(p){
 if(!p.tags)p.tags=[];
 for(const e of p.evidence){
  if(e.tagIds!==undefined)continue;e.tagIds=[];
  // Old tags were unconstrained free text. Keep a compound string intact rather than guessing delimiters.
  const legacyText=(e.tags||'').trim();if(!legacyText)continue;
  let t=p.tags.find(t=>tagKey(t.legacyText||t.name)===tagKey(legacyText));
  if(!t){let name=legacyText.length>200?legacyText.slice(0,160)+'… (legacy)':legacyText;const base=name;let n=2;while(p.tags.some(t=>tagKey(t.name)===tagKey(name)))name=base.slice(0,185)+' ('+(n++)+')';t={id:uid(),name,legacyText,color:'#247665',description:'Imported legacy tag text; original text is retained on the evidence.',archived:false,createdAt:new Date().toISOString()};p.tags.push(t);}
  e.tagIds=[t.id];
 }
 return p;
}
export function validateTags(p,identities=new Set()){
 const caseIds=validateRegistry(p.tags,identities);
 const localIds=validateRegistry(p.cardTags,new Set([...identities,...caseIds]));
 const canonical=[...p.evidence,...p.sources];
 if(canonical.some(record=>Object.hasOwn(record,'cardTagIds')))throw Error('Card-only tag assignments belong on placements.');
 validateAssignments(canonical,'tagIds',caseIds);
 validateAssignments(p.cards,'cardTagIds',localIds);
}
function validateRegistry(registry,identities){
 if(registry!==undefined&&(!Array.isArray(registry)||registry.length>5000))throw Error('Invalid tags.');
 const names=new Set(),ids=new Set();
 for(const t of registry||[]){const key=tagKey(t?.name||'');if(!t||typeof t.name!=='string'||typeof t.id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(t.id)||identities.has(t.id)||ids.has(t.id)||!key||t.name.length>200||t.name!==t.name.trim()||names.has(key)||!/^#[a-fA-F0-9]{6}$/.test(t.color)||typeof t.description!=='string'||t.description.length>2000||(t.legacyText!==undefined&&(typeof t.legacyText!=='string'||t.legacyText.length>2000))||typeof t.archived!=='boolean'||!Number.isFinite(Date.parse(t.createdAt)))throw Error('Invalid tag definition.');ids.add(t.id);names.add(key);}
 return ids;
}
function validateAssignments(records,property,ids){
 for(const record of records){const values=record[property];if(values!==undefined&&(!Array.isArray(values)||values.length>5000||new Set(values).size!==values.length||values.some(id=>!ids.has(id))))throw Error('Invalid tag assignment.');}
}
export function createTag(p,name,details={}){
 initializeTags(p);return createIn(p.tags,name,details);
}
function createIn(registry,name,details){
 name=String(name).trim();if(!name||name.length>200)throw Error('Tag names must contain 1–200 characters.');
 if(registry.some(t=>tagKey(t.name)===tagKey(name)))throw Error('A tag with that name already exists.');
 if(registry.length>=5000)throw Error('This tag registry is full.');
 const t={id:uid(),name,color:details.color??'#247665',description:details.description??'',archived:details.archived??false,createdAt:new Date().toISOString()};checkDetails(t);registry.push(t);return t;
}
function checkDetails(t){if(!/^#[a-fA-F0-9]{6}$/.test(t.color)||typeof t.description!=='string'||t.description.length>2000||typeof t.archived!=='boolean')throw Error('Invalid tag details.');}
function editIn(registry,id,changes){const t=registry.find(t=>t.id===id);if(!t)throw Error('Tag not found.');const name=(changes.name??t.name).trim();if(!name||name.length>200||registry.some(x=>x.id!==id&&tagKey(x.name)===tagKey(name)))throw Error('Choose a unique tag name (1–200 characters).');const next={...t,name,color:changes.color??t.color,description:changes.description??t.description,archived:changes.archived??t.archived};checkDetails(next);Object.assign(t,next);}
function assignIn(registry,records,property,recordIds,tagId,add){
 if(!registry.some(t=>t.id===tagId))throw Error('Tag not found.');
 for(const record of records.filter(item=>recordIds.includes(item.id))){const values=record[property]||[];record[property]=add?[...new Set([...values,tagId])]:values.filter(id=>id!==tagId);}
}
function replaceTag(records,property,from,to){
 for(const record of records)if(record[property]?.includes(from))record[property]=[...new Set(record[property].flatMap(id=>id===from?(to?[to]:[]):[id]))];
}
function mergeIn(registry,records,property,from,to){
 if(from===to||!registry.some(t=>t.id===from)||!registry.some(t=>t.id===to))throw Error('Choose a different destination tag.');
 replaceTag(records,property,from,to);
 return registry.filter(t=>t.id!==from);
}
export function editTag(p,id,changes){editIn(p.tags,id,changes);}
export function assignTags(p,ids,tagId,add=true){initializeTags(p);assignIn(p.tags,p.evidence,'tagIds',ids,tagId,add);}
export function assignSourceTags(p,ids,tagId,add=true){initializeTags(p);assignIn(p.tags,p.sources,'tagIds',ids,tagId,add);}
export function mergeTags(p,from,to){p.tags=mergeIn(p.tags,[...p.evidence,...p.sources],'tagIds',from,to);}
export function deleteTag(p,id){replaceTag([...p.evidence,...p.sources],'tagIds',id);p.tags=p.tags.filter(t=>t.id!==id);}
export const tagUsage=(p,id)=>[...p.evidence,...p.sources].filter(e=>e.tagIds?.includes(id)).length;
export function createCardTag(p,name,details={}){return createIn(p.cardTags??=[],name,details);}
export function editCardTag(p,id,changes){editIn(p.cardTags||[],id,changes);}
export function assignCardTags(p,ids,tagId,add=true){assignIn(p.cardTags||[],p.cards,'cardTagIds',ids,tagId,add);}
export function mergeCardTags(p,from,to){p.cardTags=mergeIn(p.cardTags||[],p.cards,'cardTagIds',from,to);}
export function deleteCardTag(p,id){replaceTag(p.cards,'cardTagIds',id);p.cardTags=(p.cardTags||[]).filter(tag=>tag.id!==id);}
export const cardTags=(p,card)=> (card.cardTagIds||[]).map(id=>p.cardTags?.find(t=>t.id===id)).filter(Boolean);
export const cardTagUsage=(p,id)=>p.cards.filter(card=>card.cardTagIds?.includes(id)).length;
export function matchesTags(e,f={}){const ids=e.tagIds||[],include=f.include||[],exclude=f.exclude||[];return (!f.type||evidenceType(e)===f.type)&&(!f.status||e.status===f.status)&&(!f.privacy||(f.privacy==='private'?e.private:!e.private))&&(!f.dateFrom||(e.attributes?.dateEnd||e.attributes?.dateStart||'')>=f.dateFrom)&&(!f.dateTo||(e.attributes?.dateStart||'9999')<=f.dateTo)&&(!f.untagged||ids.length===0)&&!exclude.some(id=>ids.includes(id))&&(!include.length||(f.match==='all'?include.every(id=>ids.includes(id)):include.some(id=>ids.includes(id))));}
export const evidenceTags=(p,e)=> (e.tagIds||[]).map(id=>p.tags?.find(t=>t.id===id)).filter(Boolean);
