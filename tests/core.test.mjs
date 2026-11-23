import {coverImageRect} from '../src/project-cover.mjs';
import {duplicateBoard} from '../src/board-reuse.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {applyBoardLayout,planBoardLayout} from '../src/board-layouts.mjs';
import {newConnection} from '../src/connectors.mjs';
import {boardCardAccent} from '../src/board-card-colors.mjs';
import {sampleProject,validateProject,duplicateCards,removeCard,History,audienceProjection,clone,migrateProject,allCards,evidenceFor,reuseEvidence,deleteEvidence,captureView,card,addEvidence} from '../src/core.mjs';
test('sample project passes strict identity/reference validation',()=>assert.equal(validateProject(sampleProject()).cards.length,5));
test('board card colors preserve legacy colors and stay outside the Story projection',()=>{
 const project=sampleProject(),[board]=project.boards,[first]=project.cards;
 const evidence=evidenceFor(project,first.id),viewId=project.views[0].id;
 const before=audienceProjection(project,viewId);
 const compare={id:'compare-colors',title:'Comparison',folderId:null};
 project.boards.push(compare);
 const reused=reuseEvidence(project,first.evidenceId,compare.id);
 board.cardColorTheme='index-tabs';
 assert.deepEqual(boardCardAccent(board.cardColorTheme,{...evidence,...first}),['#2866a8','#82b9ff']);
 assert.equal(boardCardAccent(compare.cardColorTheme,{...evidence,...reused}),null);
 assert.equal(boardCardAccent(board.cardColorTheme,{...evidence,color:'#efdace'}),null);
 assert.deepEqual(boardCardAccent(board.cardColorTheme,{...evidence,attributes:{entityKind:'location'}}),['#00796e','#56cdbb']);
 first.boardColorAccent='#663399';
 assert.deepEqual(boardCardAccent(board.cardColorTheme,{...evidence,...first}),['#663399','#663399']);
 assert.deepEqual(audienceProjection(project,viewId),before);
 const saved=migrateProject(JSON.parse(JSON.stringify(project)));
 assert.equal(saved.boards[0].cardColorTheme,'index-tabs');
 assert.equal(saved.cards[0].boardColorAccent,'#663399');
 assert.throws(()=>validateProject({...saved,boards:[{...saved.boards[0],cardColorTheme:'unknown'},compare]}),/Invalid board card color theme/);
});
test('board layouts follow branch endpoints, shared children and cycles',()=>{
 const p=sampleProject(),board=p.boards[0],[root,left,right,shared,loose]=p.cards;
 const edge=(from,to)=>newConnection(board.id,from.id,to.id);
 p.connections=[
  {...edge(root,left),branches:{from:[],to:[right.id]}},
  edge(left,shared),edge(right,shared),edge(shared,root)
 ];
 const original=clone(p);
 for(const [mode,axis,size] of [['top-down','y','height'],['left-right','x','width']]){
  const plan=planBoardLayout(p,board.id,mode,root.id);
  const positions=new Map(plan.map(position=>[position.item.id,position]));
  const after=(first,second)=>assert(positions.get(first.id)[axis]+first[size]<=positions.get(second.id)[axis]);
  assert.equal(plan.length,5);
  after(root,left);after(root,right);after(left,shared);after(right,shared);after(shared,loose);
  applyBoardLayout(p,board,mode,plan);
  validateProject(p);
 }
 const radial=planBoardLayout(p,board.id,'radial',shared.id);
 const center=id=>{const {item,x,y}=radial.find(position=>position.item.id===id);return [x+item.width/2,y+item.height/2];};
 const [x,y]=center(shared.id);
 const distance=id=>{const [a,b]=center(id);return Math.hypot(a-x,b-y);};
 assert(Math.abs(distance(left.id)-distance(right.id))<0.001);
 assert(Math.abs(distance(left.id)-distance(root.id))<0.001);
 applyBoardLayout(p,board,'radial',radial);
 assert.deepEqual(p.connections,original.connections);
 applyBoardLayout(p,board,'freeform',planBoardLayout(p,board.id,'freeform'));
 assert.deepEqual(p,original);
});
test('duplication remaps only internal links and preserves originals',()=>{const p=sampleProject(),ids=p.cards.slice(0,3).map(c=>c.id),added=duplicateCards(p,ids);assert.equal(added.length,3);assert.equal(p.connections.length,5);for(const c of p.connections.slice(3)){assert(added.includes(c.from));assert(added.includes(c.to));}validateProject(p);});
test('delete is reference-safe and Undo restores the original identities',()=>{let p=sampleProject();const original=clone(p),h=new History();h.record(p);removeCard(p,p.cards[1].id);validateProject(p);assert.equal(p.connections.length,0);p=h.undo(p);assert.deepEqual(p,original);p=h.redo(p);assert.equal(p.cards.length,4);});
test('audience uses an allowlist and excludes private cards and source originals',()=>{const p=sampleProject(),privateEvidence=p.evidence.find(c=>c.private),privateCard=p.cards.find(c=>c.evidenceId===privateEvidence.id);privateEvidence.text='SECRET_CANARY';p.notebook='SECRET_NOTEBOOK';p.views[0].notes='SECRET_NOTES';p.views[0].cardIds.push(privateCard.id);p.sources[0].asset='assets/secret.wav';p.sources[0].description='SECRET_SOURCE';const d=audienceProjection(p,p.views[0].id),serialized=JSON.stringify(d);assert(!serialized.includes('SECRET'));assert(!serialized.includes('assets/'));assert(!serialized.includes(privateCard.id));assert.equal(d.cards.length,3);assert(d.cards[0].citations[0].title);});
test('rejects dangling IDs, unsafe asset paths, non-finite geometry and unsupported schemas',()=>{for(const edit of [p=>p.connections[0].to='missing',p=>p.sources[0].asset='assets/../../secret',p=>p.cards[0].x=Infinity,p=>p.schemaVersion=99,p=>p.evidence[0].color='red;position:fixed',p=>p.cards[1].id=p.cards[0].id,p=>p.sources[0].asset='assets/payload.exe']){const p=sampleProject();edit(p);assert.throws(()=>validateProject(p));}});
test('deleting a card marks affected views for review',()=>{const p=sampleProject();removeCard(p,p.cards[0].id);assert.equal(p.views[0].needsReview,true);validateProject(p);});

test('legacy alpha migration is non-destructive and preserves placement and source IDs',()=>{
 const original=sampleProject(),legacy=clone(original);legacy.schemaVersion=1;legacy.cards=allCards(original).map(c=>{delete c.evidenceId;delete c.boardId;return c;});delete legacy.evidence;delete legacy.boards;delete legacy.folders;
 for(const s of legacy.sections)delete s.boardId;for(const c of legacy.connections)delete c.boardId;for(const v of legacy.views){delete v.boardId;delete v.layout;}
 const before=JSON.stringify(legacy),p=migrateProject(legacy);assert.equal(JSON.stringify(legacy),before);assert.equal(p.schemaVersion,3);assert.deepEqual(p.cards.map(c=>c.id),original.cards.map(c=>c.id));assert.deepEqual(p.sources,original.sources);assert.equal(p.views[0].layout.length,3);validateProject(p);
});
test('shared evidence changes everywhere while placement geometry remains independent',()=>{
 const p=sampleProject(),first=p.cards[0],board={id:'second-board',title:'Comparison',folderId:null};p.boards.push(board);const reused=reuseEvidence(p,first.evidenceId,board.id,900,800);
 evidenceFor(p,first.id).title='Updated person';assert.equal(allCards(p).find(c=>c.id===reused.id).title,'Updated person');assert.equal(first.x,100);assert.equal(reused.x,900);removeCard(p,first.id);assert(p.evidence.some(e=>e.id===reused.evidenceId));assert(p.cards.some(c=>c.id===reused.id));validateProject(p);
});
test('deleting evidence everywhere removes all placements and their references',()=>{
 const p=sampleProject(),evidenceId=p.cards[0].evidenceId;reuseEvidence(p,evidenceId,p.boards[0].id);deleteEvidence(p,evidenceId);assert(!p.cards.some(c=>c.evidenceId===evidenceId));assert(!p.evidence.some(e=>e.id===evidenceId));validateProject(p);
});
test('saved story geometry is independent from the board and refresh is explicit',()=>{
 const p=sampleProject(),v=p.views[0],before=audienceProjection(p,v.id).cards[0];p.cards[0].x+=700;p.cards[0].width+=80;evidenceFor(p,p.cards[0].id).text='Research content updated';
 const preserved=audienceProjection(p,v.id).cards[0];assert.equal(preserved.x,before.x);assert.equal(preserved.width,before.width);assert.equal(preserved.text,'Research content updated');captureView(p,v);assert.equal(audienceProjection(p,v.id).cards[0].x,p.cards[0].x);
});
test('cross-board connectors, folder cycles and invalid frames are rejected',()=>{
 for(const mutate of [p=>{p.boards.push({id:'other',title:'Other'});p.cards[0].boardId='other';},p=>{p.folders=[{id:'f',title:'Cycle',parentId:'f'}];},p=>p.views[0].frame={x:0,y:0,width:Infinity,height:500}]){const p=sampleProject();mutate(p);assert.throws(()=>validateProject(p));}
});
test('audience image permission is explicit and private evidence always wins',()=>{
 const p=sampleProject(),e=evidenceFor(p,p.cards[0].id);e.type='image';e.audienceImage=true;assert.equal(audienceProjection(p,p.views[0].id).cards[0].imageApproved,true);e.private=true;assert(!audienceProjection(p,p.views[0].id).cards.some(c=>c.id===p.cards[0].id));
});

test('audience excludes cards derived from a private job capture even when the card was previously public',()=>{
 const project=sampleProject(),view=project.views[0],placement=project.cards.find(item=>view.cardIds.includes(item.id));
 const record=evidenceFor(project,placement.id),source=project.sources[0];
 source.gumshoeJobPrivate=true;
 record.sourceId=source.id;
 record.text='Private capture fixture text';
 record.private=false;
 assert(!audienceProjection(project,view.id).cards.some(item=>item.id===placement.id));
});

test('placement records cannot override private evidence content',()=>{const p=sampleProject();p.cards[0].private=false;assert.throws(()=>validateProject(p),/Placement contains/);});
test('saved views reject duplicate layout entries and invalid ranges',()=>{const p=sampleProject();p.views[0].layout[1]=p.views[0].layout[0];assert.throws(()=>validateProject(p));const q=sampleProject();q.evidence[0].attributes={dateStart:'2026-11-18',dateEnd:'2026-11-17'};assert.throws(()=>validateProject(q));});

test('board copies remap branch endpoints, junctions and saved layout while retaining free-end geometry',()=>{
 const p=sampleProject(),source=p.boards[0],[a,b,c]=p.cards;
 const junction={id:crypto.randomUUID(),boardId:source.id,title:'Shared point',x:200,y:240};
 p.junctions.push(junction);
 p.connections.push(
  newConnection(source.id,a.id,b.id,{branches:{from:[],to:[c.id]},branchPoint:{x:250,y:250}}),
  newConnection(source.id,junction.id,null,{toPoint:{x:400,y:340},bend:{x:300,y:325}})
 );
 source.arrangement={mode:'radial',freeform:[a,junction].map(({id,x,y})=>({id,x,y}))};
 const result=duplicateBoard(p,source.id,'Board copy');
 validateProject(p);
 const copiedCards=p.cards.filter(item=>item.boardId===result.id);
 const copiedJunction=p.junctions.find(item=>item.boardId===result.id);
 const edges=p.connections.filter(edge=>edge.boardId===result.id);
 assert.deepEqual(edges.find(edge=>edge.branches).branches.to,[copiedCards[2].id]);
 assert.deepEqual(edges.find(edge=>edge.from===copiedJunction.id).toPoint,{x:400,y:340});
 assert.deepEqual(result.arrangement.freeform.map(point=>point.id),[copiedCards[0].id,copiedJunction.id]);
 assert.equal(copiedCards[0].evidenceId,a.evidenceId);
 assert.notEqual(copiedCards[0].sectionId,a.sectionId);
 const bare=duplicateBoard(p,source.id,'Layout only',false);
 validateProject(p);
 assert.equal(p.junctions.filter(item=>item.boardId===bare.id).length,0);
 assert.equal(bare.arrangement.freeform.length,1);
});

test('cover fit and pan share geometry and legacy layers retain their centered fill',()=>{
 const frame=[100,100],portrait=[100,200];
 assert.deepEqual(coverImageRect({crop:1},...portrait,...frame),{x:0,y:-50,width:100,height:200});
 assert.deepEqual(coverImageRect({crop:1,fit:'fit'},...portrait,...frame),{x:25,y:0,width:50,height:100});
 assert.deepEqual(coverImageRect({crop:1,fit:'fill',panY:.2},...portrait,...frame),{x:0,y:-20,width:100,height:200});
});
