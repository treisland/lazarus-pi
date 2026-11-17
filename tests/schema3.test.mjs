import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {sampleProject,migrateProject,validateProject} from '../src/core.mjs';
const {Store}=createRequire(import.meta.url)('../electron/storage.cjs');
function oldProject(){const p=sampleProject();p.schemaVersion=2;for(const key of ['tags','bookmarks','junctions','research'])delete p[key];p.evidence.forEach(e=>delete e.tagIds);p.evidence[0].tags='Witness, disputed';return p;}
test('schema2 upgrade initializes required registries without mutating original or changing reference identities',()=>{const old=oldProject(),original=structuredClone(old),p=migrateProject(old);assert.deepEqual(old,original);assert.equal(p.schemaVersion,3);assert.equal(p.tags[0].name,'Witness, disputed');assert.deepEqual(p.cards,old.cards);assert.deepEqual(p.sources,old.sources);assert.deepEqual(p.junctions,[]);assert.deepEqual(migrateProject(p),p);validateProject(p);});
test('schema3 rejects incomplete registries, collisions and malformed legacy extensions',()=>{for(const edit of [p=>delete p.bookmarks,p=>delete p.evidence[0].tagIds,p=>p.research=null,p=>p.tags.push({id:p.cards[0].id,name:'Collision',color:'#247665',description:'',archived:false,createdAt:new Date().toISOString()})]){const p=sampleProject();edit(p);assert.throws(()=>validateProject(p));}const old=oldProject();old.bookmarks=null;assert.throws(()=>migrateProject(old));});
test('first schema2 upgrade save retains original bytes and recoverable legacy data',async t=>{const dir=await fs.mkdtemp(path.join(os.tmpdir(),'th-schema3-')),store=new Store();t.after(async()=>{await store.release();await fs.rm(dir,{recursive:true,force:true});});const old=oldProject(),bytes=JSON.stringify(old);await fs.writeFile(path.join(dir,'project.json'),bytes);const p=await store.load(dir);await store.attach(dir,p.id);await store.save(p);assert.equal(await fs.readFile(path.join(dir,'legacy-v2.json'),'utf8'),bytes);assert.equal((await store.load(dir,true)).schemaVersion,3);const file=path.join(dir,'upgrade.thbundle');await store.exportBundle(p,file);assert.deepEqual((await store.readBundle(file)).project,p);});
