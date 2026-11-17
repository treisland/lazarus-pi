import {anchor,connectionPath,resolvedCard,clone} from './core.mjs';
export const junctions=p=>p.junctions||[];
export function endpointItem(p,id){return resolvedCard(p,id)||junctions(p).find(j=>j.id===id)||null;}
export function endpointLabel(p,c,end){return endpointItem(p,c[end])?.title||'Free endpoint';}
export function endpointPosition(p,c,end,geometry=x=>x){
 const item=endpointItem(p,c[end]);if(!item)return c[end+'Point'];
 if(!('width'in item))return {x:item.x,y:item.y};
 const box=geometry(item),detail=c[end+'Detail'];
 if(detail&&box.id===item.id){const image=box.imageBounds||box;return {x:image.x+image.width*detail.x,y:image.y+image.height*detail.y};}
 return anchor(box,c[end+'Anchor']);
}
export function newConnection(boardId,from,to,extra={}){return {id:crypto.randomUUID(),boardId,from,to,fromAnchor:'right',toAnchor:'left',label:'relates to',color:'#247665',style:'thread',width:3,arrow:false,notes:'',citations:[],routing:'auto',...extra};}
export function detachEndpoint(p,c,end){const point=endpointPosition(p,c,end);c[end]=null;c[end+'Point']={...point};delete c[end+'Detail'];}
export function createJunction(p,c,end){
 const a=endpointPosition(p,c,'from'),b=endpointPosition(p,c,'to'),point=c.bend||{x:(a.x+b.x)/2,y:(a.y+b.y)/2};
 const j={id:crypto.randomUUID(),boardId:c.boardId,title:'Connection point',...point};(p.junctions??=[]).push(j);
 const original=c[end],bridge=newConnection(c.boardId,end==='from'?original:j.id,end==='from'?j.id:original,{label:'',color:c.color,style:c.style,width:c.width,fromAnchor:c.fromAnchor,toAnchor:c.toAnchor});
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
export function routePoints(a,b,rects=[]){
 const obstacles=rects.map(r=>({x:r.x-16,y:r.y-16,width:r.width+32,height:r.height+32})).filter(r=>!inside(a,r)&&!inside(b,r));
 if(!obstacles.some(r=>segmentBlocked(a,b,r)))return [a,b];
 const relevant=obstacles.filter(r=>r.x+r.width>=Math.min(a.x,b.x)-400&&r.x<=Math.max(a.x,b.x)+400&&r.y+r.height>=Math.min(a.y,b.y)-400&&r.y<=Math.max(a.y,b.y)+400).slice(0,40);
 const xs=[...new Set([a.x,b.x,...relevant.flatMap(r=>[r.x,r.x+r.width])])].sort((a,b)=>a-b),ys=[...new Set([a.y,b.y,...relevant.flatMap(r=>[r.y,r.y+r.height])])].sort((a,b)=>a-b);
 const key=(x,y)=>y*xs.length+x,start=key(xs.indexOf(a.x),ys.indexOf(a.y)),goal=key(xs.indexOf(b.x),ys.indexOf(b.y));
 const scores=new Map([[start,0]]),previous=new Map(),open=new Set([start]),visited=new Set();
 while(open.size){let current,best=Infinity;for(const n of open){const x=n%xs.length,y=Math.floor(n/xs.length),f=scores.get(n)+Math.abs(xs[x]-b.x)+Math.abs(ys[y]-b.y);if(f<best){best=f;current=n;}}
 if(current===goal){const path=[];for(let n=current;n!==undefined;n=previous.get(n))path.unshift({x:xs[n%xs.length],y:ys[Math.floor(n/xs.length)]});return path.filter((v,i)=>!i||i===path.length-1||!((path[i-1].x===v.x&&path[i+1].x===v.x)||(path[i-1].y===v.y&&path[i+1].y===v.y)));}
 open.delete(current);visited.add(current);const x=current%xs.length,y=Math.floor(current/xs.length),point={x:xs[x],y:ys[y]};
 for(const [nx,ny]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){if(nx<0||ny<0||nx>=xs.length||ny>=ys.length)continue;const n=key(nx,ny),next={x:xs[nx],y:ys[ny]};if(visited.has(n)||obstacles.some(r=>inside(next,r)||segmentBlocked(point,next,r)))continue;const score=scores.get(current)+Math.abs(next.x-point.x)+Math.abs(next.y-point.y);if(score<(scores.get(n)??Infinity)){scores.set(n,score);previous.set(n,current);open.add(n);}}
 }
 // A route may be impossible if overlapping obstacles enclose the endpoint; retain explicit geometry.
 return [a,b];
}
export function routedPath(p,c,geometry=x=>x){const a=endpointPosition(p,c,'from',geometry),b=endpointPosition(p,c,'to',geometry);if(!a||!b)return '';
 if(c.bend||c.routing==='direct')return connectionPath(a,b,c.style,c.bend);
 const obstacles=p.cards.filter(x=>x.boardId===c.boardId&&x.id!==c.from&&x.id!==c.to).map(x=>geometry(resolvedCard(p,x.id)));
 const points=routePoints(a,b,obstacles);if(points.length===2){let samples=[a,b];if(c.style==='elbow'){const x=(a.x+b.x)/2;samples=[a,{x,y:a.y},{x,y:b.y},b];}else if(['thread','yarn'].includes(c.style)){const offset=Math.max(45,Math.min(160,Math.abs(b.x-a.x)*.4));samples=Array.from({length:25},(_,i)=>{const t=i/24,u=1-t;return {x:u*u*u*a.x+3*u*u*t*(a.x+offset)+3*u*t*t*(b.x-offset)+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*a.y+3*u*t*t*b.y+t*t*t*b.y};});}const blocked=samples.some((point,i)=>i&&obstacles.some(r=>segmentBlocked(samples[i-1],point,r)));return connectionPath(a,b,blocked?'clean':c.style);}
 return points.map((p,i)=>(i?'L ':'M ')+p.x+' '+p.y).join(' ');
}
export function duplicateConnectorNetwork(p,ids,map){
 const included=new Set(ids),original=[...p.connections],pending=new Set(junctions(p).map(j=>j.id)),added=[];
 while(pending.size){const seed=pending.values().next().value,component=new Set([seed]),queue=[seed];
 while(queue.length){const n=queue.pop();pending.delete(n);for(const c of original.filter(c=>c.from===n||c.to===n)){const other=c.from===n?c.to:c.from;if(junctions(p).some(j=>j.id===other)&&!component.has(other)){component.add(other);queue.push(other);}}}
 const boundary=original.filter(c=>component.has(c.from)||component.has(c.to)).flatMap(c=>[c.from,c.to]).filter(x=>x&&!component.has(x));
 if(boundary.length&&boundary.every(x=>included.has(x)))for(const j of junctions(p).filter(j=>component.has(j.id))){const n={...clone(j),id:crypto.randomUUID(),x:j.x+35,y:j.y+35};map.set(j.id,n.id);added.push(n);}
 }
 (p.junctions??=[]).push(...added);
 const copies=original.filter(c=>(map.has(c.from)||c.from===null)&&(map.has(c.to)||c.to===null)&&(map.has(c.from)||map.has(c.to))).map(c=>{const n={...clone(c),id:crypto.randomUUID(),from:c.from?map.get(c.from):null,to:c.to?map.get(c.to):null};for(const field of ['bend','fromPoint','toPoint'])if(n[field]){n[field].x+=35;n[field].y+=35;}return n;});p.connections.push(...copies);
}
export function projectConnections(p,ids){
 const allowed=[],seen=new Set(),nodes=junctions(p);
 for(const first of p.connections){if(seen.has(first.id))continue;const component=[],points=new Set(),queue=[first];let safe=true,hasCard=false;
 while(queue.length){const c=queue.pop();if(seen.has(c.id))continue;seen.add(c.id);component.push(c);
 for(const end of ['from','to']){const value=c[end];if(value===null)continue;if(nodes.some(j=>j.id===value)){points.add(value);queue.push(...p.connections.filter(e=>(e.from===value||e.to===value)&&!seen.has(e.id)));}else{hasCard=true;if(!ids.has(value))safe=false;}}}
 if(safe&&hasCard)allowed.push(...component);
 }
 const pointIds=new Set(allowed.flatMap(c=>[c.from,c.to]));
 return {junctions:nodes.filter(j=>pointIds.has(j.id)).map(j=>({id:j.id,x:j.x,y:j.y})),connections:allowed.map(c=>({id:c.id,from:c.from,to:c.to,fromAnchor:c.fromAnchor,toAnchor:c.toAnchor,label:c.label,color:c.color,width:c.width,style:c.style,arrow:c.arrow,...Object.fromEntries(['bend','fromPoint','toPoint','fromDetail','toDetail','routing'].filter(k=>c[k]!==undefined).map(k=>[k,k==='routing'?c[k]:{x:c[k].x,y:c[k].y}]))}))};
}

export function imageBounds(card,image,scale=1){
 if(!image?.naturalWidth||!image?.naturalHeight)return null;const rect=image.getBoundingClientRect(),node=image.closest('[data-card],.stage-card'),outer=node?.getBoundingClientRect();if(!outer||!rect.width||!rect.height)return null;
 const fit=Math.min(rect.width/image.naturalWidth,rect.height/image.naturalHeight),width=image.naturalWidth*fit,height=image.naturalHeight*fit;
 return {x:card.x+(rect.x-outer.x+(rect.width-width)/2)/scale,y:card.y+(rect.y-outer.y+(rect.height-height)/2)/scale,width:width/scale,height:height/scale};
}
export function sectionJunctions(p,sectionId){
 const result=[],pending=new Set(junctions(p).map(j=>j.id));
 while(pending.size){const first=pending.values().next().value,component=new Set([first]),queue=[first];let hasCard=false,contained=true;
 while(queue.length){const current=queue.pop();pending.delete(current);for(const c of p.connections.filter(c=>c.from===current||c.to===current)){const other=c.from===current?c.to:c.from;if(other===null){contained=false;continue;}const j=junctions(p).find(j=>j.id===other);if(j){if(!component.has(other)){component.add(other);queue.push(other);}}else{hasCard=true;if(p.cards.find(card=>card.id===other)?.sectionId!==sectionId)contained=false;}}}
 if(hasCard&&contained)result.push(...junctions(p).filter(j=>component.has(j.id)));
 }return result;
}
