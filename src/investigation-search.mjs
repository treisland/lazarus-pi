export function openInvestigationSearch(groups) {
 const dialog=document.createElement('dialog');
 dialog.className='investigation-search';
 dialog.setAttribute('aria-label','Find in investigation');
 const heading=document.createElement('h2');heading.textContent='Find in investigation';
 const search=document.createElement('input');search.type='search';search.placeholder='Search boards, evidence, sources, and notes';
 search.setAttribute('aria-label','Search investigation');
 const results=document.createElement('div');
 const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dialog.close();
 let resultId=0;
 function render(){
  results.replaceChildren();
  const query=search.value.toLocaleLowerCase().trim();
  if(!query)return;
  for(const [group,items] of groups){
   const matches=items.filter(item=>[item.title,item.context,item.text].some(value=>value?.toLocaleLowerCase().includes(query))).slice(0,12);
   if(!matches.length)continue;
   const label=document.createElement('h3');label.textContent=group;results.append(label);
   for(const item of matches){
    const button=document.createElement('button');button.type='button';button.textContent=item.title;
    if(item.context){const detail=document.createElement('small');detail.textContent=item.context;button.append(detail);}
    button.onclick=()=>{dialog.close();item.open();};
    if(item.onBoard){
     button.id='investigation-result-'+(++resultId);
     const show=document.createElement('button');
     show.type='button';show.textContent='Show on board';
     show.setAttribute('aria-describedby',button.id);
     show.onclick=()=>{dialog.close();item.onBoard();};
     const row=document.createElement('div');
     row.className='investigation-search-result';
     row.append(button,show);results.append(row);
    }else results.append(button);
   }
  }
  if(!results.childElementCount)results.textContent='No matching items.';
 }
 search.oninput=render;
 search.onkeydown=event=>{
  if(event.key==='ArrowDown'||event.key==='Enter'){
   const first=results.querySelector('button');
   if(first){event.preventDefault();if(event.key==='Enter')first.click();else first.focus();}
  }
 };
 dialog.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.isComposing)return;
  event.preventDefault();
  event.stopPropagation();
  dialog.close();
 });
 dialog.onclose=()=>dialog.remove();
 dialog.append(heading,search,results,close);
 document.body.append(dialog);dialog.showModal();search.focus();
}
