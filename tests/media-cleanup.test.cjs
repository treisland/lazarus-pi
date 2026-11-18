const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path');
const {Store}=require('../electron/storage.cjs'),{previewCleanup,purgeCleanup}=require('../electron/media-cleanup.cjs');
test('purge removes only selected unused copied files; shared references, originals, recovery and stale reviews are protected',async()=>{
 const {sampleProject,validateProject}=await import('../src/core.mjs'),root=await fs.mkdtemp(path.join(os.tmpdir(),'th-cleanup-')),store=new Store(),p=sampleProject();
 try{
  await store.attach(root,p.id);const used={id:crypto.randomUUID(),title:'Used',kind:'image',asset:'assets/shared.png'},shared={...used,id:crypto.randomUUID(),title:'Unused alias'},unused={id:crypto.randomUUID(),title:'Unused copy',kind:'image',asset:'assets/unused.png'},linked={id:crypto.randomUUID(),title:'External original',kind:'image',linked:true};p.sources.push(used,shared,unused,linked);p.evidence[0].attributes.portraitSourceId=used.id;
  for(const name of ['shared.png','unused.png','orphan.png'])await fs.writeFile(path.join(root,'assets',name),'test bytes');await store.save(p);
  const links={linkedPaths:[path.join(root,'assets','linked-original.png')]};await fs.writeFile(links.linkedPaths[0],'original bytes');const blocked=await previewCleanup(store,p);assert.equal(blocked.files.length,0);assert(blocked.warnings.length);const review=await previewCleanup(store,p,links);assert.deepEqual(review.files.map(f=>f.asset).sort(),['assets/orphan.png','assets/unused.png']);await assert.rejects(purgeCleanup(store,p,review,['assets/shared.png'],links));
  const result=await purgeCleanup(store,p,review,['assets/unused.png'],links);assert.deepEqual(result.removed,['assets/unused.png']);assert.equal(result.failed.length,0);assert(!result.project.sources.some(s=>s.id===unused.id));assert(result.project.sources.some(s=>s.id===linked.id));await fs.access(path.join(root,'assets/shared.png'));assert.equal(await fs.readFile(links.linkedPaths[0],'utf8'),'original bytes');await fs.access(path.join(root,'assets/orphan.png'));assert.equal(JSON.stringify(await store.load(root,true)),JSON.stringify(result.project));validateProject(result.project);await assert.rejects(purgeCleanup(store,p,review,['assets/orphan.png'],links));
  const next=await previewCleanup(store,result.project,links);await fs.appendFile(path.join(root,'assets/orphan.png'),'changed');await assert.rejects(purgeCleanup(store,result.project,next,['assets/orphan.png'],links));await fs.access(path.join(root,'assets/orphan.png'));
 }finally{await store.release();await fs.rm(root,{recursive:true,force:true});}
});
test('a failed project commit or external edit prevents physical file removal',async()=>{
 const {sampleProject}=await import('../src/core.mjs'),root=await fs.mkdtemp(path.join(os.tmpdir(),'th-cleanup-fault-')),store=new Store(),p=sampleProject(),rename=fs.rename,links={linkedPaths:[]};
 try{
  await store.attach(root,p.id);await fs.writeFile(path.join(root,'assets/orphan.png'),'keep these bytes');await store.save(p);const review=await previewCleanup(store,p),before=await fs.readFile(path.join(root,'project.json'),'utf8');
  fs.rename=async(from,to)=>{if(to===path.join(root,'project.json'))throw Object.assign(Error('Simulated replacement failure'),{code:'EIO'});return rename(from,to);};
  await assert.rejects(purgeCleanup(store,p,review,['assets/orphan.png'],links),/replacement failure/);fs.rename=rename;assert.equal(await fs.readFile(path.join(root,'project.json'),'utf8'),before);assert.equal(await fs.readFile(path.join(root,'assets/orphan.png'),'utf8'),'keep these bytes');
  await fs.writeFile(path.join(root,'project.json'),JSON.stringify({...p,title:'Changed externally'}));await assert.rejects(purgeCleanup(store,p,review,['assets/orphan.png'],links),/Project changed/);await fs.access(path.join(root,'assets/orphan.png'));
 }finally{fs.rename=rename;await store.release();await fs.rm(root,{recursive:true,force:true});}
});
