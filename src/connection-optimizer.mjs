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

const pinDirections={left:[-1,0],right:[1,0],top:[0,-1],bottom:[0,1]};
const pad=(box,gap)=>({x:box.x-gap,y:box.y-gap,width:box.width+2*gap,height:box.height+2*gap});
const labelBounds=({x,y,width,height})=>({x:x-width/2,y:y-height/2,width,height});
const hits=(lines,box)=>lines.some(([a,b])=>segmentBlocked(a,b,box));
function overlappingPins(edge,points,other){
 if(!edge.pinRadius||!other.pinRadius)return 0;
 let count=0;
 for(const [id,point] of [[edge.from,points[0]],[edge.to,points.at(-1)]]){
  if(!id||!point)continue;
  for(const [otherId,otherPoint] of [[other.from,other.points[0]],[other.to,other.points.at(-1)]]){
   if(id===otherId&&otherPoint&&length(point,otherPoint)<edge.pinRadius+other.pinRadius+4)count++;
  }
 }
 return count;
}
function edgePin(card,side){
 const [dx,dy]=pinDirections[side];
 return {x:card.x+card.width*(1+dx)/2,y:card.y+card.height*(1+dy)/2};
}
function pinExit(point,side){
 const [dx,dy]=pinDirections[side];
 return {x:point.x+dx*20,y:point.y+dy*20};
}
function facingSide(card,other){
 const x=other.x+other.width/2-card.x-card.width/2,y=other.y+other.height/2-card.y-card.height/2;
 return Math.abs(x)>=Math.abs(y)?x>=0?'right':'left':y>=0?'bottom':'top';
}

export function planConnectionOptimization(cards, connections, { deadline=performance.now()+350, alternatePins=false }={}) {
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
  const fromCard=byId.get(edge.from),toCard=byId.get(edge.to);
  const clearance=alternatePins?16:0;
  const paddedObstacles=obstacles.map(card=>pad(card,clearance));
  const score=({points,label,anchors})=>{
   const lines=segments(points);
   if(alternatePins&&points!==edge.points&&((fromCard&&hits(lines,fromCard))||(toCard&&hits(lines,toCard))))return Infinity;
   const blocked=blockedCount(points);
   if(blocked>baselineBlockages)return Infinity;
   const obstructions=paddedObstacles.filter(card=>hits(lines,card)).length;
   let conflicts=0;
   for(const other of others){
    if(performance.now()>deadline)return Infinity;
    for(const line of lines)for(const otherLine of segments(other.points))conflicts+=routeConflict(line,otherLine);
   }
   let collisions=0;
   if(alternatePins){
    for(const other of others){
     if(other.label&&hits(lines,labelBounds(other.label)))collisions++;
     collisions+=overlappingPins(edge,points,other);
    }
   }
   if(label&&edge.label){
    const area={x:label.x-edge.label.width/2,y:label.y-edge.label.height/2,width:edge.label.width,height:edge.label.height};
    collisions=cards.filter(card=>overlaps(area,card)).length;
    for(const other of others){
     if(other.label&&overlaps(area,labelBounds(other.label)))collisions++;
     if(alternatePins&&hits(segments(other.points),area))collisions++;
    }
   }
   return blocked*10000+obstructions*(alternatePins?2000:0)+conflicts*100+collisions*(alternatePins?600:120)+lines.reduce((sum,[a,b])=>sum+length(a,b),0)*(alternatePins ? .08 : .004)+(alternatePins?Math.max(0,lines.length-1)*8+(anchors?3:0):0)+(label?.penalty||0);
  };
  let best=baseline, bestScore=score(baseline);
  const tryRoute=(points,anchors)=>{
   if(points!==edge.points)points=simplify(points);
   if(points.length<2||points.length>64)return;
   for(const label of labelCandidates(points,edge.label)){
    if(performance.now()>deadline)return;
    const candidate={points,label,anchors}, value=score(candidate);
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
  if(alternatePins&&fromCard&&toCard&&edge.fromAnchor&&edge.toAnchor){
   const fromSides=[...new Set([facingSide(fromCard,toCard),edge.fromAnchor,...Object.keys(pinDirections)])];
   const toSides=[...new Set([facingSide(toCard,fromCard),edge.toAnchor,...Object.keys(pinDirections)])];
   for(const fromAnchor of fromSides)for(const toAnchor of toSides){
    if(performance.now()>deadline)break;
    const a=edgePin(fromCard,fromAnchor),b=edgePin(toCard,toAnchor),start=pinExit(a,fromAnchor),end=pinExit(b,toAnchor);
    const middle=routePoints(start,end,cards,{deadline});
    if(hits(segments(middle),fromCard)||hits(segments(middle),toCard))continue;
    tryRoute([a,...middle,b],{fromAnchor,toAnchor});
   }
  }
  if(best!==baseline){
   routes[edge.id]={...(best.points!==edge.points?{points:best.points}:{}),...(best.label?{label:{x:best.label.x,y:best.label.y}}:{}),...(best.anchors?{anchors:best.anchors}:{})};
  }
  settled.set(edge.id,{...edge,points:best.points,label:best.label&&{...edge.label,...best.label}});
 }
 return routes;
}
export function planBoardRoom(cards, { movable, gap=boardSpacing.comfortable, sections=[], corridors=[], maxShift=96, deadline=performance.now()+350 }) {
 const current=new Map(cards.map(card=>[card.id,card]));
 const paths=corridors.map(edge=>({...edge,lines:segments(edge.points)}));
 const linkedLabels=new Map();
 for(const {from,to,label,eligible} of paths){
  if(!eligible||!label)continue;
  const key=[from,to].sort().join(':');
  const previous=linkedLabels.get(key);
  linkedLabels.set(key,{width:Math.max(label.width,previous?.width||0),height:Math.max(label.height,previous?.height||0)});
 }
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
    const label=linkedLabels.get([card.id,other.id].sort().join(':'));
    const horizontal=label&&['left','right'].includes(facingSide(card,other));
    const extra=label?Math.max(0,(horizontal?label.width:label.height)+16-gap):0;
    const clearance=horizontal?{...expanded,x:expanded.x-extra,width:expanded.width+extra*2}:
     extra?{...expanded,y:expanded.y-extra,height:expanded.height+extra*2}:expanded;
    const overlapX=Math.min(clearance.x+clearance.width,other.x+other.width)-Math.max(clearance.x,other.x);
    const overlapY=Math.min(clearance.y+clearance.height,other.y+other.height)-Math.max(clearance.y,other.y);
    if(overlapX>0&&overlapY>0)total+=overlapX*overlapY;
   }
   for(const {from,to,lines,label} of paths){
    if(label&&overlaps(pad(box,16),labelBounds(label)))total+=gap*gap;
    if(from!==card.id&&to!==card.id&&hits(lines,expanded))total+=gap*gap;
   }
   return total;
  };
  const baseline=score(card);
  if(!baseline)continue;
  const collisions=others.filter(other=>overlaps(card,other));
  const intersecting=new Set(collisions.map(other=>other.id));
  let best=card,bestScore=baseline,bestOverlaps=collisions.length;
  const tryPosition=(x,y)=>{
   if(Math.abs(x)>100000||Math.abs(y)>100000||section&&(
    x<section.x||y<section.y||x+card.width>section.x+section.width||y+card.height>section.y+section.height))return;
   const candidate={...card,x,y};
   const overlapsNow=others.filter(other=>overlaps(candidate,other));
   if(overlapsNow.length>bestOverlaps||overlapsNow.some(other=>!intersecting.has(other.id)))return;
   const value=score(candidate)+length(card,candidate)*.5;
   if(overlapsNow.length<bestOverlaps||value<bestScore){
    best=candidate;bestScore=value;bestOverlaps=overlapsNow.length;
   }
  };
  for(let shift=24;shift<=maxShift&&performance.now()<deadline;shift+=24){
   for(const [dx,dy] of [[shift,0],[-shift,0],[0,shift],[0,-shift]])tryPosition(card.x+dx,card.y+dy);
  }
  if(bestOverlaps){
   const nearby=others.filter(other=>overlaps(pad(card,gap),other));
   const left=Math.min(...nearby.map(other=>other.x))-card.width-gap;
   const right=Math.max(...nearby.map(other=>other.x+other.width))+gap;
   const top=Math.min(...nearby.map(other=>other.y))-card.height-gap;
   const bottom=Math.max(...nearby.map(other=>other.y+other.height))+gap;
   for(const x of [card.x,left,right])for(const y of [card.y,top,bottom]){
    if(performance.now()>deadline)break;
    tryPosition(x,y);
   }
  }
  if(best!==card){
   moves[card.id]={x:best.x,y:best.y};
   current.set(card.id,best);
  }
 }
 return moves;
}


function assessLayout(cards,edges,{gap,deadline}){
 let conflicts=0,cardOverlaps=0,cost=0;
 const lines=edges.map(edge=>segments(edge.points));
 const labels=edges.map(edge=>edge.labels?.map(labelBounds)||(edge.label?[labelBounds(edge.label)]:[]));
 for(let i=0;i<cards.length;i++){
  if(performance.now()>deadline)return null;
  for(let j=i+1;j<cards.length;j++){
   if(overlaps(cards[i],cards[j])){conflicts++;cardOverlaps++;}
   if(overlaps(pad(cards[i],gap),cards[j]))cost+=40;
  }
 }
 for(let i=0;i<edges.length;i++){
  if(performance.now()>deadline)return null;
  const edge=edges[i];
  for(const card of cards){
   const endpoint=edge.endpointIds?.includes(card.id)??(card.id===edge.from||card.id===edge.to);
   if(endpoint?edge.eligible&&hits(lines[i],card):hits(lines[i],pad(card,16)))conflicts++;
   for(const label of labels[i])if(overlaps(label,pad(card,8)))conflicts++;
  }
  for(let j=0;j<edges.length;j++){
   if((j&15)===0&&performance.now()>deadline)return null;
   if(i===j)continue;
   for(const label of labels[i])if(hits(lines[j],label))conflicts++;
   if(j<i){
    conflicts+=overlappingPins(edge,edge.points,edges[j]);
    for(const label of labels[i])for(const other of labels[j])if(overlaps(label,other))conflicts++;
    for(const a of lines[i])for(const b of lines[j])cost+=routeConflict(a,b)*100;
   }
  }
  const simplified=segments(simplify(edge.points));
  cost+=simplified.reduce((sum,[a,b])=>sum+length(a,b),0)*.08+Math.max(0,simplified.length-1)*8;
 }
 return {conflicts,cardOverlaps,cost};
}

export function planBoardConnections(cards,edges,{movable,gap=boardSpacing.comfortable,sections=[],deadline=performance.now()+650}){
 const settings={gap,deadline};
 const original=new Map(cards.map(card=>[card.id,card]));
 let best=assessLayout(cards,edges,settings),moves={},routes={};
 if(!best)return {moves,routes,conflicts:null};
 for(let pass=0;pass<3&&performance.now()<deadline;pass++){
  const workDeadline=deadline-45;
  const roomDeadline=performance.now()+(workDeadline-performance.now())*.4;
  const shifts=planBoardRoom(cards,{movable,gap,sections,corridors:edges,maxShift:240,deadline:roomDeadline});
  const nextCards=cards.map(card=>shifts[card.id]?{...card,...shifts[card.id]}:card);
  const byId=new Map(nextCards.map(card=>[card.id,card]));
  const movedRoutes={};
  const nextEdges=edges.map(edge=>{
   if(!edge.eligible||!shifts[edge.from]&&!shifts[edge.to])return edge;
   const a=edgePin(byId.get(edge.from),edge.fromAnchor),b=edgePin(byId.get(edge.to),edge.toAnchor);
   const middle=routePoints(pinExit(a,edge.fromAnchor),pinExit(b,edge.toAnchor),nextCards,{deadline});
   const points=simplify([a,...middle,b]);
   const label=edge.label&&{x:(a.x+b.x)/2,y:(a.y+b.y)/2};
   movedRoutes[edge.id]={points,...(label?{label}:{})};
   return {...edge,points,label:label&&{...edge.label,...label}};
  });
  const adjustments=planConnectionOptimization(nextCards,nextEdges,{deadline:workDeadline,alternatePins:true});
  const planned=nextEdges.map(edge=>{
   const route=adjustments[edge.id];
   return route?{...edge,...route.anchors,points:route.points||edge.points,label:route.label&&edge.label?{...edge.label,...route.label}:edge.label}:edge;
  });
  const assessment=assessLayout(nextCards,planned,settings);
  if(!assessment)break;
  assessment.cost+=nextCards.reduce((sum,card)=>sum+length(card,original.get(card.id)),0)*.18;
  const worseClearance=assessment.conflicts>best.conflicts||assessment.conflicts===best.conflicts&&assessment.cost>=best.cost-.25;
  if(assessment.cardOverlaps>best.cardOverlaps||assessment.cardOverlaps===best.cardOverlaps&&worseClearance)break;
  best=assessment;cards=nextCards;edges=planned;moves={...moves,...shifts};
  for(const id of new Set([...Object.keys(movedRoutes),...Object.keys(adjustments)])){
   routes[id]={...routes[id],...movedRoutes[id],...adjustments[id]};
  }
  if(!best.conflicts)break;
 }
 return {moves,routes,conflicts:best.conflicts};
}

export function measureConnectionClearance(cards,edges,{deadline=performance.now()+120}={}){
 return assessLayout(cards,edges,{gap:0,deadline})??null;
}
