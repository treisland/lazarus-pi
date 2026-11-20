import {copyOptimizedRoute,optimizationSignature,validateOptimizedRoute} from './connection-optimizer.mjs';
import {branchLayoutData, branchLayoutKeys, branchLayouts, branchRouteKeys, branchLimit, connectionIds, connectionSides, isBranched} from './branching-connections.mjs';
const pointKeys=['bend','fromPoint','toPoint','fromDetail','toDetail'];
const appearanceKeys=['fromAnchor','toAnchor','routing'];
export function captureConnections(project,view){
 const optimization=project.boards.find(board=>board.id===view.boardId)?.connectionOptimization;
 const routes=optimization&&optimization.signature===optimizationSignature(project,view.boardId)?optimization.routes:null;
 if(routes)view.optimizationCardIds=project.cards.filter(card=>card.boardId===view.boardId).map(card=>card.id);
 else delete view.optimizationCardIds;
 view.connectionLayout=project.connections.filter(c=>c.boardId===view.boardId).map(c=>({id:c.id,from:c.from,to:c.to,...(routes&&Object.hasOwn(routes,c.id)?{optimizedGeometry:copyOptimizedRoute(routes[c.id])}:{}),...(isBranched(c)?{branches:structuredClone(c.branches),...branchLayoutData(c)}:{}),...Object.fromEntries(pointKeys.filter(k=>c[k]!==undefined).map(k=>[k,{x:c[k].x,y:c[k].y}])),...(c.bends?{bends:c.bends.map(point=>({x:point.x,y:point.y}))}:{}),...Object.fromEntries(appearanceKeys.filter(k=>c[k]!==undefined).map(k=>[k,c[k]]))}));
 view.junctionLayout=(project.junctions||[]).filter(j=>j.boardId===view.boardId).map(j=>({id:j.id,x:j.x,y:j.y}));
}
export function compositionConnections(project,view,{allowOptimization=false}={}){
 const saved=new Map((view.connectionLayout||[]).map(c=>[c.id,c])),junctions=new Map((view.junctionLayout||[]).map(j=>[j.id,j]));
 return {...project,junctions:(project.junctions||[]).map(j=>({...j,...(junctions.get(j.id)||{})})),connections:project.connections.map(c=>{const {optimizedGeometry:ignored,...base}=c;const layout=saved.get(c.id);if(!layout||layout.from!==c.from||layout.to!==c.to||JSON.stringify(layout.branches)!==JSON.stringify(c.branches))return base;const result=base;for(const k of [...pointKeys,...appearanceKeys,'bends',...branchLayoutKeys])delete result[k];Object.assign(result,branchLayoutData(layout));if(layout.bends)result.bends=structuredClone(layout.bends);if(layout.routing!==undefined&&c.appearanceOverrides!==undefined)result.appearanceOverrides={...c.appearanceOverrides,routing:layout.routing};for(const k of [...pointKeys,...appearanceKeys])if(layout[k]!==undefined)result[k]=structuredClone(layout[k]);if(allowOptimization&&layout.optimizedGeometry)result.optimizedGeometry=copyOptimizedRoute(layout.optimizedGeometry);return result;})};
}
export function validateConnectionLayout(view,{legacy=false}={}){
 if(legacy&&view.connectionLayout===undefined&&view.junctionLayout===undefined)return;
 const identity=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,200}$/.test(id),point=(p,detail=false)=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(detail?p.x>=0&&p.x<=1&&p.y>=0&&p.y<=1:Math.abs(p.x)<=100000&&Math.abs(p.y)<=100000);
 if(!Array.isArray(view.connectionLayout)||view.connectionLayout.length>5000||!Array.isArray(view.junctionLayout)||view.junctionLayout.length>5000)throw Error('Invalid saved connector layout.');
 if(view.optimizationCardIds!==undefined&&(!Array.isArray(view.optimizationCardIds)||view.optimizationCardIds.length>5000||!view.optimizationCardIds.every(identity)))throw Error('Invalid optimized view dependencies.');
 for(const connection of view.connectionLayout)if(connection?.optimizedGeometry!==undefined){
  if(!view.optimizationCardIds?.length)throw Error('Missing optimized view dependencies.');
  validateOptimizedRoute(connection.optimizedGeometry);
 }
 const seen=new Set();for(const c of view.connectionLayout){if(!c||!identity(c.id)||seen.has(c.id)||c.from!==null&&!identity(c.from)||c.to!==null&&!identity(c.to))throw Error('Invalid saved connector identity.');seen.add(c.id);if(c.branches!==undefined&&(!c.branches||!connectionSides.every(end=>Array.isArray(c.branches[end])&&c.branches[end].length<branchLimit)||!connectionSides.some(end=>c.branches[end].length)||!connectionIds(c).every(identity)||new Set(connectionIds(c)).size!==connectionIds(c).length))throw Error('Invalid saved branch endpoints.');if(c.branchLayout!==undefined&&(!c.branches||!branchLayouts.includes(c.branchLayout)))throw Error('Invalid saved branch layout.');if(branchRouteKeys.some(key=>c[key]!==undefined&&(!c.branches||!point(c[key]))))throw Error('Invalid saved branch junction.');if(c.bends!==undefined&&(!Array.isArray(c.bends)||c.bends.length>20||c.bends.some(p=>!point(p))))throw Error('Invalid saved manual bends.');for(const k of pointKeys)if(c[k]!==undefined&&!point(c[k],k.endsWith('Detail')))throw Error('Invalid saved connector geometry.');for(const k of ['fromAnchor','toAnchor'])if(c[k]!==undefined&&!['top','right','bottom','left'].includes(c[k]))throw Error('Invalid saved connector anchor.');if(c.routing!==undefined&&!['auto','manual','direct'].includes(c.routing))throw Error('Invalid saved connector route.');}
 seen.clear();for(const j of view.junctionLayout){if(!j||!identity(j.id)||seen.has(j.id)||!point(j))throw Error('Invalid saved junction geometry.');seen.add(j.id);}
}
