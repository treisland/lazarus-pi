import {labelWithIcon} from './icons.mjs';
import {playDeskEvent} from './desk-audio.mjs';
import {createFilterPopover,filterResultText,renderFilterChips} from './workspace-filters.mjs';
import {ensureNotes,createNote,updateNote,relatedNotes,noteTimestamp} from './notes-model.mjs';
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
export function mountNoteWorkspace({panel,textarea,linkButton,getProject,getBoard,getDraftCaseKey=()=>getProject().id,saveStatus,mutate,desktop,onContext,onRecord,onDelete,onAssociate,onExcerpt,onRender,onAsk,onAddToWatson,onContextSelectionChange}){
 let draft=null,edit=null,activeId=null,query='',kind='all',docked=false,origin=null,clipKey='',clipsGeneration=0;
 const parkedDrafts=new Map();
 const editor=el('div',undefined,'note-editor'),head=el('div',undefined,'note-editor-heading'),title=el('input');title.id='note-title';title.maxLength=200;title.setAttribute('aria-label','Note title');const pin=el('button','Pin'),archive=el('button','Archive'),context=el('div',undefined,'note-context'),clips=el('div',undefined,'note-clips'),record=el('button','● Record voice note');record.id='record-note';head.append(title,pin,archive);for(const node of [...panel.children])editor.append(node);const board=el('select'),destination=el('label','Board','note-destination');
 board.setAttribute('aria-label','Board');
 destination.append(board);
 const status=el('span',undefined,'note-save-status'),footer=el('footer',undefined,'note-editor-footer');
 const readingActions=el('div',undefined,'notebook-reading-actions'),editingActions=el('div',undefined,'notebook-editing-actions');
 const selectionHint=el('span','Using selected text','note-selection-hint');
 selectionHint.setAttribute('role','status');
 status.setAttribute('role','status');
 const saveDraft=el('button','Save note','primary');
 saveDraft.type='button';saveDraft.hidden=true;
 const pencil=el('button','Edit note'),cancelEdit=el('button','Cancel');
 pencil.type=cancelEdit.type='button';
 labelWithIcon(pencil,'documentEdit');
 head.insertBefore(pencil,pin);
 footer.append(status,cancelEdit,saveDraft,record);
 pencil.onclick=()=>{
  const {id,title,text,boardId}=current();
  edit={id,title,text,boardId};
  render();onRender?.();updateExcerpt();textarea.focus();
 };
 cancelEdit.onclick=()=>{
  edit=draft=null;
  render();onRender?.();updateExcerpt();pencil.focus();
 };
 saveDraft.onclick=()=>{
  if(edit){
   const {id,...changes}=edit;
   const saved=getProject().notes.find(note=>note.id===id);
   edit=null;
   if(saved&&Object.entries(changes).some(([key,value])=>value!==saved[key])){
    mutate(()=>updateNote(getProject(),id,changes));
   }
   render();onRender?.();updateExcerpt();pencil.focus();
   return;
  }
  if(!draft||!draft.text.trim())return;
  const pending=draft;
  mutate(()=>{
   const note=createNote(getProject(),{title:pending.title,context:pending.links[0],boardId:pending.boardId});
   updateNote(getProject(),note.id,{text:pending.text});
   activeId=note.id;draft=null;
  });
  render();onRender?.();updateExcerpt();
  if(!docked)pencil.focus();
 };
 const canEdit=()=>docked||!!draft||!!edit;
 function syncSave(){
  const pending=draft||edit;
  status.textContent=pending?'Unsaved note':saveStatus.textContent;
  saveDraft.hidden=!pending;saveDraft.disabled=!!draft&&!draft.text.trim();
  pencil.hidden=canEdit();cancelEdit.hidden=docked||!pending;
  title.readOnly=textarea.readOnly=board.disabled=!canEdit();
  record.disabled=!!pending;record.title=pending?'Save the note before recording':'';
  for(const control of [pin,archive,associate])control.hidden=!!pending;
  metadata.hidden=!!draft;
  remove.hidden=!!pending||!current().archived;
 }
 new MutationObserver(syncSave).observe(saveStatus,{childList:true,characterData:true,subtree:true});
 const editorBody=el('div',undefined,'note-editor-body');
 editorBody.append(head,destination,context,...editor.children,clips);
 editor.append(editorBody,footer);panel.append(editor);
 const library=el('aside',undefined,'note-library'),search=el('input'),newButton=el('button','＋ New note'),list=el('div');
 search.type='search';search.placeholder='Search notes…';search.setAttribute('aria-label','Search notes');search.id='notes-search';
 const filters=createFilterPopover('notebook-filters',{title:'Notebook filters'});
 const searchRow=el('div',undefined,'note-search-row');searchRow.append(search,filters.trigger,filters.panel);
 const quickViews=el('div',undefined,'note-quick-views');quickViews.setAttribute('role','group');quickViews.setAttribute('aria-label','Note views');
 const kinds={all:'All',pinned:'Pinned',voice:'Voice notes'};
 const viewButtons=Object.entries(kinds).map(([value,name])=>{
  const control=el('button',name);control.type='button';control.dataset.noteView=value;
  control.onclick=()=>{kind=value;renderList();};quickViews.append(control);
  return [value,control];
 });
 const filterSummary=el('div',undefined,'note-filter-summary'),chips=el('div'),count=el('p','','note-filter-count');
 count.setAttribute('role','status');filterSummary.append(chips,count);
 library.append(searchRow,quickViews,filterSummary,list);
 document.querySelector('#notebook-header-actions').append(newButton);panel.prepend(library);panel.classList.add('notes-workspace');
 const sort=el('select'),metadata=el('div',undefined,'note-timestamps'),scope=el('select'),archiveFilter=el('select'),remove=el('button','Delete permanently…');labelWithIcon(remove,'trash');
 sort.id='notes-sort';sort.setAttribute('aria-label','Sort notes');
 sort.append(new Option('Recently updated','updated'),new Option('Newest created','created'),new Option('Title A–Z','title'));
 scope.setAttribute('aria-label','Filter notes by board');
 archiveFilter.setAttribute('aria-label','Filter notes by archive status');
 archiveFilter.append(new Option('Active notes','active'),new Option('Archived notes','archived'),new Option('Active and archived notes','all'));
 for(const [name,control] of [['Board',scope],['Archive',archiveFilter],['Sort',sort]]){
  const field=el('label',name);field.append(control);filters.body.append(field);
 }
 const outside=el('p','This note is outside the current filters.','note-outside-filters');outside.hidden=true;
 context.after(metadata,outside);remove.className='danger';remove.dataset.deleteNote='';head.append(remove);
 const associate=el('button','Associate with…');associate.dataset.associateNote='';head.append(associate);associate.onclick=()=>onAssociate?.(current());remove.onclick=()=>onDelete?.(current());
 sort.onchange=scope.onchange=archiveFilter.onchange=renderList;
 function clearFilters(){
  query=search.value='';kind='all';scope.value='';archiveFilter.value='active';renderList();
 }
 board.onchange=()=>{editNote({boardId:board.value||null});render();};
 const dock=el('aside',undefined,'note-dock');dock.id='note-dock';dock.setAttribute('aria-label','Quick note');const dockHead=el('header'),label=el('strong','Quick note'),expand=el('button','Open in Notebook'),close=el('button','Close note');dockHead.append(label,expand,close);dock.append(dockHead);dock.hidden=true;document.body.append(dock);
 function current(){if(draft)return draft;const notes=ensureNotes(getProject());let n=notes.find(n=>n.id===activeId);if(!n)n=notes.find(n=>!n.archived)||notes[0];if(!n){mutate(()=>n=createNote(getProject()),{render:false});}activeId=n.id;return n;}
 function editNote(changes){
  if(draft)Object.assign(draft,changes);
  else if(edit)Object.assign(edit,changes);
  else if(docked)mutate(()=>updateNote(getProject(),current().id,changes),{render:false});
 }
 function write(text){
  if(text.length>500000)throw Error('Note limit: 500,000 characters.');
  if(draft||edit){editNote({text});syncSave();}
  else if(docked)updateNote(getProject(),current().id,{text});
 }
 function stopClips(){clipsGeneration++;clips.querySelectorAll('audio').forEach(a=>{a.pause();a.removeAttribute('src');a.load();});clips.replaceChildren();clipKey='';}
 function renderList(){
  const p=getProject(),selectedScope=scope.value;
  const choices=p.boards.map(item=>new Option(item.title,item.id));
  scope.replaceChildren(new Option('All boards and investigation notes',''),new Option('Investigation-wide','investigation'),...choices);
  scope.value=[...scope.options].some(option=>option.value===selectedScope)?selectedScope:'';
  const active=p.notes?.find(n=>n.id===activeId);
  if(active&&!draft)metadata.replaceChildren(el('span','Created '+noteTimestamp(active.createdAt)),el('span','Last edited '+noteTimestamp(active.updatedAt)));
  const all=ensureNotes(p).filter(note=>archiveFilter.value==='all'||note.archived===(archiveFilter.value==='archived'));
  const notes=all.filter(note=>
   (!scope.value||(scope.value==='investigation'?!note.boardId:note.boardId===scope.value))&&
   (!query||(note.title+' '+note.text).toLowerCase().includes(query))&&
   (kind!=='voice'||note.audioSourceIds.length)&&
   (kind!=='pinned'||note.pinned||note.pinnedEvidenceIds?.length)
  ).sort((a,b)=>sort.value==='title'?a.title.localeCompare(b.title):sort.value==='created'?b.createdAt.localeCompare(a.createdAt):b.updatedAt.localeCompare(a.updatedAt));
  const entries=[];
  if(query)entries.push({label:'Search · '+search.value,remove:()=>{query=search.value='';renderList();}});
  if(kind!=='all')entries.push({label:kinds[kind],remove:()=>{kind='all';renderList();}});
  if(scope.value)entries.push({label:'Board · '+scope.selectedOptions[0].text,remove:()=>{scope.value='';renderList();}});
  if(archiveFilter.value!=='active')entries.push({label:archiveFilter.selectedOptions[0].text,remove:()=>{archiveFilter.value='active';renderList();}});
  filters.setCount(entries.length);
  renderFilterChips(chips,entries,{clear:clearFilters,focusFallback:filters.trigger});
  count.textContent=filterResultText(notes.length,all.length,'note');
  outside.hidden=docked||!!draft||!active||notes.includes(active);
  for(const [value,control] of viewButtons)control.setAttribute('aria-pressed',String(kind===value));
  list.replaceChildren();
  for(const n of notes){const b=el('button',undefined,'note-list-item');b.dataset.openNote=n.id;b.setAttribute('aria-current',String(n.id===activeId));b.append(el('strong',(n.pinned?'★ ':'')+n.title),el('small',(n.text.trim().slice(0,80)||'Empty note')+(n.audioSourceIds.length?' · '+n.audioSourceIds.length+' voice clips':'')),el('small','Edited '+noteTimestamp(n.updatedAt)));if(n.boardId)b.append(el('small',p.boards.find(item=>item.id===n.boardId)?.title));const names=n.links.map(l=>p.evidence.find(e=>e.id===l.evidenceId)?.title||p.sources.find(s=>s.id===l.sourceId)?.title).filter(Boolean);if(names.length)b.append(el('small','↗ '+[...new Set(names)].join(' · ')));b.onclick=e=>{e.stopPropagation();open(n.id,{dock:docked});};list.append(b);}if(!notes.length){
   const empty=el('div',undefined,'note-library-empty');
   empty.append(el('p',entries.length?'No notes match these filters.':'No active notes yet.','muted'));
   if(entries.length){
    const clear=el('button','Clear filters');clear.type='button';clear.onclick=()=>{clearFilters();search.focus();};empty.append(clear);
   }
   list.append(empty);
  }
 }
 function render(){const p=getProject(),saved=current(),n=edit?{...saved,...edit}:saved;syncSave();metadata.replaceChildren(el('span','Created '+noteTimestamp(n.createdAt)),el('span','Last edited '+noteTimestamp(n.updatedAt)));if(document.activeElement!==title||title.readOnly)title.value=n.title;if(document.activeElement!==textarea||textarea.readOnly)textarea.value=n.text;pin.textContent=n.pinned?'Unpin':'Pin';pin.setAttribute('aria-pressed',String(n.pinned));labelWithIcon(archive,n.archived?'undo':'archive',n.archived?'Restore note':'Archive');board.replaceChildren(new Option('Investigation-wide',''),...p.boards.map(item=>new Option(item.title,item.id)));board.value=n.boardId||'';renderContext(p,n);const key=n.id+'|'+n.audioSourceIds.join('|');if(key!==clipKey){stopClips();clipKey=key;const generation=clipsGeneration;for(const id of n.audioSourceIds){const source=p.sources.find(s=>s.id===id),row=el('div'),audio=el('audio');audio.controls=true;audio.preload='metadata';audio.setAttribute('aria-label',source?.title||'Voice note');row.append(el('span',source?.title||'Unavailable recording'),el('small',(source?.recordedAt?'Recorded ':source?.importedAt?'Imported ':'Recorded ')+noteTimestamp(source?.recordedAt||source?.importedAt||source?.date)),audio);clips.append(row);desktop.readAsset(id).then(data=>{if(generation!==clipsGeneration)return;if(typeof data!=='string')throw Error('Recording unavailable.');audio.src=data;}).catch(()=>{if(generation===clipsGeneration)row.append(el('p','Voice recording unavailable.'));});}}renderList();}
 function renderContext(project,note){
  context.replaceChildren();
  for(const link of note.links){
   const source=project.sources.find(s=>s.id===link.sourceId),evidence=project.evidence.find(e=>e.id===link.evidenceId);
   const contextTitle=evidence?.title||source?.title||'Original context unavailable';
   const location=link.page?' · Page '+link.page:link.start!==undefined?' · '+link.start.toFixed(1)+'s':'';
   const openContext=el('button','↗ '+contextTitle+location);
   openContext.type='button';openContext.disabled=!source&&!evidence;openContext.onclick=()=>onContext(link);
   if(!draft){context.append(openContext);continue;}
   const chip=el('span',undefined,'note-context-chip'),unlink=el('button','×');
   unlink.type='button';unlink.setAttribute('aria-label','Remove linked context: '+contextTitle);
   unlink.onclick=()=>{
    draft.links=draft.links.filter(item=>item!==link);
    renderContext(project,draft);
    textarea.focus({preventScroll:true});
   };
   chip.append(openContext,unlink);context.append(chip);
  }
 }
 function revealDock(){dock.dispatchEvent(new Event('research-panel-focus',{bubbles:true}));}
 function setDock(value){docked=value;layoutActions();if(value){dock.append(editor);dock.hidden=false;revealDock();}else{panel.append(editor);dock.hidden=true;editorBody.scrollTop=0;}render();onRender?.(value);updateExcerpt();}
 function hasDraftContent(note){return !!note&&(!!note.text.trim()||note.title!==note.initialTitle);}
 function discardDraft(){
  if(hasDraftContent(draft)&&!confirm('Discard this unsaved note?'))return false;
  if(edit){
   const saved=getProject().notes.find(note=>note.id===edit.id);
   if(saved&&['title','text','boardId'].some(field=>edit[field]!==saved[field])&&!confirm('Discard unsaved changes to this note?'))return false;
  }
  edit=draft=null;
  return true;
 }
 function open(id,{dock:asDock=true}={}){if(!discardDraft())return;if(asDock&&!docked)origin=document.activeElement;stopClips();activeId=id;setDock(asDock);textarea.focus();}
 function takeNote(link,titleText,boardId=getBoard(),asDock=true){
  const caseKey=getDraftCaseKey();
  if(!draft&&hasDraftContent(parkedDrafts.get(caseKey)?.draft)&&!confirm('Discard this unsaved note?'))return;
  if(!discardDraft())return;
  parkedDrafts.delete(caseKey);
  if(!docked)origin=document.activeElement;
  const now=new Date().toISOString();
  const initialTitle=titleText?('Notes · '+titleText).slice(0,200):'Untitled note';
  draft={title:initialTitle,initialTitle,text:'',boardId,
   links:link?[link]:[],audioSourceIds:[],createdAt:now,updatedAt:now};
  stopClips();setDock(asDock);textarea.focus();
 }
 function draftView(){
  const {selectionStart,selectionEnd,selectionDirection,scrollTop}=textarea;
  return {selectionStart,selectionEnd,selectionDirection,scrollTop};
 }
 function parkDraft(){
  if(!draft)return;
  if(document.activeElement===title)title.blur();
  if(hasDraftContent(draft))parkedDrafts.set(getDraftCaseKey(),{draft,view:draftView()});
  draft=null;
 }
 function focusQuickNote(link=null,titleText,boardId=null){
  if(docked){
   revealDock();
   if(textarea.hidden)onRender?.(true);
   textarea.focus({preventScroll:true});
   return;
  }
  const caseKey=getDraftCaseKey(),saved=parkedDrafts.get(caseKey);
  if(!draft&&!saved){takeNote(link,titleText,boardId);return;}
  origin=document.activeElement;
  if(edit&&!discardDraft())return;
  const view=draft?draftView():saved.view;
  if(!draft){draft=saved.draft;parkedDrafts.delete(caseKey);}
  setDock(true);
  textarea.focus({preventScroll:true});
  textarea.setSelectionRange(view.selectionStart,view.selectionEnd,view.selectionDirection);
  textarea.scrollTop=view.scrollTop;
 }
 function dismissQuickNote({restoreFocus=true}={}){
  if(!docked)return;
  parkDraft();setDock(false);stopClips();
  if(restoreFocus){
   if(origin?.isConnected&&!origin.closest('[inert]')&&origin.getClientRects().length)origin.focus({preventScroll:true});
   else {
    const target=document.querySelector('#board-panel:not(.hidden) #viewport, #preview-panel:not(.hidden) button, #notebook-panel:not(.hidden) #notes-search, #sources-panel:not(.hidden) #source-search')||document.querySelector('#main');
    if(target?.tabIndex<0&&!target.hasAttribute('tabindex'))target.tabIndex=-1;
    target?.focus({preventScroll:true});
   }
  }
  origin=null;
 }
 function related(context){return relatedNotes(getProject(),context);}
 title.oninput=()=>{if(draft||edit)editNote({title:title.value.trim()||'Untitled note'});};title.onchange=()=>{if(docked&&!draft)editNote({title:title.value.trim()||'Untitled note'});render();};pin.onclick=()=>{mutate(()=>updateNote(getProject(),current().id,{pinned:!current().pinned}),{render:false});render();};archive.onclick=()=>{const archived=!current().archived;mutate(()=>updateNote(getProject(),current().id,{archived}),{render:false});render();playDeskEvent(archived?'items.archive.succeeded':'items.restore.succeeded');};search.oninput=event=>{if(event.isComposing)return;query=search.value.trim().toLowerCase();renderList();};newButton.onclick=()=>takeNote(null,null,null,false);close.onclick=()=>dismissQuickNote();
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
  if(event.key==='Escape'&&!document.querySelector('dialog[open], :popover-open')){
   event.preventDefault();event.stopPropagation();close.click();
  }
 });
 const excerpt=editor.querySelector('#note-to-card');
 const toolbar=editor.querySelector('.notebook-toolbar'),preview=editor.querySelector('.notebook-preview');
 const bodyActionAnchor=editorBody.querySelector('p.muted');
 const askNote=el('button','Ask Watson about this note'), askSelection=el('button','Ask Watson about selection');
 askNote.type=askSelection.type='button';
 askNote.dataset.watsonAction=askSelection.dataset.watsonAction='';
 askNote.onclick=()=>{
  const note=current(),passage=docked?null:selectedPassage();
  onAsk(note,passage?.text||note.text,!!passage);
 };
 askSelection.onclick=()=>onAsk(current(),textarea.value.slice(textarea.selectionStart,textarea.selectionEnd),true);
 excerpt.after(askNote,askSelection);
 const attach=el('button','Add note to Watson context');
 attach.type='button';attach.dataset.watsonAction='';
 attach.onclick=()=>{
  const note=current(),passage=selectedPassage();
  onAddToWatson?.(note,passage?.text||note.text,passage);
 };
 for(const button of [excerpt,askNote,attach])button.onmousedown=event=>{if(selectedPassage())event.preventDefault();};
 function selectedPassage(){
  if(edit||(!docked&&draft))return null;
  if(!textarea.hidden){
   const {selectionStart:start,selectionEnd:end}=textarea;
   const text=textarea.value.slice(start,end);
   return text.trim()?{text,start,end}:null;
  }
  if(docked)return null;
  const selection=document.getSelection();
  if(!selection?.rangeCount||selection.isCollapsed||!preview.contains(selection.anchorNode)||!preview.contains(selection.focusNode))return null;
  const text=selection.toString();
  if(!text.trim())return null;
  const range=selection.getRangeAt(0),prefix=document.createRange();
  prefix.selectNodeContents(preview);prefix.setEnd(range.startContainer,range.startOffset);
  const start=prefix.toString().length;
  return {text,start,end:start+range.toString().length,formatted:true};
 }
 function layoutActions(){
  askNote.textContent=docked?'Ask Watson about this note':'Ask Watson';
  if(docked){
   toolbar.append(linkButton);
   bodyActionAnchor.before(excerpt,askNote,askSelection,...(onAddToWatson?[attach]:[]));
   footer.replaceChildren(status,cancelEdit,saveDraft,record);
  }else{
   readingActions.append(excerpt,askNote,...(onAddToWatson?[attach]:[]),record,selectionHint);
   editingActions.append(linkButton,cancelEdit,saveDraft);
   footer.replaceChildren(readingActions,editingActions,status);
  }
 }
 function updateExcerpt(){
  const passage=selectedPassage(),editing=canEdit();
  readingActions.hidden=editing;editingActions.hidden=!editing;
  selectionHint.hidden=!passage;
  excerpt.hidden=docked&&(!!draft||textarea.hidden||!passage);
  excerpt.disabled=!docked&&!passage;
  excerpt.title=excerpt.disabled?'Select text to create an evidence excerpt':'';
  askSelection.hidden=!docked||!passage;
  attach.textContent=docked?(passage?'Add selection to Watson context':'Add note to Watson context'):'Add to context';
 }
 const modes=editor.querySelector('.notebook-modes');
 modes.addEventListener('click',updateExcerpt);
 let lastContextSelection;
 for(const event of ['select','input','keyup','pointerup'])textarea.addEventListener(event,()=>{
  updateExcerpt();
  const {value,selectionStart,selectionEnd}=textarea;
  const previous=lastContextSelection;
  if(previous?.value===value&&previous.selectionStart===selectionStart&&previous.selectionEnd===selectionEnd)return;
  lastContextSelection={value,selectionStart,selectionEnd};
  onContextSelectionChange?.();
 });
 document.addEventListener('selectionchange',()=>{
  if(!docked&&!panel.classList.contains('hidden')&&!preview.hidden)updateExcerpt();
 });
 layoutActions();updateExcerpt();
 record.onclick=()=>onRecord(current());
 return {render,current,write,selectedPassage,hasPendingEdit:()=>!!(draft||edit),canEdit,open,takeNote,focusQuickNote,dismissQuickNote,related,refreshList:renderList,reset(){parkDraft();edit=null;stopClips();activeId=null;query='';search.value='';archiveFilter.value='active';kind='all';sort.value='updated';scope.value='';origin=null;if(docked){docked=false;layoutActions();panel.append(editor);dock.hidden=true;}},excerpt(){const passage=selectedPassage();if(!draft&&passage)onExcerpt(current(),passage.text);}};
}
