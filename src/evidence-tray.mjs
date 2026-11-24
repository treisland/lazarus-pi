import {createFilterPopover, filterResultText, renderFilterChips} from './workspace-filters.mjs';

import {evidenceType} from './people.mjs';

export const evidenceDragType = 'application/x-true-holmes-evidence';

export function mountEvidenceTray({board, viewport, getContext, preview, place, show, chooseBoard}) {
 const tray = document.createElement('section');
 tray.id = 'evidence-tray';
 tray.hidden = true;
 tray.setAttribute('aria-label', 'Evidence tray');
 const dock=document.createElement('footer');
 dock.className='tray-dock';
 dock.hidden=true;
 const toggle=document.createElement('button');
 toggle.type='button';toggle.textContent='Evidence tray';
 toggle.setAttribute('aria-controls',tray.id);
 toggle.setAttribute('aria-expanded','false');
 dock.append(toggle);
 board.after(tray);
 viewport.append(dock);
 tray.innerHTML = '<header><h2>Evidence tray</h2><button type="button" data-tray-close>Collapse</button></header>'+
  '<div class="tray-controls"><label>Layout <select data-tray-layout><option value="grid">Grid</option><option value="rows">Rows</option></select></label>'+
  '<label>Preview size <select data-tray-size><option value="small">Small</option><option value="medium">Medium</option><option value="large">Large</option></select></label><input type="search" aria-label="Search evidence tray" placeholder="Search evidence…">'+
  '<select aria-label="Evidence type"></select><select aria-label="Evidence tag"></select>'+
  '<label><input type="checkbox"> Not on this board</label></div>'+
  '<p class="tray-hint">Placements share evidence content and citations. <button type="button" data-tray-batch hidden></button></p>'+
  '<div class="tray-items"></div>';
 const search=tray.querySelector('input[type=search]'), layout=tray.querySelector('[data-tray-layout]'),size=tray.querySelector('[data-tray-size]');
 const [type,tag]=tray.querySelectorAll('.tray-controls > select');
 const absent=tray.querySelector('input[type=checkbox]'), items=tray.querySelector('.tray-items');
 const filters=tray.querySelector('.tray-controls');
 const menu=createFilterPopover('tray-filter-popover',{title:'Evidence tray filters'});
 for(const select of [type,tag]){
  const label=document.createElement('label');label.textContent=select.getAttribute('aria-label');label.append(select);menu.body.append(label);
 }
 menu.body.append(absent.closest('label'));
 filters.append(menu.trigger,menu.panel);
 const chips=document.createElement('div'),count=document.createElement('small');
 count.setAttribute('aria-live','polite');
 filters.after(chips,count);
 const clearFilters=()=>{search.value=type.value=tag.value='';absent.checked=false;render();};
 function preference(control,key,fallback){
  control.value=localStorage.getItem(key)||fallback;
  if(!control.value)control.value=fallback;
  const apply=()=>{tray.dataset[control===layout?'layout':'size']=control.value;};
  apply();
  control.onchange=()=>{apply();localStorage.setItem(key,control.value);};
 }
 preference(layout,'th-tray-layout','grid');
 preference(size,'th-tray-size','medium');
 const batch=tray.querySelector('[data-tray-batch]'), chosen=new Set();
 let projectId, open=false, opener, dragIds=[], observer;
 const ghost=document.createElement('div');
 ghost.className='tray-drop-ghost';ghost.hidden=true;
 viewport.append(ghost);
 const button=(text,click)=>{const element=document.createElement('button');element.type='button';element.textContent=text;element.onclick=click;return element;};
 function options(select,label,values){
  const current=select.value;
  select.replaceChildren(new Option(label,''),...values.map(([id,name])=>new Option(name,id)));
  select.value=values.some(([id])=>id===current)?current:'';
 }
 function updateBatch(){
  batch.hidden=!chosen.size;
  batch.textContent='Add selected ('+chosen.size+')';
 }
 function clearDrag(){ghost.hidden=true;dragIds=[];}
 function render(){
  const {project,boardId,available}=getContext();
  if(projectId!==project.id){
   projectId=project.id;open=false;chosen.clear();search.value='';type.value=tag.value='';absent.checked=false;clearDrag();
  }
  dock.hidden=!available;
  tray.hidden=!open||!available;
  toggle.setAttribute('aria-expanded',String(!tray.hidden));
  toggle.title=tray.hidden?'Show Evidence tray':'Hide Evidence tray';
  if(tray.hidden){observer?.disconnect();if(menu.panel.matches(':popover-open'))menu.panel.hidePopover();return;}
  const focus=document.activeElement?.dataset.trayFocus;
  const scroll=items.scrollLeft, top=items.scrollTop;
  const records=project.evidence.filter(record=>!record.attributes?.archived);
  const names=new Map(project.tags.map(item=>[item.id,item.name]));
  const placements=new Map();
  for(const card of project.cards)if(card.boardId===boardId&&!placements.has(card.evidenceId))placements.set(card.evidenceId,card.id);
  options(type,'All types',[...new Set(records.map(evidenceType))].sort().map(value=>[value,value[0].toUpperCase()+value.slice(1)]));
  options(tag,'All tags',[...names]);
  const needle=search.value.trim().toLowerCase();
  const sources=new Map(project.sources.map(source=>[source.id,source]));
  const mountPreview=(host,record)=>{
   const source=sources.get(record.sourceId)||sources.get(record.citations[0]?.sourceId);
   if(record.type==='person'||(source&&(source.asset||source.linked||!record.text?.trim())))preview(host,record,sources);
   else host.textContent=record.text?.trim().slice(0,180)||source?.title||record.type;
  };
  const matching=records.filter(record=>(!type.value||type.value===evidenceType(record))&&(!tag.value||record.tagIds?.includes(tag.value))&&
   (!absent.checked||!placements.has(record.id))&&(!needle||[record.title,record.text,sources.get(record.sourceId)?.title,
    ...(record.tagIds||[]).map(id=>names.get(id))].join(' ').toLowerCase().includes(needle)));
  menu.setCount([type.value,tag.value,absent.checked].filter(Boolean).length);
  const active=[
   needle&&{label:'Search · '+search.value.trim(),remove:()=>{search.value='';render();}},
   type.value&&{label:'Type · '+type.selectedOptions[0].textContent,remove:()=>{type.value='';render();}},
   tag.value&&{label:'Tag · '+tag.selectedOptions[0].textContent,remove:()=>{tag.value='';render();}},
   absent.checked&&{label:'Not on this board',remove:()=>{absent.checked=false;render();}},
  ].filter(Boolean);
  renderFilterChips(chips,active,{clear:clearFilters});
  count.textContent=filterResultText(matching.length,records.length);
  const matchingIds=new Set(matching.map(record=>record.id));
  for(const id of chosen)if(!matchingIds.has(id))chosen.delete(id);
  observer?.disconnect();
  observer=new IntersectionObserver(entries=>{
   for(const entry of entries)if(entry.isIntersecting){
    observer.unobserve(entry.target);
    const record=recordsById.get(entry.target.dataset.previewId);
    if(record)mountPreview(entry.target,record);
   }
  },{root:items,rootMargin:'120px'});
  const recordsById=new Map(matching.map(record=>[record.id,record]));
  items.replaceChildren();
  for(const [position,record] of matching.entries()){
   const existing=placements.get(record.id);
   const tile=document.createElement('article');tile.className='tray-tile';tile.dataset.trayEvidence=record.id;tile.draggable=true;
   const media=document.createElement('div');media.className='evidence-record-preview tray-preview';media.dataset.previewId=record.id;
   const title=document.createElement('strong');title.textContent=record.title;
   const meta=document.createElement('small');meta.textContent=evidenceType(record)+(existing?' · On this board':'');
   const select=document.createElement('input');select.type='checkbox';select.checked=chosen.has(record.id);
   select.setAttribute('aria-label','Select '+record.title);
   select.dataset.trayFocus=record.id+'-select';
   select.onchange=()=>{if(select.checked)chosen.add(record.id);else chosen.delete(record.id);updateBatch();};
   const primary=button(existing?'Show on board':'Add to board',()=>existing?show(existing):place([record.id],boardId));
   primary.setAttribute('aria-label',primary.textContent+' · '+record.title);primary.dataset.trayFocus=record.id+'-primary';
   const more=document.createElement('details');
   const summary=document.createElement('summary');summary.textContent='More';summary.setAttribute('aria-label','More actions for '+record.title);
   const menu=document.createElement('div');
   if(existing)menu.append(button('Add another placement',()=>place([record.id],boardId)));
   menu.append(button('Place on another board…',()=>{more.open=false;chooseBoard([record.id]);}));
   more.append(summary,menu);
   tile.append(media,title,meta,select,primary,more);items.append(tile);
   if(position<6)mountPreview(media,record);else observer.observe(media);
   tile.ondragstart=event=>{
    if(event.target.closest('button,input,summary')){event.preventDefault();return;}
    dragIds=chosen.has(record.id)?[...chosen]:[record.id];
    const thumbnail=media.querySelector('img');
    const heading=document.createElement('strong');heading.textContent=record.title;
    const instruction=document.createElement('small');
    instruction.textContent=dragIds.length===1?'Drop to place':'Drop to place '+dragIds.length+' items';
    ghost.replaceChildren(heading,...(thumbnail?[thumbnail.cloneNode()]:[]),instruction);
    event.dataTransfer.effectAllowed='copy';
    event.dataTransfer.setData(evidenceDragType,project.id);
    event.dataTransfer.setData('application/x-lazarus-gumshoe-evidence',JSON.stringify({caseId:project.id,ids:dragIds}));
   };
   tile.ondragend=clearDrag;
  }
  if(!matching.length){
   items.textContent=active.length?'No evidence matches these filters.':'No evidence available.';
   if(active.length)items.append(button('Clear filters',clearFilters));
  }
  items.scrollLeft=scroll;items.scrollTop=top;
  if(focus)[...items.querySelectorAll('[data-tray-focus]')].find(element=>element.dataset.trayFocus===focus)?.focus({preventScroll:true});
  updateBatch();
 }
 for(const input of [search,type,tag,absent])input.addEventListener(input===search?'input':'change',render);
 const collapse=tray.querySelector('[data-tray-close]');
 tray.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  event.preventDefault();event.stopPropagation();
  if(menu.panel.matches(':popover-open')){menu.panel.hidePopover();menu.trigger.focus();return;}
  const menu=event.target.closest('details[open]');
  if(menu){menu.open=false;menu.querySelector('summary').focus();}
  else collapse.click();
 });
 toggle.onclick=()=>{if(open){opener=toggle;collapse.click();}else openTray(toggle);};
 collapse.onclick=()=>{
  open=false;chosen.clear();clearDrag();render();if(opener?.getClientRects().length)opener.focus();else viewport.focus();
 };
 batch.onclick=()=>{const ids=[...chosen];chosen.clear();place(ids,getContext().boardId);};
 const canDrop=event=>!tray.hidden&&dragIds.length&&event.dataTransfer.types.includes(evidenceDragType);
 viewport.addEventListener('dragover',event=>{
  if(!canDrop(event))return;
  event.preventDefault();event.dataTransfer.dropEffect='copy';
  const bounds=viewport.getBoundingClientRect();
  ghost.style.left=(event.clientX-bounds.left)+'px';ghost.style.top=(event.clientY-bounds.top)+'px';
  const zoom=getContext().zoom;
  ghost.style.width=(260*zoom)+'px';ghost.style.height=(210*zoom)+'px';
  ghost.hidden=false;
 });
 viewport.addEventListener('dragleave',event=>{if(!viewport.contains(event.relatedTarget))ghost.hidden=true;});
 viewport.addEventListener('drop',event=>{
  if(!canDrop(event))return;
  event.preventDefault();event.stopImmediatePropagation();
  const ids=[...dragIds];clearDrag();chosen.clear();
  if(event.dataTransfer.getData(evidenceDragType)===projectId)place(ids,getContext().boardId,event);
 },true);
 function openTray(trigger){render();opener=trigger;open=true;render();search.focus();}
 return {render,open:openTray};
}
