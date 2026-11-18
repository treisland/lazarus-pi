const fs=require('node:fs/promises'),crypto=require('node:crypto');
const {renderApprovedMedia,boundedRead}=require('./presentation-media.cjs');
const cache=new Map(),checks=new Map();let cachedBytes=0;
async function verifySource(file,expectedHash,signal){const key=file+'|'+expectedHash;if(signal?.aborted)throw Error('Media preparation cancelled.');let pending=checks.get(key);if(!pending){if(checks.size>=8)throw Error('Media verification is busy. Retry shortly.');pending=boundedRead(file).then(bytes=>{if(crypto.createHash('sha256').update(bytes).digest('hex')!==expectedHash)throw Error('Media changed; review and approve it again.');}).finally(()=>checks.delete(key));checks.set(key,pending);}await pending;if(signal?.aborted)throw Error('Media preparation cancelled.');}
function sourcePrivate(project,id){return !!project.sources.find(s=>s.id===id)?.privateNoteId||project.evidence.some(e=>e.sourceId===id&&e.private);}
async function prepareMedia(project,projection,viewId,sourcePath,tempRoot,{signal}={}){
 const {statementSourceIds}=await import('../src/investigation-claims.mjs'),restricted=statementSourceIds(project);
 let payloadBytes=0;for(const target of projection.cards){if(target.image){if(payloadBytes+target.image.length>100*1024*1024){delete target.image;target.imageApproved=false;target.imageError='View media exceeds the 100 MB delivery budget. Split this view.';}else payloadBytes+=target.image.length;}}
 const reserve=data=>{if(payloadBytes+data.length>100*1024*1024)throw Error('View media budget exceeded.');payloadBytes+=data.length;};
 const prepare=async(source,expectedHash,kind,start=0,end=300)=>{if(!source||source.kind!==kind||restricted.has(source.id)||sourcePrivate(project,source.id))throw Error('Media is unavailable or attached to private research.');if(!/^[a-f0-9]{64}$/.test(expectedHash||''))throw Error('Review and approve the current media source.');const file=await sourcePath(source);await verifySource(file,expectedHash,signal);const key=[expectedHash,kind,start,end].join('|');if(cache.has(key))return cache.get(key);const rendered=await renderApprovedMedia({file,expectedHash,kind,start,end,tempRoot,signal});await verifySource(file,expectedHash,signal);if(!cache.has(key)&&rendered.data.length<=100*1024*1024){while(cachedBytes+rendered.data.length>100*1024*1024&&cache.size){const first=cache.keys().next().value;cachedBytes-=cache.get(first).data.length;cache.delete(first);}cache.set(key,rendered);cachedBytes+=rendered.data.length;}return rendered;};
 for(const target of projection.cards.filter(c=>c.mediaKind)){
 const placement=project.cards.find(c=>c.id===target.id),e=project.evidence.find(e=>e.id===placement?.evidenceId),source=project.sources.find(s=>s.id===e?.sourceId);
 if(!target.mediaApproved){target.mediaError='Media not approved for audience delivery.';continue;}
 try{const rendered=await prepare(source,e.audienceMediaHash,target.mediaKind,target.mediaStart,target.mediaEnd);reserve(rendered.data);target.media=rendered.data;target.mediaStart=0;target.mediaEnd=rendered.end;}catch(error){if(signal?.aborted)throw Error('Audience export cancelled.');target.mediaApproved=false;target.mediaError=/busy|queue/.test(error.message)?'Media preparation is busy. Retry this view shortly.':'Media unavailable, private, changed or unsupported. Review and approve the source again.';}
 }
 const n=project.views.find(v=>v.id===viewId)?.narration;
 if(n?.approved){try{const rendered=await prepare(project.sources.find(s=>s.id===n.sourceId),n.hash,'audio',n.start,n.end);reserve(rendered.data);projection.narration={data:rendered.data,start:0,end:rendered.end,delay:n.delay,volume:n.volume,autoplay:!!n.autoplay};}catch{if(signal?.aborted)throw Error('Audience export cancelled.');projection.narrationError='Narration unavailable, private, changed or unsupported. Review its approval.';}}
 return projection;
}
module.exports={prepareMedia,sourcePrivate};
