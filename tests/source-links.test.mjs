import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleProject,reuseEvidence} from '../src/core.mjs';
import {sourceBacklinks} from '../src/source-links.mjs';
test('source backlinks retain all appearances while deduplicating canonical evidence and include cited relationships',()=>{const p=sampleProject(),e=p.evidence[0],sourceId=e.citations[0].sourceId;p.boards.push({id:'other-board',title:'Other',folderId:null});reuseEvidence(p,e.id,'other-board');const links=sourceBacklinks(p,sourceId);assert.equal(links.evidence.find(item=>item.id===e.id).placements.length,2);assert.equal(links.evidence.filter(item=>item.id===e.id).length,1);assert(links.connections.some(c=>c.label==='contradicts'));assert.deepEqual(sourceBacklinks(p,'missing'),{evidence:[],connections:[]});});
