import test from 'node:test';
import assert from 'node:assert/strict';
import {sampleProject,validateProject,duplicateCards,removeCard,audienceProjection,History,clone,card,addEvidence,blankProject} from '../src/core.mjs';
import {newConnection,endpointPosition,detachEndpoint,createJunction,removeJunction,routePoints,segmentBlocked,routedPath,sectionJunctions,createRoutingContext} from '../src/connectors.mjs';
import {measureConnectionClearance,planBoardConnections,planBoardRoom,planConnectionOptimization} from '../src/connection-optimizer.mjs';

test('optimization separates overlapping automatic routes while leaving fixed connections alone',()=>{
 const cards=[{id:'one',x:0,y:0,width:160,height:120},{id:'two',x:420,y:0,width:160,height:120}];
 const points=[{x:160,y:60},{x:420,y:60}], label={x:290,y:60,width:114,height:24};
 const shared={from:'one',to:'two',points,label};
 const routes=planConnectionOptimization(cards,[{...shared,id:'auto',eligible:true},{...shared,id:'manual',eligible:false}]);
 assert.deepEqual(Object.keys(routes),['auto']);
 assert(routes.auto.points.some(point=>point.y!==60));
 assert.notEqual(routes.auto.label.y,60);
});

test('Make room shifts only movable cards within their section',()=>{
 const cards=[{id:'fixed',x:0,y:0,width:160,height:100},{id:'move',sectionId:'group',x:165,y:0,width:160,height:100}];
 const moves=planBoardRoom(cards,{movable:new Set(['move']),gap:48,sections:[{id:'group',x:160,y:0,width:260,height:100}]});
 assert.deepEqual({...moves},{move:{x:213,y:0}});
});
test('combined optimization opens a padded label gap and switches pins on overlapping cards',()=>{
 const cards=[{id:'a',x:100,y:100,width:160,height:100},{id:'b',x:225,y:100,width:160,height:100},{id:'fixed',x:800,y:450,width:160,height:100}];
 const edge={id:'edge',from:'a',to:'b',fromAnchor:'bottom',toAnchor:'top',eligible:true,
  points:[{x:180,y:200},{x:200,y:280},{x:450,y:280},{x:450,y:50},{x:305,y:100}],
  label:{x:235,y:150,width:173,height:27}};
 assert(measureConnectionClearance(cards,[edge]).conflicts>0);
 const plan=planBoardConnections(cards,[edge],{movable:new Set(['a','b']),gap:48});
 assert.equal(plan.conflicts,0);
 assert(!plan.moves.fixed);
 assert(plan.moves.a||plan.moves.b);
 assert.notDeepEqual(plan.routes.edge.anchors,{fromAnchor:'bottom',toAnchor:'top'});
 assert(plan.routes.edge.anchors);
 const moved=cards.map(card=>({...card,...plan.moves[card.id]}));
 const route=plan.routes.edge;
 assert.equal(measureConnectionClearance(moved,[{...edge,points:route.points,label:{...edge.label,...route.label}}]).conflicts,0);
 assert.equal(planBoardConnections(cards,[edge],{movable:new Set(['a','b']),deadline:0}).conflicts,null);
});

test('dense stacks escape beyond the local search radius and leave fixed cards in place',()=>{
 const cards=['fixed','a','b','c'].map(id=>({id,x:0,y:0,width:420,height:420}));
 const plan=planBoardConnections(cards,[],{movable:new Set(['a','b','c']),gap:48});
 assert.equal(plan.conflicts,0);
 assert.equal(plan.moves.fixed,undefined);
 assert.equal(Object.keys(plan.moves).length,3);
 const placed=cards.map(card=>({...card,...plan.moves[card.id]}));
 assert.equal(measureConnectionClearance(placed,[]).cardOverlaps,0);
});

test('free endpoints and shared junctions preserve references and history',()=>{const p=sampleProject(),c=p.connections[0],oldFrom=c.from,oldTo=c.to,h=new History();h.record(p);const j=createJunction(p,c,'to');assert.equal(p.connections.at(-1).to,oldTo);assert.equal(c.to,j.id);assert.equal(c.from,oldFrom);validateProject(p);j.x+=80;assert.equal(endpointPosition(p,c,'to').x,j.x);removeJunction(p,j.id);assert.equal(c.to,null);assert.equal(p.connections.at(-1).from,null);validateProject(p);assert.equal(h.undo(p).connections.length,3);});
test('duplicate selected junction networks without sharing points or copying outside links',()=>{const p=sampleProject(),c=p.connections[0],a=c.from,b=c.to;createJunction(p,c,'to');const count=p.connections.length,added=duplicateCards(p,[a,b]);assert.equal(added.length,2);assert.equal(p.junctions.length,2);assert.equal(p.connections.length,count+2);const duplicated=p.connections.slice(count);assert(duplicated.every(c=>![a,b].includes(c.from)&&![a,b].includes(c.to)));validateProject(p);removeCard(p,a);validateProject(p);});
test('free and image detail endpoints validate, survive clones and fail closed',()=>{const p=sampleProject(),image=card('image');addEvidence(p,image);const c=newConnection(p.boards[0].id,image.id,null,{fromDetail:{x:.25,y:.75},toPoint:{x:900,y:600}});p.connections.push(c);validateProject(p);assert.deepEqual(endpointPosition(p,c,'from'),{x:image.x+image.width*.25,y:image.y+image.height*.75});assert.deepEqual(endpointPosition(clone(p),c,'to'),{x:900,y:600});c.fromDetail.x=1.1;assert.throws(()=>validateProject(p),/detail/);c.fromDetail.x=.5;c.to='missing';assert.throws(()=>validateProject(p),/Missing connection/);});
test('junction projection excludes whole networks touching hidden evidence and organizational names',()=>{const p=sampleProject(),c=p.connections[0],j=createJunction(p,c,'to');j.title='PRIVATE_POINT_NAME';let d=audienceProjection(p,p.views[0].id);assert.equal(d.junctions.length,1);assert(!JSON.stringify(d).includes('PRIVATE_POINT_NAME'));p.evidence.find(e=>e.id===p.cards.find(x=>x.id===c.from).evidenceId).private=true;d=audienceProjection(p,p.views[0].id);assert.equal(d.junctions.length,0);assert(!d.connections.some(e=>e.from===j.id||e.to===j.id));});
test('automatic routes avoid multiple obstacles and retain manual route control',()=>{const a={x:0,y:0},b={x:600,y:0},obstacles=[{x:80,y:-30,width:100,height:200},{x:300,y:-180,width:100,height:210}];const points=routePoints(a,b,obstacles);assert(points.length>2);for(let i=1;i<points.length;i++)for(const r of obstacles)assert(!segmentBlocked(points[i-1],points[i],r));const p=sampleProject(),c=p.connections[0];c.bend={x:300,y:500};assert(routedPath(p,c).includes('300 500'));});
test('free endpoints duplicate with their selected card and offset geometry',()=>{const p=sampleProject(),c=newConnection(p.boards[0].id,p.cards[0].id,null,{toPoint:{x:1000,y:800}});p.connections.push(c);const ids=duplicateCards(p,[p.cards[0].id]),copy=p.connections.at(-1);assert.equal(copy.from,ids[0]);assert.equal(copy.to,null);assert.deepEqual(copy.toPoint,{x:1035,y:835});validateProject(p);});

test('section-internal shared points follow collapse boundaries and do not swallow external branches',()=>{const p=sampleProject(),c=p.connections[0],j=createJunction(p,c,'to'),section=p.sections[0];assert.equal(sectionJunctions(p,section.id)[0].id,j.id);p.connections.push(newConnection(p.boards[0].id,j.id,p.cards[2].id));assert.equal(sectionJunctions(p,section.id).length,0);});
test('audience coordinate payloads use numeric allowlists',()=>{const p=sampleProject(),c=p.connections[0];c.fromPoint={x:1,y:2,private:'SECRET_POINT'};c.bend={x:300,y:400,private:'SECRET_BEND'};const output=audienceProjection(p,p.views[0].id);assert(!JSON.stringify(output).includes('SECRET'));});

test('routing budgets bound search and unchanged geometry reuses routes without stale coordinates',()=>{const stats={};routePoints({x:0,y:0},{x:600,y:0},[{x:80,y:-30,width:100,height:200}],{maxExpansions:0,stats});assert.equal(stats.fallback,'budget');assert.equal(stats.expansions,0);
 const p=blankProject(),a=card('note',0,0),b=card('note',600,0),obstacle=card('note',300,-20);a.width=b.width=160;a.height=b.height=120;obstacle.width=160;addEvidence(p,a);addEvidence(p,b);addEvidence(p,obstacle);const c=newConnection(p.boards[0].id,a.id,b.id);p.connections.push(c);
 let context=createRoutingContext(p,p.boards[0].id,x=>x,{milliseconds:1000});const first=routedPath(p,c,x=>x,context);context=createRoutingContext(p,p.boards[0].id,x=>x,{milliseconds:1000});assert.equal(routedPath(p,c,x=>x,context),first);assert.equal(context.stats.cacheHits,1);
 p.cards[2].y=1000;context=createRoutingContext(p,p.boards[0].id,x=>x,{milliseconds:1000});const movedObstacle=routedPath(p,c,x=>x,context);assert.notEqual(movedObstacle,first);assert.equal(context.stats.cacheHits,0);
 p.cards[1].x=700;context=createRoutingContext(p,p.boards[0].id,x=>x,{milliseconds:1000});const movedEndpoint=routedPath(p,c,x=>x,context);assert.notEqual(movedEndpoint,movedObstacle);assert(movedEndpoint.includes('700'));
});

test('branch groups keep one identity, remap all endpoints and exclude private branches from the audience',async()=>{
 const {setBranchSide,connectionIds}=await import('../src/branching-connections.mjs');
 const {captureView}=await import('../src/core.mjs');
 const p=sampleProject(),[mom,son,dad,daughter]=p.cards,c=p.connections[0],view=p.views[0];
 c.label='Parent of';
 c.notes='Shared source notes';
 setBranchSide(c,'from',[mom.id,dad.id]);
 setBranchSide(c,'to',[son.id,daughter.id]);
 c.branchPoint={x:510,y:320,private:'SECRET_BRANCH_POINT'};
 view.cardIds.push(daughter.id);
 captureView(p,view);
 c.branchPoint.x=555;
 validateProject(p);
 const projection=audienceProjection(p,view.id).connections.find(edge=>edge.id===c.id);
 assert.deepEqual(projection.branchPoint,{x:510,y:320});
 assert.deepEqual(connectionIds(projection),[mom.id,dad.id,son.id,daughter.id]);
 p.evidence.find(e=>e.id===daughter.evidenceId).private=true;
 assert(!audienceProjection(p,view.id).connections.some(edge=>edge.id===c.id));
 const count=p.connections.length;
 duplicateCards(p,[mom.id,son.id,dad.id]);
 assert(!p.connections.slice(count).some(edge=>edge.branches));
 const before=p.connections.length;
 const copies=duplicateCards(p,[mom.id,dad.id,son.id,daughter.id]);
 const branch=p.connections.slice(before).find(edge=>edge.branches);
 const mapped=new Map([mom,son,dad,daughter].map((card,index)=>[card.id,copies[index]]));
 assert.deepEqual(connectionIds(branch),[mom,dad,son,daughter].map(card=>mapped.get(card.id)));
 assert.equal(branch.branchPoint.x,590);
 removeCard(p,mom.id);
 assert.equal(c.from,dad.id);
 removeCard(p,daughter.id);
 assert.equal(c.branches,undefined);
 assert.equal(c.branchPoint,undefined);
 assert.equal(c.label,'Parent of');
 assert.equal(c.notes,'Shared source notes');
 validateProject(p);
});


test('grouped claims retain individual evidence and split when one relationship changes',async()=>{
 const {setBranchSide,connectionIds}=await import('../src/branching-connections.mjs');
 const {newClaim,addClaim,placeClaim,planClaimBranches,applyClaimBranches,updateClaim,removeClaim}=await import('../src/relationship-claims.mjs');
 const p=blankProject(), board=p.boards[0].id;
 const [mom,dad,son,daughter]=['Mom','Dad','Son','Daughter'].map(title=>addEvidence(p,{...card('person'),title},board));
 const seed=addClaim(p,newClaim(mom.evidenceId,son.evidenceId,{type:'Parent of',certainty:'confirmed',notes:'Original source'}));
 const reuse=addClaim(p,newClaim(dad.evidenceId,son.evidenceId,{type:'Parent of'}));
 const edge=placeClaim(p,seed.id,board);
 placeClaim(p,reuse.id,board);
 const proposed=clone(edge);
 setBranchSide(proposed,'from',[mom.id,dad.id]);
 setBranchSide(proposed,'to',[son.id,daughter.id]);
 const plan=planClaimBranches(p,proposed,seed);
 assert.equal(plan.created.length,2);
 applyClaimBranches(p,edge,proposed,plan);
 assert.equal(p.connections.length,1);
 assert.equal(placeClaim(p,reuse.id,board).id,edge.id);
 validateProject(p);
 assert.equal(p.relationshipClaims.find(claim=>claim.id===seed.id).notes,'Original source');
 const omitted=edge.branchClaims[3];
 const partial=clone(p);
 removeClaim(partial,omitted);
 validateProject(partial);
 assert.equal(partial.connections.length,2);
 assert.deepEqual(connectionIds(partial.connections.find(edge=>edge.branches)),[mom.id,son.id,daughter.id]);
 assert.equal(partial.connections.find(edge=>edge.claimId===reuse.id).from,dad.id);
 updateClaim(p,omitted,{type:'Guardian of'});
 validateProject(p);
 assert.equal(p.connections.find(edge=>edge.claimId===omitted).to,daughter.id);
 removeCard(p,son.id);
 validateProject(p);
 assert(p.relationshipClaims.some(claim=>claim.id===seed.id));
});

test('automatic branching clears a trunk obstacle and manual tree splits use board coordinates',async()=>{
 const {branchGeometry,setBranchSide}=await import('../src/branching-connections.mjs');
 const edge=newConnection('board','mom','son');
 setBranchSide(edge,'from',['mom','dad']);
 setBranchSide(edge,'to',['son','daughter']);
 const points={mom:{x:100,y:20},dad:{x:100,y:180},son:{x:600,y:20},daughter:{x:600,y:180}};
 const position=(_end,id)=>points[id], box={x:320,y:80,width:60,height:40};
 assert.equal(branchGeometry(edge,position).center.y,100);
 assert.notEqual(branchGeometry(edge,position,[box]).center.y,100);
 edge.branchLayout='tree';
 edge.branchPoint={x:350,y:320};
 edge.branchFromSplit={x:220,y:260};
 edge.branchToSplit={x:400,y:440};
 const tree=branchGeometry(edge,position);
 assert.deepEqual(tree.center,edge.branchPoint);
 assert.deepEqual(tree.splits,{from:edge.branchFromSplit,to:edge.branchToSplit});
 assert(tree.path.includes('220 260'));
});


test('deleting a shared claim can preserve a standalone line on every board',async()=>{
 const {newClaim,addClaim,placeClaim,removeClaim}=await import('../src/relationship-claims.mjs');
 const p=blankProject(), first=p.boards[0].id, second=crypto.randomUUID();
 p.boards.push({id:second,title:'Second board',folderId:null});
 const parent=addEvidence(p,card('person'),first), child=addEvidence(p,card('person'),first);
 const claim=addClaim(p,newClaim(parent.evidenceId,child.evidenceId,{
   type:'Parent of',certainty:'disputed',notes:'Keep this note',directed:true,periodLabel:'a'.repeat(200)
 }));
 const original=[placeClaim(p,claim.id,first),placeClaim(p,claim.id,second)];
 removeClaim(p,claim.id,{keepBoardConnections:true});
 validateProject(p);
 assert.equal(p.relationshipClaims.length,0);
 assert.deepEqual(p.connections.map(edge=>edge.id),original.map(edge=>edge.id));
 for(const edge of p.connections){
   assert.match(edge.label,/^Parent of/);
   assert.equal(edge.notes,'Keep this note');
   assert.equal(edge.claimId,undefined);
   assert.equal(edge.arrow,true);
   assert.equal(edge.claimCertainty,'disputed');
 }
});


test('reversing a claim keeps end labels with the same entities on every board',async()=>{
 const {newClaim,addClaim,placeClaim,updateClaim}=await import('../src/relationship-claims.mjs');
 const p=blankProject(),first=p.boards[0].id,second=crypto.randomUUID();
 p.boards.push({id:second,title:'Second board',folderId:null});
 const parent=addEvidence(p,card('person'),first),child=addEvidence(p,card('person'),first);
 const claim=addClaim(p,newClaim(parent.evidenceId,child.evidenceId,{type:'Parent of'}));
 const a=placeClaim(p,claim.id,first),b=placeClaim(p,claim.id,second);
 Object.assign(a,{labelMode:'both',fromLabel:'Parent of',toLabel:'Child of'});
 Object.assign(b,{labelMode:'ends',fromLabel:'Parent of'});
 updateClaim(p,claim.id,{fromEvidenceId:child.evidenceId,toEvidenceId:parent.evidenceId});
 validateProject(p);
 assert.deepEqual([a.fromLabel,a.toLabel],['Child of','Parent of']);
 assert.deepEqual([b.fromLabel,b.toLabel],[undefined,'Parent of']);
 assert.equal(p.relationshipClaims.length,1);
});
