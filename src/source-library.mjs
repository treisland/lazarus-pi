import {createSelectionBar} from './selection-bar.mjs';
import {labelWithIcon} from './icons.mjs';
import {sourceUsage} from './evidence-lifecycle.mjs';
import {createFilterPopover,filterResultText,renderFilterChips} from './workspace-filters.mjs';
import {publicLink} from './gumshoe-context.mjs';
import {mountSourceCapture} from "./source-capture-ui.mjs";
import {evidenceTags} from './tags.mjs';
import {tagChips} from './tag-ui.mjs';
import {sourceAssessment,sourceAssessmentTypes} from './source-assessment.mjs';
import {sourceAssessmentSummary} from './source-assessment-ui.mjs';

const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
export function sourceCategory(s){return ['image','video','audio'].includes(s.kind)?s.kind:s.kind==='document'?'document':'link';}
export function sourceUse(project,id){return project.evidence.filter(e=>e.sourceId===id||e.attributes?.portraitSourceId===id||e.mediaAttachments?.some(attachment=>attachment.sourceId===id)||e.citations.some(c=>c.sourceId===id));}
export function sourceTitle(source){if(!/^https?:\/\//i.test(source.title))return source.title;try{const u=new URL(source.url||source.title);return /(^|\.)youtu(?:be\.com|\.be)$/.test(u.hostname)?'YouTube video':decodeURIComponent(u.pathname.split('/').filter(Boolean).at(-1)||u.hostname).replace(/[-_]/g,' ');}catch{return source.title;}}
export function sourceMetadata(source){if(source.kind==='image'&&source.fileName)return source.fileName;if(source.url){try{return new URL(source.url).hostname;}catch{return source.url;}}return source.fileName||source.author||source.title;}
export function mountSourceLibrary({host,getProject,getSelected,getGlobalSearch,onSelect,onPreview,onAdd,onAsk,onAddToWatson,onMarkEvidence,onContextSelectionChange,onRelink,onOpen,onBatch,onReview,onDelete,onDeleteSelected,onArchive,onShowUsage,saveCapture,previews,desktop,
 renderRecordFilters,clearSharedFilters,matchRecordFields=()=>true}){
 let query='',tab='sources',type='all',missing=false,unused=false,caseTag='',sort='newest',view=localStorage.getItem('th-source-view')||'grid',epoch=0,frame=null,observer=null,scan=false;const info=new Map(),versions=new Map();
 let assessmentType='',assessmentRating='';
 const toolbar=el('div',undefined,'source-library-toolbar'),add=el('details',undefined,'source-add-menu'),summary=el('summary','＋ Add source'),actions=el('div',undefined,'source-add-actions');add.append(summary,actions);for(const [id,label]of [['import-source','Import file'],['link-source','Link local file'],['record-audio','Record audio'],['add-source','Add reference / link']]){const button=el('button',label);button.type='button';if(id==='record-audio')button.dataset.recordAudio='';else button.id=id;button.addEventListener('click',()=>add.open=false);actions.append(button);}toolbar.append(add);
 const tabs=el('nav',undefined,'source-library-tabs');tabs.setAttribute('aria-label','Source views');
 const tabNames={sources:'Sources',assets:'Assets',intake:'Intake',archived:'Archived',unused:'Unused'};
 const tabButtons=Object.fromEntries(Object.entries(tabNames).map(([value,label])=>{
  const button=el('button',label);button.type='button';button.dataset.sourceTab=value;
  button.onclick=()=>{tab=value;type='all';checkedSources.clear();paint();};tabs.append(button);return [value,button];
 }));
 const batch=el('input');batch.type='file';batch.multiple=true;batch.hidden=true;
 batch.setAttribute('aria-label','Choose files for intake');
 batch.onchange=()=>{const files=[...batch.files];batch.value='';if(files.length)onBatch(files);};
 const importBatch=el('button','Import files…');importBatch.type='button';importBatch.onclick=()=>batch.click();
 toolbar.append(importBatch,batch);
 const checkedSources=new Set(),addContext=el('button','Add to Watson context');
 const contextEligible=source=>!source.privateNoteId&&!source.gumshoeJobPrivate;
 const sourceSelection=eligible=>{
  const ids=checkedSources.size?checkedSources:new Set([getSelected()]);
  return getProject().sources.filter(source=>ids.has(source.id)&&eligible(source)).map(source=>source.id);
 };
 const contextSelection=()=>sourceSelection(contextEligible);
 const markSelection=()=>sourceSelection(source=>!source.privateNoteId);
 const mark=el('button','Mark as evidence…');
 mark.type='button';
 mark.setAttribute('aria-keyshortcuts','M');
 mark.onclick=onMarkEvidence;
 let visibleSources=[];
 const selectionHost=el('div');
 toolbar.append(mark);
 function updateSelectionBar(){
  const focused=document.activeElement;
  const keepFocus=selectionHost.contains(focused);
  const {bar,all,clear}=createSelectionBar({
   label:'Select all visible sources',total:visibleSources.length,count:checkedSources.size,
   onSelectAll:selected=>{checkedSources.clear();if(selected)for(const source of visibleSources)checkedSources.add(source.id);syncChecks();},
   onClear:()=>{checkedSources.clear();syncChecks();selectionHost.querySelector('input')?.focus();}
  });
  for(const archived of [true,false]){
   const ids=visibleSources.filter(source=>checkedSources.has(source.id)&&!!source.archived!==archived).map(source=>source.id);
   if(!ids.length)continue;
   const action=el('button',archived?'Archive':'Restore');action.type='button';
   labelWithIcon(action,archived?'archive':'undo');action.onclick=()=>onArchive(ids,archived);bar.append(action);
  }
  if(checkedSources.size&&(tab==='archived'||tab==='unused')){
   const remove=el('button','Delete permanently…');remove.type='button';
   labelWithIcon(remove,'trash');remove.onclick=()=>onDeleteSelected([...checkedSources]);bar.append(remove);
  }
  if(checkedSources.size)bar.append(clear);
  selectionHost.replaceChildren(bar);
  if(keepFocus&&focused.matches('input'))all.focus({preventScroll:true});
 }
 function syncChecks(){
  for(const check of grid.querySelectorAll('.source-context-check'))check.checked=checkedSources.has(check.closest('[data-inspect-source]').dataset.inspectSource);
  updateContextAction();onContextSelectionChange?.();
 }
 function updateContextAction(){
  const count=contextSelection().length;
  mark.disabled=!markSelection().length;
  updateSelectionBar();
  addContext.hidden=!onAddToWatson||!count;
  addContext.textContent=count>1?'Add '+count+' sources to Watson context':'Add to Watson context';
 }
 addContext.type='button';addContext.dataset.watsonAction='';
 addContext.onclick=async()=>{
  const ids=contextSelection(),startedIn=getProject().id;
  if(await onAddToWatson(ids)!==ids.length||getProject().id!==startedIn)return;
  for(const id of ids)checkedSources.delete(id);
  for(const check of grid.querySelectorAll('.source-context-check'))check.checked=checkedSources.has(check.closest('[data-inspect-source]').dataset.inspectSource);
  updateContextAction();
 };
 toolbar.append(addContext);
 const controls=el('div',undefined,'source-library-controls'),search=el('input'),sorting=el('select'),gridButton=el('button','Grid'),listButton=el('button','List');search.type='search';search.id='source-search';search.placeholder='Search sources…';search.setAttribute('aria-label','Search sources');sorting.setAttribute('aria-label','Sort sources');for(const [value,label]of [['newest','Recently added'],['title','Title'],['date','Publication date'],['used','Most used']]){const option=el('option',label);option.value=value;sorting.append(option);}controls.append(search,sorting,gridButton,listButton);
 sorting.append(new Option('Highest reliability','reliability'));
 const filterMenu=createFilterPopover('source-filters',{title:'Source filters'});
 controls.append(filterMenu.trigger,filterMenu.panel);
 const filterSummary=el('div',undefined,'source-filter-summary'),chips=el('div'),resultCount=el('p','','source-filter-count');
 resultCount.setAttribute('role','status');filterSummary.append(chips,resultCount);
 const filters=el('div',undefined,'source-library-filters'),types={all:'All',image:'Images',video:'Video',audio:'Audio',document:'Documents',link:'Links'},typeButtons={};for(const [value,label]of Object.entries(types)){const button=el('button',label);button.type='button';button.dataset.sourceFilter=value;button.onclick=()=>{type=value;paint();};filters.append(button);typeButtons[value]=button;}
 const unusedLabel=el('label','Not on a board'),unusedCheck=el('input'),missingLabel=el('label','Missing files'),missingCheck=el('input');unusedCheck.type=missingCheck.type='checkbox';unusedLabel.prepend(unusedCheck);missingLabel.prepend(missingCheck);
 const switches=el('div',undefined,'source-filter-switches');
 switches.append(unusedLabel,missingLabel);
 filterMenu.body.append(switches);
 const tagFilter=el('select'),tagLabel=el('label','Case tag');
 tagFilter.setAttribute('aria-label','Filter sources by case tag');
 tagFilter.onchange=()=>{caseTag=tagFilter.value;paint();};
 tagLabel.append(tagFilter);
 filterMenu.body.append(tagLabel);
 const assessmentFilters=el('div',undefined,'source-assessment-filters');
 const typeFilter=el('select'),typeLabel=el('label','Source type');
 typeFilter.setAttribute('aria-label','Filter sources by source type');
 typeFilter.append(new Option('All source types',''),new Option('Unassigned','unassigned'),
  ...Object.entries(sourceAssessmentTypes).map(([id,label])=>new Option(label,id)));
 typeFilter.onchange=()=>{assessmentType=typeFilter.value;paint();};
 typeLabel.append(typeFilter);
 const ratingFilter=el('select'),ratingLabel=el('label','Reliability');
 ratingFilter.setAttribute('aria-label','Filter sources by reliability');
 ratingFilter.append(new Option('All ratings',''),new Option('Unrated','unrated'),
  ...[1,2,3,4,5].map(rating=>new Option(rating+' / 5',rating)));
 ratingFilter.onchange=()=>{assessmentRating=ratingFilter.value;paint();};
 ratingLabel.append(ratingFilter);
 assessmentFilters.append(typeLabel,ratingLabel);
 filterMenu.body.append(assessmentFilters);
 const recordFilters=el('div',undefined,'source-record-filters');
 filterMenu.body.append(recordFilters);
 const status=el('p','','muted');status.setAttribute('role','status');const grid=el('div',undefined,'source-grid'),drop=el('div','Drop files or links here to add sources','source-library-drop');drop.tabIndex=0;host.replaceChildren(tabs,toolbar,controls,filters,filterSummary,status,selectionHost,grid,drop);host.classList.add('source-library');host.tabIndex=0;
 const fetchAll=el('button','Fetch all');
 fetchAll.type='button';
 fetchAll.title='Fetch or refresh all saved web links';
 const fetchProgress=el('span','','source-fetch-progress');
 fetchProgress.setAttribute('role','status');
 if(!desktop.web||desktop.webParity)toolbar.append(fetchAll,fetchProgress);
 const capture=mountSourceCapture({host,getProject,desktop,save:saveCapture,onChange:updateFetchAll});
 function updateFetchAll(){
  if(desktop.web&&!desktop.webParity)return;
  fetchAll.hidden=tab!=='sources';
  const progress=capture.batchProgress();
  const fetching=Boolean(progress?.remaining);
  fetchAll.disabled=fetching||!sources().some(source=>!source.archived&&capture.canFetch(source));
  fetchAll.textContent=fetching?'Fetching sources…':'Fetch all';
  fetchProgress.hidden=fetchAll.hidden||!progress;
  fetchProgress.dataset.captureState=fetching?'fetching':'ready';
  fetchProgress.textContent=progress?(progress.total-progress.remaining)+' of '+progress.total+' processed'
   +(progress.failed?' · '+progress.failed+' failed':'')+(progress.stopped?' · '+progress.stopped+' stopped':''):'';
 }
 fetchAll.onclick=()=>capture.fetchAll(sources().filter(source=>!source.archived));
 function schedule(){if(frame)return;frame=requestAnimationFrame(()=>{frame=null;paint();});}
 function sources(){return getProject().sources.filter(s=>!s.privateNoteId);}
 function resetAssessmentFilters(){
  assessmentType=typeFilter.value='';
  assessmentRating=ratingFilter.value='';
 }
 function assessmentMatches(source){
  const {sourceType,rating}=sourceAssessment(source);
  return (!assessmentType||(sourceType||'unassigned')===assessmentType)
   &&(!assessmentRating||(rating===null?'unrated':String(rating))===assessmentRating);
 }
 async function scanMissing(){if(scan)return;scan=true;const generation=epoch,items=sources().filter(s=>s.asset||s.linked);status.textContent='Checking source availability…';try{for(let i=0;i<items.length;i+=4){if(generation!==epoch)return;await Promise.all(items.slice(i,i+4).map(async s=>{const version=versions.get(s.id)||0;try{const data=await desktop.sourceInfo(s.id);if(generation===epoch&&version===(versions.get(s.id)||0))info.set(s.id,{missing:!data.available,...data});}catch(e){if(generation===epoch&&version===(versions.get(s.id)||0))info.set(s.id,{missing:true,error:e.message});}}));schedule();}}finally{if(generation===epoch){scan=false;status.textContent='';schedule();}}}
 function paint(){
  updateFetchAll();const p=getProject(),available=sources(),
   all=available.filter(source=>tab==='archived'?source.archived:tab==='unused'?!sourceUsage(p,source.id).length:
    !source.archived&&(tab==='assets'?source.asset||source.linked:tab==='intake'?source.needsIntake:true)),
   selected=getSelected(),terms=[query,getGlobalSearch()].map(term=>term.trim().toLowerCase()).filter(Boolean),usage=new Map(all.map(s=>[s.id,sourceUse(p,s.id)]));for(const [value,button] of Object.entries(tabButtons))button.setAttribute('aria-pressed',String(value===tab));
 tabButtons.intake.textContent='Intake ('+available.filter(source=>source.needsIntake&&!source.archived).length+')';
 for(const [value,button]of Object.entries(typeButtons))button.setAttribute('aria-pressed',String(type===value));gridButton.setAttribute('aria-pressed',String(view==='grid'));listButton.setAttribute('aria-pressed',String(view==='list'));grid.classList.toggle('source-list-view',view==='list');observer?.disconnect();grid.replaceChildren();capture.beginPaint();
  const tagIds=new Set(available.flatMap(source=>source.tagIds||[]));
  const tags=(p.tags||[]).filter(tag=>tagIds.has(tag.id));
  if(!tags.some(tag=>tag.id===caseTag))caseTag='';
  tagLabel.hidden=!tags.length;
  tagFilter.replaceChildren(new Option('All case tags',''),...tags.map(tag=>new Option(tag.name+(tag.archived?' (archived)':''),tag.id)));
  tagFilter.value=caseTag;
  const extraFilters=renderRecordFilters?.();
  if(extraFilters&&recordFilters.firstChild!==extraFilters){
   const focusLabel=recordFilters.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
   recordFilters.replaceChildren(extraFilters);
   if(focusLabel)recordFilters.querySelector('[aria-label="'+CSS.escape(focusLabel)+'"]')?.focus();
  }else if(!extraFilters)recordFilters.replaceChildren();
  const matchesSearch=source=>{
   if(!terms.length)return true;
   const fields=[source.title,source.url,source.author,source.description,source.fileName,...evidenceTags(p,source).map(tag=>tag.name),
    ...usage.get(source.id).flatMap(item=>evidenceTags(p,item).map(tag=>tag.name))].join(' ').toLowerCase();
   return terms.every(term=>fields.includes(term));
  };
  const matching=all.filter(s=>(!caseTag||s.tagIds?.includes(caseTag))&&matchRecordFields(s)&&assessmentMatches(s)&&
   matchesSearch(s)&&
   (!missing||info.get(s.id)?.missing)&&(!unused||usage.get(s.id).every(e=>!p.cards.some(c=>c.evidenceId===e.id))));
  let rows=matching.filter(source=>type==='all'||sourceCategory(source)===type);
  for(const [value,button] of Object.entries(typeButtons)){
   button.textContent=types[value]+' '+matching.filter(source=>value==='all'||sourceCategory(source)===value).length;
  }
  const entries=[];
  if(terms.length)entries.push({label:'Search · '+terms.join(' + '),remove:()=>{query=search.value='';clearSharedFilters?.('search');paint();}});
  if(type!=='all')entries.push({label:types[type],remove:()=>{type='all';paint();}});
  if(unused)entries.push({label:'Not on a board',remove:()=>{unused=unusedCheck.checked=false;paint();}});
  if(missing)entries.push({label:'Missing files',remove:()=>{missing=missingCheck.checked=false;paint();}});
  if(caseTag)entries.push({label:'Case tag · '+tagFilter.selectedOptions[0].text,remove:()=>{caseTag='';paint();}});
  if(assessmentType)entries.push({label:'Source type · '+typeFilter.selectedOptions[0].text,remove:()=>{assessmentType=typeFilter.value='';paint();}});
  if(assessmentRating)entries.push({label:'Reliability · '+ratingFilter.selectedOptions[0].text,remove:()=>{assessmentRating=ratingFilter.value='';paint();}});
  for(const field of recordFilters.querySelectorAll('select')){
   if(!field.value)continue;
   entries.push({label:field.getAttribute('aria-label')+' · '+field.selectedOptions[0].text,remove:()=>{
    field.value='';field.dispatchEvent(new Event('change',{bubbles:true}));
   }});
  }
  filterMenu.setCount(entries.length);
  renderFilterChips(chips,entries,{clear:clearFilters,focusFallback:filterMenu.trigger});
  resultCount.textContent=filterResultText(rows.length,all.length,tab==='assets'?'asset':'source');
  rows=rows.map((source,index)=>({source,index})).sort((a,b)=>{
   if(sort==='title')return sourceTitle(a.source).localeCompare(sourceTitle(b.source));
   if(sort==='used')return usage.get(b.source.id).length-usage.get(a.source.id).length;
   if(sort==='date')return (b.source.date||'').localeCompare(a.source.date||'');
   if(sort==='reliability')return (sourceAssessment(b.source).rating||0)-(sourceAssessment(a.source).rating||0)||b.index-a.index;
   return b.index-a.index;
  }).map(row=>row.source);
  observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);const source=all.find(s=>s.id===entry.target.dataset.sourceThumb);if(source){previews.mount(entry.target,source);const generation=epoch,version=versions.get(source.id)||0;previews.get(source).then(result=>{if(generation!==epoch||version!==(versions.get(source.id)||0))return;if(result.missing&&!info.get(source.id)?.missing){info.set(source.id,{missing:true});if(missing)schedule();else{const footer=entry.target.closest('.source-tile')?.querySelector('.source-tile-body>small:last-child');if(footer)footer.textContent='Missing file · Locate file';}}});}}},{root:host,rootMargin:'100px'});
  for(const source of rows){const tile=el('article',undefined,'source-tile');tile.tabIndex=0;tile.setAttribute('role','button');tile.setAttribute('aria-label',sourceTitle(source));tile.setAttribute('aria-pressed',String(source.id===selected));tile.dataset.inspectSource=source.id;const thumb=el('div',source.kind,'source-thumbnail');thumb.dataset.sourceThumb=source.id;const body=el('div',undefined,'source-tile-body'),badge=el('small',sourceCategory(source).toUpperCase(),'source-type-badge'),title=el('h3',sourceTitle(source)),meta=el('p',sourceMetadata(source)+(source.date?' · '+source.date:''),'source-tile-meta'),storage=source.asset?'Copied into project':source.linked?'Linked file':'Web reference',uses=usage.get(source.id).length,footer=el('small',info.get(source.id)?.missing?'Missing file · Locate file':storage+(uses?'':' · Not used by evidence'));const thumbnail=source.webCaptures?.at(-1)?.thumbnail;if(thumbnail){const img=el('img');img.src=thumbnail;img.alt='';img.loading='lazy';thumb.replaceChildren(img);}title.title=source.title;meta.title=source.url||source.fileName||source.title;body.append(badge,title,meta);body.insertAdjacentHTML('beforeend',tagChips(p,source));const assessment=sourceAssessmentSummary(source);if(assessment)body.append(assessment);body.append(footer);if(uses){const used=el('button','Used by · '+uses);used.type='button';used.onclick=event=>{event.stopPropagation();onShowUsage(source.id);};body.append(used);}const menu=el('details',undefined,'source-tile-menu');menu.append(el('summary','…'));for(const [label,callback]of [['Preview',()=>onPreview(source)],['Add to current board',()=>onAdd(source)],['Open original',()=>onOpen(source)],...(source.kind==='url'&&publicLink(source.url)&&!source.gumshoeJobPrivate?[['Ask Watson',()=>onAsk(source)]]:[]),...capture.actions(source),...(source.needsIntake?[['Mark reviewed',()=>onReview(source)]]:[]),...(source.linked?[['Locate / relink file',()=>onRelink(source)]]:[]),[source.archived?'Restore source':'Archive source',()=>onArchive([source.id],!source.archived)],...(tab==='archived'||tab==='unused'?[['Delete permanently…',()=>onDelete(source)]]:[])]){const b=el('button',label);b.type='button';if(label==='Ask Watson')b.dataset.watsonAction='';if(label==='Archive source')labelWithIcon(b,'archive');if(label==='Delete permanently…')labelWithIcon(b,'trash');b.onclick=e=>{e.stopPropagation();menu.open=false;callback();};menu.append(b);}capture.mount(source,body);tile.append(thumb,body,menu);
   if(onArchive||onAddToWatson&&contextEligible(source)){
    const check=el('input');check.type='checkbox';check.className='source-context-check';
    check.setAttribute('aria-label','Select '+sourceTitle(source));
    check.checked=checkedSources.has(source.id);
    check.onclick=event=>event.stopPropagation();
    check.ondblclick=event=>event.stopPropagation();
    check.onchange=()=>{if(check.checked)checkedSources.add(source.id);else checkedSources.delete(source.id);updateContextAction();onContextSelectionChange?.();};
    tile.append(check);
   }tile.onclick=e=>{if(!e.target.closest('button, details'))onSelect(source.id);};tile.ondblclick=e=>{if(!e.target.closest('button, details'))onPreview(source);};tile.onkeydown=e=>{if(e.target!==tile||e.altKey||e.ctrlKey||e.metaKey)return;if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();onSelect(source.id);}if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();e.stopPropagation();const tiles=[...grid.children],index=tiles.indexOf(tile),columns=Math.max(1,Math.round(grid.clientWidth/Math.max(1,tile.clientWidth))),delta=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:e.key==='ArrowDown'?columns:-columns,next=tiles[Math.max(0,Math.min(tiles.length-1,index+delta))];if(next){onSelect(next.dataset.inspectSource);grid.querySelector('[data-inspect-source="'+next.dataset.inspectSource+'"]')?.focus();}}};grid.append(tile);if(!thumbnail)observer.observe(thumb);}
  visibleSources=rows;
  const visibleIds=new Set(rows.map(source=>source.id));
  for(const id of checkedSources)if(!visibleIds.has(id))checkedSources.delete(id);
  for(const check of grid.querySelectorAll('.source-context-check'))check.checked=checkedSources.has(check.closest('[data-inspect-source]').dataset.inspectSource);
  updateContextAction();
  if(!rows.length){
   const empty=el('div',undefined,'source-library-empty');
   empty.append(el('p',scan?'Checking files…':all.length?'No sources match these filters.':tab==='intake'?'No files or links waiting for review.':'No sources in this view.'));
   if(entries.length&&!scan){
    const clear=el('button','Clear filters');clear.type='button';clear.onclick=()=>{clearFilters();search.focus();};empty.append(clear);
   }
   grid.append(empty);
  }
  if(!scan)status.textContent='';

 }
 search.oninput=event=>{if(event.isComposing)return;query=search.value.toLowerCase();paint();};sorting.onchange=()=>{sort=sorting.value;paint();};unusedCheck.onchange=()=>{unused=unusedCheck.checked;paint();};missingCheck.onchange=()=>{missing=missingCheck.checked;if(missing)scanMissing();paint();};gridButton.onclick=()=>{view='grid';localStorage.setItem('th-source-view',view);paint();};listButton.onclick=()=>{view='list';localStorage.setItem('th-source-view',view);paint();};
 function clearFilters(){
  type='all';caseTag='';query=search.value='';missing=unused=false;missingCheck.checked=unusedCheck.checked=false;
  resetAssessmentFilters();clearSharedFilters?.();paint();
 }
 function showSelected(){
  tab=getProject().sources.find(source=>source.id===getSelected())?.archived?'archived':'sources';clearFilters();
  grid.querySelector('[aria-pressed="true"]')?.focus();
 }
 return {contextSelection,markSelection,clearArchiveSelection(){checkedSources.clear();},showIntake(){tab='intake';type='all';resetAssessmentFilters();paint();},showSelected,render:paint,selectionChanged(){updateContextAction();const selected=getSelected();for(const tile of grid.querySelectorAll('[data-inspect-source]'))tile.setAttribute('aria-pressed',String(tile.dataset.inspectSource===selected));},refresh(id){versions.set(id,(versions.get(id)||0)+1);info.delete(id);previews.reset(id);paint();},reset(){checkedSources.clear();updateContextAction();capture.reset();epoch++;scan=false;query='';tab='sources';type='all';caseTag='';missing=unused=false;search.value='';missingCheck.checked=unusedCheck.checked=false;resetAssessmentFilters();info.clear();versions.clear();observer?.disconnect();if(filterMenu.panel.matches(':popover-open'))filterMenu.panel.hidePopover();},closeMenu(){add.open=false;if(filterMenu.panel.matches(':popover-open'))filterMenu.panel.hidePopover();}};
}
