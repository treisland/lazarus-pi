import {ensureNotes,createNote,updateNote,relatedNotes,noteTimestamp} from './notes-model.mjs';
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
export function mountNoteWorkspace({panel,textarea,getProject,getBoard,saveStatus,mutate,desktop,onContext,onRecord,onDelete,onAssociate,onExcerpt,onRender,onAsk,onAddToWatson}){
 let draft=null,activeId=null,query='',archived=false,docked=false,origin=null,clipKey='',clipsGeneration=0;
 const editor=el('div',undefined,'note-editor'),head=el('div',undefined,'note-editor-heading'),title=el('input');title.id='note-title';title.maxLength=200;title.setAttribute('aria-label','Note title');const pin=el('button','Pin'),archive=el('button','Archive'),context=el('div',undefined,'note-context'),clips=el('div',undefined,'note-clips'),record=el('button','● Record voice note');record.id='record-note';head.append(title,pin,archive);for(const node of [...panel.children])editor.append(node);const board=el('select'),destination=el('label','Board','note-destination');
 board.setAttribute('aria-label','Board');
 destination.append(board);
 const status=el('span',undefined,'note-save-status'),footer=el('footer',undefined,'note-editor-footer');
 status.setAttribute('role','status');
 const saveDraft=el('button','Save note','primary');
 saveDraft.type='button';saveDraft.hidden=true;
 footer.append(status,saveDraft,record);
 saveDraft.onclick=()=>{
  if(!draft||!draft.text.trim())return;
  const pending=draft;
  mutate(()=>{
   const note=createNote(getProject(),{title:pending.title,context:pending.links[0],boardId:pending.boardId});
   updateNote(getProject(),note.id,{text:pending.text});
   activeId=note.id;draft=null;
  });
  render();updateExcerpt();
 };
 function syncSave(){
  status.textContent=draft?'Unsaved note':saveStatus.textContent;
  saveDraft.hidden=!draft;saveDraft.disabled=!draft?.text.trim();
  record.disabled=!!draft;record.title=draft?'Save the note before recording':'';
  for(const control of [pin,archive,remove,associate,metadata])control.hidden=!!draft;
 }
 new MutationObserver(syncSave).observe(saveStatus,{childList:true,characterData:true,subtree:true});
 editor.prepend(head,destination,context);editor.append(clips,footer);panel.append(editor);
 const library=el('aside',undefined,'note-library'),search=el('input'),newButton=el('button','＋ New note'),archiveToggle=el('label','Show archived'),check=el('input'),list=el('div');search.type='search';search.placeholder='Search notes…';search.setAttribute('aria-label','Search notes');search.id='notes-search';check.type='checkbox';archiveToggle.prepend(check);library.append(search,archiveToggle,list);document.querySelector('#notebook-header-actions').append(newButton);panel.prepend(library);panel.classList.add('notes-workspace');
 const filters=el('div',undefined,'note-filters'),kind=el('select'),sort=el('select'),metadata=el('div',undefined,'note-timestamps'),scope=el('select'),remove=el('button','Delete note…');
 kind.id='notes-filter';kind.setAttribute('aria-label','Filter notes');for(const [value,text]of [['all','All notes'],['voice','Voice notes'],['pinned','Pinned notes']]){const option=el('option',text);option.value=value;kind.append(option);}
 sort.id='notes-sort';sort.setAttribute('aria-label','Sort notes');for(const [value,text]of [['updated','Recently updated'],['created','Newest created'],['title','Title A–Z']]){const option=el('option',text);option.value=value;sort.append(option);}
 scope.setAttribute('aria-label','Filter notes by board');
 filters.append(scope,kind,sort);search.after(filters);context.after(metadata);remove.className='danger';remove.dataset.deleteNote='';head.append(remove);const associate=el('button','Associate with…');associate.dataset.associateNote='';head.append(associate);associate.onclick=()=>onAssociate?.(current());remove.onclick=()=>onDelete?.(current());
 kind.onchange=sort.onchange=scope.onchange=()=>renderList();
 board.onchange=()=>{editNote({boardId:board.value||null});render();};
 const dock=el('aside',undefined,'note-dock');dock.id='note-dock';dock.setAttribute('aria-label','Quick note');const dockHead=el('header'),label=el('strong','Quick note'),expand=el('button','Open in Notebook'),close=el('button','Close note');dockHead.append(label,expand,close);dock.append(dockHead);dock.hidden=true;document.body.append(dock);
 function current(){if(draft)return draft;const notes=ensureNotes(getProject());let n=notes.find(n=>n.id===activeId);if(!n)n=notes.find(n=>!n.archived)||notes[0];if(!n){mutate(()=>n=createNote(getProject()),{render:false});}activeId=n.id;return n;}
 function editNote(changes){
  if(draft)Object.assign(draft,changes);
  else mutate(()=>updateNote(getProject(),current().id,changes),{render:false});
 }
 function write(text){
  if(text.length>500000)throw Error('Note limit: 500,000 characters.');
  if(draft){draft.text=text;syncSave();}
  else updateNote(getProject(),current().id,{text});
 }
 function stopClips(){clipsGeneration++;clips.querySelectorAll('audio').forEach(a=>{a.pause();a.removeAttribute('src');a.load();});clips.replaceChildren();clipKey='';}
 function renderList(){
  const p=getProject(),selectedScope=scope.value;
  const choices=p.boards.map(item=>new Option(item.title,item.id));
  scope.replaceChildren(new Option('All boards and investigation notes',''),new Option('Investigation-wide','investigation'),...choices);
  scope.value=[...scope.options].some(option=>option.value===selectedScope)?selectedScope:'';
  const active=p.notes?.find(n=>n.id===activeId);if(active)metadata.replaceChildren(el('span','Created '+noteTimestamp(active.createdAt)),el('span','Last edited '+noteTimestamp(active.updatedAt)));list.replaceChildren();const notes=ensureNotes(p).filter(n=>(!scope.value||(scope.value==='investigation'?!n.boardId:n.boardId===scope.value))&&n.archived===archived&&(!query||(n.title+' '+n.text).toLowerCase().includes(query))&&(kind.value!=='voice'||n.audioSourceIds.length)&&(kind.value!=='pinned'||n.pinned||n.pinnedEvidenceIds?.length)).sort((a,b)=>sort.value==='title'?a.title.localeCompare(b.title):sort.value==='created'?b.createdAt.localeCompare(a.createdAt):b.updatedAt.localeCompare(a.updatedAt));
  for(const n of notes){const b=el('button',undefined,'note-list-item');b.dataset.openNote=n.id;b.setAttribute('aria-current',String(n.id===activeId));b.append(el('strong',(n.pinned?'★ ':'')+n.title),el('small',(n.text.trim().slice(0,80)||'Empty note')+(n.audioSourceIds.length?' · '+n.audioSourceIds.length+' voice clips':'')),el('small','Edited '+noteTimestamp(n.updatedAt)));if(n.boardId)b.append(el('small',p.boards.find(item=>item.id===n.boardId)?.title));const names=n.links.map(l=>p.evidence.find(e=>e.id===l.evidenceId)?.title||p.sources.find(s=>s.id===l.sourceId)?.title).filter(Boolean);if(names.length)b.append(el('small','↗ '+[...new Set(names)].join(' · ')));b.onclick=e=>{e.stopPropagation();open(n.id,{dock:docked});};list.append(b);}if(!notes.length)list.append(el('p','No matching notes.','muted'));
 }
 function render(){const p=getProject(),n=current();syncSave();metadata.replaceChildren(el('span','Created '+noteTimestamp(n.createdAt)),el('span','Last edited '+noteTimestamp(n.updatedAt)));if(document.activeElement!==title)title.value=n.title;if(document.activeElement!==textarea)textarea.value=n.text;pin.textContent=n.pinned?'Unpin':'Pin';pin.setAttribute('aria-pressed',String(n.pinned));archive.textContent=n.archived?'Restore note':'Archive';board.replaceChildren(new Option('Investigation-wide',''),...p.boards.map(item=>new Option(item.title,item.id)));board.value=n.boardId||'';context.replaceChildren();for(const link of n.links){const source=p.sources.find(s=>s.id===link.sourceId),evidence=p.evidence.find(e=>e.id===link.evidenceId),b=el('button','↗ '+(evidence?.title||source?.title||'Original context unavailable')+(link.page?' · Page '+link.page:link.start!==undefined?' · '+link.start.toFixed(1)+'s':''));b.disabled=!source&&!evidence;b.onclick=()=>onContext(link);context.append(b);}const key=n.id+'|'+n.audioSourceIds.join('|');if(key!==clipKey){stopClips();clipKey=key;const generation=clipsGeneration;for(const id of n.audioSourceIds){const source=p.sources.find(s=>s.id===id),row=el('div'),audio=el('audio');audio.controls=true;audio.preload='metadata';audio.setAttribute('aria-label',source?.title||'Voice note');row.append(el('span',source?.title||'Unavailable recording'),el('small',(source?.recordedAt?'Recorded ':source?.importedAt?'Imported ':'Recorded ')+noteTimestamp(source?.recordedAt||source?.importedAt||source?.date)),audio);clips.append(row);desktop.readAsset(id).then(data=>{if(generation!==clipsGeneration)return;if(typeof data!=='string')throw Error('Recording unavailable.');audio.src=data;}).catch(()=>{if(generation===clipsGeneration)row.append(el('p','Voice recording unavailable.'));});}}renderList();}
 function setDock(value){docked=value;if(value){dock.append(editor);dock.hidden=false;}else{panel.append(editor);dock.hidden=true;}render();onRender?.(value);updateExcerpt();}
 function discardDraft(){
  if(draft?.text.trim()&&!confirm('Discard this unsaved note?'))return false;
  draft=null;
  return true;
 }
 function open(id,{dock:asDock=true}={}){if(!discardDraft())return;if(asDock&&!docked)origin=document.activeElement;stopClips();activeId=id;setDock(asDock);textarea.focus();}
 function takeNote(link,titleText,boardId=getBoard()){
  if(!discardDraft())return;
  if(!docked)origin=document.activeElement;
  const now=new Date().toISOString();
  draft={title:titleText?('Notes · '+titleText).slice(0,200):'Untitled note',text:'',boardId,
   links:link?[link]:[],audioSourceIds:[],createdAt:now,updatedAt:now};
  stopClips();setDock(true);textarea.focus();
 }
 function related(context){return relatedNotes(getProject(),context);}
 title.onchange=()=>{editNote({title:title.value.trim()||'Untitled note'});render();};pin.onclick=()=>{mutate(()=>updateNote(getProject(),current().id,{pinned:!current().pinned}),{render:false});render();};archive.onclick=()=>{mutate(()=>updateNote(getProject(),current().id,{archived:!current().archived}),{render:false});render();};search.oninput=()=>{query=search.value.toLowerCase();renderList();};check.onchange=()=>{archived=check.checked;renderList();};newButton.onclick=()=>{if(!discardDraft())return;let n;mutate(()=>n=createNote(getProject()),{render:false});scope.value='';open(n.id,{dock:false});};close.onclick=()=>{
  if(!discardDraft())return;
  setDock(false);stopClips();
  if(origin?.isConnected&&origin.getClientRects().length)origin.focus({preventScroll:true});
  else document.querySelector('#board-panel:not(.hidden) #viewport, #preview-panel:not(.hidden) button, [data-panel=notebook]')?.focus();
  origin=null;
 };
 expand.onclick=()=>{
  const {selectionStart,selectionEnd,selectionDirection,scrollTop}=textarea;
  setDock(false);
  document.querySelector('[data-panel=notebook]').click();
  queueMicrotask(()=>{
   textarea.focus({preventScroll:true});
   textarea.setSelectionRange(selectionStart,selectionEnd,selectionDirection);
   textarea.scrollTop=scrollTop;
  });
  origin=null;
 };
 dock.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!document.querySelector('dialog[open]')){
   event.preventDefault();event.stopPropagation();close.click();
  }
 });
 const excerpt=editor.querySelector('#note-to-card');
 const askNote=el('button','Ask Watson about this note'), askSelection=el('button','Ask Watson about selection');
 askNote.type=askSelection.type='button';
 askNote.dataset.watsonAction=askSelection.dataset.watsonAction='';
 askNote.onclick=()=>onAsk(current(),current().text,false);
 askSelection.onclick=()=>onAsk(current(),textarea.value.slice(textarea.selectionStart,textarea.selectionEnd),true);
 excerpt.after(askNote,askSelection);
 const attach=el('button','Add note to Watson context');
 attach.type='button';attach.dataset.watsonAction='';
 attach.onmousedown=event=>{if(!textarea.hidden&&textarea.selectionStart!==textarea.selectionEnd)event.preventDefault();};
 attach.onclick=()=>{
  const note=current(),selectedText=textarea.hidden?'':textarea.value.slice(textarea.selectionStart,textarea.selectionEnd);
  onAddToWatson?.(note,selectedText||note.text,selectedText?{start:textarea.selectionStart,end:textarea.selectionEnd}:null);
 };
 if(onAddToWatson)askSelection.after(attach);
 function updateExcerpt(){
  excerpt.hidden=!!draft||textarea.hidden||(docked&&textarea.selectionStart===textarea.selectionEnd);
  askSelection.hidden=textarea.hidden||textarea.selectionStart===textarea.selectionEnd;
  attach.textContent=askSelection.hidden?'Add note to Watson context':'Add selection to Watson context';
 }
 const modes=editor.querySelector('.notebook-modes');
 modes.addEventListener('click',updateExcerpt);
 for(const event of ['select','input','keyup','pointerup'])textarea.addEventListener(event,updateExcerpt);
 updateExcerpt();
 record.onclick=()=>onRecord(current());
 return {render,current,write,isDraft:()=>!!draft,open,takeNote,related,refreshList:renderList,reset(){stopClips();draft=null;activeId=null;query='';search.value='';archived=false;check.checked=false;kind.value='all';sort.value='updated';scope.value='';origin=null;if(docked){docked=false;panel.append(editor);dock.hidden=true;}},excerpt(){if(draft||textarea.hidden)return;const text=textarea.value.slice(textarea.selectionStart,textarea.selectionEnd);onExcerpt(current(),text);}};
}
