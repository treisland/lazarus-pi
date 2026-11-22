import {initializeTags,createTag,editTag,assignTags,assignSourceTags,mergeTags,deleteTag,tagUsage,evidenceTags,matchesTags,tagKey,
 createCardTag,assignCardTags,cardTags,editCardTag,mergeCardTags,deleteCardTag,cardTagUsage} from './tags.mjs';
import {filterResultText,renderFilterChips} from './workspace-filters.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const chip=(t,local=false)=>'<span title="'+esc((local?'Card-only tag: ':'')+t.name)+'" class="tag-chip'+(local?' tag-chip-local':'')+'" style="--tag-color:'+t.color+'">'+esc(t.name)+(t.archived?' · archived':'')+'</span>';
function chipGroup(tags,local=false){
 if(!tags.length)return '';
 return '<div class="tag-chips" role="group" aria-label="'+(local?'Tags on this card':'Case tags')+'">'+tags.slice(0,2).map(tag=>chip(tag,local)).join('')+
  (tags.length>2?'<span class="tag-overflow" title="'+esc(tags.slice(2).map(t=>t.name).join(', '))+'">+'+(tags.length-2)+'</span>':'')+'</div>';
}
export function tagChips(p,e){return chipGroup(evidenceTags(p,e))+chipGroup(cardTags(p,e),true);}
export function createTagUI({getProject,getEvidenceIds,getSourceIds=()=>[],getCardId=()=>null,getBoardId=()=>null,mutate,refresh,goEvidence,goSource,goCard,toast,
 renderRecordFilters,clearRecordFilters,getBoardEntries=()=>[],getSearch=()=>'',clearSearch,clearBoardFilters}){
 const filterControls=document.querySelector('#tag-filters');
 const boardSearch=document.querySelector('.sidebar-search');
 const dialog=document.createElement('dialog');dialog.id='tag-manager';dialog.className='tag-dialog';dialog.setAttribute('aria-labelledby','tag-manager-title');document.body.append(dialog);
 const clearFilters=()=>({include:[],exclude:[],cardInclude:[],cardExclude:[],match:'any',untagged:false,type:'',status:'',privacy:'',dateFrom:'',dateTo:''});
 const filter={...clearFilters(),scope:'board'};let query='',sort='name',kind='all',editing=null,managerScope='case',tagSearch='',tagMode='include';
 const boardTagIds=p=>new Set(p.cards.filter(card=>card.boardId===getBoardId()).flatMap(card=>card.cardTagIds||[]));
 let projectId=null;
 const get=()=>{
  const p=initializeTags(getProject());
  if(projectId!==p.id){projectId=p.id;Object.assign(filter,clearFilters(),{scope:'board'});editing=null;query='';managerScope='case';tagSearch='';tagMode='include';}
  const ids=new Set(p.tags.map(t=>t.id));
  filter.include=filter.include.filter(id=>ids.has(id));filter.exclude=filter.exclude.filter(id=>ids.has(id));
  if(filter.cardInclude.length||filter.cardExclude.length){
   const local=boardTagIds(p);
   filter.cardInclude=filter.cardInclude.filter(id=>local.has(id));
   filter.cardExclude=filter.cardExclude.filter(id=>local.has(id));
  }
  return p;
 };
 const commit=fn=>{try{mutate(()=>fn(get()));renderManager();}catch(e){toast(e.message,true);}};
 const taggedRecords=(records,ids)=>{
  const selected=new Set(ids);
  return records.filter(record=>selected.has(record.id));
 };
 const editorScopes={
  evidence:{field:'tagIds',records:p=>taggedRecords(p.evidence,getEvidenceIds()),assign:assignTags,create:createTag,registry:p=>p.tags,usage:tagUsage},
  source:{field:'tagIds',records:(p,id)=>taggedRecords(p.sources,id?[id]:getSourceIds()),assign:assignSourceTags,create:createTag,registry:p=>p.tags,usage:tagUsage},
  card:{field:'cardTagIds',records:p=>taggedRecords(p.cards,[getCardId()]),assign:assignCardTags,create:createCardTag,registry:p=>p.cardTags||[],usage:cardTagUsage}
 };
 function editor(p,scope,id){
  const definition=editorScopes[scope],records=definition.records(p,id),local=scope==='card',registry=definition.registry(p);
  if(!records.length)return '';
  const hasTag=(record,tag)=>record[definition.field]?.includes(tag.id);
  const assigned=registry.filter(tag=>records.some(record=>hasTag(record,tag)));
  const suffix=local?' from this card':scope==='source'?' from this source':' from selected evidence';
  const explanation=local?'Applies only to this card. Other cards using this evidence keep their own tags.':
   scope==='source'?'Applies to this source wherever you use it in the case.':
    records.length>1?'Applies to the selected evidence across the case.':'Applies to this evidence on all boards.';
  const prefix=local?'card-tag':'tag',listId=prefix+'-suggestions';
  return '<section class="inspector-block tag-editor" data-tag-scope="'+scope+'"'+(id?' data-tag-source="'+esc(id)+'"':'')+
   '><h3>'+(local?'Tags on this card':'Case tags')+(records.length>1?' · '+records.length+' evidence items':'')+
   '</h3><p class="inspector-help">'+explanation+'</p><div class="tag-chips">'+assigned.map(tag=>
    '<button type="button" class="tag-remove" data-'+prefix+'-remove="'+tag.id+'" aria-label="Remove '+esc(tag.name+suffix)+'">'+chip(tag,local)+
    (records.every(record=>hasTag(record,tag))?'':' <small>some</small>')+' ×</button>').join('')+
   '</div><label class="tag-label">'+(local?'Add card-only tag':'Add case tag')+'<input data-'+prefix+'-entry list="'+listId+
   '" maxlength="200" autocomplete="off" placeholder="Find or create a tag"></label><datalist id="'+listId+'">'+
   registry.filter(tag=>!tag.archived).map(tag=>'<option value="'+esc(tag.name)+'">'+definition.usage(p,tag.id)+'</option>').join('')+
   '</datalist><button type="button" class="secondary wide" data-'+prefix+'-add>'+(local?'Add card-only tag':'Add / create tag')+'</button></section>';
 }
 function inspector(){const p=get();return editor(p,'evidence')+editor(p,'card');}
 function sourceInspector(id){return editor(get(),'source',id);}
 const managerOperations={
  card:{registry:p=>p.cardTags||[],usage:cardTagUsage,create:createCardTag,edit:editCardTag,merge:mergeCardTags,remove:deleteCardTag},
  case:{registry:p=>p.tags,usage:tagUsage,create:createTag,edit:editTag,merge:mergeTags,remove:deleteTag}
 };
 function managerDetails(p,t,registry,usage,local){
  if(!t)return '<p>Select a tag to edit its name, color, description, assignments, or archive state.</p>';
  const associated=(records,attribute,title)=>'<h3>'+title+' · '+records.length+'</h3>'+records.map(({id,title})=>
   '<button class="tag-evidence-link" '+attribute+'="'+esc(id)+'">'+esc(title)+'</button>').join('');
  const records=local?p.cards.filter(c=>c.cardTagIds?.includes(t.id)).map(c=>({id:c.id,
   title:(p.evidence.find(e=>e.id===c.evidenceId)?.title||'Card')+' · '+(p.boards.find(b=>b.id===c.boardId)?.title||'Board')})):[];
  const assigned=local?associated(records,'data-tag-card','Cards'):
   associated(p.evidence.filter(e=>e.tagIds?.includes(t.id)),'data-tag-evidence','Associated evidence')+
   associated(p.sources.filter(s=>s.tagIds?.includes(t.id)),'data-tag-source-link','Associated sources');
  return '<h3>Edit tag</h3><label>Name<input data-tag-name maxlength="200" value="'+esc(t.name)+'"></label>'+
   '<label>Color<input data-tag-color type="color" value="'+t.color+'"></label><label>Description<textarea data-tag-description maxlength="2000">'+esc(t.description)+
   '</textarea></label><label><input type="checkbox" data-tag-archived '+(t.archived?'checked':'')+'> Archived (keep assignments, hide suggestions)</label>'+
   '<button class="primary" data-tag-save="'+t.id+'">Save changes</button>'+
   (t.legacyText?'<details><summary>Imported legacy text (kept intact)</summary><pre class="tag-legacy">'+esc(t.legacyText)+'</pre></details>':'')+
   assigned+'<h3>Merge into another tag</h3><label>Destination<select data-tag-merge-target><option value="">Choose destination</option>'+
   registry.filter(x=>x.id!==t.id).map(x=>'<option value="'+x.id+'">'+esc(x.name)+' · '+usage(p,x.id)+'</option>').join('')+
   '</select></label><p>Merge moves '+usage(p,t.id)+' assignments to the destination. Duplicate assignments collapse.</p>'+
   '<button class="secondary" data-tag-merge="'+t.id+'">Review and merge</button>'+
   '<p>Delete removes '+usage(p,t.id)+' assignments. Both operations support Undo.</p>'+
   '<button class="danger-text" data-tag-delete="'+t.id+'">Delete tag</button>';
 }
 function renderManager(){
  if(!dialog.open)return;
  const p=get(),{registry,usage}=managerOperations[managerScope],local=managerScope==='card';
  const all=registry(p),tags=all.filter(t=>(!query||(t.name+' '+t.description).toLowerCase().includes(query.toLowerCase()))&&
   (kind!=='unused'||!usage(p,t.id))&&(kind!=='archived'||t.archived)&&(kind!=='active'||!t.archived))
   .sort((a,b)=>sort==='usage'?usage(p,b.id)-usage(p,a.id):sort==='recent'?b.createdAt.localeCompare(a.createdAt):a.name.localeCompare(b.name));
  dialog.innerHTML='<div class="tag-manager-heading"><div><h2 id="tag-manager-title">Tag manager</h2><p>'+
   (local?'Organize individual card placements.':'Organize evidence and sources across the case.')+
   '</p></div><button data-tag-close aria-label="Close tag manager">×</button></div>'+
   '<div class="tag-manager-scopes" role="group" aria-label="Tag scope">'+[['case','Case tags'],['card','Card-only tags']].map(([key,title])=>
    '<button type="button" data-tag-manager-scope="'+key+'" aria-pressed="'+(managerScope===key)+'">'+title+'</button>').join('')+'</div>'+
   '<div class="tag-manager-tools"><label>Search<input data-tag-query value="'+esc(query)+'" placeholder="Search tags"></label>'+
   '<label>Sort<select data-tag-sort>'+['name','usage','recent'].map(x=>'<option '+(sort===x?'selected':'')+'>'+x+'</option>').join('')+
   '</select></label><label>Show<select data-tag-kind>'+['all','active','unused','archived'].map(x=>'<option '+(kind===x?'selected':'')+'>'+x+'</option>').join('')+
   '</select></label><button class="primary" data-tag-new>New tag</button></div>'+
   '<div class="tag-manager-layout"><div class="tag-list">'+(tags.map(t=>'<button data-tag-edit="'+t.id+'" class="tag-manager-row '+
    (editing===t.id?'selected':'')+'">'+chip(t,local)+'<span>'+usage(p,t.id)+' '+(local?'cards':'assignments')+'</span><small>'+
    esc(t.description)+'</small></button>').join('')||'<p>No matching tags.</p>')+'</div><div class="tag-details">'+
   managerDetails(p,all.find(t=>t.id===editing),all,usage,local)+'</div></div>';
 }
 function entryTarget(control){
  const host=control.closest('[data-tag-scope]');
  const scope=host?.dataset.tagScope;
  const operations=editorScopes[scope];
  if(!operations)return null;
  const input=scope==='card'?'[data-card-tag-entry]':'[data-tag-entry]';
  const ids=p=>operations.records(p,host.dataset.tagSource).map(record=>record.id);
  return {...operations,ids,input};
 }
 function addEntry(control){
  const target=entryTarget(control);
  if(!target)return;
  const p=get(),name=control.closest('[data-tag-scope]').querySelector(target.input)?.value.trim();
  if(!name||!target.ids(p).length)return;
  const existing=target.registry(p).find(t=>tagKey(t.name)===tagKey(name));
  if(existing?.archived){toast('Unarchive this tag in the manager before adding it.',true);return;}
  commit(p=>{
   const tag=existing||target.create(p,name);
   target.assign(p,target.ids(p),tag.id);
  });
  document.querySelector(target.input)?.focus();
 }
 document.addEventListener('click',event=>{const b=event.target.closest('button');if(!b)return;
 if(b.matches('[data-tag-manage]')){dialog.showModal();renderManager();}
 if(b.matches('[data-tag-close]'))dialog.close();
 if(b.matches('[data-tag-add],[data-card-tag-add]'))addEntry(b);
 if(b.dataset.tagRemove||b.dataset.cardTagRemove){
  const target=entryTarget(b);
  if(target){
   commit(p=>target.assign(p,target.ids(p),b.dataset.tagRemove||b.dataset.cardTagRemove,false));
   document.querySelector(target.input)?.focus();
  }
 }
 if(Object.hasOwn(managerOperations,b.dataset.tagManagerScope)){
  managerScope=b.dataset.tagManagerScope;editing=null;query='';kind='all';renderManager();
  dialog.querySelector('[data-tag-manager-scope="'+managerScope+'"]')?.focus();
 }
 if(b.dataset.tagEdit){editing=b.dataset.tagEdit;renderManager();}
 const actions=managerOperations[managerScope];
 if(b.matches('[data-tag-new]'))commit(p=>{let name='New tag',n=2;while(actions.registry(p).some(t=>tagKey(t.name)===tagKey(name)))name='New tag '+n++;editing=actions.create(p,name).id;});
 if(b.dataset.tagSave){const name=dialog.querySelector('[data-tag-name]').value,color=dialog.querySelector('[data-tag-color]').value,description=dialog.querySelector('[data-tag-description]').value,archived=dialog.querySelector('[data-tag-archived]').checked;commit(p=>actions.edit(p,b.dataset.tagSave,{name,color,description,archived}));}
 if(b.dataset.tagDelete&&confirm('Delete this tag and remove its assignments? You can undo this change.'))commit(p=>{actions.remove(p,b.dataset.tagDelete);editing=null;});
 if(b.dataset.tagMerge){const to=dialog.querySelector('[data-tag-merge-target]').value;if(!to){toast('Choose a destination tag.',true);return;}if(confirm('Merge '+actions.usage(get(),b.dataset.tagMerge)+' assignments into the selected tag? You can undo this change.'))commit(p=>{actions.merge(p,b.dataset.tagMerge,to);for(const key of managerScope==='card'?['cardInclude','cardExclude']:['include','exclude'])filter[key]=[...new Set(filter[key].map(id=>id===b.dataset.tagMerge?to:id))];editing=to;});}
 if(b.dataset.tagEvidence){dialog.close();goEvidence(b.dataset.tagEvidence);}
 if(b.dataset.tagSourceLink){dialog.close();goSource?.(b.dataset.tagSourceLink);}
 if(b.dataset.tagCard){dialog.close();goCard?.(b.dataset.tagCard);}
 if(b.matches('[data-tags-clear],[data-clear-board-filters]'))resetAndRefresh(true);
 if(b.dataset.filterTagMode&&b.dataset.filterTagMode!==tagMode){
  tagMode=b.dataset.filterTagMode;
  refresh();
  document.querySelector('[data-filter-tag-mode="'+tagMode+'"]')?.focus();
 }
 });
 document.addEventListener('keydown',e=>{
  if(!e.target.matches('[data-tag-entry],[data-card-tag-entry]'))return;
  if(e.key==='Enter'){if(e.isComposing)return;e.preventDefault();e.stopImmediatePropagation();addEntry(e.target);}
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();e.target.value='';}
  if(e.key==='Backspace'&&!e.target.value){
   const p=get(),target=entryTarget(e.target);
   if(!target)return;
   const records=target.records(p,e.target.closest('[data-tag-scope]').dataset.tagSource);
   const last=target.registry(p).findLast(tag=>records.some(record=>record[target.field]?.includes(tag.id)));
   if(last){
    e.preventDefault();
    commit(p=>target.assign(p,target.ids(p),last.id,false));
    document.querySelector(target.input)?.focus();
   }
  }
 },true);
 dialog.addEventListener('input',e=>{if(e.target.matches('[data-tag-query]')){query=e.target.value;renderManager();const input=dialog.querySelector('[data-tag-query]');input.focus();input.setSelectionRange(query.length,query.length);}});
 dialog.addEventListener('change',e=>{if(e.target.matches('[data-tag-sort]'))sort=e.target.value;else if(e.target.matches('[data-tag-kind]'))kind=e.target.value;else return;renderManager();});
 function reset({board=false}={}){
  Object.assign(filter,clearFilters());
  tagSearch='';tagMode='include';
  clearRecordFilters?.();
  clearSearch?.();
  if(board)clearBoardFilters?.();
 }
 function resetAndRefresh(board){
  reset({board});
  refresh();
  document.querySelector(board?'#board-filters':'#evidence-filters')?.focus({preventScroll:true});
 }
 function updateTagResults(node){
  const query=tagSearch.trim().toLowerCase();
  const tags=[...node.querySelectorAll('[data-filter-tag-name]')];
  for(const tag of tags)tag.hidden=!tag.dataset.filterTagName.toLowerCase().includes(query);
  const empty=node.querySelector('[data-filter-tag-empty]');
  if(empty)empty.hidden=tags.some(tag=>!tag.hidden);
 }
 document.addEventListener('input',event=>{
  if(!event.target.matches('[data-filter-tag-search]')||event.isComposing)return;
  tagSearch=event.target.value;
  updateTagResults(event.target.closest('#tag-filters'));
 });
 document.addEventListener('change',event=>{
  const control=event.target;
  const key=control.dataset.tagFilter;
  if(!key)return;
  const tagId=control.dataset.filterTagId;
  if(tagId)filter[key]=control.checked?[...new Set([...filter[key],tagId])]:filter[key].filter(id=>id!==tagId);
  else filter[key]=control.type==='checkbox'?control.checked:control.value;
  refresh();
  const focus=tagId?'[data-filter-tag-id="'+CSS.escape(tagId)+'"]':'[data-tag-filter="'+CSS.escape(key)+'"]';
  document.querySelector(focus)?.focus({preventScroll:true});
 });
 function entries({placementScope=false}={}){
  const p=get();
  const values=[];
  const add=(label,clear)=>values.push({label,remove:()=>{clear();refresh();}});
  if(getSearch())add('Search · '+getSearch(),()=>clearSearch?.());
  for(const [field,label] of [['type','Type'],['status','State'],['privacy','Visibility'],['dateFrom','From'],['dateTo','To'],['reviewStatus','Review']]){
   if(filter[field])add(label+' · '+displayValue(filter[field]),()=>filter[field]='');
  }
  if(filter.optionId){
   const field=p.recordFields?.find(item=>item.id===filter.fieldId);
   const option=field?.options.find(item=>item.id===filter.optionId);
   if(option)add(field.name+' · '+option.name,()=>{filter.fieldId='';filter.optionId='';});
  }
  if(filter.untagged)add('No case tags',()=>filter.untagged=false);
  const groups=[['include','Include','Case',p.tags],['exclude','Exclude','Case',p.tags]];
  if(placementScope)groups.push(['cardInclude','Include','Card',p.cardTags||[]],['cardExclude','Exclude','Card',p.cardTags||[]]);
  for(const [key,action,scope,tags] of groups)for(const tag of tags){
   if(filter[key].includes(tag.id))add(action+' '+scope.toLowerCase()+' tag · '+tag.name,()=>filter[key]=filter[key].filter(id=>id!==tag.id));
  }
  if(placementScope)values.push(...getBoardEntries().map(entry=>({label:entry.label,remove:()=>{entry.remove();refresh();}})));
  return values;
 }
 function displayValue(value){
  return typeof value==='string'&&value?value[0].toUpperCase()+value.slice(1):'';
 }
 function filters(cards,visible,{placementScope=false,total=cards.length}={}){
  const p=get(),node=filterControls;
  node.classList.toggle('hidden',!visible);
  if(!visible)return;
  const searchField=placementScope?boardSearch:null;
  const searchFocused=searchField?.contains(document.activeElement);
  const searchInput=searchField?.querySelector('input');
  const searchRange=searchFocused?[searchInput.selectionStart,searchInput.selectionEnd,searchInput.selectionDirection]:null;
  const moreOpen=node.querySelector('[data-filter-more]')?.open;
  const tagsOpen=node.querySelector('[data-filter-tags]')?.open;
  const tagScroll=node.querySelector('.tag-picker-results')?.scrollTop;
  const activeChip=node.contains(document.activeElement)&&document.activeElement.closest('.workspace-filter-chip');
  const localIds=placementScope?boardTagIds(p):new Set();
  const tags=[...p.tags.map(tag=>({tag,scope:'Case',key:tagMode})),
   ...(p.cardTags||[]).filter(tag=>localIds.has(tag.id)).map(tag=>({tag,scope:'Card',key:tagMode==='include'?'cardInclude':'cardExclude'}))]
    .sort((a,b)=>a.tag.name.localeCompare(b.tag.name));
  const select=(key,title,values)=>'<label>'+title+'<select data-tag-filter="'+key+'"><option value="">All</option>'+values.map(value=>
   '<option value="'+value+'" '+(filter[key]===value?'selected':'')+'>'+displayValue(value)+'</option>').join('')+'</select></label>';
  const types=['note','person','event','quote','source','question','image','audio','statement'];
  const states=['Unreviewed','Reported','Documented','Interpretation','Open question'];
  const advanced=filter.privacy||filter.dateFrom||filter.dateTo||filter.untagged||filter.reviewStatus||filter.fieldId;
  const tagCount=filter.include.length+filter.exclude.length+(placementScope?filter.cardInclude.length+filter.cardExclude.length:0);
  node.innerHTML=(placementScope?'<div class="workspace-filter-heading"><strong>Board filters</strong><button type="button" class="workspace-filter-clear" data-tags-clear>Clear all</button></div>'+
   '<p class="workspace-filter-results" aria-live="polite">'+filterResultText(cards.length,total,'card')+'</p>':'')+
   '<div class="board-evidence-filter-search"></div><div class="tag-active"></div>'+
   '<div class="tag-filter-fields">'+select('type','Type',types)+select('status','State',states)+'</div>'+
   '<details data-filter-tags '+(tagsOpen?'open':'')+'><summary>Tags'+(tagCount?' ('+tagCount+')':'')+'</summary>'+
   '<div class="tag-picker-controls" role="group" aria-label="Tag filter action">'+['include','exclude'].map(mode=>
    '<button type="button" data-filter-tag-mode="'+mode+'" aria-pressed="'+(tagMode===mode)+'">'+displayValue(mode)+'</button>').join('')+'</div>'+
   '<input type="search" aria-label="Find a tag" data-filter-tag-search value="'+esc(tagSearch)+'" placeholder="Find a tag…">'+
   '<div class="tag-picker-results">'+tags.map(({tag,scope,key})=>'<label data-filter-tag-name="'+esc(tag.name+' '+scope)+'">'+
    '<input type="checkbox" data-tag-filter="'+key+'" data-filter-tag-id="'+esc(tag.id)+'" '+(filter[key].includes(tag.id)?'checked':'')+'>'+
    '<span>'+esc(tag.name)+(tag.archived?' · Archived':'')+'</span><small>'+scope+'</small></label>').join('')+
   '<p class="muted" data-filter-tag-empty hidden>No matching tags.</p></div>'+
   (filter.include.length>1||placementScope&&filter.cardInclude.length>1?'<label>Match within each tag group<select data-tag-filter="match"><option value="any" '+(filter.match==='any'?'selected':'')+'>Any included tag</option><option value="all" '+(filter.match==='all'?'selected':'')+'>All included tags</option></select></label>':'')+
   '</details><details data-filter-more '+(moreOpen||advanced?'open':'')+'><summary>More filters</summary><div class="tag-filter-fields">'+
   select('privacy','Visibility',['public','private'])+
   '<label>Date from<input type="date" data-tag-filter="dateFrom" value="'+esc(filter.dateFrom)+'"></label>'+
   '<label>Date to<input type="date" data-tag-filter="dateTo" value="'+esc(filter.dateTo)+'"></label>'+
   '<label><input type="checkbox" data-tag-filter="untagged" '+(filter.untagged?'checked':'')+'> No case tags</label>'+
   '</div></details>';
  if(placementScope){
   if(searchField)node.querySelector('.board-evidence-filter-search').append(searchField);
   if(searchRange){searchInput.focus({preventScroll:true});searchInput.setSelectionRange(...searchRange);}
   renderFilterChips(node.querySelector('.tag-active'),entries({placementScope:true}));
   if(activeChip){
    const chips=[...node.querySelectorAll('.workspace-filter-chip')];
    (chips.find(chip=>chip.textContent===activeChip.textContent)||chips[0]||node.querySelector('[data-tags-clear]'))?.focus({preventScroll:true});
   }
  }
  const additional=renderRecordFilters?.();
  if(additional)node.querySelector('[data-filter-more]').append(additional);
  updateTagResults(node);
  if(tagScroll&&tagsOpen)node.querySelector('.tag-picker-results').scrollTop=tagScroll;
 }
 function match(record,{placementScope=false}={}){
  if(!matchesTags(record,filter))return false;
  if(!placementScope)return true;
  return matchesTags({tagIds:record.cardTagIds},{include:filter.cardInclude,exclude:filter.cardExclude,match:filter.match});
 }
 return {inspector,sourceInspector,filters,filter,entries,reset,sync:get,match,render:renderManager};
}
