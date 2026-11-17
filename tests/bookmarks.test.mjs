import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleProject,removeCard} from '../src/core.mjs';
import {createBookmark,validateBookmarks} from '../src/bookmarks.mjs';
test('bookmarks capture board, evidence appearance and independent viewport',()=>{
 const p=sampleProject(),viewport={x:20,y:30,zoom:.8},b=createBookmark(p,{title:' Witness ',boardId:p.boards[0].id,cardId:p.cards[0].id,viewport});viewport.x=100;assert.equal(b.title,'Witness');assert.equal(b.viewport.x,20);validateBookmarks(p);assert.throws(()=>createBookmark(p,{title:'Bad',boardId:p.boards[0].id,viewport:{x:0,y:0,zoom:Infinity}}));
 removeCard(p,b.cardId);validateBookmarks(p);assert.equal(b.cardId,null);
});
test('bookmarks reject dangling boards, duplicate identities and malformed locations',()=>{
 const p=sampleProject();const b=createBookmark(p,{title:'View',boardId:p.boards[0].id,viewport:{x:0,y:0,zoom:1}});p.bookmarks.push({...b});assert.throws(()=>validateBookmarks(p));p.bookmarks.pop();b.boardId='missing';assert.throws(()=>validateBookmarks(p));
});
