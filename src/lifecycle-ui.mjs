import {unusedEvidence} from './evidence-lifecycle.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function mountLifecycle({getProject,removeEvidence,mutate,flush,desktop,onCleaned,toast}){
 let active=false;
 async function review(media=false){
  if(active)return;active=true;let modal;
  try{
   await flush();const identity=getProject().id,review=media?await desktop.previewMediaCleanup():null,rows=media?review.files:unusedEvidence(getProject());
   modal=el('dialog',undefined,'lifecycle-review');modal.id='lifecycle-review';modal.setAttribute('aria-label',media?'Review unused copied media':'Review unused evidence');modal.append(el('h2',media?'Unused copied media':'Review unused evidence'),el('p',media?'Select copied files to permanently purge. Linked originals and referenced/shared media are protected. Purging also clears Undo and replaces the previous recovery snapshot.':'Review each candidate. Unplaced evidence may still support notes, relationships, citations or stories; those records are protected from bulk cleanup. Source files are retained.'));
   for(const warning of review?.warnings||[])modal.append(el('p',warning));const choices=[];for(const row of rows){const label=el('label',undefined,'lifecycle-row'),check=el('input'),info=el('span');check.type='checkbox';check.disabled=!media&&!row.unused;check.dataset.cleanupId=media?row.asset:row.id;info.append(el('strong',row.title||'Untitled'),el('small',media?Math.ceil(row.bytes/1024)+' KB · '+(row.sourceIds.length?'Unused source':'Unregistered copied file'):row.unused?'Unused · '+(row.text?.slice(0,150)||'No content'):row.reasons.join(' · ')));label.append(check,info);modal.append(label);choices.push(check);}
   if(!rows.length)modal.append(el('p','Nothing to clean up.'));
   const error=el('p',undefined,'danger'),actions=el('footer'),cancel=el('button','Cancel'),apply=el('button',media?'Purge selected files…':'Delete selected evidence…');apply.disabled=true;apply.dataset.cleanupApply='';cancel.onclick=()=>modal.close();choices.forEach(c=>c.onchange=()=>apply.disabled=!choices.some(c=>c.checked));actions.append(cancel,apply);modal.append(error,actions);document.body.append(modal);modal.showModal();
   apply.onclick=async()=>{apply.disabled=true;cancel.disabled=true;try{await flush();if(getProject().id!==identity)throw Error('Project changed. Close and review again.');const ids=choices.filter(c=>c.checked).map(c=>c.dataset.cleanupId);if(media){const result=await desktop.purgeMediaCleanup(review.token,ids);if(result){onCleaned(result);toast(result.failed.length?'Project cleaned; '+result.failed.length+' file(s) could not be removed. Review again.':result.removed.length+' copied media file(s) purged.');modal.close();}}else if(confirm('Delete '+ids.length+' unused evidence record(s) everywhere? Source files stay saved. Undo is available.')){const current=unusedEvidence(getProject());if(ids.some(id=>!current.find(e=>e.id===id)?.unused))throw Error('Evidence references changed. Review again.');mutate(()=>ids.forEach(removeEvidence));modal.close();}}catch(e){error.textContent=e.message;}finally{apply.disabled=!choices.some(c=>c.checked);cancel.disabled=false;}};
   await new Promise(resolve=>modal.addEventListener('close',resolve,{once:true}));
  }catch(e){toast(e.message,true);}finally{modal?.remove();active=false;}
 }
 return {reviewEvidence:()=>review(false),reviewMedia:()=>review(true)};
}
