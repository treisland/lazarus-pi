import assert from 'node:assert/strict';
import {blankProject,card,addEvidence} from '../src/core.mjs';
import {newConnection,createRoutingContext,routedPath} from '../src/connectors.mjs';
import {planConnectionOptimization} from '../src/connection-optimizer.mjs';
const p=blankProject('Dense routing benchmark');for(let i=0;i<400;i++){const c=card('note',(i%20)*280,Math.floor(i/20)*210);c.width=220;c.height=160;addEvidence(p,c);}for(let i=0;i<200;i++)p.connections.push(newConnection(p.boards[0].id,p.cards[i].id,p.cards[399-i].id));
const frames=[];for(let frame=0;frame<5;frame++){const start=performance.now(),context=createRoutingContext(p,p.boards[0].id);for(const c of p.connections){const d=routedPath(p,c,x=>x,context);assert(d.startsWith('M '));assert(!d.includes('NaN'));}const milliseconds=performance.now()-start;frames.push({milliseconds:Math.round(milliseconds*100)/100,...context.stats});assert(context.stats.expansions<=context.stats.routes*512);assert(milliseconds<250,'400-card routing frame must remain responsive on the local test machine');}
const edges=p.connections.map(edge=>{
 const from=p.cards.find(c=>c.id===edge.from),to=p.cards.find(c=>c.id===edge.to);
 const points=[{x:from.x+from.width,y:from.y+from.height/2},{x:to.x,y:to.y+to.height/2}];
 return {id:edge.id,from:edge.from,to:edge.to,eligible:true,points,
  label:{x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2,width:100,height:24}};
});
const started=performance.now();
const optimized=planConnectionOptimization(p.cards,edges,{deadline:started+350});
const optimizationMilliseconds=Math.round(performance.now()-started);
assert(optimizationMilliseconds<800,'dense optimization must return promptly after its search budget');
console.log(JSON.stringify({cards:p.cards.length,connections:p.connections.length,limits:{frameSearchMilliseconds:20,routeSearchMilliseconds:4,maxExpansions:512,maxCollisionChecks:50000,maxCandidateObstacles:24},frames,optimizationMilliseconds,optimizedRoutes:Object.keys(optimized).length},null,2));
