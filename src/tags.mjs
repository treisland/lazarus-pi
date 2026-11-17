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
 if(p.tags===undefined){if(p.evidence.some(e=>e.tagIds?.length))throw Error('Missing tag registry.');return;}
 if(!Array.isArray(p.tags)||p.tags.length>5000)throw Error('Invalid tags.');const names=new Set(),ids=new Set();
 for(const t of p.tags){const key=tagKey(t?.name||'');if(!t||typeof t.id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(t.id)||identities.has(t.id)||ids.has(t.id)||!key||t.name.length>200||t.name!==t.name.trim()||names.has(key)||!/^#[a-fA-F0-9]{6}$/.test(t.color)||typeof t.description!=='string'||t.description.length>2000||(t.legacyText!==undefined&&(typeof t.legacyText!=='string'||t.legacyText.length>2000))||typeof t.archived!=='boolean'||!Number.isFinite(Date.parse(t.createdAt)))throw Error('Invalid tag definition.');ids.add(t.id);names.add(key);}
 for(const e of p.evidence)if(e.tagIds!==undefined&&(!Array.isArray(e.tagIds)||e.tagIds.length>5000||new Set(e.tagIds).size!==e.tagIds.length||e.tagIds.some(id=>!ids.has(id))))throw Error('Invalid tag assignment.');
}
export function createTag(p,name,details={}){
 initializeTags(p);name=String(name).trim();if(!name||name.length>200)throw Error('Tag names must contain 1–200 characters.');
 if(p.tags.some(t=>tagKey(t.name)===tagKey(name)))throw Error('A tag with that name already exists.');
 const t={id:uid(),name,color:details.color??'#247665',description:details.description??'',archived:details.archived??false,createdAt:new Date().toISOString()};checkDetails(t);p.tags.push(t);return t;
}
function checkDetails(t){if(!/^#[a-fA-F0-9]{6}$/.test(t.color)||typeof t.description!=='string'||t.description.length>2000||typeof t.archived!=='boolean')throw Error('Invalid tag details.');}
export function editTag(p,id,changes){const t=p.tags.find(t=>t.id===id);if(!t)throw Error('Tag not found.');const name=(changes.name??t.name).trim();if(!name||name.length>200||p.tags.some(x=>x.id!==id&&tagKey(x.name)===tagKey(name)))throw Error('Choose a unique tag name (1–200 characters).');const next={...t,name,color:changes.color??t.color,description:changes.description??t.description,archived:changes.archived??t.archived};checkDetails(next);Object.assign(t,next);}
export function assignTags(p,evidenceIds,tagId,add=true){initializeTags(p);if(!p.tags.some(t=>t.id===tagId))throw Error('Tag not found.');for(const e of p.evidence.filter(e=>evidenceIds.includes(e.id)))e.tagIds=add?[...new Set([...e.tagIds,tagId])]:e.tagIds.filter(id=>id!==tagId);}
export function mergeTags(p,from,to){if(from===to||!p.tags.some(t=>t.id===from)||!p.tags.some(t=>t.id===to))throw Error('Choose a different destination tag.');for(const e of p.evidence)e.tagIds=[...new Set((e.tagIds||[]).map(id=>id===from?to:id))];p.tags=p.tags.filter(t=>t.id!==from);}
export function deleteTag(p,id){for(const e of p.evidence)e.tagIds=(e.tagIds||[]).filter(x=>x!==id);p.tags=p.tags.filter(t=>t.id!==id);}
export const tagUsage=(p,id)=>p.evidence.filter(e=>e.tagIds?.includes(id)).length;
export function matchesTags(e,f={}){const ids=e.tagIds||[],include=f.include||[],exclude=f.exclude||[];return (!f.type||e.type===f.type)&&(!f.status||e.status===f.status)&&(!f.privacy||(f.privacy==='private'?e.private:!e.private))&&(!f.dateFrom||(e.attributes?.dateEnd||e.attributes?.dateStart||'')>=f.dateFrom)&&(!f.dateTo||(e.attributes?.dateStart||'9999')<=f.dateTo)&&(!f.untagged||ids.length===0)&&!exclude.some(id=>ids.includes(id))&&(!include.length||(f.match==='all'?include.every(id=>ids.includes(id)):include.some(id=>ids.includes(id))));}
export const evidenceTags=(p,e)=> (e.tagIds||[]).map(id=>p.tags?.find(t=>t.id===id)).filter(Boolean);
