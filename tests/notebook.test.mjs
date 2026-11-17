import test from 'node:test';
import assert from 'node:assert/strict';
import {noteLines,inlineParts,toggleTask} from '../src/notebook.mjs';
test('notebook preserves Markdown source and locates independent checklist edits',()=>{
 const text='## Plan\n- [ ] Review source\n- [x] Record result';const lines=noteLines(text);assert.equal(lines[0].level,2);assert.equal(lines[1].checked,false);assert.equal(lines[2].checked,true);assert.equal(toggleTask(text,lines[1].offset,true),'## Plan\n- [x] Review source\n- [x] Record result');assert.throws(()=>toggleTask(text,1,true));
});
test('internal links refer to stable canonical IDs and markup never becomes HTML',()=>{
 assert.deepEqual(inlineParts('See [[evidence_123|Witness]] and **claim**.'),[{kind:'text',text:'See '},{kind:'link',id:'evidence_123',text:'Witness'},{kind:'text',text:' and '},{kind:'strong',text:'claim'},{kind:'text',text:'.'}]);assert.deepEqual(inlineParts('<img src=x onerror=evil()>'),[{kind:'text',text:'<img src=x onerror=evil()>'}]);
});
