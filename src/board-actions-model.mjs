// Board placement order is independent of evidence identity and reveal order.
export function stackedCards(project,boardId){return project.cards.map((c,index)=>({c,index})).filter(({c})=>c.boardId===boardId).sort((a,b)=>(a.c.stackOrder??a.index)-(b.c.stackOrder??b.index)||a.index-b.index).map(({c})=>c);}
export function arrangeCards(project,boardId,ids,action){
 const order=stackedCards(project,boardId),selected=new Set(ids),before=order.map(c=>c.id).join();
 if(action==='front'||action==='back'){const group=order.filter(c=>selected.has(c.id)),rest=order.filter(c=>!selected.has(c.id));order.splice(0,order.length,...(action==='front'?[...rest,...group]:[...group,...rest]));}
 else if(action==='forward'){for(let i=order.length-2;i>=0;i--)if(selected.has(order[i].id)&&!selected.has(order[i+1].id))[order[i],order[i+1]]=[order[i+1],order[i]];}
 else if(action==='backward'){for(let i=1;i<order.length;i++)if(selected.has(order[i].id)&&!selected.has(order[i-1].id))[order[i],order[i-1]]=[order[i-1],order[i]];}
 else throw Error('Unknown arrange action.');
 if(before===order.map(c=>c.id).join())return false;order.forEach((c,index)=>c.stackOrder=index);return true;
}
export function fitCamera(items,width,height,{padding=64,maxZoom=1.5}={}){
 if(!items.length||width<=0||height<=0)return null;
 const left=Math.min(...items.map(c=>c.x)),top=Math.min(...items.map(c=>c.y)),right=Math.max(...items.map(c=>c.x+c.width)),bottom=Math.max(...items.map(c=>c.y+c.height)),zoom=Math.max(.000001,Math.min(maxZoom,Math.max(1,width-padding*2)/Math.max(1,right-left),Math.max(1,height-padding*2)/Math.max(1,bottom-top)));
 return {zoom,x:width/2-(left+right)/2*zoom,y:height/2-(top+bottom)/2*zoom};
}
export function mediaReplacementImpact(project,placementId){
 const placement=project.cards.find(c=>c.id===placementId),evidence=project.evidence.find(e=>e.id===placement?.evidenceId);if(!evidence)return null;
 const placements=project.cards.filter(c=>c.evidenceId===evidence.id),ids=new Set(placements.map(c=>c.id));return {evidence,placements,boards:new Set(placements.map(c=>c.boardId)).size,detailPins:project.connections.flatMap(c=>['from','to'].filter(end=>ids.has(c[end])&&c[end+'Detail']).map(end=>({connectionId:c.id,end,point:{...c[end+'Detail']}}))),savedDetailPins:project.views.flatMap(view=>(view.connectionLayout||[]).flatMap(c=>['from','to'].filter(end=>ids.has(c[end])&&c[end+'Detail']).map(end=>({viewId:view.id,connectionId:c.id,end,point:{...c[end+'Detail']}})))),ranges:evidence.attributes?.audioStart!==undefined,crops:placements.filter(c=>c.mediaFit?.mode==='fill'||c.mediaFit?.mode==='actual').length,approved:!!(evidence.audienceImage||evidence.audienceMedia)};
}
export function replaceEvidenceMedia(project,placementId,source){
 const impact=mediaReplacementImpact(project,placementId);if(!impact)throw Error('Evidence no longer exists.');const e=impact.evidence,previous=e.sourceId;
 if(e.type==='statement')throw Error('Use Edit statement to change the original source.');
 if(['image','audio'].includes(source.kind)&&e.type==='person'&&project.evidence.some(record=>record.attributes.statement?.personId===e.id))throw Error('This person is linked to a witness statement.');
 // A replacement gets its own source; references to the original remain intact.
 if(project.sources.some(s=>s.id===source.id))throw Error('Replacement needs a new source identity.');
 const review={previousSourceId:previous,newSourceId:source.id,detailPins:impact.detailPins,savedDetailPins:impact.savedDetailPins,ranges:impact.ranges?{start:e.attributes.audioStart,end:e.attributes.audioEnd}:null,crops:impact.placements.filter(c=>c.mediaFit).map(c=>({placementId:c.id,settings:structuredClone(c.mediaFit)})),approved:impact.approved};
 project.sources.push(source);e.sourceId=source.id;e.audienceImage=false;e.audienceMedia=false;delete e.audienceImageHash;delete e.audienceMediaHash;delete e.attributes.audioStart;delete e.attributes.audioEnd;
 e.attributes.mediaKind=source.kind==='video'?'video':'';if(source.kind==='image')e.type='image';else if(source.kind==='audio')e.type='audio';else if(['image','audio'].includes(e.type))e.type='source';
 e.attributes.mediaReplacementReview=review;if(source.kind!=='audio')for(const target of project.evidence)for(const key of ['attachedAudioEvidenceIds','pinnedAudioEvidenceIds'])if(target.attributes[key])target.attributes[key]=target.attributes[key].filter(id=>id!==e.id);
 for(const {connectionId,end}of impact.detailPins)delete project.connections.find(c=>c.id===connectionId)[end+'Detail'];
 for(const placement of impact.placements)delete placement.mediaFit;
 for(const view of project.views)if(view.cardIds.some(id=>impact.placements.some(c=>c.id===id))){view.needsReview=true;for(const c of view.connectionLayout||[])for(const end of ['from','to'])if(impact.placements.some(p=>p.id===c[end]))delete c[end+'Detail'];}
 if(e.citations.length<100)e.citations.push({sourceId:source.id,locator:'Replacement media — original source retained'});
 return review;
}
