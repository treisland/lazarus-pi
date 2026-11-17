const fs=require('node:fs/promises');
const path=require('node:path');
const crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
let domain;
async function core(){return domain ||= import(pathToFileURL(path.join(__dirname,'../src/core.mjs')).href);}
async function atomicWrite(file,text){
 const tmp=file+'.'+crypto.randomUUID()+'.tmp';
 let h;
 try{h=await fs.open(tmp,'wx');await h.writeFile(text,'utf8');await h.sync();await h.close();h=null;await fs.rename(tmp,file);}
 catch(e){if(h)await h.close().catch(()=>{});await fs.unlink(tmp).catch(()=>{});throw e;}
}
class Store{
 constructor(){this.dir=null;this.lock=null;this.queue=Promise.resolve();this.projectId=null;this.fingerprint=null;}
 enqueue(fn){const next=this.queue.then(fn);this.queue=next.catch(()=>{});return next;}
 async release(){await this.queue; if(this.lock){await fs.unlink(this.lock).catch(()=>{});}this.dir=null;this.lock=null;this.projectId=null;}
 async attach(dir,projectId){
 await fs.mkdir(dir,{recursive:true});
 await fs.mkdir(path.join(dir,'assets'),{recursive:true});
 if((await fs.lstat(path.join(dir,'assets'))).isSymbolicLink())throw Error('Project assets cannot be a symbolic link or junction.');
 const lock=path.join(dir,'.true-holmes.lock');
 try{await fs.writeFile(lock,JSON.stringify({pid:process.pid,created:new Date().toISOString()}),{flag:'wx'});}
 catch(e){if(e.code!=='EEXIST')throw e;
 let existing;try{existing=JSON.parse(await fs.readFile(lock,'utf8'));}catch{throw Error('This project has an unreadable lock. Close other copies and inspect .true-holmes.lock.');}
 let active=true;try{process.kill(existing.pid,0);}catch(err){if(err.code==='ESRCH')active=false;}
 if(active)throw Error('This project is already open in another process.');
 await fs.unlink(lock);await fs.writeFile(lock,JSON.stringify({pid:process.pid}),{flag:'wx'});
 }
 await this.release();this.dir=dir;this.lock=lock;this.projectId=projectId;
 const previous=await fs.readFile(path.join(dir,'project.json')).catch(e=>{if(e.code==='ENOENT')return null;throw e;});this.fingerprint=previous?crypto.createHash('sha256').update(previous).digest('hex'):null;
 await fs.mkdir(path.join(dir,'assets'),{recursive:true});
 }
 save(p,{force=false}={}){const snapshot=structuredClone(p);return this.enqueue(async()=>{p=snapshot;
 const {validateProject}=await core();validateProject(p);if(!this.dir)throw Error('Choose a project folder first.');
 if(p.id!==this.projectId)throw Error('Project identity changed.');
 const data=JSON.stringify(p,null,2),file=path.join(this.dir,'project.json');if(Buffer.byteLength(data)>20*1024*1024)throw Error('Project exceeds the 20 MB document limit.');
 // Keep the previous valid state before replacing the current document.
 try{const old=await fs.readFile(file,'utf8');const hash=crypto.createHash('sha256').update(old).digest('hex');if(!force&&hash!==this.fingerprint)throw Error('Project changed outside this app. Reopen it before saving.');let valid=false;try{(await core()).migrateProject(JSON.parse(old));valid=true;}catch{}if(valid){if([1,2].includes(JSON.parse(old).schemaVersion)&&JSON.parse(old).schemaVersion!==p.schemaVersion)await fs.writeFile(path.join(this.dir,'legacy-v'+JSON.parse(old).schemaVersion+'.json'),old,{flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e;});await atomicWrite(path.join(this.dir,'recovery.json'),old);}}catch(e){if(e.code!=='ENOENT')throw e;}
 await atomicWrite(file,data);this.fingerprint=crypto.createHash('sha256').update(data).digest('hex');return {savedAt:new Date().toISOString()};
 });}
 async load(dir,recovery=false){
 const info=await fs.stat(path.join(dir,recovery?'recovery.json':'project.json'));if(info.size>20*1024*1024)throw Error('Project is too large.');
 const p=JSON.parse(await fs.readFile(path.join(dir,recovery?'recovery.json':'project.json'),'utf8'));return (await core()).migrateProject(p);
 }
 async assetPath(source){if(!this.dir||!source.asset)throw Error('No local asset.');
 const root=await fs.realpath(path.join(this.dir,'assets'));const target=await fs.realpath(path.join(this.dir,source.asset));
 if(root!==path.join(await fs.realpath(this.dir),'assets')||path.dirname(target)!==root)throw Error('Asset path leaves the project.');return target;
 }
 async importFile(file){
 if(!this.dir)throw Error('Save the project before importing files.');
 const ext=path.extname(file).toLowerCase(),stat=await fs.stat(file);
 if(!['.png','.jpg','.jpeg','.webp','.gif','.mp3','.wav','.ogg','.m4a','.mp4','.webm','.mov','.pdf','.txt'].includes(ext))throw Error('Unsupported file type.');
 if(stat.size>50*1024*1024)throw Error('Alpha import limit: 50 MB per file.');
 const name=crypto.randomUUID()+ext,asset='assets/'+name;await fs.copyFile(file,path.join(this.dir,asset));
 return {asset,kind:['.png','.jpg','.jpeg','.webp','.gif'].includes(ext)?'image':['.mp3','.wav','.ogg','.m4a'].includes(ext)?'audio':['.mp4','.webm','.mov'].includes(ext)?'video':'document',name:path.basename(file),bytes:stat.size};
 }
 async exportBundle(p,file){
 (await core()).validateProject(p);const assets=[];let total=0;const exported=new Set();
 for(const s of p.sources.filter(s=>s.asset)){
 if(exported.has(s.asset))continue;exported.add(s.asset);
 const data=await fs.readFile(await this.assetPath(s));total+=data.length;if(total>100*1024*1024)throw Error('Portable bundle limit: 100 MB.');
 assets.push({path:s.asset,hash:crypto.createHash('sha256').update(data).digest('hex'),data:data.toString('base64')});
 }
 const payload=JSON.stringify({format:'true-holmes-bundle',version:1,project:p,assets});if(Buffer.byteLength(payload)>150*1024*1024)throw Error('Portable bundle exceeds the 150 MB file limit.');await atomicWrite(file,payload);
 }
 async readBundle(file,{signal}={}){
 if(signal?.aborted)throw Error('Bundle opening cancelled.');const stat=await fs.stat(file);if(signal?.aborted)throw Error('Bundle opening cancelled.');if(stat.size>150*1024*1024)throw Error('Bundle too large.');
 const text=await fs.readFile(file,'utf8');if(signal?.aborted)throw Error('Bundle opening cancelled.');const b=JSON.parse(text);
 if(b.format!=='true-holmes-bundle'||b.version!==1||!Array.isArray(b.assets)||b.assets.length>5000)throw Error('Invalid bundle.');
 b.project=(await core()).migrateProject(b.project);if(Buffer.byteLength(JSON.stringify(b.project))>20*1024*1024)throw Error('Bundle project exceeds the document limit.');const seen=new Set();let size=0;
 for(const a of b.assets){if(!a||typeof a.path!=='string'||!/^assets\/[a-zA-Z0-9_.-]+$/.test(a.path)||seen.has(a.path.toLowerCase())||typeof a.data!=='string'||!a.data.match(/^[A-Za-z0-9+/]*={0,2}$/))throw Error('Unsafe asset entry.');
 if(!/\.(png|jpe?g|webp|gif|mp3|wav|ogg|m4a|mp4|webm|mov|pdf|txt)$/i.test(a.path))throw Error('Unsupported bundle asset type.');seen.add(a.path.toLowerCase());const data=Buffer.from(a.data,'base64');size+=data.length;if(size>100*1024*1024||crypto.createHash('sha256').update(data).digest('hex')!==a.hash)throw Error('Bundle asset integrity failed.');}
 for(const s of b.project.sources)if(s.asset&&!seen.has(s.asset.toLowerCase()))throw Error('Bundle is missing an asset.');
 return b;
 }
}
module.exports={Store,atomicWrite};
