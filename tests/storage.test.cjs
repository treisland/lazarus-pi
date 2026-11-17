const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),os=require('node:os'),path=require('node:path'),{Store}=require('../electron/storage.cjs');
async function fixture(t){const dir=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-unit-'));const store=new Store();t.after(()=>store.release());const {sampleProject}=await import('../src/core.mjs');const p=sampleProject();await store.attach(dir,p.id);return {dir,store,p};}
test('serialized saves preserve current and recovery state',async t=>{const {dir,store,p}=await fixture(t);await store.save(p);p.title='Updated';await store.save(p);assert.equal((await store.load(dir)).title,'Updated');assert.equal((await store.load(dir,true)).title,'The Harbor Archive');const pending=[];for(let i=0;i<4;i++)pending.push(store.save({...p,title:'Revision '+i}));await Promise.all(pending);assert.equal((await store.load(dir)).title,'Revision 3');});
test('second writer is rejected without altering project',async t=>{const {dir,store,p}=await fixture(t);await store.save(p);const other=new Store();await assert.rejects(other.attach(dir,p.id),/already open/);assert.equal((await store.load(dir)).id,p.id);});
test('portable bundle restores original source bytes and rejects modified assets',async t=>{const {dir,store,p}=await fixture(t);const asset='assets/example.txt';await fs.writeFile(path.join(dir,asset),'source text');p.sources[0].asset=asset;p.sources[0].kind='document';const file=path.join(dir,'portable.thbundle');await store.exportBundle(p,file);const b=await store.readBundle(file);assert.equal(Buffer.from(b.assets[0].data,'base64').toString(),'source text');b.assets[0].data=Buffer.from('tampered').toString('base64');await fs.writeFile(file,JSON.stringify(b));await assert.rejects(store.readBundle(file),/integrity/);});
test('portable bundle rejects traversal and missing files',async t=>{const {dir,store,p}=await fixture(t);const file=path.join(dir,'bad.thbundle');await fs.writeFile(file,JSON.stringify({format:'true-holmes-bundle',version:1,project:p,assets:[{path:'assets/../../outside',data:'',hash:''}]}));await assert.rejects(store.readBundle(file),/Unsafe/);p.sources[0].asset='assets/missing.txt';await fs.writeFile(file,JSON.stringify({format:'true-holmes-bundle',version:1,project:p,assets:[]}));await assert.rejects(store.readBundle(file),/missing/);});
test('invalid save does not replace the last valid project',async t=>{const {dir,store,p}=await fixture(t);await store.save(p);await assert.rejects(store.save({...p,cards:[{id:'invalid'}]}));assert.equal((await store.load(dir)).cards.length,5);});

test('failed atomic replacement preserves original, valid recovery and subsequent saves',async t=>{
 const {dir,store,p}=await fixture(t);await store.save(p);const original=await fs.readFile(path.join(dir,'project.json'),'utf8'),rename=fs.rename;
 fs.rename=async(from,to)=>{if(to===path.join(dir,'project.json'))throw Object.assign(Error('Injected disk replacement failure'),{code:'EIO'});return rename(from,to);};
 try{await assert.rejects(store.save({...p,title:'Must not replace original'}),/replacement failure/);}finally{fs.rename=rename;}
 assert.equal(await fs.readFile(path.join(dir,'project.json'),'utf8'),original);assert.equal((await store.load(dir,true)).title,p.title);assert(!(await fs.readdir(dir)).some(name=>name.endsWith('.tmp')));await store.save({...p,title:'Recovered next save'});assert.equal((await store.load(dir)).title,'Recovered next save');
});

test('external edits are detected and explicit recovery preserves a valid recovery copy',async t=>{const {dir,store,p}=await fixture(t);await store.save(p);p.title='Second';await store.save(p);await fs.writeFile(path.join(dir,'project.json'),'{broken');await assert.rejects(store.save(p),/changed outside/);const recovered=await store.load(dir,true);await store.save(recovered,{force:true});assert.equal((await store.load(dir)).title,'The Harbor Archive');assert.equal((await store.load(dir,true)).title,'The Harbor Archive');});
test('save snapshots cannot be mutated while queued',async t=>{const {dir,store,p}=await fixture(t);const task=store.save(p);p.title='Changed after save call';await task;assert.equal((await store.load(dir)).title,'The Harbor Archive');});
test('asset junctions cannot redirect project storage',async t=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-junction-')),outside=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-outside-'));await fs.symlink(outside,path.join(dir,'assets'),process.platform==='win32'?'junction':'dir');const s=new Store();await assert.rejects(s.attach(dir,'project'),/symbolic link/);});

test('saving a migrated alpha preserves the original document separately',async t=>{
 const {dir,store,p}=await fixture(t);const {allCards}=await import('../src/core.mjs');const legacy=structuredClone(p);legacy.schemaVersion=1;legacy.cards=allCards(p).map(c=>{delete c.evidenceId;delete c.boardId;return c;});delete legacy.evidence;delete legacy.boards;delete legacy.folders;for(const s of legacy.sections)delete s.boardId;for(const c of legacy.connections)delete c.boardId;for(const v of legacy.views){delete v.boardId;delete v.layout;}
 const original=JSON.stringify(legacy);await fs.writeFile(path.join(dir,'project.json'),original);const migrated=await store.load(dir);assert.equal(migrated.schemaVersion,3);await store.save(migrated,{force:true});assert.equal(await fs.readFile(path.join(dir,'legacy-v1.json'),'utf8'),original);assert.equal(JSON.parse(await fs.readFile(path.join(dir,'project.json'))).schemaVersion,3);
});
test('portable bundles deduplicate shared asset paths',async t=>{
 const {dir,store,p}=await fixture(t),asset='assets/shared.txt';await fs.writeFile(path.join(dir,asset),'one original');p.sources[0].asset=asset;p.sources[1].asset=asset;p.sources[0].kind=p.sources[1].kind='document';const file=path.join(dir,'shared.thbundle');await store.exportBundle(p,file);const bundle=await store.readBundle(file);assert.equal(bundle.assets.length,1);
});

test('draft imports persist and can resume without choosing a folder',async t=>{
 const {Drafts}=require('../electron/drafts.cjs');const profile=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-draft-')),store=new Store();t.after(()=>store.release());
 const {sampleProject}=await import('../src/core.mjs');const p=sampleProject(),drafts=new Drafts(store,profile);await drafts.ensure(p);assert(drafts.isManaged());assert.equal((await drafts.resume()).project.id,p.id);
});
test('saving a draft as a project preserves copied assets and clears the resume pointer',async t=>{
 const {Drafts}=require('../electron/drafts.cjs');const profile=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-draft-save-')),target=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-target-')),store=new Store();t.after(()=>store.release());
 const {sampleProject}=await import('../src/core.mjs');const p=sampleProject(),drafts=new Drafts(store,profile);await drafts.ensure(p);await fs.writeFile(path.join(store.dir,'assets','original.txt'),'evidence');p.sources[0].asset='assets/original.txt';p.sources[0].kind='document';await store.save(p);
 await drafts.saveAs(target,p);assert.equal(store.dir,target);assert.equal(await fs.readFile(path.join(target,'assets','original.txt'),'utf8'),'evidence');assert.equal(drafts.isManaged(),false);await assert.rejects(fs.stat(path.join(profile,'last-draft.json')),/ENOENT/);
});
test('failed Save As retains the original draft and its lock',async t=>{
 const {Drafts}=require('../electron/drafts.cjs');const profile=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-draft-failure-')),target=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-occupied-')),store=new Store();t.after(()=>store.release());
 const {sampleProject}=await import('../src/core.mjs');const p=sampleProject(),drafts=new Drafts(store,profile);await drafts.ensure(p);const original=store.dir;await fs.writeFile(path.join(target,'project.json'),'occupied');
 await assert.rejects(drafts.saveAs(target,p),/already contains/);assert.equal(store.dir,original);assert.equal((await store.load(original)).id,p.id);await fs.stat(store.lock);
});
test('draft identities and resume pointers cannot escape the managed draft root',async t=>{
 const {Drafts}=require('../electron/drafts.cjs');const profile=await fs.mkdtemp(path.join(os.tmpdir(),'true-holmes-draft-boundary-')),store=new Store(),drafts=new Drafts(store,profile);t.after(()=>store.release());
 await assert.rejects(drafts.ensure({id:'../outside'}),/identity/);await fs.writeFile(path.join(profile,'last-draft.json'),JSON.stringify({path:path.join(profile,'outside')}));await assert.rejects(drafts.resume(),/Invalid local draft/);
});
