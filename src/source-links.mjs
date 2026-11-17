export function sourceBacklinks(project,sourceId){
 return {evidence:project.evidence.filter(e=>e.sourceId===sourceId||e.citations.some(c=>c.sourceId===sourceId)).map(e=>({id:e.id,title:e.title,placements:project.cards.filter(c=>c.evidenceId===e.id).map(c=>({id:c.id,boardId:c.boardId}))})),connections:project.connections.filter(c=>c.citations.some(cite=>cite.sourceId===sourceId)).map(c=>({id:c.id,boardId:c.boardId,label:c.label}))};
}
export function mountSourceBacklinks(container,project,sourceId,{onEvidence,onConnection}){
 const links=sourceBacklinks(project,sourceId),section=document.createElement('section');section.className='source-backlinks';const h=document.createElement('h3');h.textContent='Referenced in this investigation';section.append(h);
 for(const e of links.evidence){for(const placement of e.placements){const b=document.createElement('button');b.type='button';b.dataset.sourceBacklink=placement.id;b.textContent=e.title+' · '+(project.boards.find(board=>board.id===placement.boardId)?.title||'Board');b.addEventListener('click',()=>onEvidence(placement.id));section.append(b);}if(!e.placements.length){const p=document.createElement('p');p.textContent=e.title+' · No board appearance';section.append(p);}}
 for(const c of links.connections){const b=document.createElement('button');b.type='button';b.dataset.sourceConnection=c.id;b.textContent='Relationship: '+c.label+' · '+(project.boards.find(board=>board.id===c.boardId)?.title||'Board');b.addEventListener('click',()=>onConnection(c.id));section.append(b);}
 if(!links.evidence.length&&!links.connections.length){const p=document.createElement('p');p.textContent='No evidence or relationships reference this source yet.';section.append(p);}container.append(section);
}
