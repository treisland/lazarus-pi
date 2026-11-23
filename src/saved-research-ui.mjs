import {leadQuery,leadScope,validLead} from './saved-research.mjs';
import {validPublicURL} from './research-watches.mjs';

export function openSavedResearch({origin, saved, getSchedule, onAction}) {
 const dialog=document.createElement('dialog');
 dialog.className='saved-research-dialog';
 dialog.setAttribute('aria-label','Open-source research');
 const add=(tag,text,parent=dialog)=>{
  const node=document.createElement(tag);
  if(text)node.textContent=text;
  parent.append(node);
  return node;
 };
 const field=(name,tag='input')=>add(tag,'',add('label',name));
 add('h2','Open-source research');
 const savedChoice=field('Saved searches for this item','select');
 savedChoice.add(new Option('New search',''));
 for(const record of saved)savedChoice.add(new Option(leadQuery(record),record.id));
 const terms=field('Search terms'),refinement=field('Optional refinement');
 terms.maxLength=refinement.maxLength=300;
 const provider=field('Search provider','select');
 provider.add(new Option('Brave Search','brave'));provider.add(new Option('Firecrawl Search','firecrawl'));
 const mode=field('Research action','select');
 mode.add(new Option('Search the web','search'));mode.add(new Option('Crawl one public site','crawl'));
 const address=field('Approved starting URL');address.type='url';address.maxLength=3000;
 const pages=field('Maximum crawl pages');pages.type='number';pages.min=1;pages.max=10;
 const every=field('Repeat every');every.type='number';every.min=1;
 const unit=field('Interval unit','select');
 for(const name of ['minutes','hours','days'])unit.add(new Option(name,name));
 add('h3','Outbound request');
 const preview=add('p');preview.setAttribute('aria-live','polite');
 add('p','Saved searches stay in this investigation. To change a scheduled request, approve it again with Schedule with Jobs.');
 const error=add('p');error.setAttribute('role','alert');
 const actions=add('div');actions.className='dialog-actions';
 let id, busy=false;
 function config(){
  let crawl=null;
  if(mode.value==='crawl'){
   const entered=address.value.trim();
   let url=entered;
   if(validPublicURL(entered)){
    const parsed=new URL(entered);
    parsed.hash='';
    url=parsed.href;
   }
   crawl={url,pages:Number(pages.value)};
  }
  return {id,kind:origin.kind,originId:origin.originId,terms:terms.value.trim(),
   refinement:refinement.value.trim(),provider:provider.value,crawl};
 }
 function refresh(){
  const value=config(),crawl=mode.value==='crawl';
  address.parentElement.hidden=pages.parentElement.hidden=!crawl;
  provider.parentElement.hidden=crawl;
  preview.textContent=validLead(value)?leadScope(value):'Enter terms and, for a crawl, a public URL and a page limit from 1 to 10.';
 }
 function load(record){
  id=record?.id||crypto.randomUUID();
  terms.value=record?.terms||origin.terms.slice(0,300);
  refinement.value=record?.refinement||'';
  provider.value=record?.provider||'brave';
  mode.value=record?.crawl?'crawl':'search';
  address.value=record?.crawl?.url||origin.url||'';
  pages.value=record?.crawl?.pages||5;
  const schedule=getSchedule(id);
  every.value=schedule?.every ?? 30;
  unit.value=schedule?.unit ?? 'minutes';
  refresh();
 }
 savedChoice.onchange=()=>load(saved.find(item=>item.id===savedChoice.value));
 dialog.addEventListener('input',refresh);
 dialog.addEventListener('change',refresh);
 for(const [label,action] of [['Save search','save'],['Schedule with Jobs','schedule'],['Run now','run']]){
  const button=add('button',label,actions);
  button.type='button';
  button.onclick=async()=>{
   if(busy)return;
   const value=config();
   if(!validLead(value)){error.textContent='Check the exact query and crawl scope.';return;}
   const schedule={kind:'interval',every:Number(every.value),unit:unit.value};
   if(action==='schedule'&&(!every.checkValidity()||!schedule.every)){every.reportValidity();return;}
   if(action==='schedule'&&!confirm('Use this approved request every '+schedule.every+' '+schedule.unit+'?\n\n'+leadScope(value)))return;
   busy=true;
   try{await onAction(action,value,schedule);dialog.close();}
   catch(failure){error.textContent=failure.message;}
   finally{busy=false;}
  };
 }
 const cancel=add('button','Cancel',actions);cancel.type='button';cancel.onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);
 if(saved.length){savedChoice.value=saved[0].id;load(saved[0]);}else load();
 dialog.showModal();
 terms.focus();
}
