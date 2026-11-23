import {playDeskEvent} from './desk-audio.mjs';
import {unusedEvidence} from './evidence-lifecycle.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function mountLifecycle({getProject,removeEvidence,mutate,flush,desktop,onCleaned,toast}){
 let active=false;
 async function review(media=false){
  if(active)return;active=true;let modal;
  try{
   await flush();const identity=getProject().id,review=media?await desktop.previewMediaCleanup():null,rows=media?review.files:unusedEvidence(getProject());
   modal=el('dialog',undefined,'lifecycle-review');modal.id='lifecycle-review';modal.setAttribute('aria-label',media?'Review unused copied media':'Review unused evidence');modal.append(el('h2',media?'Unused copied media':'Review unused evidence'),el('p',media?'Select copied files to permanently purge. Linked originals and referenced/shared media are protected. Purging also clears Undo and replaces the previous recovery snapshot.':'Review each candidate. Unplaced evidence may still support notes, relationships or stories; those records are protected from bulk cleanup. Source files are retained.'));
   for(const warning of review?.warnings||[])modal.append(el('p',warning));
   const eligible=rows.filter(row=>media||row.unused),protectedRows=rows.filter(row=>!media&&!row.unused);
   const choices=[],all=el('input');all.type='checkbox';
   const selectAll=el('label',undefined,'lifecycle-row');selectAll.append(all,el('strong','Select all unused evidence'));
   if(!media&&eligible.length)modal.append(selectAll);
   for(const row of eligible){
    const label=el('label',undefined,'lifecycle-row'),check=el('input'),info=el('span');
    check.type='checkbox';check.dataset.cleanupId=media?row.asset:row.id;
    info.append(el('strong',row.title||'Untitled'),el('small',media?Math.ceil(row.bytes/1024)+' KB · '+(row.sourceIds.length?'Unused source':'Unregistered copied file'):row.text?.slice(0,150)||'No content'));
    label.append(check,info);modal.append(label);choices.push(check);
   }
   if(!eligible.length)modal.append(el('p',media?'Nothing to clean up.':'No unused evidence can be deleted.'));
   if(protectedRows.length){
    const details=el('details');details.append(el('summary','In use · '+protectedRows.length));
    for(const row of protectedRows){
     const line=el('p',undefined,'lifecycle-row');
     const info=el('span');info.append(el('strong',row.title||'Untitled'),el('small',row.reasons.join(' · ')));
     line.append(info);details.append(line);
    }
    modal.append(details);
   }
   const error=el('p',undefined,'danger'),actions=el('footer'),cancel=el('button','Cancel'),apply=el('button',media?'Purge selected files…':'Delete selected evidence…');
   function sync(){
    const count=choices.filter(check=>check.checked).length;
    apply.disabled=!count;all.checked=count>0&&count===choices.length;all.indeterminate=count>0&&count<choices.length;
   }
   all.onchange=()=>{for(const check of choices)check.checked=all.checked;sync();};
   apply.dataset.cleanupApply='';cancel.onclick=()=>modal.close();choices.forEach(check=>check.onchange=sync);sync();
   actions.append(cancel,apply);modal.append(error,actions);document.body.append(modal);modal.showModal();
   apply.onclick=async()=>{const ids=choices.filter(c=>c.checked).map(c=>c.dataset.cleanupId);apply.disabled=true;cancel.disabled=true;all.disabled=true;choices.forEach(check=>check.disabled=true);try{await flush();if(getProject().id!==identity)throw Error('Project changed. Close and review again.');if(media){const result=await desktop.purgeMediaCleanup(review.token,ids);if(result){onCleaned(result);toast(result.failed.length?'Project cleaned; '+result.failed.length+' file(s) could not be removed. Review again.':result.removed.length+' copied media file(s) purged.');modal.close();}}else if(confirm('Delete '+ids.length+' unused evidence record(s) everywhere? Source files stay saved. Undo is available.')){const current=unusedEvidence(getProject());if(ids.some(id=>!current.find(e=>e.id===id)?.unused))throw Error('Evidence references changed. Review again.');mutate(()=>ids.forEach(removeEvidence));modal.close();playDeskEvent('items.delete.succeeded');}}catch(e){error.textContent=e.message;}finally{choices.forEach(check=>check.disabled=false);all.disabled=false;cancel.disabled=false;sync();}};
   await new Promise(resolve=>modal.addEventListener('close',resolve,{once:true}));
  }catch(e){toast(e.message,true);}finally{modal?.remove();active=false;}
 }
 return {reviewEvidence:()=>review(false),reviewMedia:()=>review(true)};
}
