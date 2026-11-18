import {linkedVoiceNotes,pinNoteToEvidence,noteTimestamp} from './notes-model.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function mountVoiceNotes({getProject,desktop,mutate,openNote,record}){
 const popover=el('aside',undefined,'voice-note-popover');popover.hidden=true;popover.setAttribute('aria-label','Linked voice notes');document.body.append(popover);let generation=0;
 const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=e=>{e.stopPropagation();fn();};return b;};
 function close(){generation++;for(const audio of popover.querySelectorAll('audio')){audio.pause();audio.removeAttribute('src');audio.load();}popover.replaceChildren();popover.hidden=true;}
 function show(evidenceId,{noteId=null,play=false,sourceId=null}={}){
  close();const p=getProject(),e=p.evidence.find(e=>e.id===evidenceId),notes=noteId?p.notes.filter(n=>n.id===noteId):linkedVoiceNotes(p,evidenceId),playId=play?(sourceId||notes[0]?.audioSourceIds.at(-1)):null;if(!e&&!notes.length)return;
  popover.hidden=false;const version=generation,head=el('header');head.append(el('strong',e?.title||'Voice note saved'),button('Close',close));popover.append(head,el('small','Private voice notes · linked recordings remain in Notebook'));
  for(const note of notes){const row=el('section');row.append(el('strong',note.title),button('Open full note',()=>{close();openNote(note.id);}));if(e)row.append(button(note.pinnedEvidenceIds?.includes(e.id)?'Unpin from card':'Pin to card',()=>{mutate(()=>pinNoteToEvidence(getProject(),note.id,e.id,!note.pinnedEvidenceIds?.includes(e.id)));show(e.id);}));
   for(const id of note.audioSourceIds){const source=p.sources.find(s=>s.id===id),audio=el('audio');audio.controls=true;audio.preload='metadata';audio.setAttribute('aria-label',source?.title||'Voice recording');row.append(el('small',(source?.recordedAt?'Recorded ':source?.importedAt?'Imported ':'Recorded ')+noteTimestamp(source?.recordedAt||source?.importedAt||source?.date)),audio);desktop.readAsset(id).then(async data=>{if(version===generation&&typeof data==='string'){audio.src=data;if(id===playId)await audio.play();}}).catch(()=>{if(version===generation)row.append(el('small','Recording unavailable. Open the full note to review it.'));});}popover.append(row);
  }
  if(e)popover.append(button('● Record voice note',()=>{close();record(e.id);}));popover.querySelector('button')?.focus();
 }
 function decorate(layer,cards){
  for(const old of layer.querySelectorAll('.card-voice-notes'))old.remove();
  for(const c of cards){const notes=linkedVoiceNotes(getProject(),c.evidenceId);if(!notes.length)continue;const total=notes.reduce((n,v)=>n+v.audioSourceIds.length,0),pinned=notes.some(n=>n.pinnedEvidenceIds?.includes(c.evidenceId)),b=button((pinned?'★ ':'')+'🎙 '+total,()=>show(c.evidenceId));b.className='card-voice-notes';b.dataset.cardVoice=c.evidenceId;b.setAttribute('aria-label',total+' linked voice recordings for '+c.title);b.onpointerdown=e=>e.stopPropagation();layer.querySelector('[data-card="'+c.id+'"]')?.append(b);}
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!popover.hidden)close();});
 const notice=el('div',undefined,'voice-save-notice');notice.hidden=true;notice.setAttribute('role','status');document.body.append(notice);
 return {show,close(){close();notice.hidden=true;},decorate,saved(note){notice.replaceChildren(el('span','Voice note saved to Notebook'),button('Play',()=>{notice.hidden=true;show(note.links.find(l=>l.evidenceId)?.evidenceId||null,{noteId:note.id,play:true});}),button('Open note',()=>{notice.hidden=true;openNote(note.id);}),button('Dismiss',()=>notice.hidden=true));notice.hidden=false;}};
}
