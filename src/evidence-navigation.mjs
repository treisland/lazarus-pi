// Canonical project results remain visible even when no board currently places that evidence.
export function evidenceRows(project,boardId,scope='board'){
 const content=new Map(project.evidence.map(e=>[e.id,e])),placements=new Map();for(const c of project.cards){if(!placements.has(c.evidenceId))placements.set(c.evidenceId,[]);placements.get(c.evidenceId).push(c);}
 if(scope==='board')return project.cards.filter(c=>c.boardId===boardId).map(c=>({...content.get(c.evidenceId),...c,unplaced:false,appearanceCount:placements.get(c.evidenceId).length}));
 return project.evidence.map(e=>{const appearances=placements.get(e.id)||[],appearance=appearances.find(c=>c.boardId===boardId)||appearances[0];return appearance?{...e,...appearance,unplaced:false,appearanceCount:appearances.length}:{...e,id:null,evidenceId:e.id,boardId:null,unplaced:true,appearanceCount:0};});
}
export function findingContexts(project,finding){
 const watches=new Map((project.research?.watches||[]).map(w=>[w.id,w])),boards=new Map(project.boards.map(b=>[b.id,b])),evidence=new Map(project.evidence.map(e=>[e.id,e]));
 return finding.watchIds.map(id=>{const w=watches.get(id);if(!w)return {watchId:id,watchTitle:'Deleted watch',deleted:true,boardId:null,boardTitle:'Research context no longer available',evidenceId:null,claimTitle:''};const board=boards.get(w.boardId),claim=evidence.get(w.evidenceId);return {watchId:id,watchTitle:w.title,deleted:false,boardId:board?.id||null,boardTitle:board?.title||'Entire project',evidenceId:claim?.id||null,claimTitle:claim?.title||'No linked claim'};});
}
