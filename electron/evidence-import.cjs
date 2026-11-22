const fs=require('node:fs/promises'),path=require('node:path'),crypto=require('node:crypto');
const {boundedRead}=require('./presentation-media.cjs');
const {atomicWrite}=require('./storage.cjs');
const {VIDEO_LIMIT}=require('./local-media.cjs');
async function hashFile(file){const hash=crypto.createHash('sha256');let length=0;for await(const chunk of require('node:fs').createReadStream(file)){length+=chunk.length;if(length>VIDEO_LIMIT)throw Error('Video exceeds 2 GB.');hash.update(chunk);}return hash.digest('hex');}
const extensions={'.png':'image','.jpg':'image','.jpeg':'image','.webp':'image','.gif':'image','.mp3':'audio','.wav':'audio','.ogg':'audio','.m4a':'audio','.mp4':'video','.webm':'video','.mov':'video','.pdf':'document','.txt':'document'};
async function importEvidenceFiles(store,project,items,{imageOrigin}={}){
 if(!Array.isArray(items)||items.length>64)throw Error('Import up to 64 files at a time.');
 const privateSourceIds=imageOrigin?(await import('../src/card-attachments.mjs')).privateAttachmentSourceIds(project):new Set();
 const results=[],available=[...project.sources],hashes=new Map();let total=0,smallTotal=0;
 for(const item of items){const name=String(item?.name||'Untitled file').slice(0,255);try{
  if(item.error)throw Error(String(item.error));const ext=path.extname(name).toLowerCase(),kind=extensions[ext];if(!kind)throw Error('Unsupported file type.');
  let data,size,large=false;if(item.path){if(typeof item.path!=='string'||!path.isAbsolute(item.path))throw Error('Drop an actual local file.');const stat=await fs.stat(item.path);if(!stat.isFile())throw Error('Folders cannot be imported as evidence.');size=stat.size;large=kind==='video'&&size>50*1024*1024;if(size>(kind==='video'?VIDEO_LIMIT:50*1024*1024))throw Error(kind==='video'?'Video exceeds 2 GB.':'File exceeds 50 MB.');}else{if(!(item.bytes instanceof Uint8Array))throw Error('Clipboard file is unavailable.');data=Buffer.from(item.bytes);size=data.length;if(size>50*1024*1024)throw Error('Clipboard file exceeds 50 MB. Drop a local video file to import up to 2 GB.');}
  if(total+size>4*1024*1024*1024)throw Error('Video batch exceeds 4 GB.');if(!large&&smallTotal+size>100*1024*1024)throw Error('Small-file batch exceeds 100 MB.');total+=size;if(!large)smallTotal+=size;
  if(!large&&!data)data=await boundedRead(item.path,50*1024*1024);const hash=large?await hashFile(item.path):crypto.createHash('sha256').update(data).digest('hex');let source,matchingAsset;
  const origin=kind==='image'?imageOrigin:undefined;
  for(const candidate of available.filter(s=>s.asset&&s.kind===kind)){let match=hashes.get(candidate.id);if(match===undefined){try{const file=await store.assetPath(candidate),stat=await fs.stat(file);if(stat.size!==size)continue;match=await hashFile(file);hashes.set(candidate.id,match);}catch{continue;}}
   if(match===hash){
    if(origin){
     if(candidate.privateNoteId||candidate.gumshoeJobPrivate)continue;
     if(candidate.url!==origin.url||candidate.imagePageURL!==origin.pageUrl){
      if(!privateSourceIds.has(candidate.id))matchingAsset??=candidate.asset;
      continue;
     }
    }
    source=candidate;
    break;
   }}
  if(!source){const asset=matchingAsset||'assets/'+crypto.randomUUID()+ext;if(large){const target=path.join(store.dir,asset);try{await fs.copyFile(item.path,target);if((await fs.stat(target)).size!==size||await hashFile(target)!==hash)throw Error('The video changed during import. Retry the drop.');}catch(e){await fs.unlink(target).catch(()=>{});throw e;}}else if(!matchingAsset)await atomicWrite(path.join(store.dir,asset),data);source={id:crypto.randomUUID(),title:origin?.title||name.slice(0,200),fileName:origin?.originalName||name,asset,kind,url:origin?.url||'',description:'',author:'',date:'',...(origin?.pageUrl?{imagePageURL:origin.pageUrl}:{})};available.push(source);hashes.set(source.id,hash);}
  results.push({name,source});
 }catch(e){results.push({name,error:e.message});}}
 return results;
}
module.exports={importEvidenceFiles};
