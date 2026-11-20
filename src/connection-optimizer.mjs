import { routePoints, segmentBlocked } from './connectors.mjs';

export const boardSpacing = { compact: 48, comfortable: 80, spacious: 120 };

export function validateBoardOptimization(board) {
 if(board.spacing!==undefined&&!Object.hasOwn(boardSpacing,board.spacing))throw Error('Invalid board spacing.');
 const optimization=board.connectionOptimization;
 if(optimization===undefined)return;
 if(!optimization||typeof optimization.signature!=='string'||!/^\d+:[\da-f]+$/i.test(optimization.signature)||
    !optimization.routes||typeof optimization.routes!=='object'||Array.isArray(optimization.routes)||Object.keys(optimization.routes).length>5000){
  throw Error('Invalid connection optimization.');
 }
 for(const route of Object.values(optimization.routes))validateOptimizedRoute(route);
}

export function validateOptimizedRoute(route){
 const point=value=>value&&['x','y'].every(key=>Number.isFinite(value[key])&&Math.abs(value[key])<=110000);
 if(!route||(!route.points&&!route.label)||route.points&&(!Array.isArray(route.points)||route.points.length<2||route.points.length>64||!route.points.every(point))||
    route.label&&!point(route.label))throw Error('Invalid optimized connection geometry.');
}

export function copyOptimizedRoute(route){
 const point=({x,y})=>({x,y});
 return {...(route.points?{points:route.points.map(point)}:{}),...(route.label?{label:point(route.label)}:{})};
}

export function optimizationSignature(project, boardId) {
 const board = project.boards.find(item => item.id === boardId);
 const cards = project.cards.filter(card => card.boardId === boardId);
 const evidence = new Map(project.evidence.map(item => [item.id, item]));
 const edges = project.connections.filter(edge => edge.boardId === boardId);
 const claimIds=new Set(edges.map(edge=>edge.claimId).filter(Boolean));
 const data = JSON.stringify([
  board?.connectionDefaults,
  cards.map(card => [card.id, card.x, card.y, card.width, card.height, card.sectionId, evidence.get(card.evidenceId)?.attributes?.archived]),
  project.sections.filter(section => section.boardId === boardId),
  (project.junctions || []).filter(item => item.boardId === boardId),
  edges,
  (project.relationshipClaims || []).filter(claim => claimIds.has(claim.id))
 ]);
 let hash = 2166136261;
 for (let i = 0; i < data.length; i++) hash = Math.imul(hash ^ data.charCodeAt(i), 16777619);
 return data.length + ':' + (hash >>> 0).toString(16);
}

const segments = points => points.slice(1).map((point, i) => [points[i], point]);
const length = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const overlaps = (a, b) => a.x < b.x+b.width && a.x+a.width > b.x && a.y < b.y+b.height && a.y+a.height > b.y;
const cross = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
function simplify(points){
 const result=[];
 for(const point of points){
  const previous=result.at(-1), before=result.at(-2);
  if(previous&&length(previous,point)<.01)continue;
  if(before&&Math.abs(cross(before,previous,point))<.01){
   const direction=(previous.x-before.x)*(point.x-previous.x)+(previous.y-before.y)*(point.y-previous.y);
   if(direction>=0)result.pop();
  }
  result.push(point);
 }
 return result;
}
function routeConflict([a,b], [c,d]) {
 const ab1=cross(a,b,c),ab2=cross(a,b,d),cd1=cross(c,d,a),cd2=cross(c,d,b);
 if (ab1*ab2<0&&cd1*cd2<0) return 1;
 if (ab1||ab2||cd1||cd2) return 0;
 const key=Math.abs(a.x-b.x)>Math.abs(a.y-b.y)?'x':'y';
 return Math.min(Math.max(a[key],b[key]),Math.max(c[key],d[key]))-Math.max(Math.min(a[key],b[key]),Math.min(c[key],d[key]))>6?1:0;
}

function labelCandidates(points, label) {
 if (!label) return [null];
 const pieces = segments(points);
 const total = pieces.reduce((sum,[a,b])=>sum+length(a,b),0);
 let offset=0;
 const candidates = [];
 for(const [a,b] of pieces){
  const distance=length(a,b);
  for(const t of [.5,.3,.7]){
   const along=offset+distance*t;
   if(along<22||along>total-22)continue;
   const x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
   const centerPenalty=Math.abs(along-total/2)/Math.max(total,1);
   const shortPenalty=Math.max(0,label.width-distance)/Math.max(label.width,1);
   candidates.push({x,y,penalty:centerPenalty+shortPenalty});
  }
  offset+=distance;
 }
 return candidates.length?candidates:[label];
}

function offsetEndpoint(point, card, offset) {
 if (!card || !offset) return point;
 const horizontal=Math.min(Math.abs(point.y-card.y),Math.abs(point.y-card.y-card.height))<1;
 if(horizontal)return {...point,x:Math.max(card.x+12,Math.min(card.x+card.width-12,point.x+offset))};
 return {...point,y:Math.max(card.y+12,Math.min(card.y+card.height-12,point.y+offset))};
}

export function planConnectionOptimization(cards, connections, { deadline=performance.now()+350 }={}) {
 connections=connections.map(edge=>({...edge,points:simplify(edge.points)}));
 const byId=new Map(cards.map(card=>[card.id,card]));
 const settled=new Map(connections.map(edge=>[edge.id,edge]));
 const routes=Object.create(null);
 for(const edge of connections){
  if(performance.now()>deadline)break;
  if(!edge.eligible||edge.points.length<2)continue;
  settled.delete(edge.id);
  const others=[...settled.values()];
  const obstacles=cards.filter(card=>card.id!==edge.from&&card.id!==edge.to);
  const [start,end]=[edge.points[0],edge.points.at(-1)];
  const baseline={points:edge.points,label:edge.label};
  const blockedCount=points=>segments(points).reduce((count,[a,b])=>count+cards.filter(card=>segmentBlocked(a,b,card)).length,0);
  const baselineBlockages=blockedCount(edge.points);
  const score=({points,label})=>{
   const lines=segments(points);
   const blocked=blockedCount(points);
   if(blocked>baselineBlockages)return Infinity;
   let conflicts=0;
   for(const other of others){
    for(const line of lines)for(const otherLine of segments(other.points))conflicts+=routeConflict(line,otherLine);
   }
   let collisions=0;
   if(label&&edge.label){
    const area={x:label.x-edge.label.width/2,y:label.y-edge.label.height/2,width:edge.label.width,height:edge.label.height};
    collisions=cards.filter(card=>overlaps(area,card)).length;
    for(const other of others)if(other.label){
     const {x,y,width,height}=other.label;
     if(overlaps(area,{x:x-width/2,y:y-height/2,width,height}))collisions++;
    }
   }
   return blocked*10000+conflicts*100+collisions*120+lines.reduce((sum,[a,b])=>sum+length(a,b),0)*.004+(label?.penalty||0);
  };
  let best=baseline, bestScore=score(baseline);
  const tryRoute=points=>{
   if(points!==edge.points)points=simplify(points);
   if(points.length<2||points.length>64)return;
   for(const label of labelCandidates(points,edge.label)){
    if(performance.now()>deadline)return;
    const candidate={points,label}, value=score(candidate);
    if(value<bestScore-.25){best=candidate;bestScore=value;}
   }
  };
  tryRoute(edge.points);
  for(const offset of [0,-18,18,-36,36]){
   if(performance.now()>deadline)break;
   const a=offsetEndpoint(start,byId.get(edge.from),offset),b=offsetEndpoint(end,byId.get(edge.to),offset);
   tryRoute(routePoints(a,b,obstacles,{deadline}));
   if(offset){
    const y=(a.y+b.y)/2+offset,x=(a.x+b.x)/2+offset;
    tryRoute([a,{x:a.x,y},{x:b.x,y},b]);
    tryRoute([a,{x,y:a.y},{x,y:b.y},b]);
   }
  }
  if(best!==baseline){
   routes[edge.id]={...(best.points!==edge.points?{points:best.points}:{}),...(best.label?{label:{x:best.label.x,y:best.label.y}}:{})};
  }
  settled.set(edge.id,{...edge,points:best.points,label:best.label&&{...edge.label,...best.label}});
 }
 return routes;
}
export function planBoardRoom(cards, { movable, gap=boardSpacing.comfortable, sections=[], corridors=[], maxShift=96, deadline=performance.now()+350 }) {
 const current=new Map(cards.map(card=>[card.id,card]));
 const paths=corridors.map(edge=>({...edge,segments:segments(edge.points)}));
 const moves=Object.create(null);
 for(const card of cards){
  if(performance.now()>deadline)break;
  if(!movable.has(card.id))continue;
  const section=sections.find(section=>section.id===card.sectionId);
  const others=[...current.values()].filter(other=>other.id!==card.id);
  const clearance=gap;
  const score=box=>{
   const expanded={x:box.x-clearance,y:box.y-clearance,width:box.width+2*gap,height:box.height+2*gap};
   let total=0;
   for(const other of others){
    const overlapX=Math.min(expanded.x+expanded.width,other.x+other.width)-Math.max(expanded.x,other.x);
    const overlapY=Math.min(expanded.y+expanded.height,other.y+other.height)-Math.max(expanded.y,other.y);
    if(overlapX>0&&overlapY>0)total+=overlapX*overlapY;
   }
   for(const {from,to,segments:lines} of paths)if(from!==card.id&&to!==card.id&&lines.some(([a,b])=>segmentBlocked(a,b,expanded)))total+=gap*gap;
   return total;
  };
  const baseline=score(card);
  if(!baseline)continue;
  let best=card,bestScore=baseline;
  for(let shift=24;shift<=maxShift;shift+=24)for(const [dx,dy] of [[shift,0],[-shift,0],[0,shift],[0,-shift]]){
   const candidate={...card,x:card.x+dx,y:card.y+dy};
   if(Math.abs(candidate.x)>100000||Math.abs(candidate.y)>100000||section&&(
    candidate.x<section.x||candidate.y<section.y||candidate.x+candidate.width>section.x+section.width||candidate.y+candidate.height>section.y+section.height))continue;
   if(others.some(other=>overlaps(candidate,other)&&!overlaps(card,other)))continue;
   const value=score(candidate)+shift*.5;
   if(value<bestScore){best=candidate;bestScore=value;}
  }
  if(best!==card){
   moves[card.id]={x:best.x,y:best.y};
   current.set(card.id,best);
  }
 }
 return moves;
}
