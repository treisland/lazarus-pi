const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const {atomicWrite}=require('./storage.cjs');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const domain=()=>import(pathToFileURL(path.join(__dirname,'../src/evidence-lifecycle.mjs')).href);
async function savedSnapshot(store,p){
 if(!store.dir||store.projectId!==p.id)throw Error('Reopen this project before cleanup.');
 const bytes=await fs.readFile(path.join(store.dir,'project.json'));
 if(hash(bytes)!==store.fingerprint||JSON.stringify(JSON.parse(bytes))!==JSON.stringify(p))throw Error('Project changed. Save and review unused media again.');
 return hash(bytes);
}
async function candidates(store,p,options={}){
 const {sourceUsage}=await domain(),root=path.join(await fs.realpath(store.dir),'assets');
 if((await fs.lstat(root)).isSymbolicLink()||await fs.realpath(root)!==root)throw Error('Project assets cannot be a symbolic link or junction.');
 // A linked original may itself live inside assets. Never infer ownership from its folder.
 if(options.unresolvedLinked||p.sources.some(s=>s.linked)&&!Array.isArray(options.linkedPaths))return [];
 const linked=new Set(await Promise.all((options.linkedPaths||[]).map(async file=>(await fs.realpath(file).catch(()=>path.resolve(file))).toLowerCase())));
 const result=[];
 for(const entry of await fs.readdir(root,{withFileTypes:true})){
  if(!entry.isFile()||!/^[-\w.]+\.(png|jpe?g|webp|gif|mp3|wav|ogg|m4a|mp4|webm|mov|pdf|txt)$/i.test(entry.name))continue;
  const asset='assets/'+entry.name,sources=p.sources.filter(s=>s.asset?.toLowerCase()===asset.toLowerCase());
  if(sources.some(s=>s.linked||sourceUsage(p,s.id).length||
   p.materialProviders?.some(link=>link.kind==='source'&&link.materialId===s.id)||
   p.gumshoeJobs?.jobs.some(job=>job.resources.some(resource=>resource.kind==='source'&&resource.value===s.id))))continue;
  const file=await store.assetPath({asset}),stat=await fs.lstat(file);if(!stat.isFile()||stat.isSymbolicLink()||linked.has(file.toLowerCase()))continue;
  result.push({asset,title:sources.map(s=>s.title).join(' / ')||entry.name,sourceIds:sources.map(s=>s.id),bytes:stat.size,mtime:stat.mtimeMs});
 }
 return result;
}
async function previewCleanup(store,p,options={}){return store.enqueue(async()=>({token:crypto.randomUUID(),projectId:p.id,dir:store.dir,fingerprint:await savedSnapshot(store,p),warnings:options.unresolvedLinked||p.sources.some(s=>s.linked)&&!Array.isArray(options.linkedPaths)?['Locate or relink unavailable linked sources before cleaning up copied media.']:[],files:await candidates(store,p,options)}));}
async function purgeCleanup(store,p,review,assets,options={}){return store.enqueue(async()=>{
 if(!review||review.projectId!==p.id||review.dir!==store.dir||!Array.isArray(assets)||!assets.length||new Set(assets).size!==assets.length)throw Error('Review unused media before purging.');
 if(await savedSnapshot(store,p)!==review.fingerprint)throw Error('Project changed. Review unused media again.');
 const live=await candidates(store,p,options),selected=assets.map(asset=>{const before=review.files.find(f=>f.asset===asset),now=live.find(f=>f.asset===asset);if(!before||!now||before.bytes!==now.bytes||before.mtime!==now.mtime||JSON.stringify(before.sourceIds)!==JSON.stringify(now.sourceIds))throw Error('Media changed. Review unused media again.');return now;});
 const next=structuredClone(p),removedIds=new Set(selected.flatMap(f=>f.sourceIds));next.sources=next.sources.filter(s=>!removedIds.has(s.id));next.updatedAt=new Date().toISOString();next.revision=(next.revision||0)+1;
 const {validateProject}=await import(pathToFileURL(path.join(__dirname,'../src/core.mjs')).href);validateProject(next);
 const data=JSON.stringify(next,null,2);
 // Commit a valid document and recovery boundary before deleting any bytes.
 // A crash can leave unused files behind, but cannot leave live references to deleted files.
 await atomicWrite(path.join(store.dir,'recovery.json'),data);
 await atomicWrite(path.join(store.dir,'project.json'),data);store.fingerprint=hash(data);
 const removed=[],failed=[];
 for(const f of selected){try{const file=await store.assetPath(f),stat=await fs.lstat(file);if(!stat.isFile()||stat.isSymbolicLink()||stat.size!==f.bytes||stat.mtimeMs!==f.mtime)throw Error('File changed during cleanup');await fs.unlink(file);removed.push(f.asset);}catch(e){failed.push({asset:f.asset,error:e.message});}}
 return {project:next,removed,failed};
 });}
module.exports={previewCleanup,purgeCleanup};
