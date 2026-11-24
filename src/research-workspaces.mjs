import {createSelectionBar} from './selection-bar.mjs';
import {playDeskEvent} from './desk-audio.mjs';
import {createFilterPopover, filterResultText, renderFilterChips} from './workspace-filters.mjs';
import {evidenceCategories,categoryFor} from './evidence-organization.mjs';
import {icon,labelWithIcon,CARD_TYPE_OPTIONS} from './icons.mjs';
import {connectionClaimIds} from './relationship-claims.mjs';
import {isBranched, sideIds} from './branching-connections.mjs';
import {setEvidenceArchived} from './evidence-lifecycle.mjs';
import {eventDateText} from './timeline-events.mjs';
import {assignTags,createTag,tagKey} from './tags.mjs';
import {EVIDENCE_STATES,markEvidence} from './evidence-state.mjs';
import {evidenceType} from './people.mjs';
import {isEntity,entityCategory,newClaim,addClaim,updateClaim,placeClaim,promoteConnector,claimNeighborhood,reportingLevels} from './relationship-claims.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};

export function mountResearchWorkspaces({evidenceHost,relationshipsHost,getProject,getBoard,getSelection,select,mutate,refresh,form,toast,createRecord,placeRecord,showCard,removeBoardCards,showEvidenceOnBoard,deleteRecord,deleteRecords,deleteClaim,reviewUnused,reviewMedia,tagMarkup,citationMarkup,cite,preview,thumbnail,recordPreview,citationLabel,openRecordCitation,getScope,setScope,searchInput,filterControls,getFilterEntries,clearFilters,getEvidenceTotal,openBulkClaim,mediaPlacementSize,assignCategory,manageCategories,markSelection,addToWatson,onContextSelectionChange}){
 let archiveFilter='active',lastFocus='',center='',mode='direct',depth=1,relationshipQuery='',certainty='';
 const button=(text,fn)=>{const b=el('button',text);b.type='button';b.onclick=e=>{e.stopPropagation();Promise.resolve().then(fn).catch(e=>toast(e.message,true));};return b;};
 const entities=()=>getProject().evidence.filter(isEntity),name=id=>getProject().evidence.find(e=>e.id===id)?.title||'Unknown record';
 let categoryFilter='',layout='list',quick='all',sort='project',evidenceProject,lastRecord='',lastVisible=[],outsideIndex=-1,previewObserver;
 const evidenceFilter=createFilterPopover('evidence-filters-panel',{title:'Evidence filters'});
 evidenceFilter.trigger.id='evidence-filters';
 evidenceFilter.trigger.dataset.evidenceFocus='filters';
 const checked=new Set();
 function syncEvidenceProject(projectId){
  if(evidenceProject===projectId)return;
  evidenceProject=projectId;
  checked.clear();
  lastRecord='';lastVisible=[];outsideIndex=-1;
  quick='all';categoryFilter='';archiveFilter='active';sort='project';
 }
 function options(label,choices,value,change){
  const input=el('select');
  input.setAttribute('aria-label',label);
  for(const [key,title] of choices){const option=el('option',title);option.value=key;input.append(option);}
  input.value=value;
  input.onchange=()=>change(input.value);
  return input;
 }
 function evidence(host,rows,reveal){
  const p=getProject();
  syncEvidenceProject(p.id);
  const focused=document.activeElement?.closest('[data-evidence-focus]');
  const focusKey=host.contains(focused)?focused.dataset.evidenceFocus:'';
  const searchRange=focusKey==='search'?[focused.selectionStart,focused.selectionEnd,focused.selectionDirection]:null;
  const filtersWereOpen=evidenceFilter.panel.matches(':popover-open');
  const keyed=(node,key)=>{node.dataset.evidenceFocus=key;return node;};
  const contradicted=new Set((p.relationshipClaims||[]).flatMap(claim=>claim.contradictingEvidenceIds));
  const views=[
   ['all','All records',()=>true],
   ['marked','Marked evidence',record=>record.markedEvidence===true],
   ['unreviewed','Unreviewed',record=>record.status==='Unreviewed'],
   ['uncited','Missing citation',record=>!record.citations.length],
   ['contradicts','Contradicts a claim',record=>contradicted.has(record.evidenceId)]
  ];
  const unique=new Map();
  for(const record of rows)if(!unique.has(record.evidenceId))unique.set(record.evidenceId,record);
  const scoped=[...unique.values()].filter(record=>archiveFilter==='all'||!!record.attributes?.archived===(archiveFilter==='archived'));
  if(categoryFilter&&categoryFilter!=='uncategorized'&&!evidenceCategories(p).some(item=>item.id===categoryFilter))categoryFilter='';
  const categoryRows=scoped.filter(record=>!categoryFilter||(record.attributes?.categoryId||'uncategorized')===categoryFilter);
  const visible=categoryRows.filter(views.find(([key])=>key===quick)[2]);
  if(sort==='title')visible.sort((a,b)=>a.title.localeCompare(b.title));
  if(sort==='status')visible.sort((a,b)=>a.status.localeCompare(b.status)||a.title.localeCompare(b.title));
  const visibleIds=new Set(visible.map(record=>record.evidenceId));
  for(const id of checked)if(!visibleIds.has(id))checked.delete(id);
  const active=getSelection();
  const recordId=active.kind==='evidence'?active.ids[0]:null;
  const outsideFilters=Boolean(reveal&&reveal.evidenceId===recordId&&!visibleIds.has(recordId));
  const displayed=outsideFilters?[reveal,...visible]:visible;
  if(recordId!==lastRecord||visibleIds.has(recordId))outsideIndex=-1;
  else if(lastVisible.includes(recordId))outsideIndex=lastVisible.indexOf(recordId);
  const next=outsideIndex>=0?visible[Math.min(outsideIndex,visible.length-1)]?.evidenceId:null;
  lastRecord=recordId;
  lastVisible=[...visibleIds];

  const actions=el('div',undefined,'evidence-workspace-tools');
  const heading=el('div',undefined,'workspace-actions');
  heading.append(button('＋ Add evidence',createRecord));
  const manage=el('details',undefined,'evidence-manage');
  const manageItem=(label,action)=>button(label,()=>{manage.open=false;return action();});
  manage.append(el('summary','Manage evidence'),manageItem('Review unused evidence…',reviewUnused),manageItem('Clean up copied media…',reviewMedia));
  heading.append(manage);
  const selectedForContext=checked.size?[...checked]:visibleIds.has(recordId)?[recordId]:[];
  const mark=keyed(button('Mark as evidence…',markSelection),'mark-evidence');
  mark.setAttribute('aria-keyshortcuts','M');
  mark.disabled=!checked.size&&!p.evidence.some(record=>record.id===recordId);
  heading.append(mark);
  if(addToWatson&&selectedForContext.length){
   const attach=keyed(button('Add to Watson context',()=>addToWatson(selectedForContext)),'watson-context');
   attach.dataset.watsonAction='';
   heading.append(attach);
  }
  const filters=el('div',undefined,'evidence-controls');
  const query=keyed(el('input'),'search');
  query.type='search';query.placeholder='Search evidence…';query.value=searchInput.value;
  query.setAttribute('aria-label','Search evidence records');
  query.className='evidence-search';
  const applySearch=()=>{
   searchInput.value=query.value;
   searchInput.dispatchEvent(new Event('input'));
  };
  query.oninput=event=>{if(!event.isComposing)applySearch();};
  query.onkeydown=event=>{
   if(event.key!=='Enter'||event.isComposing)return;
   event.preventDefault();
   applySearch();
  };
  const rebuild=()=>evidence(host,rows,reveal);
  const archive=options('Evidence archive filter',[['active','Active evidence'],['archived','Archived evidence'],['all','All evidence']],archiveFilter,value=>{archiveFilter=value;rebuild();});
  archive.id='evidence-archive-filter';
  const categories=evidenceCategories(p);
  const category=options('Evidence category',[['','All categories'],['uncategorized','Uncategorized'],
   ...categories.map(item=>[item.id,item.title])],categoryFilter,value=>{categoryFilter=value;rebuild();});
  const localFields=el('div',undefined,'tag-filter-fields');
  localFields.dataset.evidenceLocalFilters='';
  const labelled=(label,control)=>{const field=el('label',label);field.append(control);return field;};
  localFields.append(labelled('Category',keyed(category,'category')),labelled('Archive',keyed(archive,'archive')),
   keyed(button('Manage categories…',manageCategories),'manage-categories'));
  filterControls.querySelector('[data-evidence-local-filters]')?.remove();
  filterControls.querySelector('[data-filter-tags]').before(localFields);
  evidenceFilter.body.append(filterControls);
  const chips=getFilterEntries();
  if(categoryFilter)chips.push({label:'Category · '+(categories.find(item=>item.id===categoryFilter)?.title||'Uncategorized'),
   remove:()=>{categoryFilter='';rebuild();}});
  if(archiveFilter!=='active')chips.push({label:'Archive · '+archive.selectedOptions[0].textContent,
   remove:()=>{archiveFilter='active';rebuild();}});
  const reset=()=>{
   categoryFilter='';archiveFilter='active';quick='all';
   clearFilters();
   evidenceFilter.trigger.focus({preventScroll:true});
  };
  evidenceFilter.setCount(chips.length);
  filters.append(query,keyed(options('Evidence scope',[['project','Entire case'],['board','Current board']],getScope(),setScope),'scope'),
   evidenceFilter.trigger,evidenceFilter.panel,
   keyed(options('Sort evidence',[['project','Project order'],['title','Title A–Z'],['status','Status']],sort,value=>{sort=value;rebuild();}),'sort')
  );
  for(const value of ['list','grid']){
   const toggle=keyed(button(value==='list'?'List':'Grid',()=>{layout=value;rebuild();}),'layout-'+value);
   toggle.setAttribute('aria-pressed',String(layout===value));filters.append(toggle);
  }
  const presets=el('div',undefined,'evidence-controls');
  for(const [key,label,match] of views){
   const toggle=keyed(button(label+' ('+categoryRows.filter(match).length+')',()=>{quick=key;rebuild();}),'quick-'+key);
   toggle.setAttribute('aria-pressed',String(quick===key));presets.append(toggle);
  }
  const resultSummary=el('div',undefined,'evidence-filter-summary');
  const chipRow=el('div');
  renderFilterChips(chipRow,chips,{clear:reset});
  for(const chip of chipRow.querySelectorAll('[data-filter-chip]'))keyed(chip,'filter-chip-'+chip.dataset.filterChip);
  const resultCount=el('span',filterResultText(visible.length,getEvidenceTotal(archiveFilter)),'workspace-filter-results evidence-result-count');
  resultCount.setAttribute('aria-live','polite');
  resultSummary.append(chipRow,resultCount);
  actions.append(heading,filters,presets,resultSummary);
  if(outsideFilters){
   const notice=el('p','Opened from Watson. This record is outside the current Evidence filters.','evidence-controls');
   notice.setAttribute('role','status');
   actions.append(notice);
  }else if(outsideIndex>=0){
   const notice=el('div','The selected record is outside this view.','evidence-controls');
   notice.setAttribute('role','status');
   if(next)notice.append(button('Review next result',()=>select(next,'evidence')));
   actions.append(notice);
  }
  const {bar:bulk,all,clear}=createSelectionBar({
   label:'Select all visible evidence',total:visibleIds.size,count:checked.size,
   onSelectAll:selectAll=>{checked.clear();if(selectAll)for(const id of visibleIds)checked.add(id);rebuild();onContextSelectionChange?.();},
   onClear:()=>{checked.clear();rebuild();onContextSelectionChange?.();host.querySelector('[data-evidence-focus="check-all"]')?.focus();}
  });
  keyed(all,'check-all');
  if(checked.size){
   const ids=[...checked];
   const current=()=>getProject()===p?ids.filter(id=>p.evidence.some(record=>record.id===id)):[];
   const change=(set,message,event)=>{
    const target=current();
    if(!target.length)return;
    mutate(()=>set(target));
    toast(message+' for '+target.length+' records. Undo is available.');
    if(event)playDeskEvent(event);
   };
   bulk.append(
    keyed(button('Assign category…',()=>assignCategory(current())),'bulk-category'),
    keyed(button('Change status',async()=>{
     const result=await form('Change evidence state',[{name:'status',label:'Evidence state',type:'select',options:EVIDENCE_STATES}],'Apply status');
     if(result)change(target=>{for(const record of p.evidence)if(target.includes(record.id))markEvidence(record,{status:result.status});},'Changed status');
    }),'bulk-status'),
    keyed(button('Add tag',async()=>{
     const result=await form('Tag selected evidence',[{name:'tag',label:'Tag name',required:true,max:200}],'Add tag');
     const name=result?.tag.trim();
     if(!name)return;
     const existing=p.tags.find(tag=>tagKey(tag.name)===tagKey(name));
     if(existing?.archived){toast('Restore this tag before adding it.',true);return;}
     change(target=>assignTags(p,target,(existing||createTag(p,name)).id),'Added tag');
    }),'bulk-tag'),
    keyed(button('Remove tag…',async()=>{
     const existing=p.tags.filter(tag=>p.evidence.some(item=>ids.includes(item.id)&&item.tagIds?.includes(tag.id)));
     if(!existing.length){toast('The selected evidence has no tags.');return;}
     const result=await form('Remove tag from selected evidence',[{name:'tag',label:'Tag',type:'select',
      options:existing.map(tag=>({value:tag.id,label:tag.name}))}],'Remove tag');
     if(result)change(target=>assignTags(p,target,result.tag,false),'Removed tag');
    }),'bulk-remove-tag')
   );
   for(const archived of [true,false]){
    if(!visible.some(record=>checked.has(record.evidenceId)&&!!record.attributes?.archived!==archived))continue;
    bulk.append(keyed(button(archived?'Archive':'Restore',()=>change(target=>{
     for(const id of target)if(!!p.evidence.find(record=>record.id===id)?.attributes?.archived!==archived)setEvidenceArchived(p,id,archived);
    },archived?'Archived evidence':'Restored evidence',archived?'items.archive.succeeded':'items.restore.succeeded')),'bulk-archive-'+archived));
    labelWithIcon(bulk.lastElementChild,archived?'archive':'undo');
   }
   if(visible.some(record=>checked.has(record.evidenceId)&&record.attributes?.archived)){
    const remove=keyed(button('Delete permanently…',()=>deleteRecords(current())),'bulk-delete');
    labelWithIcon(remove,'trash');bulk.append(remove);
   }
   bulk.append(clear);
  }
  actions.append(bulk);
  const table=el('div',undefined,'evidence-record-table evidence-'+layout);
  if(layout==='list'&&displayed.length){
   const header=el('div',undefined,'evidence-list-header');
   for(const label of ['','Record','Status','Citation'])header.append(el('span',label));
   table.append(header);
  }
  const sources=new Map(p.sources.map(source=>[source.id,source]));
  previewObserver?.disconnect();
  const gridPreviews=new Map();
  if(layout==='grid'){
   previewObserver=new IntersectionObserver((entries,observer)=>{
    for(const {target,isIntersecting} of entries){
     if(!isIntersecting)continue;
     observer.unobserve(target);
     recordPreview(target,gridPreviews.get(target),sources);
     gridPreviews.delete(target);
    }
   },{root:host,rootMargin:'200px'});
  }
  for(const record of displayed){
   const id=record.evidenceId;
   const row=el('div',undefined,'evidence-workspace-row');
   row.dataset.evidenceRow=id;
   if(record.id)row.dataset.boardAppearance=record.id;
   row.classList.toggle('evidence-checked',checked.has(id));
   const checkbox=keyed(el('input'),'check-'+id);
   checkbox.type='checkbox';checkbox.checked=checked.has(id);
   checkbox.setAttribute('aria-label','Select '+record.title);
   checkbox.disabled=!visibleIds.has(id);
   checkbox.onchange=()=>{if(checkbox.checked)checked.add(id);else checked.delete(id);rebuild();onContextSelectionChange?.();};
   const choose=keyed(button('',()=>select(id,'evidence')),'record-'+id);
   choose.className='evidence-record-button';
   choose.dataset.selectEvidence=id;
   choose.setAttribute('aria-pressed',String(recordId===id));
   const photo=el('span',undefined,'evidence-record-preview');
   if(layout==='grid'){
    gridPreviews.set(photo,record);
    previewObserver.observe(photo);
    choose.append(photo);
   }else{
    thumbnail?.(photo,record);
    if(photo.classList.contains('entity-image-preview'))choose.append(photo);
   }
   const title=el('span',undefined,'evidence-record-name');
   const category=categoryFor(p,record),displayIcon=record.attributes?.icon||category?.icon;
   if(displayIcon)title.insertAdjacentHTML('beforeend',icon(displayIcon));
   title.append(el('strong',record.title),el('small',[evidenceType(record),category?.title,record.private?'Private':'',!record.appearanceCount?'No board appearance':''].filter(Boolean).join(' · ')));
   choose.append(title);
   row.append(checkbox,choose,el('span',record.status+(record.markedEvidence?' · Marked evidence':''),'evidence-status'));
   const citation=record.citations[0],source=sources.get(citation?.sourceId);
   if(citation&&source){
    const citeButton=button(citationLabel(citation)||source.title,()=>openRecordCitation(citation));
    citeButton.className='evidence-citation';citeButton.title=source.title;row.append(citeButton);
   }else row.append(el('span','—','evidence-citation muted'));
   table.append(row);
  }
  host.replaceChildren(actions);
  if(displayed.length)host.append(table);
  else {
   const empty=el('div',undefined,'workspace-filter-empty');
   empty.append(el('p','No records match these filters.','muted'));
   if(chips.length||quick!=='all')empty.append(button('Clear filters',reset));
   host.append(empty);
  }
  if(filtersWereOpen&&!evidenceFilter.panel.matches(':popover-open'))evidenceFilter.panel.showPopover();
  if(focusKey){
   const replacement=host.querySelector('[data-evidence-focus="'+CSS.escape(focusKey)+'"]')||host.querySelector('.workspace-filter-chip, #evidence-filters');
   replacement?.focus({preventScroll:true});
   if(searchRange&&replacement)replacement.setSelectionRange(...searchRange);
  }
 }
 function field(host,label,key,value,{choices=null,type='text',max=200}={}){const l=el('label',label),n=el(choices?'select':type==='textarea'?'textarea':'input');if(choices)for(const [v,label]of choices){const o=el('option',label);o.value=v;n.append(o);}else if(type!=='textarea')n.type=type;n.value=value??'';n.name=key;n.maxLength=max;n.setAttribute('aria-label',label);l.append(n);host.append(l);return n;}
 function renderEvidenceInspector(host,id,previousTab){
 const p=getProject(),e=p.evidence.find(e=>e.id===id);
 const expandedLists=new Set(previousTab?[...host.querySelectorAll('[data-evidence-list-toggle][aria-expanded=true]')].map(toggle=>toggle.dataset.evidenceListToggle):[]);
 host.replaceChildren();if(!e){host.append(el('h2','Evidence'),el('p','Select an evidence record to inspect it.'));return;}
 const frame=el('div',undefined,'evidence-dossier-sticky');
 const identity=el('div',undefined,'evidence-dossier-identity');
 const fields=el('div',undefined,'evidence-dossier-identity-fields');
 identity.append(fields);
 const tabs=el('div',undefined,'dossier-tabs evidence-dossier-tabs');
 tabs.setAttribute('role','tablist');
 tabs.setAttribute('aria-label','Evidence dossier sections');
 const panels={};
 const tabButtons=[];
 for(const label of ['Details','Sources','Related','Notes','Card']){
  const key=label.toLowerCase();
  const panel=el('section',undefined,'evidence-dossier-panel');
  const tab=button(label,()=>{
   const active=document.activeElement;
   activate(tab);
   if(active?.matches('[data-field]'))active.blur();
   document.getElementById(tab.id)?.focus();
  });
  tab.onmousedown=event=>{
   if(document.activeElement?.matches('[data-field]'))event.preventDefault();
  };
  panel.id='evidence-dossier-panel-'+key;
  panel.setAttribute('role','tabpanel');
  panel.setAttribute('aria-labelledby','evidence-dossier-tab-'+key);
  tab.id='evidence-dossier-tab-'+key;
  tab.dataset.evidenceDossierTab=key;
  tab.setAttribute('role','tab');
  tab.setAttribute('aria-controls',panel.id);
  tab.onkeydown=event=>{
   const index=tabButtons.indexOf(tab),last=tabButtons.length-1;
   const next={ArrowLeft:(index+last)%(last+1),ArrowRight:(index+1)%(last+1),Home:0,End:last}[event.key];
   if(next===undefined)return;
   event.preventDefault();
   event.stopPropagation();
   activate(tabButtons[next]);
   tabButtons[next].focus();
  };
  panels[key]=panel;
  tabButtons.push(tab);
  tabs.append(tab);
 }
 function activate(tab,resetScroll=true){
  const key=tab.dataset.evidenceDossierTab;
  host.dataset.evidenceDossierTab=key;
  for(const item of tabButtons){
   item.setAttribute('aria-selected',String(item===tab));
   item.tabIndex=item===tab?0:-1;
  }
  for(const [name,panel] of Object.entries(panels))panel.hidden=name!==key;
  if(resetScroll)host.scrollTop=0;
 }
 activate(tabButtons.find(tab=>tab.dataset.evidenceDossierTab===previousTab)||tabButtons[0],false);
 const header=el('div',undefined,'evidence-dossier-header');
 const close=button('×',()=>{
  select(null,'evidence');
  (document.querySelector('[data-select-evidence="'+CSS.escape(id)+'"]')||evidenceHost.querySelector('.evidence-search'))?.focus();
 });
 close.setAttribute('aria-label','Close evidence dossier');
 header.append(el('h2','Evidence dossier'),close);
 frame.append(header,identity,tabs);
 host.append(frame,...Object.values(panels));
 for(const [key,title,type]of [['title','Title','text'],['status','Evidence state','text'],['type','Type','text'],['text','Content','textarea']]){
  if(e.type==='statement'&&['type','text'].includes(key))continue;
  const input=field(key==='title'?fields:panels.details,title,key,key==='type'?evidenceType(e):e[key],{type,max:key==='text'?20000:200,choices:key==='type'?CARD_TYPE_OPTIONS.map(({value,label})=>[value,label]):key==='status'?EVIDENCE_STATES.map(v=>[v,v]):null});
  input.dataset.field=key;
  if(key==='type')panels.details.append(el('small','Type applies to this record on every board.','muted'));
  if(key==='title')input.onkeydown=event=>{
   if(event.key==='Enter'){event.preventDefault();event.stopPropagation();input.blur();}
  };
 }
 if(e.type==='person'){for(const [key,title]of [['role','Role'],['aliases','Aliases'],['profileNotes','Private profile notes']]){const input=field(panels.details,title,key,e.attributes[key],{type:key==='profileNotes'?'textarea':'text',max:key==='profileNotes'?20000:2000});input.dataset.field='attr-'+key;}}
 if(e.type==='event'){
  const dates=el('section',undefined,'event-inspector'),edit=el('button',e.attributes.dateStart?eventDateText(e):'＋ Add date','event-date-chip');
  edit.type='button';edit.dataset.editCanonicalEvent=e.id;
  dates.append(el('h3','Event date and time'),edit);
  if(e.attributes.location)dates.append(el('p',e.attributes.location));
  panels.details.append(dates);
 }
 const sources=new Map(p.sources.map(source=>[source.id,source]));
 const source=sources.get(e.sourceId)||sources.get(e.citations[0]?.sourceId);
 if(source&&e.type!=='person'){
  const media=el('section',undefined,'evidence-dossier-media');
  const image=el('div',undefined,'evidence-record-preview');
  recordPreview(image,e,sources);
  media.append(image,button(e.citations[0]?'Open cited source':'Open source',()=>e.citations[0]?openRecordCitation(e.citations[0]):preview(source.id)));
  panels.sources.append(media);
 }
 const tags=el('section');tags.innerHTML=tagMarkup();panels.details.append(tags);const citations=el('section');citations.innerHTML=citationMarkup(e);panels.sources.append(citations);
 const placements=p.cards.filter(c=>c.evidenceId===id),used=el('section',undefined,'workspace-used');
 if(e.type==='question'&&!e.attributes?.archived&&placements.length&&showEvidenceOnBoard)
  panels.details.append(button('Show on board',()=>showEvidenceOnBoard(id)));
 const placementRows=[];
 for(const c of placements){
  const row=el('div',undefined,'evidence-placement');
  const board=p.boards.find(b=>b.id===c.boardId)?.title||'Board';
  const show=button(board,()=>showCard(c.id));
  show.title='Show on board · '+board;
  show.dataset.jumpCard=c.id;
  const actions=el('details',undefined,'evidence-placement-actions');
  const trigger=el('summary','⋯');
  trigger.setAttribute('aria-label','Placement actions on '+board);
  const menu=el('div',undefined,'evidence-dossier-action-list');
  menu.append(button('Remove from this board',()=>removeBoardCards([c.id])));
  actions.append(trigger,menu);
  row.append(show,actions);
  placementRows.push(row);
 }

 const place=button('Place on board…',()=>placeRecord(id));
 place.dataset.placeEvidence=id;
 used.append(el('h3','Used in'),place);
 appendEvidenceRows(used,placementRows,'board placements','No board appearances.',expandedLists);
 const claims=el('section',undefined,'workspace-used evidence-related-claims');
 const claimRows=[];
 for(const claim of p.relationshipClaims||[]){
  const roles=[];
  if(claim.supportingEvidenceIds.includes(id))roles.push('Supports');
  if(claim.contradictingEvidenceIds.includes(id))roles.push('Contradicts');
  if(!roles.length&&claim.fromEvidenceId!==id&&claim.toEvidenceId!==id)continue;
  const link=button('',()=>openClaim(claim.id));
  link.className='evidence-claim-link';
  for(const role of roles)link.append(el('span',role,'evidence-claim-role'));
  const from=name(claim.fromEvidenceId),to=name(claim.toEvidenceId);
  const text=claim.fromEvidenceId===id&&claim.toEvidenceId!==id
   ?claim.type+' · '+to
   :from+' → '+claim.type+' → '+to;
  link.append(el('span',text));
  claimRows.push(link);
 }
 claims.append(el('h3','Linked claims'));
 appendEvidenceRows(claims,claimRows,'claims','No linked claims.',expandedLists);
 const lifecycle=el('details',undefined,'evidence-record-actions');
 const actionsLabel=el('summary','⋯');
 actionsLabel.setAttribute('aria-label','Record actions');
 const recordMenu=el('div',undefined,'evidence-dossier-action-list');
 recordMenu.append(
  button(e.attributes?.archived?'Restore evidence':'Archive evidence',()=>{
   const archived=!e.attributes?.archived;
   mutate(()=>{
    setEvidenceArchived(p,id,archived);
    playDeskEvent(archived?'items.archive.succeeded':'items.restore.succeeded');
   });
  })
 );
 if(e.attributes?.archived){
  const remove=button('Delete permanently…',()=>deleteRecord(id));
  labelWithIcon(remove,'trash');recordMenu.append(remove);
 }else labelWithIcon(recordMenu.firstElementChild,'archive');
 lifecycle.append(actionsLabel,recordMenu);
 header.insertBefore(lifecycle,close);
 panels.related.append(used,claims);
 return panels;
 }
 function appendEvidenceRows(section,rows,label,empty,expandedLists){
  if(!rows.length){
   section.append(el('p',empty,'muted'));
   return;
  }
  const list=el('div',undefined,'evidence-dossier-list');
  const limit=3;
  const expanded=rows.length>limit&&expandedLists.has(label);
  list.id='evidence-dossier-list-'+label.replaceAll(' ','-');
  list.append(...(expanded?rows:rows.slice(0,limit)));
  section.append(list);
  if(rows.length<=limit)return;
  const toggleLabel=expanded=>expanded?'Show fewer '+label:'View all '+label+' ('+rows.length+')';
  const more=button(toggleLabel(expanded),()=>{
   const expanded=more.getAttribute('aria-expanded')!=='true';
   list.replaceChildren(...(expanded?rows:rows.slice(0,limit)));
   more.setAttribute('aria-expanded',String(expanded));
   more.textContent=toggleLabel(expanded);
  });
  more.dataset.evidenceListToggle=label;
  more.setAttribute('aria-expanded',String(expanded));
  more.setAttribute('aria-controls',list.id);
  section.append(more);
 }
 function openClaim(id){const c=getProject().relationshipClaims?.find(c=>c.id===id);if(c&&c.fromEvidenceId!==center&&c.toEvidenceId!==center)center=c.fromEvidenceId;select(id,'claim');}
 async function createClaim(){const es=entities();if(es.length<2){toast('Create at least two people, organizations or places in Evidence first.',true);return;}const r=await form('Add relationship claim',[{name:'fromEvidenceId',label:'From entity',value:center||es[0].id,type:'select',options:es.map(e=>({value:e.id,label:e.title}))},{name:'toEvidenceId',label:'To entity',value:es.find(e=>e.id!==(center||es[0].id))?.id,type:'select',options:es.map(e=>({value:e.id,label:e.title}))},{name:'type',label:'Relationship type',value:'Reports to',required:true}],'Create claim');if(!r)return;let claim;const candidate=newClaim(r.fromEvidenceId,r.toEvidenceId,{type:r.type});addClaim({...getProject(),relationshipClaims:[...(getProject().relationshipClaims||[])]},candidate);mutate(()=>claim=addClaim(getProject(),candidate));center=claim.fromEvidenceId;openClaim(claim.id);}
 function renderRelationships(){const p=getProject(),es=entities(),selection=getSelection(),selectedClaim=selection.kind==='claim'?p.relationshipClaims?.find(c=>c.id===selection.ids[0]):selection.kind==='connection'?p.relationshipClaims?.find(c=>c.id===p.connections.find(c=>c.id===selection.ids[0])?.claimId):null,selectedEvidence=selection.kind==='evidence'?p.evidence.find(e=>e.id===selection.ids[0]):selection.kind==='card'?p.evidence.find(e=>e.id===p.cards.find(c=>c.id===selection.ids[0])?.evidenceId):null,focus=selectedClaim?.id||selectedEvidence?.id+':'+selectedEvidence?.type;if(lastFocus!==focus){lastFocus=focus;if(selectedClaim)center=selectedClaim.fromEvidenceId;else if(selectedEvidence?.type==='person')center=selectedEvidence.id;}if(!es.some(e=>e.id===center))center=es.find(e=>entityCategory(e)==='person')?.id||es[0]?.id||'';relationshipsHost.replaceChildren();const actions=el('div',undefined,'workspace-actions');actions.append(el('h2','Relationships'),button('＋ Add relationship',createClaim));relationshipsHost.append(actions);
 const bulkClaims=p.bulkRelationshipClaims||[];
 if(bulkClaims.length){
   const group=el('details');
   group.append(el('summary','Bulk claims · '+bulkClaims.length));
   for(const claim of bulkClaims){
     const row=button(claim.statement,()=>openBulkClaim(claim.id,claim.boardId));
     row.className='relationship-link';
     const board=p.boards.find(board=>board.id===claim.boardId);
     row.append(el('small',(board?.title||'Board')+' · '+claim.certainty));
     group.append(row);
   }
   relationshipsHost.append(group);
 }
 const toolbar=el('div',undefined,'workspace-actions');
 const chooser=field(toolbar,'Central entity','centralEntity',center,{choices:es.map(e=>[e.id,e.title])});
 chooser.onchange=()=>{center=chooser.value;renderRelationships();};
 const search=field(toolbar,'Search relationships','claimSearch',relationshipQuery);
 search.type='search';
 search.oninput=()=>{relationshipQuery=search.value;renderGroups();};
 const menu=createFilterPopover('relationship-filter-popover',{title:'Relationship filters'});
 const states=[['confirmed','Confirmed'],['unverified','Unverified'],['disputed','Disputed']];
 const certaintySelect=field(menu.body,'Certainty','claimCertaintyFilter',certainty,{choices:[['','All certainty states'],...states]});
 certaintySelect.onchange=()=>{certainty=certaintySelect.value;renderGroups();};
 toolbar.append(menu.trigger,menu.panel);
 const portrait=el('span');thumbnail?.(portrait,es.find(e=>e.id===center));
 if(portrait.classList.contains('entity-image-preview'))toolbar.prepend(portrait);
 const chips=el('div'),count=el('p','','muted');
 count.setAttribute('aria-live','polite');
 const clear=()=>{certainty=certaintySelect.value=relationshipQuery=search.value='';renderGroups();};
 relationshipsHost.append(toolbar,chips,count);
 const tabs=el('div',undefined,'workspace-tabs');
 for(const [key,title]of [['direct','Direct connections'],['network','Network'],['hierarchy','Reporting hierarchy']]){
  const b=button(title,()=>{mode=key;renderRelationships();});
  b.setAttribute('aria-pressed',String(mode===key));tabs.append(b);
 }
 const groups=el('div');
 relationshipsHost.append(tabs,groups);
 const filtered=records=>{
  const needle=relationshipQuery.trim().toLowerCase();
  return records.filter(c=>(!certainty||c.certainty===certainty)&&
   (!needle||[name(c.fromEvidenceId),name(c.toEvidenceId),c.type,c.periodLabel].join(' ').toLowerCase().includes(needle)));
 };
 function claimRow(c){const b=button(name(c.fromEvidenceId)+' '+c.type+(c.directed?' → ':' — ')+name(c.toEvidenceId),()=>openClaim(c.id));const photos=el('span',undefined,'claim-entity-photos');for(const id of [c.fromEvidenceId,c.toEvidenceId]){const image=el('span');thumbnail?.(image,p.evidence.find(e=>e.id===id));if(image.classList.contains('entity-image-preview'))photos.append(image);}if(photos.childNodes.length)b.prepend(photos);b.className='claim-row';b.dataset.claim=c.id;b.setAttribute('aria-pressed',String(getSelection().ids.includes(c.id)));b.append(el('small',c.certainty+(c.periodLabel?' · '+c.periodLabel:'')+(c.periodStart?' · '+c.periodStart+(c.periodEnd?'–'+c.periodEnd:''):'')));return b;}
 function renderGroups(){
  groups.replaceChildren();
  const graph=mode==='network'?claimNeighborhood(p,center,depth):mode==='hierarchy'?reportingLevels(p):null;
  const candidates=mode==='network'?graph.claims:mode==='hierarchy'?graph.links:
   (p.relationshipClaims||[]).filter(c=>c.fromEvidenceId===center||c.toEvidenceId===center);
  const claims=filtered(candidates);
  const active=[
   relationshipQuery.trim()&&{label:'Search · '+relationshipQuery.trim(),remove:()=>{relationshipQuery=search.value='';renderGroups();}},
   certainty&&{label:'Certainty · '+states.find(([value])=>value===certainty)?.[1],remove:()=>{certainty=certaintySelect.value='';renderGroups();}},
  ].filter(Boolean);
  menu.setCount(Number(Boolean(certainty)));
  renderFilterChips(chips,active,{clear});
  count.textContent=filterResultText(claims.length,candidates.length,'relationship');
  if(!claims.length&&active.length)groups.append(el('p','No relationships match these filters.','muted'),button('Clear filters',clear));
  if(mode==='direct'){
   for(const [kind,title]of [['person','People'],['organization','Organizations'],['location','Places']]){
    groups.append(el('h3',title));
    const rows=claims.filter(c=>entityCategory(p.evidence.find(e=>e.id===(c.fromEvidenceId===center?c.toEvidenceId:c.fromEvidenceId)))===kind);
    if(!rows.length)groups.append(el('p','No direct claims.','muted'));
    for(const c of rows)groups.append(claimRow(c));
   }
  }else if(mode==='network'){
   const levels=field(groups,'Degrees of separation','networkDepth',depth,{choices:[1,2,3].map(v=>[String(v),String(v)])});
   levels.onchange=()=>{depth=Number(levels.value);renderGroups();};
   const visibleIds=new Set([center,...claims.flatMap(c=>[c.fromEvidenceId,c.toEvidenceId])]);
   const nodes=graph.entities.filter(entity=>visibleIds.has(entity.id));
   groups.append(el('p',nodes.length+' entities within '+depth+' degree(s).'));
   groups.append(network(nodes,claims));
   for(const c of claims)groups.append(claimRow(c));
  }else{
   groups.append(el('p','Explicit directed “Reports to” claims only. '+graph.cycles.size+' entities in reporting cycles.'));
   const visibleIds=new Set(claims.flatMap(c=>[c.fromEvidenceId,c.toEvidenceId]));
   for(const level of [...new Set(graph.levels.values())].sort((a,b)=>a-b)){
    const rows=es.filter(e=>graph.levels.get(e.id)===level&&(!active.length||visibleIds.has(e.id)));
    if(!rows.length)continue;
    groups.append(el('h3','Level '+level));
    for(const e of rows)groups.append(el('p',e.title+(graph.cycles.has(e.id)?' · Cycle: review required':'')));
   }
   for(const c of claims)groups.append(claimRow(c));
  }
 }
 renderGroups();const legacy=el('details',undefined,'legacy-connectors');legacy.append(el('summary','Freeform board connectors — edit or promote'));for(const c of p.connections.filter(c=>c.boardId===getBoard()&&!c.claimId&&!c.branchClaims)){const row=el('div');const b=button((p.evidence.find(e=>e.id===p.cards.find(x=>x.id===c.from)?.evidenceId)?.title||'Free endpoint')+' · '+(c.label||'Unlabeled connection'),()=>select(c.id,'connection'));b.dataset.inspectConnection=c.id;row.append(b);if(!isBranched(c)&&p.cards.some(x=>x.id===c.from)&&p.cards.some(x=>x.id===c.to))row.append(button('Promote to shared claim',()=>promote(c.id)));legacy.append(row);}relationshipsHost.append(legacy);
 }
 async function promote(id){promoteConnector(structuredClone(getProject()),id);let claim;mutate(()=>claim=promoteConnector(getProject(),id));center=claim.fromEvidenceId;openClaim(claim.id);}
 function network(records,claims){const svgNS='http://www.w3.org/2000/svg',svg=document.createElementNS(svgNS,'svg');svg.setAttribute('viewBox','0 0 900 460');svg.setAttribute('role','img');svg.setAttribute('aria-label','Relationship network');svg.classList.add('relationship-network');const points=new Map(records.map((e,i)=>{const others=records.filter(e=>e.id!==center),j=others.findIndex(x=>x.id===e.id),angle=2*Math.PI*j/Math.max(1,others.length);return [e.id,e.id===center?{x:450,y:230}:{x:450+340*Math.cos(angle),y:230+170*Math.sin(angle)}];}));for(const c of claims){const a=points.get(c.fromEvidenceId),b=points.get(c.toEvidenceId);if(!a||!b)continue;const line=document.createElementNS(svgNS,'line');for(const [key,value]of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(key,value);if(c.certainty==='disputed')line.classList.add('disputed');const title=document.createElementNS(svgNS,'title');title.textContent=name(c.fromEvidenceId)+' '+c.type+' '+name(c.toEvidenceId)+' · '+c.certainty;line.append(title);line.style.cursor='pointer';line.onclick=()=>openClaim(c.id);svg.append(line);}for(const e of records){const point=points.get(e.id),g=document.createElementNS(svgNS,'g'),circle=document.createElementNS(svgNS,'circle'),text=document.createElementNS(svgNS,'text');circle.setAttribute('cx',point.x);circle.setAttribute('cy',point.y);circle.setAttribute('r',e.id===center?24:16);text.setAttribute('x',point.x);text.setAttribute('y',point.y+39);text.textContent=e.title.length>26?e.title.slice(0,25)+'…':e.title;g.setAttribute('tabindex','0');g.setAttribute('role','button');g.setAttribute('aria-label','Focus '+e.title);g.onclick=()=>{center=e.id;renderRelationships();};g.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();g.onclick();}};g.append(circle);const foreign=document.createElementNS(svgNS,'foreignObject');for(const [key,value]of Object.entries({x:point.x-16,y:point.y-16,width:32,height:32}))foreign.setAttribute(key,value);const image=el('div');thumbnail?.(image,e);if(image.classList.contains('entity-image-preview')){foreign.append(image);g.append(foreign);}g.append(text);svg.append(g);}return svg;}
 function renderClaimInspector(host,id){const p=getProject(),c=p.relationshipClaims?.find(c=>c.id===id);host.replaceChildren();if(!c){host.append(el('h2','Relationship claims'),el('p','Select a claim to inspect it.'));return;}
 host.append(el('h2','Edit shared relationship'));const photos=el('div',undefined,'claim-entity-photos');for(const eid of [c.fromEvidenceId,c.toEvidenceId]){const image=el('span');thumbnail?.(image,p.evidence.find(e=>e.id===eid));if(image.classList.contains('entity-image-preview'))photos.append(image);}if(photos.childNodes.length)host.append(photos);const edit=el('form');edit.id='claim-editor';const es=entities();for(const [key,title]of [['fromEvidenceId','From entity'],['toEvidenceId','To entity']])field(edit,title,key,c[key],{choices:es.map(e=>[e.id,e.title])});field(edit,'Relationship type','type',c.type);field(edit,'Direction','directed',String(c.directed),{choices:[['true','From → To'],['false','Undirected']]});field(edit,'Certainty','certainty',c.certainty,{choices:['unverified','confirmed','disputed'].map(v=>[v,v])});field(edit,'Period description','periodLabel',c.periodLabel);field(edit,'Period start','periodStart',c.periodStart,{type:'date'});field(edit,'Period end','periodEnd',c.periodEnd,{type:'date'});field(edit,'Research note','notes',c.notes,{type:'textarea',max:20000});const labeledEdges=p.connections.filter(edge=>connectionClaimIds(edge).includes(id)&&
 (edge.fromLabel||edge.toLabel||['ends','both'].includes(edge.labelMode)));
 const endLabelFields=[];
 if(labeledEdges.length){
   const labels=el('details');labels.open=true;
   labels.append(el('summary','Board end labels'),el('p','Review these board labels when changing the relationship type.'));
   for(const edge of labeledEdges){
     const group=el('fieldset');
     group.append(el('legend',p.boards.find(board=>board.id===edge.boardId)?.title||'Board'));
     for(const [key,title] of [['fromLabel','From-side label'],['toLabel','To-side label']]){
       const input=field(group,title,key+'-'+edge.id,edge[key]||'',{max:200});
       endLabelFields.push({input,key,edge});
     }
     labels.append(group);
   }
   edit.append(labels);
 }
 const error=el('p',undefined,'workspace-error');error.setAttribute('role','alert');edit.append(error);const save=button('Save changes',()=>saveChanges());save.classList.add('primary');edit.append(save);edit.onsubmit=e=>{e.preventDefault();saveChanges();};host.append(edit);
 function saveChanges(){
   const values=Object.fromEntries(new FormData(edit));
   const labelEdits=endLabelFields.filter(({input,key,edge})=>input.value.trim()!==(edge[key]||''));
   for(const {input} of endLabelFields)delete values[input.name];
   values.directed=values.directed==='true';
   const applyLabels=project=>{
     for(const {input,key,edge} of labelEdits)project.connections.find(item=>item.id===edge.id)[key]=input.value.trim();
   };
   try{
     const current=getProject(),copy=structuredClone(current);
     applyLabels(copy);updateClaim(copy,id,values);
     if(labelEdits.length||Object.entries(values).some(([key,value])=>current.relationshipClaims.find(claim=>claim.id===id)[key]!==value))
       mutate(()=>{applyLabels(current);updateClaim(current,id,values);});
     return true;
   }catch(e){error.textContent=e.message;return false;}
 }
 const evidence=el('section');evidence.append(el('h3','Supporting and contradicting evidence'));for(const [key,title]of [['supportingEvidenceIds','Supports'],['contradictingEvidenceIds','Contradicts']])for(const eid of c[key]){const row=el('div');row.append(button(title+' · '+name(eid),()=>select(eid,'evidence')),button('Remove '+title.toLowerCase()+' evidence',()=>mutate(()=>updateClaim(getProject(),id,{[key]:c[key].filter(x=>x!==eid)}))));evidence.append(row);}evidence.append(button('＋ Attach evidence',async()=>{if(!saveChanges())return;const r=await form('Attach evidence to claim',[{name:'evidenceId',label:'Evidence record',type:'select',options:getProject().evidence.map(e=>({value:e.id,label:e.title}))},{name:'role',label:'Evidence role',type:'select',options:[{value:'supportingEvidenceIds',label:'Supports'},{value:'contradictingEvidenceIds',label:'Contradicts'}]}],'Attach evidence');if(r)mutate(()=>{const current=getProject().relationshipClaims.find(c=>c.id===id),other=r.role==='supportingEvidenceIds'?'contradictingEvidenceIds':'supportingEvidenceIds';updateClaim(getProject(),id,{[r.role]:[...new Set([...current[r.role],r.evidenceId])],[other]:current[other].filter(x=>x!==r.evidenceId)});});}));host.append(evidence);
 const citations=el('section');citations.append(el('h3','Source citations'));for(const [i,ci]of c.citations.entries()){const b=button((p.sources.find(s=>s.id===ci.sourceId)?.title||'Source')+' · '+ci.locator,()=>preview(ci.sourceId,{locator:ci.locator,page:ci.page||1,range:ci.start!==undefined?{start:ci.start,end:ci.end}:null}));b.dataset.claimCitation=ci.sourceId;citations.append(b,button('Remove citation',()=>mutate(()=>updateClaim(getProject(),id,{citations:c.citations.filter((_,index)=>index!==i)}))));}citations.append(button('＋ Attach citation',()=>{if(saveChanges())return cite();}));host.append(citations);
 const claimSource=edge=>sideIds(edge,'from').find(id=>p.cards.find(card=>card.id===id)?.evidenceId===c.fromEvidenceId)||edge.from;
 const used=el('section');used.append(el('h3','Shown on boards'));for(const edge of p.connections.filter(e=>connectionClaimIds(e).includes(id)))used.append(button(p.boards.find(b=>b.id===edge.boardId)?.title||'Board',()=>showCard(claimSource(edge))));used.append(button('Show / add on board…',async()=>{if(!saveChanges())return;const r=await form('Place shared relationship',[{name:'boardId',label:'Board',type:'select',value:getBoard(),options:p.boards.map(b=>({value:b.id,label:b.title}))}],'Place claim');if(!r||getProject()!==p)return;
 const claim=p.relationshipClaims.find(item=>item.id===id);
 if(!claim)return;
 const [from,to]=[claim.fromEvidenceId,claim.toEvidenceId];
 const mediaSizes=new Map(await Promise.all([from,to].filter(id=>!p.cards.some(card=>card.boardId===r.boardId&&card.evidenceId===id))
  .map(async id=>[id,await mediaPlacementSize(p.evidence.find(record=>record.id===id))])));
 if(getProject()!==p||!p.boards.some(board=>board.id===r.boardId)||
  !p.relationshipClaims.some(item=>item.id===id&&item.fromEvidenceId===from&&item.toEvidenceId===to))return;
 let edge;mutate(()=>edge=placeClaim(p,id,r.boardId,mediaSizes));showCard(claimSource(edge));}));host.append(used,button('Delete shared claim…',()=>deleteClaim(id)));
 }
 function decorateConnector(host,c){if(!c.claimId&&!isBranched(c))host.append(button('Promote to shared relationship claim',()=>promote(c.id)));}
 return {checkedEvidence:()=>[...checked],showArchived(){syncEvidenceProject(getProject().id);archiveFilter='all';quick='all';},showRecord(archived){syncEvidenceProject(getProject().id);archiveFilter=archived?'archived':'active';quick='all';categoryFilter='';},evidence,renderRelationships,renderEvidenceInspector,renderClaimInspector,decorateConnector,openClaim,createClaim};
}
