const fs=require('node:fs/promises');
const path=require('node:path');
const {Store,atomicWrite}=require('./storage.cjs');

// Unsaved imports live in a recoverable local draft, never in a user-picked folder.
class Drafts {
 constructor(store,profile){this.store=store;this.root=path.join(profile,'drafts');this.pointer=path.join(profile,'last-draft.json');}
 isManaged(){return !!this.store.dir&&path.dirname(this.store.dir)===this.root;}
 async clear(){await fs.unlink(this.pointer).catch(e=>{if(e.code!=='ENOENT')throw e;});}
 async ensure(project){
  if(typeof project?.id!=='string'||!/^[a-zA-Z0-9_-]{1,160}$/.test(project.id))throw Error('Invalid draft identity.');
  if(this.store.dir&&this.store.projectId===project.id)return;
  const dir=path.join(this.root,project.id);
  await this.store.attach(dir,project.id);await this.store.save(project);
  await atomicWrite(this.pointer,JSON.stringify({path:dir}));
 }
 async resume(){
  let metadata;try{metadata=JSON.parse(await fs.readFile(this.pointer,'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}
  if(typeof metadata.path!=='string'||path.dirname(metadata.path)!==this.root)throw Error('Invalid local draft location.');
  let project;try{project=await this.store.load(metadata.path);}catch{project=await this.store.load(metadata.path,true);}
  if(this.store.dir!==metadata.path)await this.store.attach(metadata.path,project.id);
  return {project,path:metadata.path,isDraft:true};
 }
 async saveAs(dir,project){
  if(await fs.stat(path.join(dir,'project.json')).catch(()=>null))throw Error('This folder already contains a project. Choose an empty project folder.');
  await this.store.queue;
  const next=new Store();await next.attach(dir,project.id);
  try{
   const assets=new Set(project.sources.map(s=>s.asset).filter(Boolean));
   for(const asset of assets)await fs.copyFile(await this.store.assetPath({asset}),path.join(dir,asset),fs.constants.COPYFILE_EXCL);
   await next.save(project);
   await this.store.release();
   Object.assign(this.store,{dir:next.dir,lock:next.lock,projectId:next.projectId,fingerprint:next.fingerprint,queue:next.queue});
   next.lock=null;
   await this.clear();
   return {path:dir,isDraft:false};
  }catch(e){await next.release();throw e;}
 }
}
module.exports={Drafts};
