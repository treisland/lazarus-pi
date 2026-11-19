import {reviewBoardConnections} from './board-reuse.mjs';

export function mountConnectionReuse({host,context,apply}){
 const notice=document.createElement('aside');
 notice.className='connection-reuse-notice';
 notice.hidden=true;
 notice.setAttribute('aria-label','Existing connections available');
 const status=document.createElement('span');
 status.setAttribute('role','status');
 const review=button('Review connections',()=>openReview());
 const dismiss=button('Dismiss',()=>{offer=null;render();});
 notice.append(status,review,dismiss);
 notice.addEventListener('pointerdown',event=>event.stopPropagation());
 host.append(notice);
 let offer;
 function button(name,action){
  const control=document.createElement('button');
  control.type='button';control.textContent=name;control.onclick=action;
  return control;
 }
 function getRows(){
  const {project,boardId}=context();
  if(offer?.projectId!==project.id||offer.boardId!==boardId)return [];
  return reviewBoardConnections(project,boardId,offer.ids);
 }
 function render(){
  const rows=context().available?getRows():[];
  const count=rows.filter(row=>!row.shown&&!row.missing.length).length;
  notice.hidden=!rows.length;
  if(rows.length)status.textContent=count+(count===1?' existing connection available':' existing connections available');
 }
 function openReview(){
  const rows=getRows(),original=offer;
  if(!rows.length)return;
  const dialog=document.createElement('dialog');
  dialog.className='connection-reuse-dialog';
  dialog.setAttribute('aria-label','Review existing connections');
  dialog.innerHTML='<h2>Review existing connections</h2><p>Choose which connections to show on this board.</p>'+
   '<input type="search" aria-label="Search connections" placeholder="Search labels, evidence, or boards…">'+
   '<label><input type="checkbox"> Show connections to evidence not on this board</label>'+
   '<div class="connection-reuse-actions"></div><div class="connection-reuse-list"></div><footer></footer>';
  const search=dialog.querySelector('input[type=search]'),missing=dialog.querySelector('input[type=checkbox]');
  const actions=dialog.querySelector('.connection-reuse-actions'),list=dialog.querySelector('.connection-reuse-list');
  const selected=new Set();
  let visible=[];
  const bulk=button('Select all visible',()=>{
   for(const row of visible)if(!row.shown&&!row.missing.length)selected.add(row.key);
   paint();
  });
  const clear=button('Clear selection',()=>{selected.clear();paint();});
  actions.append(bulk,clear);
  const addButton=button('',()=>{
   const current=context();
   if(current.project.id!==original.projectId||current.boardId!==original.boardId)return dialog.close();
   const fresh=reviewBoardConnections(current.project,current.boardId,original.ids);
   const edges=fresh.filter(row=>selected.has(row.key)&&!row.shown&&!row.missing.length).map(row=>row.edge);
   if(edges.length&&!apply(edges))return;
   dialog.close();render();
  });
  addButton.className='primary';
  dialog.querySelector('footer').append(button('Cancel',()=>dialog.close()),addButton);
  function updateCount(){
   clear.disabled=!selected.size;
   addButton.disabled=!selected.size;
   addButton.textContent='Add '+selected.size+(selected.size===1?' connection':' connections');
   bulk.disabled=!visible.some(row=>!row.shown&&!row.missing.length&&!selected.has(row.key));
  }
  function paint(){
   const needle=search.value.trim().toLocaleLowerCase(),scroll=list.scrollTop;
   visible=rows.filter(row=>(missing.checked||!row.missing.length)&&
    [row.label,row.kind,...row.endpoints,...row.sources].join(' ').toLocaleLowerCase().includes(needle));
   list.replaceChildren();
   if(!visible.length)list.textContent='No connections match this view.';
   let group;
   for(const row of visible){
    if(group!==row.group){
     group=row.group;
     const heading=document.createElement('h3');heading.textContent=group;list.append(heading);
    }
    const label=document.createElement('label'),check=document.createElement('input'),body=document.createElement('span');
    check.type='checkbox';check.checked=selected.has(row.key);check.disabled=row.shown||!!row.missing.length;
    check.onchange=()=>{if(check.checked)selected.add(row.key);else selected.delete(row.key);updateCount();};
    const title=document.createElement('strong'),meta=document.createElement('small');
    title.textContent=row.label+' · '+row.endpoints.join(' / ');
    meta.textContent=[row.kind,row.sources.length?'From '+row.sources.join(', '):'',row.shown?'Already shown':'',
     row.missing.length?'Missing from this board: '+row.missing.join(', '):''].filter(Boolean).join(' · ');
    body.append(title,meta);label.append(check,body);list.append(label);
   }
   list.scrollTop=scroll;updateCount();
  }
  search.oninput=missing.onchange=paint;
  dialog.onclose=()=>{dialog.remove();if(!notice.hidden)review.focus();};
  document.body.append(dialog);paint();dialog.showModal();search.focus();
 }
 return {render,offer(projectId,boardId,ids){offer={projectId,boardId,ids};render();}};
}
