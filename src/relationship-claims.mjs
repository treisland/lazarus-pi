import {fitNewMediaPlacement} from './media-fit.mjs';
import {branchLayoutKeys, branchLimit, connectionSides, isBranched, setBranchSide, sideIds} from './branching-connections.mjs';
import {detachLinkedClaim} from './investigation-claims.mjs';
export const CLAIM_CERTAINTIES=['unverified','confirmed','disputed'];
export const isEntity=e=>e?.type==='person';
export const entityCategory=e=>isEntity(e)?e.attributes?.entityKind||'person':'evidence';
export function validateClaims(p,all=new Set()){
 const claims=p.relationshipClaims;if(claims===undefined){if(p.connections.some(c=>c.claimId||c.branchClaims))throw Error('Missing relationship claims.');return;}
 if(!Array.isArray(claims)||claims.length>5000)throw Error('Invalid relationship claims.');const entities=new Set(p.evidence.filter(isEntity).map(e=>e.id)),evidence=new Set(p.evidence.map(e=>e.id)),sources=new Set(p.sources.map(s=>s.id)),ids=new Set();
 const text=(v,n)=>typeof v==='string'&&v.length<=n,date=v=>v===''||/^\d{4}-\d{2}-\d{2}$/.test(v)&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
 for(const c of claims){if(!c||typeof c.id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(c.id)||ids.has(c.id)||all.has(c.id))throw Error('Invalid relationship claim identity.');ids.add(c.id);all.add(c.id);if(!entities.has(c.fromEvidenceId)||!entities.has(c.toEvidenceId)||c.fromEvidenceId===c.toEvidenceId||!text(c.type,100)||!c.type.trim()||typeof c.directed!=='boolean'||!CLAIM_CERTAINTIES.includes(c.certainty)||!text(c.notes,20000)||!text(c.periodLabel,200)||!date(c.periodStart)||!date(c.periodEnd)||c.periodStart&&c.periodEnd&&c.periodStart>c.periodEnd)throw Error('Invalid relationship claim.');
 for(const key of ['supportingEvidenceIds','contradictingEvidenceIds'])if(!Array.isArray(c[key])||c[key].length>5000||new Set(c[key]).size!==c[key].length||c[key].some(id=>!evidence.has(id)))throw Error('Invalid claim evidence.');if(c.supportingEvidenceIds.some(id=>c.contradictingEvidenceIds.includes(id)))throw Error('Choose one evidence role per record.');
 if(!Array.isArray(c.citations)||c.citations.length>100||c.citations.some(ci=>!sources.has(ci.sourceId)||!text(ci.locator,2000)||ci.page!==undefined&&(!Number.isInteger(ci.page)||ci.page<1||ci.page>10000)||ci.start!==undefined&&(!Number.isFinite(ci.start)||!Number.isFinite(ci.end)||ci.start<0||ci.end<ci.start||ci.end>1e7)))throw Error('Invalid claim citations.');}
 for(const edge of p.connections)if(edge.claimId!==undefined){const claim=claims.find(c=>c.id===edge.claimId),a=p.cards.find(c=>c.id===edge.from),b=p.cards.find(c=>c.id===edge.to);if(!claim||a?.evidenceId!==claim.fromEvidenceId||b?.evidenceId!==claim.toEvidenceId)throw Error('Invalid claim placement.');}
 const byId=new Map(claims.map(claim=>[claim.id,claim])), cards=new Map(p.cards.map(card=>[card.id,card]));
 for(const edge of p.connections.filter(edge=>edge.branchClaims!==undefined)){
   const refs=edge.branchClaims;
   if(!edge.branches||edge.claimId||!Array.isArray(refs)||
      !connectionSides.every(end=>Array.isArray(edge.branches[end])&&edge.branches[end].length<branchLimit))
     throw Error('Invalid claim group.');
   const expected=branchPairs(edge,cards);
   if(refs.length!==expected.length||new Set(refs).size!==refs.length)throw Error('Invalid claim group coverage.');
   const attached=refs.map(id=>byId.get(id)), first=attached[0];
   if(attached.some((claim,index)=>!claim||claim.fromEvidenceId!==expected[index][0]||
      claim.toEvidenceId!==expected[index][1]||claim.type!==first.type||claim.directed!==first.directed))
     throw Error('Invalid claim group coverage.');
 }
}
export function newClaim(fromEvidenceId,toEvidenceId,values={}){return {id:crypto.randomUUID(),fromEvidenceId,toEvidenceId,type:'Related to',directed:true,certainty:'unverified',periodStart:'',periodEnd:'',periodLabel:'',notes:'',citations:[],supportingEvidenceIds:[],contradictingEvidenceIds:[],...values};}
export function addClaim(p,claim){const candidate={...p,relationshipClaims:[...(p.relationshipClaims||[]),claim]};validateClaims(candidate);p.relationshipClaims=candidate.relationshipClaims;return claim;}
function placement(p,evidenceId,boardId,x,size){let c=p.cards.find(c=>c.evidenceId===evidenceId&&c.boardId===boardId);if(!c){c={id:crypto.randomUUID(),evidenceId,boardId,x,y:140,width:280,height:260,sectionId:null};fitNewMediaPlacement(c,size);p.cards.push(c);}return c;}
export function placeClaim(p,claimId,boardId,mediaSizes){const claim=p.relationshipClaims?.find(c=>c.id===claimId);if(!claim||!p.boards.some(b=>b.id===boardId))throw Error('Choose an existing claim and board.');const existing=p.connections.find(c=>connectionClaimIds(c).includes(claimId)&&c.boardId===boardId);if(existing)return existing;const x=Math.min(98500,Math.max(60,...p.cards.filter(c=>c.boardId===boardId).map(c=>c.x+c.width+60))),a=placement(p,claim.fromEvidenceId,boardId,x,mediaSizes?.get(claim.fromEvidenceId)),b=placement(p,claim.toEvidenceId,boardId,Math.min(99000,x+380),mediaSizes?.get(claim.toEvidenceId));const edge={id:crypto.randomUUID(),boardId,claimId,from:a.id,to:b.id,fromAnchor:'right',toAnchor:'left',label:'',notes:'',citations:[],color:'#247665',style:'thread',width:3,arrow:false,appearanceOverrides:{},hierarchy:/^reports[ -]to$/i.test(claim.type)};p.connections.push(edge);return edge;}
export function updateClaim(p,id,patch){
 const claim=p.relationshipClaims?.find(c=>c.id===id);
 if(!claim)throw Error('Claim no longer exists.');
 const proposed={...claim,...patch,id},copy=structuredClone(p);
 const topology=['fromEvidenceId','toEvidenceId','type','directed'].some(key=>claim[key]!==proposed[key]);
 const reversed=claim.fromEvidenceId===proposed.toEvidenceId&&claim.toEvidenceId===proposed.fromEvidenceId;
 Object.assign(copy.relationshipClaims.find(c=>c.id===id),proposed);
 if(topology)retarget(copy,id,reversed);
 validateClaims(copy);
 Object.assign(claim,proposed);
 if(topology)retarget(p,id,reversed);
 return claim;
}
function swapEndLabels(edge){
 const {fromLabel,toLabel}=edge;
 if(toLabel===undefined)delete edge.fromLabel;else edge.fromLabel=toLabel;
 if(fromLabel===undefined)delete edge.toLabel;else edge.toLabel=fromLabel;
}
function retarget(p,id,reversed){
 const claim=p.relationshipClaims.find(c=>c.id===id);
 for(const edge of p.connections.filter(c=>c.claimId===id)){
   const a=p.cards.find(card=>card.id===edge.from&&card.evidenceId===claim.fromEvidenceId)||placement(p,claim.fromEvidenceId,edge.boardId,100);
   const b=p.cards.find(card=>card.id===edge.to&&card.evidenceId===claim.toEvidenceId)||placement(p,claim.toEvidenceId,edge.boardId,480);
   if(edge.from!==a.id){edge.from=a.id;delete edge.fromDetail;}
   if(edge.to!==b.id){edge.to=b.id;delete edge.toDetail;}
   if(reversed)swapEndLabels(edge);
   edge.hierarchy=/^reports[ -]to$/i.test(claim.type);
 }
 for(const edge of p.connections.filter(c=>c.branchClaims?.includes(id)))rebuildClaimGroup(p,edge,new Set(),undefined,reversed?id:undefined);
}
export function promoteConnector(p,id){const edge=p.connections.find(c=>c.id===id);if(!edge)throw Error('Connection not found.');if(isBranched(edge))throw Error('Share this group from the branching connection inspector.');if(edge.claimId)return p.relationshipClaims.find(c=>c.id===edge.claimId);const a=p.cards.find(c=>c.id===edge.from),b=p.cards.find(c=>c.id===edge.to);if(!isEntity(p.evidence.find(e=>e.id===a?.evidenceId))||!isEntity(p.evidence.find(e=>e.id===b?.evidenceId)))throw Error('Promote connectors between people, organizations or places.');const claim=newClaim(a.evidenceId,b.evidenceId,{type:edge.label.trim()||'Related to',directed:edge.arrow,certainty:edge.certainty||'unverified',notes:edge.notes,citations:structuredClone(edge.citations)});addClaim(p,claim);edge.claimId=claim.id;edge.label='';edge.notes='';edge.citations=[];edge.arrow=false;return claim;}
export function claimMeaning(p,edge){
 if(edge.branchClaims){
   const claims=edge.branchClaims.map(id=>p.relationshipClaims.find(claim=>claim.id===id)).filter(Boolean);
   const first=claims[0];
   if(!first)return {};
   const uniform=claims.every(claim=>claim.certainty===first.certainty);
   return {label:first.type,arrow:first.directed,certainty:uniform&&first.certainty==='confirmed'?'confirmed':'unverified',
     claimCertainty:uniform?first.certainty:'mixed'};
 }
 const c=p.relationshipClaims?.find(c=>c.id===edge.claimId);return c?{label:c.type+(c.periodLabel?' · '+c.periodLabel:''),arrow:c.directed,notes:c.notes,citations:c.citations,certainty:c.certainty==='confirmed'?'confirmed':'unverified',claimCertainty:c.certainty}:{};}
export function removeClaim(p,id,{keepBoardConnections=false}={}){
 const claim=p.relationshipClaims?.find(claim=>claim.id===id);
 if(!claim)return;
 const removed=new Set();
 const standalone=edge=>{
   Object.assign(edge,claimMeaning(p,{claimId:id}));
   if(edge.label.length>200)edge.label=edge.label.slice(0,199)+'…';
   edge.citations=structuredClone(edge.citations);
   edge.certainty=claim.certainty==='confirmed'?'confirmed':'unverified';
   if(claim.certainty!=='disputed')delete edge.claimCertainty;
   delete edge.claimId;
   delete edge.branchClaims;
   // The board styling can inherit, but the detached line keeps the claim's direction.
   if(edge.appearanceOverrides!==undefined)edge.appearanceOverrides={...edge.appearanceOverrides,arrow:claim.directed};
 };
 for(const edge of [...p.connections]){
   if(edge.claimId===id){
     if(keepBoardConnections)standalone(edge);
     else removed.add(edge.id);
   }else if(edge.branchClaims?.includes(id)){
     if(keepBoardConnections){
       const from=sideIds(edge,'from'),to=sideIds(edge,'to'),index=edge.branchClaims.indexOf(id);
       const detached=structuredClone(edge);
       detached.id=crypto.randomUUID();
       setBranchSide(detached,'from',[from[Math.floor(index/to.length)]]);
       setBranchSide(detached,'to',[to[index%to.length]]);
       delete detached.bend;
       delete detached.bends;
       if(edge.branchLayout==='tree'){detached.fromAnchor='bottom';detached.toAnchor='top';}
       standalone(detached);
       p.connections.push(detached);
     }
     rebuildClaimGroup(p,edge,new Set([id]));
   }
 }
 for(const view of p.views)if(view.connectionLayout?.some(c=>removed.has(c.id))){
   view.connectionLayout=view.connectionLayout.filter(c=>!removed.has(c.id));
   view.needsReview=true;
 }
 p.relationshipClaims=p.relationshipClaims.filter(c=>c.id!==id);
 detachLinkedClaim(p,id);
 p.connections=p.connections.filter(c=>!removed.has(c.id));
}
export function claimNeighborhood(p,root,depth=1){const ids=new Set(root?[root]:[]),claims=new Set();for(let i=0;i<depth;i++){const found=[];for(const c of p.relationshipClaims||[])if(ids.has(c.fromEvidenceId)||ids.has(c.toEvidenceId)){claims.add(c.id);found.push(c.fromEvidenceId,c.toEvidenceId);}found.forEach(id=>ids.add(id));}return {entities:p.evidence.filter(e=>ids.has(e.id)),claims:(p.relationshipClaims||[]).filter(c=>claims.has(c.id))};}
export function reportingLevels(p){
 const entities=p.evidence.filter(isEntity),links=(p.relationshipClaims||[]).filter(c=>c.directed&&/^reports[ -]to$/i.test(c.type)),parents=new Map(entities.map(e=>[e.id,[]]));for(const c of links)parents.get(c.fromEvidenceId).push(c.toEvidenceId);
 const levels=new Map(),cycles=new Set(),state=new Map();
 // Iterative depth-first traversal supports deep reporting chains without call-stack overflow.
 for(const entity of entities){if(state.get(entity.id)===2)continue;const stack=[{id:entity.id,index:0,level:0}],active=new Map([[entity.id,0]]);state.set(entity.id,1);while(stack.length){const frame=stack.at(-1),list=parents.get(frame.id);if(frame.index<list.length){const parent=list[frame.index++];if(state.get(parent)===1){for(let i=active.get(parent);i<stack.length;i++)cycles.add(stack[i].id);}else if(state.get(parent)===2)frame.level=Math.max(frame.level,(levels.get(parent)||0)+1);else{active.set(parent,stack.length);state.set(parent,1);stack.push({id:parent,index:0,level:0});}}else{const level=Math.min(entities.length,frame.level);levels.set(frame.id,level);state.set(frame.id,2);active.delete(frame.id);stack.pop();if(stack.length)stack.at(-1).level=Math.max(stack.at(-1).level,level+1);}}}
 return {levels,cycles,links};
}


export const connectionClaimIds = edge => edge.branchClaims || (edge.claimId ? [edge.claimId] : []);

export function renameConnectionClaims(project, edge, type) {
  type=type.trim();
  if(!type||type.length>100)throw Error('Enter a relationship label of 1 to 100 characters.');
  const ids=new Set(connectionClaimIds(edge));
  const changed=new Set();
  for(const claim of project.relationshipClaims||[])if(ids.has(claim.id)&&claim.type!==type){
    claim.type=type;
    changed.add(claim.id);
  }
  for(const connection of [...project.connections]){
    if(changed.has(connection.claimId))connection.hierarchy=/^reports[ -]to$/i.test(type);
    if(!connection.branchClaims?.some(id=>changed.has(id)))continue;
    const claims=connection.branchClaims.map(id=>project.relationshipClaims.find(claim=>claim.id===id));
    if(claims.every(claim=>claim.type===type))connection.hierarchy=/^reports[ -]to$/i.test(type);
    else rebuildClaimGroup(project,connection);
  }
}

function branchPairs(edge, cards) {
  return sideIds(edge,'from').flatMap(from => sideIds(edge,'to').map(to => [
    cards.get(from)?.evidenceId, cards.get(to)?.evidenceId
  ]));
}

export function planClaimBranches(project, edge, template) {
  const cards = new Map(project.cards.map(card => [card.id, card]));
  const pairs = branchPairs(edge, cards);
  const entities = new Set(project.evidence.filter(isEntity).map(card => card.id));
  if (pairs.some(([from,to]) => !entities.has(from) || !entities.has(to) || from === to) ||
      new Set(pairs.map(pair => pair.join('/'))).size !== pairs.length)
    throw Error('Choose a different entity for each card in a shared relationship.');
  const claims = project.relationshipClaims || [];
  const preferred = new Set(connectionClaimIds(edge));
  const existing = new Map();
  for (const claim of claims) if (claim.type === template.type && claim.directed === template.directed) {
    const key = claim.fromEvidenceId + '/' + claim.toEvidenceId;
    if (!existing.has(key) || preferred.has(claim.id)) existing.set(key,claim);
  }
  const created = [];
  const ids = pairs.map(([from,to]) => {
    const match = existing.get(from+'/'+to);
    if (match) return match.id;
    const claim = newClaim(from,to,{type:template.type,directed:template.directed});
    created.push(claim);
    return claim.id;
  });
  if (claims.length + created.length > 5000) throw Error('Project limit: 5,000 shared relationship claims.');
  return {ids, created};
}

export function applyClaimBranches(project, edge, proposed, {ids,created}) {
  project.relationshipClaims = [...(project.relationshipClaims || []), ...created];
  for (const key of ['claimId','branchClaims','branches',...branchLayoutKeys,'fromDetail','toDetail','fromPoint','toPoint'])
    delete edge[key];
  Object.assign(edge,proposed);
  delete edge.claimId;
  if (isBranched(edge)) edge.branchClaims = ids;
  else { delete edge.branchClaims; edge.claimId = ids[0]; }
  // Avoid drawing a second line for the same claim between the same two board cards.
  const pairs = new Set(sideIds(edge,'from').flatMap(from => sideIds(edge,'to').map(to => from+'/'+to)));
  const redundant = new Set(project.connections.filter(other => other!==edge && other.boardId===edge.boardId &&
    ids.includes(other.claimId) && pairs.has(other.from+'/'+other.to)).map(other=>other.id));
  project.connections = project.connections.filter(other => !redundant.has(other.id));
  for(const view of project.views)if(view.connectionLayout?.some(other=>redundant.has(other.id))){
    view.connectionLayout=view.connectionLayout.filter(other=>!redundant.has(other.id));
    view.needsReview=true;
  }
}

export function pruneClaimBranch(project, edge, cardId) {
  rebuildClaimGroup(project,edge,new Set(),cardId);
}

function rebuildClaimGroup(project, edge, excluded = new Set(), removedCard, reversedClaim) {
  const cards = new Map(project.cards.map(card => [card.id, card]));
  const claims = new Map(project.relationshipClaims.map(claim => [claim.id, claim]));
  const from = sideIds(edge,'from'), to = sideIds(edge,'to');
  const rows = new Map();
  for (let i=0;i<from.length;i++) {
    const byMeaning = new Map();
    for (let j=0;j<to.length;j++) {
      const id=edge.branchClaims[i*to.length+j], claim=claims.get(id);
      if (!claim||excluded.has(id)||from[i]===removedCard||to[j]===removedCard) continue;
      const a=claim.fromEvidenceId===cards.get(from[i])?.evidenceId?cards.get(from[i]):placement(project,claim.fromEvidenceId,edge.boardId,100);
      const b=claim.toEvidenceId===cards.get(to[j])?.evidenceId?cards.get(to[j]):placement(project,claim.toEvidenceId,edge.boardId,480);
      const meaning=JSON.stringify([claim.type,claim.directed,a.id]);
      if (!byMeaning.has(meaning)) byMeaning.set(meaning,{from:a.id,to:[],ids:[]});
      const row=byMeaning.get(meaning);row.to.push(b.id);row.ids.push(id);
    }
    for (const row of byMeaning.values()) {
      const claim=claims.get(row.ids[0]);
      const key=JSON.stringify([claim.type,claim.directed,row.to]);
      if (!rows.has(key)) rows.set(key,{from:[],to:row.to,ids:[]});
      const group=rows.get(key);
      if(group.from.includes(row.from)){
        // Preserve separately sourced claims when retargeting creates an overlapping pair.
        rows.set(JSON.stringify([key,row.ids]),{...row,from:[row.from]});
      }else{group.from.push(row.from);group.ids.push(...row.ids);}
    }
  }
  const index=project.connections.indexOf(edge);
  const replacements=[...rows.values()].flatMap(group=>{
    if(new Set([...group.from,...group.to]).size!==group.from.length+group.to.length||
       new Set(group.to).size!==group.to.length){
      return group.from.flatMap((a,i)=>group.to.map((b,j)=>({...edge,id:crypto.randomUUID(),from:a,to:b,
        branches:undefined,branchClaims:undefined,fromDetail:undefined,toDetail:undefined,claimId:group.ids[i*group.to.length+j]})));
    }
    const next=structuredClone(edge);
    setBranchSide(next,'from',group.from);
    setBranchSide(next,'to',group.to);
    if(isBranched(next)){next.branchClaims=group.ids;for(const key of branchLayoutKeys)if(edge[key]!==undefined)next[key]=structuredClone(edge[key]);}
    else{delete next.branchClaims;next.claimId=group.ids[0];}
    return [next];
  });
  for(const replacement of replacements)if(!isBranched(replacement)){
    delete replacement.branches;
    delete replacement.branchClaims;
    for(const key of branchLayoutKeys)delete replacement[key];
  }
  replacements.forEach((replacement,index)=>{
    replacement.id=index?crypto.randomUUID():edge.id;
    if(reversedClaim&&replacement.claimId===reversedClaim)swapEndLabels(replacement);
  });
  project.connections.splice(index,1,...replacements);
  for (const view of project.views) if (view.connectionLayout?.some(item=>item.id===edge.id)) {
    if (!replacements.length) view.connectionLayout=view.connectionLayout.filter(item=>item.id!==edge.id);
    view.needsReview=true;
  }
}
