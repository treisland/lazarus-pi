import {copyOptimizedRoute} from './connection-optimizer.mjs';
import {branchLayoutData, branchRouteKeys, connectionIds, connectionSides, isBranched, sideIds} from './branching-connections.mjs';
import {mediaRect,mediaSettings} from './media-fit.mjs';
import {effectiveConnection} from './connection-settings.mjs';
import {anchor,connectionPath,resolvedCard,clone,allCards} from './core.mjs';
export const junctions=p=>p.junctions||[];
export function endpointItem(p,id){return resolvedCard(p,id)||junctions(p).find(j=>j.id===id)||null;}
export function endpointLabel(p,c,end){return sideIds(c,end).map(id=>endpointItem(p,id)?.title||'Free endpoint').join(', ');}
export function endpointPosition(p,c,end,geometry=x=>x,items=null){
 const item=items?.get(c[end])||endpointItem(p,c[end]);if(!item)return c[end+'Point'];
 if(!('width'in item))return {x:item.x,y:item.y};
 const box=geometry(item),detail=c[end+'Detail'];
 if(detail&&box.id===item.id){const image=box.imageBounds||box,point={x:image.x+image.width*detail.x,y:image.y+image.height*detail.y};if(image.clip){point.x=Math.max(image.clip.x,Math.min(image.clip.x+image.clip.width,point.x));point.y=Math.max(image.clip.y,Math.min(image.clip.y+image.clip.height,point.y));}return point;}
 return anchor(box,c[end+'Anchor']);
}
export function newConnection(boardId,from,to,extra={}){return {id:crypto.randomUUID(),boardId,from,to,fromAnchor:'right',toAnchor:'left',label:'',color:'#247665',style:'thread',width:3,arrow:false,notes:'',citations:[],routing:'auto',showStatus:false,...extra};}
export function detachEndpoint(p,c,end){const point=endpointPosition(p,c,end);c[end]=null;c[end+'Point']={...point};delete c[end+'Detail'];}
export function createJunction(p,c,end){
 const a=endpointPosition(p,c,'from'),b=endpointPosition(p,c,'to'),point=c.bend||{x:(a.x+b.x)/2,y:(a.y+b.y)/2};
 const j={id:crypto.randomUUID(),boardId:c.boardId,title:'Connection point',...point};(p.junctions??=[]).push(j);
 const original=c[end],bridge=newConnection(c.boardId,end==='from'?original:j.id,end==='from'?j.id:original,{label:'',color:c.color,style:c.style,width:c.width,fromAnchor:c.fromAnchor,toAnchor:c.toAnchor,...(c.certainty?{certainty:c.certainty}:{}),...(c.hierarchy!==undefined?{hierarchy:c.hierarchy}:{})});
 if(c[end+'Point'])bridge[end+'Point']=clone(c[end+'Point']);if(c[end+'Detail'])bridge[end+'Detail']=clone(c[end+'Detail']);
 c[end]=j.id;delete c[end+'Point'];delete c[end+'Detail'];delete c.bend;p.connections.push(bridge);return j;
}
export function removeJunction(p,id){for(const c of p.connections)for(const end of ['from','to'])if(c[end]===id)detachEndpoint(p,c,end);p.junctions=junctions(p).filter(j=>j.id!==id);}
const inside=(p,r)=>p.x>r.x&&p.x<r.x+r.width&&p.y>r.y&&p.y<r.y+r.height;
export function segmentBlocked(a,b,r){
 if(a.x===b.x)return a.x>r.x&&a.x<r.x+r.width&&Math.max(a.y,b.y)>r.y&&Math.min(a.y,b.y)<r.y+r.height;
 if(a.y===b.y)return a.y>r.y&&a.y<r.y+r.height&&Math.max(a.x,b.x)>r.x&&Math.min(a.x,b.x)<r.x+r.width;
 const dx=b.x-a.x,dy=b.y-a.y;let t0=0,t1=1;
 for(const [p,q]of [[-dx,a.x-r.x],[dx,r.x+r.width-a.x],[-dy,a.y-r.y],[dy,r.y+r.height-a.y]]){if(!p){if(q<0)return false;}else{const t=q/p;if(p<0)t0=Math.max(t0,t);else t1=Math.min(t1,t);}}return t0<t1&&t1>0&&t0<1;
}
// One bounded routing context per board render avoids rebuilding geometry for every edge.
// Signatures contain every obstacle coordinate, so a moved/resized/collapsed card cannot reuse stale paths.
const routeCache=new WeakMap(),geometryVersions=new WeakMap();
export function createRoutingContext(p,boardId,geometry=x=>x,{milliseconds=20}={}){
 const cards=allCards(p).filter(c=>c.boardId===boardId),items=new Map([...cards,...junctions(p).filter(j=>j.boardId===boardId)].map(c=>[c.id,c]));
 const boxes=cards.map(c=>({owner:c.id,...geometry(c)}));
 const signature=boxes.map(c=>[c.owner,c.id,c.x,c.y,c.width,c.height].join(',')).join(';');let boards=geometryVersions.get(p);if(!boards){boards=new Map();geometryVersions.set(p,boards);}const previous=boards.get(boardId),version=previous?.signature===signature?previous.version:(previous?.version||0)+1;boards.set(boardId,{signature,version});
 return {boxes,items,version,deadline:performance.now()+milliseconds,stats:{cacheHits:0,routes:0,fallbacks:0,expansions:0}};
}
class MinHeap{
 constructor(){this.values=[];}
 push(value){const a=this.values;a.push(value);let i=a.length-1;while(i){const parent=(i-1)>>1;if(a[parent].score<=value.score)break;a[i]=a[parent];i=parent;}a[i]=value;}
 pop(){const a=this.values,first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let child=i*2+1;if(child+1<a.length&&a[child+1].score<a[child].score)child++;if(a[child].score>=last.score)break;a[i]=a[child];i=child;}a[i]=last;}return first;}
 get size(){return this.values.length;}
}
export function routePoints(a,b,rects=[],options={}){
 const stats=options.stats||{},deadline=Math.min(options.deadline??Infinity,performance.now()+(options.milliseconds??4)),maxExpansions=options.maxExpansions??512,maxChecks=options.maxChecks??50000;
 stats.expansions=0;stats.checks=0;stats.fallback=null;
 const fallback=reason=>{stats.fallback=reason;return [a,b];};
 const blocked=(from,to,obstacles)=>{for(const r of obstacles){stats.checks++;if(stats.checks>maxChecks||((stats.checks&127)===0&&performance.now()>deadline))return null;if(inside(to,r)||segmentBlocked(from,to,r))return true;}return false;};
 if(performance.now()>deadline)return fallback('budget');
 const obstacles=rects.map(r=>({x:r.x-16,y:r.y-16,width:r.width+32,height:r.height+32})).filter(r=>!inside(a,r)&&!inside(b,r));
 const direct=blocked(a,b,obstacles);if(direct===null)return fallback('budget');if(!direct)return [a,b];
 if(performance.now()>deadline)return fallback('budget');
 const relevant=obstacles.filter(r=>r.x+r.width>=Math.min(a.x,b.x)-400&&r.x<=Math.max(a.x,b.x)+400&&r.y+r.height>=Math.min(a.y,b.y)-400&&r.y<=Math.max(a.y,b.y)+400).slice(0,24);
 const xs=[...new Set([a.x,b.x,...relevant.flatMap(r=>[r.x,r.x+r.width])])].sort((a,b)=>a-b),ys=[...new Set([a.y,b.y,...relevant.flatMap(r=>[r.y,r.y+r.height])])].sort((a,b)=>a-b);
 const key=(x,y)=>y*xs.length+x,start=key(xs.indexOf(a.x),ys.indexOf(a.y)),goal=key(xs.indexOf(b.x),ys.indexOf(b.y));
 const scores=new Map([[start,0]]),previous=new Map(),open=new MinHeap(),visited=new Set();open.push({id:start,score:0});
 while(open.size){if(stats.expansions>=maxExpansions||performance.now()>deadline)return fallback('budget');const current=open.pop().id;if(visited.has(current))continue;stats.expansions++;
 if(current===goal){const path=[];for(let n=current;n!==undefined;n=previous.get(n))path.unshift({x:xs[n%xs.length],y:ys[Math.floor(n/xs.length)]});return path.filter((v,i)=>!i||i===path.length-1||!((path[i-1].x===v.x&&path[i+1].x===v.x)||(path[i-1].y===v.y&&path[i+1].y===v.y)));}
 visited.add(current);const x=current%xs.length,y=Math.floor(current/xs.length),point={x:xs[x],y:ys[y]};
 for(const [nx,ny]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){if(nx<0||ny<0||nx>=xs.length||ny>=ys.length)continue;const n=key(nx,ny);if(visited.has(n))continue;const next={x:xs[nx],y:ys[ny]},collision=blocked(point,next,obstacles);if(collision===null)return fallback('budget');if(collision)continue;const score=scores.get(current)+Math.abs(next.x-point.x)+Math.abs(next.y-point.y);if(score<(scores.get(n)??Infinity)){scores.set(n,score);previous.set(n,current);open.push({id:n,score:score+Math.abs(next.x-b.x)+Math.abs(next.y-b.y)});}}
 }
 return fallback('enclosed');
}
export function routedPath(p,c,geometry=x=>x,context=null){
 const a=endpointPosition(p,c,'from',geometry,context?.items),b=endpointPosition(p,c,'to',geometry,context?.items);if(!a||!b)return '';
 if(c.bends?.length||c.bend||['direct','manual'].includes(c.routing))return connectionPath(a,b,c.style,c.bends?.length?c.bends:c.bend);
 context??=createRoutingContext(p,c.boardId,geometry);let cache=routeCache.get(p);if(!cache){cache=new Map();routeCache.set(p,cache);}
 const key=[c.boardId,context.version,a.x,a.y,b.x,b.y,c.from,c.to,c.style,c.routing].join('|'),previous=cache.get(c.id);
 if(previous?.key===key){context.stats.cacheHits++;return previous.path;}
 const obstacles=context.boxes.filter(x=>x.owner!==c.from&&x.owner!==c.to),stats={};
 const points=routePoints(a,b,obstacles,{deadline:context.deadline,stats});context.stats.routes++;context.stats.expansions+=stats.expansions;
 let path;if(points.length===2){let samples=[a,b];if(c.style==='elbow'){const x=(a.x+b.x)/2;samples=[a,{x,y:a.y},{x,y:b.y},b];}else if(['thread','yarn'].includes(c.style)){const offset=Math.max(45,Math.min(160,Math.abs(b.x-a.x)*.4));samples=Array.from({length:25},(_,i)=>{const t=i/24,u=1-t;return {x:u*u*u*a.x+3*u*u*t*(a.x+offset)+3*u*t*t*(b.x-offset)+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*a.y+3*u*t*t*b.y+t*t*t*b.y};});}
 // Budget fallbacks use a straight line without another expensive collision pass.
 let blocked=Boolean(stats.fallback);outer:for(let i=1;!blocked&&i<samples.length;i++)for(const r of obstacles){stats.checks++;if(stats.checks>50000||((stats.checks&127)===0&&performance.now()>context.deadline)){stats.fallback='budget';blocked=true;break outer;}if(segmentBlocked(samples[i-1],samples[i],r)){blocked=true;break outer;}}path=connectionPath(a,b,blocked?'clean':c.style);
 }else path=points.map((point,i)=>(i?'L ':'M ')+point.x+' '+point.y).join(' ');
 // Do not cache an incomplete budget fallback: a later idle render may find a better route.
 if(stats.fallback)context.stats.fallbacks++;
 if(!stats.fallback){if(cache.size>=5000&&!cache.has(c.id))cache.delete(cache.keys().next().value);cache.set(c.id,{key,path});}else cache.delete(c.id);
 return path;
}
export function duplicateConnectorNetwork(p,ids,map){
 const included=new Set(ids),original=[...p.connections],pending=new Set(junctions(p).map(j=>j.id)),added=[];
 while(pending.size){const seed=pending.values().next().value,component=new Set([seed]),queue=[seed];
 while(queue.length){const n=queue.pop();pending.delete(n);for(const c of original.filter(c=>c.from===n||c.to===n)){const other=c.from===n?c.to:c.from;if(junctions(p).some(j=>j.id===other)&&!component.has(other)){component.add(other);queue.push(other);}}}
 const boundary=original.filter(c=>component.has(c.from)||component.has(c.to)).flatMap(c=>[c.from,c.to]).filter(x=>x&&!component.has(x));
 if(boundary.length&&boundary.every(x=>included.has(x)))for(const j of junctions(p).filter(j=>component.has(j.id))){const n={...clone(j),id:crypto.randomUUID(),x:j.x+35,y:j.y+35};map.set(j.id,n.id);added.push(n);}
 }
 (p.junctions??=[]).push(...added);
 const copies=original.filter(c=>(!isBranched(c)||connectionIds(c).every(id=>map.has(id)))&&(map.has(c.from)||c.from===null)&&(map.has(c.to)||c.to===null)&&(map.has(c.from)||map.has(c.to))).map(c=>{const n={...clone(c),id:crypto.randomUUID(),from:c.from?map.get(c.from):null,to:c.to?map.get(c.to):null};if(isBranched(c))for(const end of connectionSides)n.branches[end]=c.branches[end].map(id=>map.get(id));if(c.branchClaims){
 const pairs=sideIds(n,'from').flatMap(from=>sideIds(n,'to').map(to=>[from,to]));
 n.branchClaims=c.branchClaims.map((id,index)=>{
   const claim=p.relationshipClaims.find(item=>item.id===id),[from,to]=pairs[index];
   const copy={...clone(claim),id:crypto.randomUUID(),fromEvidenceId:p.cards.find(card=>card.id===from).evidenceId,toEvidenceId:p.cards.find(card=>card.id===to).evidenceId};
   p.relationshipClaims.push(copy);
   return copy.id;
 });
 }if(c.claimId){const claim=p.relationshipClaims.find(x=>x.id===c.claimId),copy={...clone(claim),id:crypto.randomUUID(),fromEvidenceId:p.cards.find(x=>x.id===n.from).evidenceId,toEvidenceId:p.cards.find(x=>x.id===n.to).evidenceId};p.relationshipClaims.push(copy);n.claimId=copy.id;}for(const field of ['bend','fromPoint','toPoint'])if(n[field]){n[field].x+=35;n[field].y+=35;}for(const key of branchRouteKeys)if(n[key])n[key]={x:Math.min(100000,n[key].x+35),y:Math.min(100000,n[key].y+35)};if(n.bends)for(const point of n.bends){point.x+=35;point.y+=35;}return n;});p.connections.push(...copies);
}
export function projectConnections(p,ids){
 const allowed=[],seen=new Set(),nodes=junctions(p),connections=p.connections.filter(c=>!c.needsReconnect&&c.from!==c.to);
 for(const first of connections){if(seen.has(first.id))continue;const component=[],points=new Set(),queue=[first];let safe=true,hasCard=false;
 while(queue.length){const c=queue.pop();if(seen.has(c.id))continue;seen.add(c.id);component.push(c);
 for(const value of connectionIds(c)){if(value===null)continue;if(nodes.some(j=>j.id===value)){points.add(value);queue.push(...connections.filter(e=>(e.from===value||e.to===value)&&!seen.has(e.id)));}else{hasCard=true;if(!ids.has(value))safe=false;}}}
 if(safe&&hasCard)allowed.push(...component);
 }
 const pointIds=new Set(allowed.flatMap(c=>[c.from,c.to]));
 return {junctions:nodes.filter(j=>pointIds.has(j.id)).map(j=>({id:j.id,x:j.x,y:j.y})),connections:allowed.map(raw=>{const c=effectiveConnection(p,raw);return {id:c.id,from:c.from,to:c.to,...(c.optimizedGeometry?{optimizedGeometry:copyOptimizedRoute(c.optimizedGeometry)}:{}),...(isBranched(c)?{branches:{from:[...c.branches.from],to:[...c.branches.to]},...branchLayoutData(c)}:{}),fromAnchor:c.fromAnchor,toAnchor:c.toAnchor,label:c.label,...(c.claimCertainty?{claimCertainty:c.claimCertainty}:{}),color:c.color,width:c.width,style:c.style,arrow:c.arrow,pinStyle:c.pinStyle,pinColor:c.pinColor,pinSize:c.pinSize,pinVisibility:c.pinVisibility,...Object.fromEntries(['labelMode','fromLabel','toLabel','showLabel','showStatus','labelFont','labelSize','labelWeight','labelItalic','labelColor','labelBackground'].map(key=>[key,c[key]])),...(c.bends?{bends:c.bends.map(point=>({x:point.x,y:point.y}))}:{}),...(p.boards.some(b=>b.id===c.boardId&&b.kind==='people')?{certainty:c.certainty||'unverified'}:{}),...Object.fromEntries(['bend','fromPoint','toPoint','fromDetail','toDetail','routing','certainty'].filter(k=>c[k]!==undefined).map(k=>[k,['routing','certainty'].includes(k)?c[k]:{x:c[k].x,y:c[k].y}]))};})};
}

export function imageBounds(card,image,scale=1){
 if(!image?.naturalWidth||!image?.naturalHeight)return null;const rect=image.getBoundingClientRect(),node=image.closest('[data-card],.stage-card'),outer=node?.getBoundingClientRect();if(!outer||!rect.width||!rect.height)return null;
 const geometry=mediaRect(rect.width/scale,rect.height/scale,image.naturalWidth,image.naturalHeight,image.classList?.contains('entity-portrait')?{mode:'fill',x:.5,y:.5}:mediaSettings(card));
 return {x:card.x+(rect.x-outer.x)/scale+geometry.x,y:card.y+(rect.y-outer.y)/scale+geometry.y,width:geometry.width,height:geometry.height,clip:{x:card.x+(rect.x-outer.x)/scale,y:card.y+(rect.y-outer.y)/scale,width:rect.width/scale,height:rect.height/scale}};
}
export function sectionJunctions(p,sectionId){
 const result=[],pending=new Set(junctions(p).map(j=>j.id));
 while(pending.size){const first=pending.values().next().value,component=new Set([first]),queue=[first];let hasCard=false,contained=true;
 while(queue.length){const current=queue.pop();pending.delete(current);for(const c of p.connections.filter(c=>c.from===current||c.to===current)){const other=c.from===current?c.to:c.from;if(other===null){contained=false;continue;}const j=junctions(p).find(j=>j.id===other);if(j){if(!component.has(other)){component.add(other);queue.push(other);}}else{hasCard=true;if(p.cards.find(card=>card.id===other)?.sectionId!==sectionId)contained=false;}}}
 if(hasCard&&contained)result.push(...junctions(p).filter(j=>component.has(j.id)));
 }return result;
}
