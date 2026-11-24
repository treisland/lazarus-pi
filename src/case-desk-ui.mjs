import {createFilterPopover,filterResultText,renderFilterChips} from './workspace-filters.mjs';
const NS='http://www.w3.org/2000/svg';
const node=(tag,text,className)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=String(text);if(className)el.className=className;return el;};
const paths={folder:'M3 6h6l2 2h10v12H3z',plus:'M12 5v14M5 12h14',arrow:'M5 12h14m-6-6 6 6-6 6',pin:'m8 3 8 0-1 7 3 4H6l3-4zM12 14v7',search:'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14m5-2 6 6',close:'m6 6 12 12M6 18 18 6',shield:'m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z',recover:'M4 11a8 8 0 1 1 2 7M4 4v7h7'};
function glyph(name){const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.5');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(NS,'path');path.setAttribute('d',paths[name]||paths.folder);svg.append(path);return svg;}
const safePNG=value=>typeof value==='string'&&value.length<=8*1024*1024&&/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
const dateLabel=value=>{if(!value)return 'Date unavailable';const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'Date unavailable';};

export function mountCaseDesk({host,desktop,onAction,getCurrent=()=>null,sampleThumbnail,onTour,onUseCases,onSettings}){
 let visible=false,state={recents:[],drafts:[],reopenLast:false},query='',busy=false,refreshToken=0,message='',messageError=false;
 host.classList.add('case-desk');host.setAttribute('aria-label','Case Desk');host.tabIndex=-1;
 const banner=node('div',undefined,'case-desk-brandbar'),brand=node('div',undefined,'case-desk-brand');
 function shortcut(label,action,className='case-desk-button compact'){
  const control=node('button',label,className);control.type='button';control.onclick=action;return control;
 }
 const mark=node('span',undefined,'case-desk-brand-mark');mark.setAttribute('aria-hidden','true');brand.append(mark,node('span','Lazarus PI'));
 const links=node('nav',undefined,'case-desk-links');links.setAttribute('aria-label','Getting started');
 const appearance=shortcut('Appearance',()=>document.dispatchEvent(new Event('open-workspace-appearance')),'case-desk-appearance');
 appearance.setAttribute('aria-label','Workspace appearance');
 links.append(shortcut('Feature tour',onTour),shortcut('Use cases',onUseCases),appearance,shortcut('Audio settings',()=>document.dispatchEvent(new Event('open-desk-audio'))),shortcut('Settings',onSettings));
 banner.append(brand,links);
 const main=node('div',undefined,'case-desk-main'),header=node('header',undefined,'case-desk-heading'),heading=node('div');heading.append(node('h1','Case Desk'),node('p','Pick up a thread. Start something new.'));
 const actions=node('div',undefined,'case-desk-main-actions');header.append(heading,actions);
 const status=node('p',undefined,'case-desk-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.hidden=true;
 const recovery=node('section',undefined,'case-desk-recovery');recovery.setAttribute('aria-label','Local drafts and recovery');
 const hero=node('div',undefined,'case-desk-hero'),recentSection=node('section',undefined,'case-desk-recents');recentSection.setAttribute('aria-labelledby','case-desk-recents-title');
 const recentHeading=node('div',undefined,'case-desk-recents-heading'),recentTitle=node('h2','Investigations');recentTitle.id='case-desk-recents-title';
 const hiddenCases=node('button','Show removed from recents','case-desk-button compact');
 hiddenCases.type='button';
 hiddenCases.setAttribute('aria-pressed','false');
 hiddenCases.onclick=()=>{hiddenCases.setAttribute('aria-pressed',String(!showRemoved()));renderRecents();};
 const showRemoved=()=>hiddenCases.getAttribute('aria-pressed')==='true';
 const searchLabel=node('label',undefined,'case-desk-search');searchLabel.append(glyph('search'));const search=node('input');search.type='search';search.placeholder='Search investigations…';search.setAttribute('aria-label','Search recent investigations');searchLabel.append(search);const views=node('div');for(const [value,label]of [['grid','Grid'],['list','List']]){const b=node('button',label,'case-desk-button compact');b.type='button';b.dataset.caseView=value;b.onclick=()=>{localStorage.setItem('th-case-view',value);renderRecents();};views.append(b);}recentHeading.append(recentTitle,searchLabel,views);
 const collectionFilter=node('select',undefined,'case-desk-collection-filter');
 collectionFilter.setAttribute('aria-label','Investigation collection');
 collectionFilter.onchange=()=>renderRecents();
 const recentFilters=createFilterPopover('case-desk-filters',{title:'Investigation filters'});
 recentFilters.trigger.classList.add('case-desk-button','compact');
 const collectionLabel=node('label','Collection');collectionLabel.append(collectionFilter);
 const pinnedOnly=node('input'),pinnedLabel=node('label','Pinned only');pinnedOnly.type='checkbox';pinnedLabel.prepend(pinnedOnly);
 const availability=node('select'),availabilityLabel=node('label','Location');
 availability.setAttribute('aria-label','Investigation location status');
 availability.append(new Option('Any location',''),new Option('Available','available'),new Option('Folder unavailable','missing'));
 availabilityLabel.append(availability);
 pinnedOnly.onchange=availability.onchange=()=>renderRecents();
 recentFilters.body.append(collectionLabel,pinnedLabel,availabilityLabel);
 recentHeading.append(recentFilters.trigger,recentFilters.panel);
 if(desktop.web)recentHeading.append(hiddenCases);
 const recentFilterSummary=node('div',undefined,'case-desk-filter-summary'),recentChips=node('div'),recentCount=node('p','','case-desk-filter-count');
 recentCount.setAttribute('role','status');recentFilterSummary.append(recentChips,recentCount);
 function clearRecentFilters(){
  query=search.value='';collectionFilter.value='';pinnedOnly.checked=false;availability.value='';renderRecents();
 }
 const recentEntries=()=>(showRemoved()?state.hiddenRecents:state.recents)||[];
 const collectionNames=()=>[...new Set(recentEntries().map(entry=>entry.collection).filter(Boolean))].sort((a,b)=>a.localeCompare(b));
 function changeCollection(entry){
  const dialog=node('dialog',undefined,'case-desk-collection-dialog');
  dialog.setAttribute('aria-label','Move to collection');
  const form=node('form'), label=node('label','Collection name'), input=node('input'), choices=node('datalist'), error=node('p');
  input.value=entry.collection||'';input.maxLength=60;input.placeholder='Choose or enter a collection';
  choices.id='case-desk-collection-names';input.setAttribute('list',choices.id);
  for(const name of collectionNames()){const option=node('option');option.value=name;choices.append(option);}
  label.append(input);
  const save=node('button','Save collection','case-desk-button primary'),cancel=node('button','Cancel','case-desk-button');
  save.type='submit';cancel.type='button';cancel.onclick=()=>dialog.close();
  error.setAttribute('role','alert');
  form.append(label,choices,node('p','Clear the name to remove this investigation from its collection.'),error,cancel,save);
  form.onsubmit=async event=>{
   event.preventDefault();save.disabled=true;
   try{await desktop.moveToCollection(entry.id,input.value);dialog.close();await refresh();}
   catch(err){error.textContent=err.message;save.disabled=false;}
  };
  dialog.append(node('h2','Move to collection'),form);
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);dialog.showModal();input.select();
 }
 const recentGrid=node('div',undefined,'case-desk-recent-grid');recentSection.append(recentHeading,recentFilterSummary,recentGrid);
 const dropzone=node('section',undefined,'case-desk-dropzone');dropzone.setAttribute('aria-label','Open a dropped project or research bundle');const dropCopy=node('div');dropCopy.append(node('strong','Bring your research to the desk'),node('p','Drop a project folder, project.json file or .lpbundle research bundle here, or choose a file.'));
 const fileInput=node('input');fileInput.type='file';fileInput.accept='.json,.lpbundle';fileInput.hidden=true;fileInput.setAttribute('aria-label','Choose a Lazarus PI project file or bundle');dropzone.append(glyph('folder'),dropCopy);
 const footer=node('footer',undefined,'case-desk-footer'),privacy=node('span',undefined,'case-desk-privacy');privacy.append(glyph('shield'),node('span',desktop.web?'Cases are saved in this browser profile. Download a backup before clearing site data or changing browsers.':'Local files. Your research stays with you.'));
 const preference=node('label',undefined,'case-desk-preference'),checkbox=node('input');checkbox.type='checkbox';checkbox.dataset.casePreference='reopen-last';preference.append(checkbox,node('span','Reopen last investigation on launch'));footer.append(privacy,preference);
 const coverPreference=node('label',undefined,'case-desk-preference'), hideCovers=node('input');
 hideCovers.type='checkbox';hideCovers.checked=localStorage.getItem('th-case-cover-images')==='off';
 coverPreference.append(hideCovers,node('span','Hide cover images'));footer.append(coverPreference);
 hideCovers.onchange=()=>{localStorage.setItem('th-case-cover-images',hideCovers.checked?'off':'on');render();};
 main.append(header,status,hero,recentSection,recovery,dropzone,footer);host.replaceChildren(banner,main,fileInput);

 function setMessage(text='',error=false){message=String(text||'');messageError=!!error;status.textContent=message;status.hidden=!message;status.classList.toggle('error',messageError);status.setAttribute('role',messageError?'alert':'status');}
 function setBusy(value){busy=value;host.setAttribute('aria-busy',String(value));for(const el of host.querySelectorAll('button,input,select'))el.disabled=value||el===collectionFilter&&!collectionNames().length;}
 function button(label,action,payload,style='case-desk-button',symbol){const b=node('button',undefined,style);b.type='button';b.dataset.caseAction=action;if(action==='sample')b.setAttribute('aria-label','Explore sample case');b.dataset.focusKey=action+':'+(payload?.id||'');if(symbol)b.append(glyph(symbol));b.append(node('span',label));b.addEventListener('click',()=>dispatch(action,payload));return b;}
 async function dispatch(action,payload){
  if(busy)return;const focusKey=document.activeElement?.dataset.focusKey;setBusy(true);
  const pending={new:'Starting a new investigation…',open:'Opening a project…',sample:'Opening an independent sample case…',resume:'Resuming your investigation…','recover-draft':'Opening the recoverable draft…',locate:'Locating your investigation…',drop:'Opening the selected file…'};
  const actionMessage=pending[action]||'Working…';setMessage(actionMessage);
  try{
   if(action==='pin'){await desktop.pinRecent(payload.id,payload.pinned);await refresh();if(!state.message)setMessage('');}
   else if(action==='remove'){await desktop.removeRecent(payload.id);await refresh();if(!state.message)setMessage('');}
   else{const result=await onAction(action,payload);if(result?.message)setMessage(result.message,!!result.error);else if(visible&&message===actionMessage)setMessage('');}
  }catch(error){setMessage(error?.message||'The investigation could not be opened. Try again or choose another project.',true);}
  finally{setBusy(false);if(visible&&focusKey){const next=[...host.querySelectorAll('[data-focus-key]')].find(el=>el.dataset.focusKey===focusKey)||host.querySelector('[data-case-action=resume]')||host.querySelector('[data-case-action=new]');next?.focus();}}
 }
 function thumbnail(value,title,className='case-desk-thumbnail',customCover=false){
  const box=node('div',undefined,className);
  const fallback=()=>{box.classList.add('case-desk-cover-default');box.replaceChildren(glyph('folder'),node('small','Case file'));};
  if(safePNG(value)&&localStorage.getItem('th-case-cover-images')!=='off'){
   const image=node('img');image.src=value;image.alt=(customCover?'Investigation cover for ':'Board preview for ')+title;
   image.loading='lazy';image.addEventListener('error',fallback,{once:true});box.append(image);
  }else fallback();
  return box;
 }
 function renderRecents(){
  recentGrid.replaceChildren();const view=localStorage.getItem('th-case-view')||'grid';recentGrid.classList.toggle('case-desk-list',view==='list');for(const b of views.children)b.setAttribute('aria-pressed',String(b.dataset.caseView===view));
  hiddenCases.hidden=!state.hiddenRecents?.length;
  if(hiddenCases.hidden)hiddenCases.setAttribute('aria-pressed','false');
  hiddenCases.textContent=showRemoved()?'Show recent investigations':'Show removed from recents';
  const selectedCollection=collectionFilter.value,names=collectionNames();
  collectionFilter.replaceChildren(new Option('All investigations',''),...names.map(name=>new Option(name,name)));
  if(names.includes(selectedCollection))collectionFilter.value=selectedCollection;
  collectionFilter.disabled=busy||!names.length;
  const all=recentEntries(),needle=query.trim().toLocaleLowerCase();
  const recents=all.filter(entry=>
    (!needle||[entry.title,entry.path,entry.collection].join(' ').toLocaleLowerCase().includes(needle))&&
    (!collectionFilter.value||entry.collection===collectionFilter.value)&&
    (!pinnedOnly.checked||entry.pinned)&&
    (!availability.value||(entry.available===false?'missing':'available')===availability.value)
  ).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||String(b.lastOpenedAt||'').localeCompare(String(a.lastOpenedAt||'')));
  const entries=[];
  if(needle)entries.push({label:'Search · '+query.trim(),remove:()=>{query=search.value='';renderRecents();}});
  if(collectionFilter.value)entries.push({label:'Collection · '+collectionFilter.value,remove:()=>{collectionFilter.value='';renderRecents();}});
  if(pinnedOnly.checked)entries.push({label:'Pinned only',remove:()=>{pinnedOnly.checked=false;renderRecents();}});
  if(availability.value)entries.push({label:availability.selectedOptions[0].text,remove:()=>{availability.value='';renderRecents();}});
  recentFilters.setCount(entries.length);
  renderFilterChips(recentChips,entries,{clear:clearRecentFilters,focusFallback:recentFilters.trigger});
  recentCount.textContent=filterResultText(recents.length,all.length,'investigation');
  let group=null;for(const entry of recents){const next=showRemoved()?'Removed from recents':entry.pinned?'Pinned investigations':'Recent investigations';if(group!==next){group=next;recentGrid.append(node('h3',next,'case-desk-pinned-heading'));}
   const card=node('article',undefined,'case-desk-recent'+(entry.available===false?' unavailable':''));card.dataset.caseRecent=entry.id;
   const open=button('',entry.available===false?'locate':'resume',{id:entry.id},'case-desk-recent-open');open.setAttribute('aria-label',(entry.available===false?'Locate ':'Resume ')+(entry.title||'Untitled investigation'));open.append(thumbnail(entry.customCover?entry.thumbnail:null,entry.title||'Untitled investigation','case-desk-thumbnail',entry.customCover),node('h3',entry.title||'Untitled investigation'));
   const location=node('p',desktop.web?'Stored in this browser':entry.path||'Local investigation','case-desk-path');location.title=entry.path||'';
   const meta=node('p',(entry.available===false?'Folder unavailable · ':'')+(entry.isDraft?'Local draft · ':'')+(entry.collection?entry.collection+' · ':'')+'Opened '+dateLabel(entry.lastOpenedAt),'case-desk-date');
   const tools=node('div',undefined,'case-desk-recent-tools');
   const pin=button(entry.pinned?'Pinned':'Pin','pin',{id:entry.id,pinned:!entry.pinned},'case-desk-icon-button','pin');pin.setAttribute('aria-label',(entry.pinned?'Unpin ':'Pin ')+(entry.title||'investigation'));pin.setAttribute('aria-pressed',String(!!entry.pinned));
   const remove=button('Remove','remove',{id:entry.id},'case-desk-icon-button','close');remove.setAttribute('aria-label','Remove '+(entry.title||'investigation')+' from recents');remove.title=desktop.web?'Hide from recents. The case stays in this browser.':'Remove from this list; project files stay intact.';const move=node('button','Collection…','case-desk-icon-button');
   move.type='button';move.disabled=busy;
   move.setAttribute('aria-label','Move '+(entry.title||'investigation')+' to collection');
   move.onclick=()=>changeCollection(entry);
   tools.append(pin,move);if(!showRemoved())tools.append(remove);card.append(open,location,meta,tools);
   if(entry.available===false)card.append(button('Locate folder…','locate',{id:entry.id},'case-desk-locate','folder'));recentGrid.append(card);
  }
  if(!recents.length&&entries.length){
   const empty=node('div',undefined,'case-desk-no-results');
   empty.append(node('p','No investigations match these filters.'),shortcut('Clear filters',()=>{clearRecentFilters();search.focus();}));
   recentGrid.append(empty);
  }
  recentSection.hidden=!(state.recents?.length||state.hiddenRecents?.length);
 }
 function draftRow(draft,{manager=false,selected=null,onSelected=null}={}){const row=node('div',undefined,'case-desk-draft');row.dataset.draftId=draft.id;const active=getCurrent()?.path===draft.path;if(manager){const check=node('input');check.type='checkbox';check.checked=selected.has(draft.id);check.disabled=active;check.setAttribute('aria-label','Select '+draft.title);check.onchange=()=>onSelected(draft.id,check.checked);row.append(check);if(draft.customCover&&safePNG(draft.thumbnail)&&localStorage.getItem('th-case-cover-images')!=='off'){const img=node('img');img.src=draft.thumbnail;img.alt='Preview for '+draft.title;img.className='draft-preview';row.append(img);}}const details=node('div');details.append(node('strong',draft.title||'Untitled draft'),node('small',(Number.isFinite(draft.cards)?draft.cards+' cards · ':'')+'Updated '+(manager?new Date(draft.updatedAt).toLocaleString():dateLabel(draft.updatedAt))+(draft.recoveryAvailable?' · Recovery copy available':' · Saved locally')+(active?' · Active investigation':'')));if(manager){const location=node('details');location.append(node('summary','Storage location'),node('small',desktop.web?'This browser profile':draft.path));details.append(location);}row.append(details,button(draft.recoveryAvailable?'Restore & review':'Continue','recover-draft',{id:draft.id},'case-desk-button compact','arrow'));if(manager)row.append(button(desktop.web?'Save to investigations':'Save to folder…','save-draft',{id:draft.id},'case-desk-button compact'));return row;}
 function renderDraftSummary(){recovery.replaceChildren();const drafts=state.drafts||[],count=drafts.filter(d=>d.recoveryAvailable).length;recovery.classList.toggle('has-recovery',count>0);recovery.hidden=!drafts.length;if(!drafts.length)return;const heading=node('div',undefined,'case-desk-drafts-summary'),copy=node('div');copy.append(node('h2','Local drafts · '+drafts.length),node('p',(desktop.web?'Drafts are stored in this browser. Save them to investigations when ready.':'Safely stored by Lazarus PI. Choose a permanent folder when ready.')+(count?' '+count+' recovery '+(count===1?'copy needs':'copies need')+' review.':'')));const manage=node('button','Manage drafts…','case-desk-button');manage.type='button';manage.dataset.manageDrafts='';manage.onclick=async()=>{await refresh();showDraftManager();};heading.append(copy,manage);const list=node('div',undefined,'case-desk-draft-list');for(const draft of drafts.slice(0,3))list.append(draftRow(draft));recovery.append(heading,list);if(drafts.length>3)recovery.append(node('p','Showing 3 of '+drafts.length+' local drafts. Manage drafts to search, save or discard.'));
 }
 function showDraftManager(){document.querySelector('#case-desk-draft-manager')?.remove();const dialog=node('dialog');dialog.id='case-desk-draft-manager';dialog.className='case-desk-draft-manager';dialog.setAttribute('aria-label','Manage local drafts');const heading=node('h2','Local drafts & recovery'),intro=node('p','Local drafts are ordinary saved work inside Lazarus PI. Recovery copies are identified separately. Saved investigations outside this list are unaffected.'),tools=node('div',undefined,'draft-manager-tools'),find=node('input'),sort=node('select'),filter=node('select'),selection=new Set(),list=node('div'),status=node('p'),discard=node('button','Discard selected (0)'),previous=node('button','Previous'),next=node('button','Next'),all=node('button','Select this page'),done=node('button','Done'),reload=node('button','Refresh drafts');let page=0;find.type='search';find.placeholder='Search drafts…';find.setAttribute('aria-label','Search local drafts');sort.setAttribute('aria-label','Sort local drafts');for(const [value,label]of [['updated','Recently updated'],['name','Name']]){const o=node('option',label);o.value=value;sort.append(o);}filter.setAttribute('aria-label','Draft type');for(const [value,label]of [['all','All local drafts'],['recovery','Recovery available']]){const o=node('option',label);o.value=value;filter.append(o);}status.setAttribute('role','status');
 const draftFilters=createFilterPopover('case-desk-draft-filters',{title:'Draft filters'});
 draftFilters.trigger.classList.add('case-desk-button','compact');
 for(const [name,field] of [['Draft type',filter],['Sort',sort]]){const label=node('label',name);label.append(field);draftFilters.body.append(label);}
 const draftChips=node('div',undefined,'case-desk-draft-filter-summary');
 tools.append(find,draftFilters.trigger,draftFilters.panel,draftChips);dialog.append(heading,intro,tools,status,list,all,discard,previous,next,reload,done);let currentRows=[];
 function clearDraftFilters(){find.value='';filter.value='all';page=0;render();}
 function render(){
  const all=state.drafts||[],query=find.value.trim().toLowerCase();
  const rows=all.filter(draft=>(filter.value!=='recovery'||draft.recoveryAvailable)&&draft.title.toLowerCase().includes(query))
   .sort((a,b)=>sort.value==='name'?a.title.localeCompare(b.title):b.updatedAt.localeCompare(a.updatedAt));
  const entries=[];
  if(query)entries.push({label:'Search · '+find.value.trim(),remove:()=>{find.value='';page=0;render();}});
  if(filter.value!=='all')entries.push({label:'Recovery available',remove:()=>{filter.value='all';page=0;render();}});
  draftFilters.setCount(entries.length);renderFilterChips(draftChips,entries,{clear:clearDraftFilters,focusFallback:draftFilters.trigger});
  list.replaceChildren();
  if(!rows.length&&entries.length)list.append(node('p','No drafts match these filters.'),shortcut('Clear filters',()=>{clearDraftFilters();find.focus();}));
  page=Math.max(0,Math.min(page,Math.ceil(rows.length/20)-1));currentRows=rows.slice(page*20,page*20+20);for(const draft of currentRows)list.append(draftRow(draft,{manager:true,selected:selection,onSelected:(id,checked)=>{checked?selection.add(id):selection.delete(id);render();}}));status.textContent=filterResultText(rows.length,all.length,'draft')+' · Page '+(page+1)+' of '+Math.max(1,Math.ceil(rows.length/20))+' · '+selection.size+' selected';discard.textContent='Discard selected ('+selection.size+')';discard.disabled=!selection.size||selection.size>100;previous.disabled=page===0;next.disabled=(page+1)*20>=rows.length;}
 find.oninput=()=>{page=0;render();};sort.onchange=filter.onchange=()=>{page=0;render();};all.onclick=()=>{for(const d of currentRows)if(getCurrent()?.path!==d.path&&selection.size<100)selection.add(d.id);render();};discard.dataset.discardDrafts='';discard.onclick=async()=>{discard.disabled=true;try{const drafts=desktop.web?(state.drafts||[]).filter(draft=>selection.has(draft.id)).map(({id,revision})=>({id,revision})):[...selection];const result=await desktop.discardDrafts(drafts);await refresh();for(const id of result.discarded)selection.delete(id);render();if(result.failed.length)status.textContent=result.failed.map(f=>f.error).join(' ');else if(result.discarded.length)status.textContent=desktop.web?'Discarded '+result.discarded.length+(result.discarded.length===1?' draft.':' drafts.'):'Moved '+result.discarded.length+' drafts to Recycle Bin.';}catch(e){status.textContent=e.message;discard.disabled=false;}};previous.onclick=()=>{page--;render();};next.onclick=()=>{page++;render();};reload.onclick=async()=>{reload.disabled=true;try{await refresh();render();}finally{reload.disabled=false;}};done.onclick=()=>dialog.remove();dialog.addEventListener('cancel',()=>dialog.remove());list.addEventListener('click',e=>{if(e.target.closest('[data-case-action]'))dialog.remove();});document.body.append(dialog);dialog.showModal();find.focus();render();}
 function render(){
  const focused=host.contains(document.activeElement)?document.activeElement?.dataset.focusKey:null;
  actions.replaceChildren(button('New investigation','new',undefined,'case-desk-button primary','plus'),button('Open investigation…','open',undefined,'case-desk-button outline','folder'),button('Import bundle…','import',undefined,'case-desk-button outline','folder'));
  const current=getCurrent();if(current?.title){const currentButton=button('Return to '+current.title,'current',undefined,'case-desk-current');currentButton.title=current.path||'Current unsaved investigation';actions.append(currentButton);}
  checkbox.checked=!!state.reopenLast;
  hideCovers.checked=localStorage.getItem('th-case-cover-images')==='off';
  renderDraftSummary();
  hero.replaceChildren();const recents=Array.isArray(state.recents)?state.recents:[],last=recents.find(r=>r.id===state.lastId)||recents[0],featured=node('article',undefined,'case-desk-featured');
  if(last){
   const copy=node('div',undefined,'case-desk-featured-copy');copy.append(node('p','CONTINUE INVESTIGATING','case-desk-eyebrow'),node('h2',last.title||'Untitled investigation'),node('p','Pick up where you left off. Your evidence and saved workspace are waiting.','case-desk-featured-description'),node('p',(last.available===false?'Project folder is missing or unavailable.':'Last opened '+dateLabel(last.lastOpenedAt))+(last.workspace?.mode==='story'?' · Story workspace':last.workspace?.panel==='timeline'?' · Timeline':' · Research workspace'),'case-desk-date'),button(last.available===false?'Locate investigation':'Resume investigation',last.available===false?'locate':'resume',{id:last.id},'case-desk-button primary','arrow'));featured.append(copy,thumbnail(last.customCover?last.thumbnail:null,last.title||'Untitled investigation','case-desk-featured-thumbnail',last.customCover));
  }else{
   featured.classList.add('first-launch');const copy=node('div',undefined,'case-desk-featured-copy');
   copy.append(node('h2','Welcome to Lazarus PI'),node('p','Collect sources, connect the details, and build a story you can share. Take the guided tour to see where each part of an investigation happens.','case-desk-featured-description'),shortcut('Start guided tour',onTour,'case-desk-button primary'));featured.append(copy);
  }
  const sample=node('article',undefined,'case-desk-sample');sample.append(node('p','A PLACE TO EXPLORE','case-desk-eyebrow'),node('h2','Explore a sample case'));
  if(safePNG(sampleThumbnail))sample.append(thumbnail(sampleThumbnail,'The Harbor Archive','case-desk-sample-thumbnail'));else sample.append(node('div','The Harbor Archive','case-desk-sample-title'));
  sample.append(node('p','Explore cited evidence, competing relationships, timeline events, local media and a ready-made story. Opens as your own writable copy.'),button('Open sample','sample',undefined,'case-desk-sample-action','arrow'));hero.append(featured,sample);
  renderRecents();search.value=query;setBusy(busy);setMessage(message,messageError);
  if(focused){const target=[...host.querySelectorAll('[data-focus-key]')].find(el=>el.dataset.focusKey===focused);target?.focus();}
 }
 async function refresh(text){const token=++refreshToken;try{const next=await desktop.caseDeskState();if(token!==refreshToken)return;state=next||{recents:[],drafts:[]};if(text!==undefined)setMessage(text);else if(state.message)setMessage(state.message,true);render();return state;}catch(error){if(token===refreshToken)setMessage(error.message||'Case Desk could not load your recent investigations.',true);}}
 async function show(next,text){visible=true;host.hidden=false;document.body.classList.add('case-desk-open');if(next){state=next;setMessage(text??next.message??'',!!(text||next.message));render();}else{render();await refresh(text);}if(!visible)return;const preferred=host.querySelector('[data-case-action=resume]')||host.querySelector('[data-case-action=new]');preferred?.focus();}
 function hide(){visible=false;refreshToken++;if(recentFilters.panel.matches(':popover-open'))recentFilters.panel.hidePopover();host.hidden=true;document.body.classList.remove('case-desk-open');}
 search.addEventListener('input',event=>{if(event.isComposing)return;query=search.value;renderRecents();});
 async function setReopenLast(value){
  await desktop.caseDeskPreference(value);
  state.reopenLast=value;
  checkbox.checked=value;
 }
 checkbox.addEventListener('change',async()=>{if(busy)return;setBusy(true);try{await setReopenLast(checkbox.checked);setMessage('');}catch(error){checkbox.checked=!!state.reopenLast;setMessage(error.message||'Launch preference could not be saved.',true);}finally{setBusy(false);if(visible)checkbox.focus();}});
 const choose=node('button','Choose a file…','case-desk-button outline compact');choose.type='button';choose.dataset.caseChooseFile='';choose.addEventListener('click',()=>fileInput.click());dropzone.append(choose);fileInput.addEventListener('change',()=>{const file=fileInput.files?.[0];fileInput.value='';if(file)dispatch('drop',{file});});
 let dragDepth=0;
 dropzone.addEventListener('dragenter',e=>{if(!e.dataTransfer?.types?.includes('Files'))return;e.preventDefault();dragDepth++;dropzone.classList.add('drag-over');});
 dropzone.addEventListener('dragover',e=>{if(!e.dataTransfer?.types?.includes('Files'))return;e.preventDefault();e.dataTransfer.dropEffect=busy?'none':'copy';});
 dropzone.addEventListener('dragleave',e=>{e.preventDefault();if(--dragDepth<=0){dragDepth=0;dropzone.classList.remove('drag-over');}});
 dropzone.addEventListener('drop',e=>{
  e.preventDefault();dragDepth=0;dropzone.classList.remove('drag-over');
  const files=e.dataTransfer?.files;
  const items=[...(e.dataTransfer?.items||[])].filter(item=>item.kind==='file');
  if(files?.length>1||items.length>1){setMessage('Open one project folder, project.json file or .lpbundle bundle at a time.',true);return;}
  const file=files?.[0],entry=desktop.web?items[0]?.webkitGetAsEntry?.():null;
  const directory=entry?.isDirectory?entry:null;
  if(!file&&!directory){setMessage('Drop a local investigation folder, project.json file, or .lpbundle bundle.',true);return;}
  dispatch('drop',{file,directory});
 });
 document.addEventListener('keydown',e=>{if(!visible||host.hidden||document.querySelector('dialog[open]'))return;if(e.key==='Escape'&&recentFilters.panel.matches(':popover-open'))return;e.stopPropagation();if(!desktop.web&&(e.ctrlKey||e.metaKey)&&['n','o','s'].includes(e.key.toLowerCase())){e.preventDefault();if(e.key.toLowerCase()==='n')dispatch('new');else if(e.key.toLowerCase()==='o')dispatch('open');else setMessage('Return to an investigation to save changes.');}if(e.key==='Escape'){e.preventDefault();if(query){query='';search.value='';renderRecents();search.focus();}else if(getCurrent()?.title)dispatch('current');}},true);
 return {show,hide,refresh,setMessage,setReopenLast,get reopenLast(){return !!state.reopenLast;},setHideCovers(value){hideCovers.checked=value;hideCovers.onchange();}};
}
