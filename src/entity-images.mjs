// Entity identity is canonical; photos remain independent source records.
export function entityImageSourceId(record){return record?.type==='person'?record.attributes?.portraitSourceId||null:record?.type==='image'?record.sourceId:null;}
export function photoEntity(record){return record?.type==='person'&&record.attributes?.entityLayout==='photo'&&!!entityImageSourceId(record);}
export function convertImageToEntity(project,evidenceId,{title,entityKind='person'}={}){const e=project.evidence.find(e=>e.id===evidenceId),source=project.sources.find(s=>s.id===e?.sourceId);if(e?.type!=='image'||source?.kind!=='image')throw Error('Choose an image with an available image source.');if(!['person','organization','location'].includes(entityKind))throw Error('Choose a valid entity kind.');if(typeof title!=='string'||!title.trim()||title.length>200)throw Error('Enter an entity name under 201 characters.');e.type='person';e.title=title.trim();e.attributes={...e.attributes,entityKind,portraitSourceId:source.id,entityLayout:'photo'};e.audienceImage=false;e.audienceMedia=false;delete e.audienceImageHash;delete e.audienceMediaHash;return e;}
export function setEntityPortrait(project,evidenceId,sourceId){const e=project.evidence.find(e=>e.id===evidenceId);if(e?.type!=='person'||sourceId!==null&&!project.sources.some(s=>s.id===sourceId&&s.kind==='image'))throw Error('Choose an entity and image source.');const previous=e.attributes?.portraitSourceId;if(previous&&previous!==sourceId){const placements=project.cards.filter(c=>c.evidenceId===evidenceId),ids=new Set(placements.map(c=>c.id)),detailPins=[],savedDetailPins=[],crops=placements.filter(c=>c.mediaFit).map(c=>({placementId:c.id,settings:structuredClone(c.mediaFit)}));for(const c of project.connections)for(const end of ['from','to'])if(ids.has(c[end])&&c[end+'Detail']){detailPins.push({connectionId:c.id,end,point:{...c[end+'Detail']}});delete c[end+'Detail'];}for(const v of project.views){if(v.cardIds.some(id=>ids.has(id)))v.needsReview=true;for(const c of v.connectionLayout||[])for(const end of ['from','to'])if(ids.has(c[end])&&c[end+'Detail']){savedDetailPins.push({viewId:v.id,connectionId:c.id,end,point:{...c[end+'Detail']}});delete c[end+'Detail'];}}for(const c of placements)delete c.mediaFit;e.attributes.mediaReplacementReview={previousSourceId:previous,newSourceId:sourceId,detailPins,savedDetailPins,crops,ranges:null,approved:false};}if(previous!==sourceId){delete e.audienceImage;delete e.audienceImageHash;}e.attributes??={};if(sourceId){e.attributes.portraitSourceId=sourceId;if(e.mediaAttachments?.length){delete e.mediaAttachments;for(const placement of project.cards)if(placement.evidenceId===evidenceId)delete placement.attachmentMediaFit;}}else{delete e.attributes.portraitSourceId;e.attributes.entityLayout='compact';}return e;}
export function useImageAsPortrait(project,imageId,entityId,{layout='photo'}={}){const image=project.evidence.find(e=>e.id===imageId),entity=project.evidence.find(e=>e.id===entityId),source=project.sources.find(s=>s.id===image?.sourceId);if(image?.type!=='image'||source?.kind!=='image'||entity?.type!=='person')throw Error('Choose an image and an existing entity.');if(!['photo','compact'].includes(layout))throw Error('Choose a valid entity layout.');const citations=[...entity.citations];for(const ci of [...image.citations,{sourceId:source.id,locator:'Portrait image — original source retained'}])if(!citations.some(c=>JSON.stringify(c)===JSON.stringify(ci)))citations.push(structuredClone(ci));if(citations.length>100)throw Error('This entity has reached its citation limit.');setEntityPortrait(project,entityId,source.id);entity.attributes={...entity.attributes,entityLayout:layout};entity.citations=citations;if(image.private)entity.private=true;return entity;}
export function useExistingImageAsPortrait(project,sourceId,entityId){const entity=project.evidence.find(e=>e.id===entityId),source=project.sources.find(s=>s.id===sourceId&&s.kind==='image');if(entity?.type!=='person'||!source)throw Error('Choose an entity and an existing image source.');const images=project.evidence.filter(e=>e.type==='image'&&e.sourceId===sourceId),citations=[...entity.citations];for(const ci of [...images.flatMap(e=>e.citations),{sourceId,locator:'Portrait image — original source retained'}])if(!citations.some(c=>c.sourceId===ci.sourceId&&c.locator===ci.locator&&c.page===ci.page&&c.start===ci.start&&c.end===ci.end))citations.push(structuredClone(ci));if(citations.length>100)throw Error('This entity has reached its citation limit.');setEntityPortrait(project,entityId,sourceId);entity.citations=citations;if(images.some(e=>e.private))entity.private=true;return entity;}
export function chooseEntityPortrait(project,entityId,{thumbnail,attachment=false,allowSource=()=>true}={}){return new Promise(resolve=>{const entity=project.evidence.find(e=>e.id===entityId);if(!entity||!attachment&&entity.type!=='person'){resolve(null);return;}const dialog=document.createElement('dialog');dialog.className='portrait-picker';dialog.setAttribute('aria-label',attachment?'Choose image':'Choose portrait');const heading=document.createElement('h2');heading.textContent=attachment?'Choose image':'Choose / replace portrait';const hint=document.createElement('p');hint.textContent='Choose an existing image from this investigation, or import a new image.';const search=document.createElement('input');search.type='search';search.placeholder='Search image titles or filenames…';search.setAttribute('aria-label','Search existing images');const grid=document.createElement('div');grid.className='portrait-picker-grid';const count=document.createElement('p');count.setAttribute('role','status');const actions=document.createElement('div');actions.className='portrait-picker-actions';let settled=false;const previewRecords=new WeakMap(),observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting&&!settled){thumbnail?.(entry.target,previewRecords.get(entry.target));observer.unobserve(entry.target);}},{root:dialog,rootMargin:'120px'});const finish=value=>{if(settled)return;settled=true;observer.disconnect();dialog.close();dialog.remove();resolve(value);};const makeButton=(text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b;};actions.append(makeButton('Import new image…',()=>finish({import:true})),makeButton('Cancel',()=>finish(null)));dialog.append(heading,hint,search,count,grid,actions);const sources=project.sources.filter(s=>s.kind==='image'&&allowSource(s)).map(source=>({source,evidence:project.evidence.filter(e=>e.type==='image'&&e.sourceId===source.id)})).sort((a,b)=>a.source.title.localeCompare(b.source.title));function render(){observer.disconnect();const query=search.value.trim().toLocaleLowerCase(),rows=sources.filter(({source,evidence})=>[source.title,source.fileName,source.asset,...evidence.map(e=>e.title)].filter(Boolean).join(' ').toLocaleLowerCase().includes(query));count.textContent=rows.length?rows.length+' existing image'+(rows.length===1?'':'s'):'No images match. Try another search or import a new image.';grid.replaceChildren();for(const {source,evidence}of rows){const tile=makeButton('',()=>finish({sourceId:source.id}));tile.dataset.portraitSource=source.id;tile.setAttribute('aria-pressed',String(entity.attributes?.portraitSourceId===source.id));tile.setAttribute('aria-label','Use '+source.title+(attachment?' as attachment':' as portrait'));const image=document.createElement('span');image.className='portrait-picker-preview entity-image-preview';image.textContent='Loading preview…';previewRecords.set(image,{type:'image',sourceId:source.id});observer.observe(image);const title=document.createElement('strong');title.textContent=evidence[0]?.title||source.title;const meta=document.createElement('small');meta.textContent=[source.fileName||source.asset?.split('/').at(-1)||source.title,evidence.length?evidence.length+' evidence record(s)':'Image source',entity.attributes?.portraitSourceId===source.id?'Current portrait':''].filter(Boolean).join(' · ');tile.append(image,title,meta);grid.append(tile);}}search.oninput=render;dialog.addEventListener('cancel',e=>{e.preventDefault();finish(null);});dialog.addEventListener('close',()=>finish(null));document.body.append(dialog);render();dialog.showModal();search.focus();});}
export function mountEntityImageActions({getProject,mutate,form,refresh,toast,thumbnail,choosePortrait}){
 const button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=e=>{e.stopPropagation();Promise.resolve().then(fn).catch(e=>toast(e.message,true));};return b;};
 async function convert(id,kind='person'){const p=getProject(),record=p.evidence.find(e=>e.id===id);const r=await form('Create entity from image',[{name:'title',label:'Entity name',value:record?.title?.replace(/\.[^.]+$/,'')||'',required:true},{name:'entityKind',label:'Entity kind',type:'select',value:kind,options:[{value:'person',label:'Person'},{value:'organization',label:'Organization'},{value:'location',label:'Place'}]}],'Create entity');if(!r||getProject()!==p)return;convertImageToEntity(structuredClone(p),id,r);mutate(()=>convertImageToEntity(p,id,r));}
 async function portrait(id){const p=getProject(),entities=p.evidence.filter(e=>e.type==='person');if(!entities.length){toast('Create an entity first, or choose Create entity from image.',true);return;}const r=await form('Use image as portrait',[{name:'entityId',label:'Existing entity',type:'select',options:entities.map(e=>({value:e.id,label:e.title}))},{name:'layout',label:'Card layout',type:'select',options:[{value:'photo',label:'Photo first'},{value:'compact',label:'Compact profile'}]}],'Use as portrait');if(!r||getProject()!==p)return;useImageAsPortrait(structuredClone(p),id,r.entityId,r);mutate(()=>useImageAsPortrait(p,id,r.entityId,r));}
 function decorate(host,record){
  if(!record)return;
  const id=record.evidenceId||record.id;
  const section=document.createElement('section');
  section.className='entity-image-actions';
  let layout, photo, choose;

  if(record.type==='image'&&getProject().sources.some(source=>source.id===record.sourceId&&source.kind==='image')){
   section.append(button('Create entity from image…',()=>convert(id)),button('Use as portrait for…',()=>portrait(id)));
  }else if(record.type==='person'){
   if(!host.querySelector('[data-action=portrait]')){
    choose=button('Choose / replace portrait…',()=>choosePortrait?.(id));
    section.append(choose);
   }
   if(record.attributes?.portraitSourceId){
    photo=document.createElement('div');
    photo.className='entity-inspector-photo';
    thumbnail?.(photo,record);
    section.append(photo);
    layout=document.createElement('label');
    layout.textContent='Entity card layout';
    const select=document.createElement('select');
    select.setAttribute('aria-label','Entity card layout');
    for(const [value,name] of [['photo','Photo first'],['compact','Compact profile']]){
     const option=document.createElement('option');
     option.value=value;
     option.textContent=name;
     select.append(option);
    }
    select.value=record.attributes.entityLayout||'compact';
    select.onchange=()=>mutate(()=>{
     const evidence=getProject().evidence.find(entry=>entry.id===id);
     evidence.attributes.entityLayout=select.value;
    });
    layout.append(select);
    section.append(layout);
   }
  }
  if(!section.childElementCount)return;

  const placementDetails=host.querySelector('#dossier-panel-details');
  const evidenceHeader=host.querySelector('.evidence-dossier-header');
  if(placementDetails){
   placementDetails.prepend(section);
   return;
  }
  if(!evidenceHeader){
   const heading=host.querySelector('h2');
   if(heading)heading.after(section);
   else host.prepend(section);
   return;
  }

  const cardPanel=host.querySelector('#evidence-dossier-panel-card');
  const fields=host.querySelector('.evidence-dossier-identity-fields');
  if(record.type!=='person'){
   host.querySelector('#evidence-dossier-panel-details').append(section);
   return;
  }
  const labels={person:'Person',organization:'Organization',location:'Place'};
  const kind=document.createElement('span');
  kind.textContent=labels[record.attributes?.entityKind]||'Person';
  fields.append(kind);
  const portraitSlot=photo||document.createElement('div');
  portraitSlot.classList.add('evidence-dossier-portrait');
  if(!photo){
   portraitSlot.classList.add('evidence-dossier-initials');
   const initials=record.title.trim().split(/\s+/u).slice(0,2).map(word=>Array.from(word)[0]).join('');
   portraitSlot.textContent=initials.toLocaleUpperCase()||'?';
   portraitSlot.setAttribute('aria-hidden','true');
  }
  fields.before(portraitSlot);
  if(choose){
   choose.textContent=photo?'Change portrait…':'Add portrait…';
   choose.className='evidence-dossier-change-portrait';
   fields.append(choose);
  }

  const heading=document.createElement('h3');
  heading.textContent='Card appearance';
  const scope=document.createElement('p');
  scope.className='muted';
  scope.textContent='Applies to this record on every board.';
  cardPanel.append(heading,scope);
  if(!layout){
   const hint=document.createElement('p');
   hint.textContent='Add a portrait to choose an entity card layout.';
   cardPanel.append(hint);
   return;
  }
  const preview=document.createElement('div');
  preview.className='evidence-dossier-card-preview';
  const thumb=document.createElement('div');
  thumbnail?.(thumb,record);
  const title=document.createElement('strong');
  title.textContent=record.title;
  preview.dataset.layout=layout.querySelector('select').value;
  preview.setAttribute('aria-label','Card layout preview');
  preview.append(thumb,title);
  cardPanel.append(layout,preview);
 }
 return {convert,portrait,decorate};
}
