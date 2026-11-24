import {connectionIds,connectionSides,sideIds,branchRouteKeys} from './branching-connections.mjs';
import {connectionClaimIds} from './relationship-claims.mjs';
import {remapRankedNavigation} from './ranked-board.mjs';
import {newConnection} from './connectors.mjs';

const copy = value => structuredClone(value);
const newId = () => crypto.randomUUID();
function remapEdge(edge,boardId,ids){
 const result={...copy(edge),id:newId(),boardId,from:edge.from?ids.get(edge.from):null,to:edge.to?ids.get(edge.to):null};
 if(edge.branches)for(const side of connectionSides)result.branches[side]=edge.branches[side].map(id=>ids.get(id));
 return result;
}

export function duplicateBoard(project,sourceId,title,includeConnections=true){
 const original=project.boards.find(board=>board.id===sourceId);
 if(!original||!title.trim()||title.trim().length>200)throw Error('Choose a board and enter a name.');
 const board={...copy(original),id:newId(),title:title.trim()};
 const ids=new Map();
 function copyItems(registry){
  const items=registry.filter(item=>item.boardId===sourceId).map(item=>{
   const result={...copy(item),id:newId(),boardId:board.id};
   ids.set(item.id,result.id);
   return result;
  });
  registry.push(...items);
  return items;
 }
 copyItems(project.sections);
 for(const card of copyItems(project.cards))if(card.sectionId)card.sectionId=ids.get(card.sectionId);
 if(includeConnections){
  copyItems(project.junctions);
  const copied=project.connections.filter(edge=>edge.boardId===sourceId).map(edge=>remapEdge(edge,board.id,ids));
  project.connections.push(...copied);
 }
 if(board.arrangement)board.arrangement.freeform=board.arrangement.freeform.filter(point=>ids.has(point.id)).map(point=>({...point,id:ids.get(point.id)}));
 remapRankedNavigation(board.rankedNavigation,ids);
 project.boards.push(board);
 return board;
}

const plainKey=(edge,cardEvidence)=>JSON.stringify([
 ...connectionSides.map(side=>sideIds(edge,side).map(id=>cardEvidence.get(id)).sort()),
 edge.label,edge.relationshipType||'',edge.fromLabel||'',edge.toLabel||'',
 edge.certainty||'',edge.notes||'',edge.citations
]);

export function reviewBoardConnections(project,boardId,evidenceIds){
 const selected=new Set(evidenceIds);
 const records=new Map(project.evidence.filter(item=>!item.attributes?.archived).map(item=>[item.id,item]));
 const evidenceByCard=new Map(project.cards.map(item=>[item.id,item.evidenceId]));
 const destination=new Map();
 for(const card of project.cards)if(card.boardId===boardId&&records.has(card.evidenceId)&&!destination.has(card.evidenceId))destination.set(card.evidenceId,card.id);
 const edges=project.connections.filter(edge=>edge.boardId===boardId);
 const shownClaims=new Set(edges.flatMap(connectionClaimIds));
 const shownPlain=new Set(edges.filter(edge=>!connectionClaimIds(edge).length).map(edge=>plainKey(edge,evidenceByCard)));
 const origins=new Map();
 for(const edge of project.connections)if(edge.boardId!==boardId){
  for(const id of connectionClaimIds(edge)){
   if(!origins.has(id))origins.set(id,new Set());
   origins.get(id).add(edge.boardId);
  }
 }
 const items=new Map();
 const boardNames=new Map(project.boards.map(board=>[board.id,board.title]));
 function add(row){
  const {ends}=row;
  if(!ends.some(id=>selected.has(id))||!ends.every(id=>records.has(id)))return;
  const existing=items.get(row.key);
  if(existing){for(const name of row.sources)if(!existing.sources.includes(name))existing.sources.push(name);return;}
  const group=ends.find(id=>selected.has(id));
  items.set(row.key,{...row,group:records.get(group).title,
   endpoints:ends.map(id=>records.get(id).title),missing:[...new Set(ends.filter(id=>!destination.has(id)))].map(id=>records.get(id).title)});
 }
 for(const claim of project.relationshipClaims||[]){
  const ends=[claim.fromEvidenceId,claim.toEvidenceId];
  const from=destination.get(ends[0]),to=destination.get(ends[1]);
  add({key:'claim:'+claim.id,ends,label:claim.type,kind:'Shared claim',shown:shownClaims.has(claim.id),
   sources:[...(origins.get(claim.id)||[])].map(id=>boardNames.get(id)),edge:newConnection(boardId,from,to,{claimId:claim.id,appearanceOverrides:{},hierarchy:/^reports[ -]to$/i.test(claim.type)})});
 }
 for(const edge of project.connections){
  if(edge.boardId===boardId||edge.needsReconnect||connectionClaimIds(edge).length)continue;
  const cardIds=connectionIds(edge);
  const ends=cardIds.map(id=>evidenceByCard.get(id));
  if(new Set(ends).size!==ends.length)continue;
  const key=plainKey(edge,evidenceByCard);
  const targetIds=new Map(cardIds.map(id=>[id,destination.get(evidenceByCard.get(id))]));
  const result=remapEdge(edge,boardId,targetIds);
  for(const property of [...branchRouteKeys,'bend','bends','fromPoint','toPoint'])delete result[property];
  if(result.routing==='manual')result.routing='auto';
  if(result.appearanceOverrides?.routing==='manual')delete result.appearanceOverrides.routing;
  add({key:'board:'+key,ends,label:edge.label||[edge.fromLabel,edge.toLabel].filter(Boolean).join(' / ')||'Connection',
   kind:'Board-only copy',shown:shownPlain.has(key),sources:[boardNames.get(edge.boardId)],edge:result});
 }
 return [...items.values()].sort((a,b)=>a.group.localeCompare(b.group)||a.label.localeCompare(b.label));
}
