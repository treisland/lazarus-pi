import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleProject,validateProject} from '../src/core.mjs';
import {folderDescendsFrom,removeFolder} from '../src/folder-navigation.mjs';
test('deleting a folder preserves descendant boards and reparents immediate children',()=>{const p=sampleProject();p.folders=[{id:'root-folder',title:'Root',parentId:null},{id:'child-folder',title:'Child',parentId:'root-folder'},{id:'grandchild',title:'Nested',parentId:'child-folder'}];p.boards[0].folderId='child-folder';assert(folderDescendsFrom(p,'grandchild','root-folder'));assert(!folderDescendsFrom(p,'root-folder','grandchild'));removeFolder(p,'child-folder');assert.equal(p.boards[0].folderId,'root-folder');assert.equal(p.folders[1].parentId,'root-folder');validateProject(p);removeFolder(p,'root-folder');assert.equal(p.boards[0].folderId,null);validateProject(p);});
