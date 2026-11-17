const NS='http://www.w3.org/2000/svg';
const node=(tag,text,className)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=String(text);if(className)el.className=className;return el;};
const paths={folder:'M3 6h6l2 2h10v12H3z',plus:'M12 5v14M5 12h14',arrow:'M5 12h14m-6-6 6 6-6 6',pin:'m8 3 8 0-1 7 3 4H6l3-4zM12 14v7',search:'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14m5-2 6 6',close:'m6 6 12 12M6 18 18 6',shield:'m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z',recover:'M4 11a8 8 0 1 1 2 7M4 4v7h7'};
function glyph(name){const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.5');svg.setAttribute('stroke-linecap','round');svg.setAttribute('stroke-linejoin','round');svg.setAttribute('aria-hidden','true');const path=document.createElementNS(NS,'path');path.setAttribute('d',paths[name]||paths.folder);svg.append(path);return svg;}
const safePNG=value=>typeof value==='string'&&value.length<=8*1024*1024&&/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value);
const dateLabel=value=>{if(!value)return 'Date unavailable';const d=new Date(value);return Number.isFinite(d.getTime())?d.toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}):'Date unavailable';};

export function mountCaseDesk({host,desktop,onAction,getCurrent=()=>null,sampleThumbnail}){
 let visible=false,state={recents:[],drafts:[],reopenLast:false},query='',busy=false,refreshToken=0,message='',messageError=false;
 host.classList.add('case-desk');host.setAttribute('aria-label','Case Desk');host.tabIndex=-1;
 const banner=node('div',undefined,'case-desk-brandbar'),brand=node('div',undefined,'case-desk-brand');
 const mark=node('span',undefined,'case-desk-brand-mark');mark.setAttribute('aria-hidden','true');brand.append(mark,node('span','True Holmes'));banner.append(brand,node('span','LOCAL RESEARCH WORKSPACE','case-desk-local'));
 const main=node('div',undefined,'case-desk-main'),header=node('header',undefined,'case-desk-heading'),heading=node('div');heading.append(node('h1','Case Desk'),node('p','Pick up a thread. Start something new.'));
 const actions=node('div',undefined,'case-desk-main-actions');header.append(heading,actions);
 const status=node('p',undefined,'case-desk-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.hidden=true;
 const recovery=node('section',undefined,'case-desk-recovery');recovery.setAttribute('aria-label','Recoverable drafts');
 const hero=node('div',undefined,'case-desk-hero'),recentSection=node('section',undefined,'case-desk-recents');recentSection.setAttribute('aria-labelledby','case-desk-recents-title');
 const recentHeading=node('div',undefined,'case-desk-recents-heading'),recentTitle=node('h2','Recent investigations');recentTitle.id='case-desk-recents-title';
 const searchLabel=node('label',undefined,'case-desk-search');searchLabel.append(glyph('search'));const search=node('input');search.type='search';search.placeholder='Search investigations…';search.setAttribute('aria-label','Search recent investigations');searchLabel.append(search);recentHeading.append(recentTitle,searchLabel);
 const recentGrid=node('div',undefined,'case-desk-recent-grid');recentSection.append(recentHeading,recentGrid);
 const dropzone=node('section',undefined,'case-desk-dropzone');dropzone.setAttribute('aria-label','Open a dropped project or research bundle');const dropCopy=node('div');dropCopy.append(node('strong','Bring your research to the desk'),node('p','Drop a project folder, project.json file or .thbundle research bundle here, or choose a file.'));
 const fileInput=node('input');fileInput.type='file';fileInput.accept='.json,.thbundle';fileInput.hidden=true;fileInput.setAttribute('aria-label','Choose a True Holmes project file or bundle');dropzone.append(glyph('folder'),dropCopy);
 const footer=node('footer',undefined,'case-desk-footer'),privacy=node('span',undefined,'case-desk-privacy');privacy.append(glyph('shield'),node('span','Local files. Your research stays with you.'));
 const preference=node('label',undefined,'case-desk-preference'),checkbox=node('input');checkbox.type='checkbox';checkbox.dataset.casePreference='reopen-last';preference.append(checkbox,node('span','Reopen last investigation on launch'));footer.append(privacy,preference);
 main.append(header,status,recovery,hero,recentSection,dropzone,footer);host.replaceChildren(banner,main,fileInput);

 function setMessage(text='',error=false){message=String(text||'');messageError=!!error;status.textContent=message;status.hidden=!message;status.classList.toggle('error',messageError);status.setAttribute('role',messageError?'alert':'status');}
 function setBusy(value){busy=value;host.setAttribute('aria-busy',String(value));for(const el of host.querySelectorAll('button,input'))el.disabled=value;}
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
 function thumbnail(value,title,className='case-desk-thumbnail'){
  const box=node('div',undefined,className);
  if(safePNG(value)){const image=node('img');image.src=value;image.alt='Board preview for '+title;image.loading='lazy';image.addEventListener('error',()=>{box.replaceChildren(node('span','Board preview unavailable','case-desk-preview-label'));},{once:true});box.append(image);}
  else box.append(node('span','Board preview unavailable','case-desk-preview-label'));
  return box;
 }
 function renderRecents(){
  recentGrid.replaceChildren();
  const recents=(state.recents||[]).filter(r=>!query||(String(r.title||'')+' '+String(r.path||'')).toLocaleLowerCase().includes(query.toLocaleLowerCase())).slice().sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||String(b.lastOpenedAt||'').localeCompare(String(a.lastOpenedAt||'')));
  for(const entry of recents){
   const card=node('article',undefined,'case-desk-recent'+(entry.available===false?' unavailable':''));card.dataset.caseRecent=entry.id;
   const open=button('',entry.available===false?'locate':'resume',{id:entry.id},'case-desk-recent-open');open.setAttribute('aria-label',(entry.available===false?'Locate ':'Resume ')+(entry.title||'Untitled investigation'));open.append(thumbnail(entry.thumbnail,entry.title||'Untitled investigation'),node('h3',entry.title||'Untitled investigation'));
   const location=node('p',entry.path||'Local investigation','case-desk-path');location.title=entry.path||'';
   const meta=node('p',(entry.available===false?'Folder unavailable · ':'')+(entry.isDraft?'Local draft · ':'')+'Opened '+dateLabel(entry.lastOpenedAt),'case-desk-date');
   const tools=node('div',undefined,'case-desk-recent-tools');
   const pin=button(entry.pinned?'Pinned':'Pin','pin',{id:entry.id,pinned:!entry.pinned},'case-desk-icon-button','pin');pin.setAttribute('aria-label',(entry.pinned?'Unpin ':'Pin ')+(entry.title||'investigation'));pin.setAttribute('aria-pressed',String(!!entry.pinned));
   const remove=button('Remove','remove',{id:entry.id},'case-desk-icon-button','close');remove.setAttribute('aria-label','Remove '+(entry.title||'investigation')+' from recents');remove.title='Remove from this list; project files stay intact.';tools.append(pin,remove);card.append(open,location,meta,tools);
   if(entry.available===false)card.append(button('Locate folder…','locate',{id:entry.id},'case-desk-locate','folder'));recentGrid.append(card);
  }
  if(!recents.length&&query)recentGrid.append(node('p','No investigations match “'+query+'”.','case-desk-no-results'));
  recentSection.hidden=!(state.recents||[]).length;
 }
 function render(){
  const focused=host.contains(document.activeElement)?document.activeElement?.dataset.focusKey:null;
  actions.replaceChildren(button('New investigation','new',undefined,'case-desk-button primary','plus'),button('Open project','open',undefined,'case-desk-button outline','folder'));
  const current=getCurrent();if(current?.title){const currentButton=button('Return to '+current.title,'current',undefined,'case-desk-current');currentButton.title=current.path||'Current unsaved investigation';actions.append(currentButton);}
  checkbox.checked=!!state.reopenLast;recovery.replaceChildren();const drafts=Array.isArray(state.drafts)?state.drafts:[];recovery.hidden=!drafts.length;
  if(drafts.length){
   const intro=node('div',undefined,'case-desk-recovery-heading');intro.append(glyph('recover'),node('strong',drafts.length===1?'A recoverable draft is ready.':drafts.length+' recoverable drafts are ready.'),node('span','Review a draft before choosing where to save it.'));recovery.append(intro);
   const list=node('div',undefined,'case-desk-draft-list');
   for(const draft of drafts){const row=node('div',undefined,'case-desk-draft'),details=node('div');details.append(node('strong',draft.title||'Untitled draft'),node('small',(Number.isFinite(draft.cards)?draft.cards+' cards · ':'')+'Updated '+(draft.updatedAt&&Number.isFinite(Date.parse(draft.updatedAt))?new Date(draft.updatedAt).toLocaleString():dateLabel(draft.updatedAt))));const identity=node('small',draft.path||('Draft '+String(draft.id||'').slice(0,12)),'case-desk-draft-location');identity.title=draft.path||String(draft.id||'');details.append(identity);row.append(details,button('Recover draft','recover-draft',{id:draft.id},'case-desk-button compact','arrow'));list.append(row);}recovery.append(list);
  }
  hero.replaceChildren();const recents=Array.isArray(state.recents)?state.recents:[],last=recents.find(r=>r.id===state.lastId)||recents[0],featured=node('article',undefined,'case-desk-featured');
  if(last){
   const copy=node('div',undefined,'case-desk-featured-copy');copy.append(node('p','CONTINUE INVESTIGATING','case-desk-eyebrow'),node('h2',last.title||'Untitled investigation'),node('p','Pick up where you left off. Your evidence and saved workspace are waiting.','case-desk-featured-description'),node('p',(last.available===false?'Project folder is missing or unavailable.':'Last opened '+dateLabel(last.lastOpenedAt))+(last.workspace?.mode==='story'?' · Story workspace':last.workspace?.panel==='timeline'?' · Timeline':' · Research workspace'),'case-desk-date'),button(last.available===false?'Locate investigation':'Resume investigation',last.available===false?'locate':'resume',{id:last.id},'case-desk-button primary','arrow'));featured.append(copy,thumbnail(last.thumbnail,last.title||'Untitled investigation','case-desk-featured-thumbnail'));
  }else{
   featured.classList.add('first-launch');const copy=node('div',undefined,'case-desk-featured-copy');copy.append(node('p','YOUR NEXT INVESTIGATION','case-desk-eyebrow'),node('h2','Start with a question.'),node('p','Collect sources, connect the details, and build a story you can share. Everything begins with your first piece of evidence.','case-desk-featured-description'),button('Create an investigation','new',undefined,'case-desk-button primary','arrow'));featured.append(copy);
  }
  const sample=node('article',undefined,'case-desk-sample');sample.append(node('p','A PLACE TO EXPLORE','case-desk-eyebrow'),node('h2','Explore a sample case'));
  if(safePNG(sampleThumbnail))sample.append(thumbnail(sampleThumbnail,'The Harbor Archive','case-desk-sample-thumbnail'));else sample.append(node('div','The Harbor Archive','case-desk-sample-title'));
  sample.append(node('p','Learn the tools with a fictional investigation. The sample opens as your own writable copy.'),button('Open sample','sample',undefined,'case-desk-sample-action','arrow'));hero.append(featured,sample);
  renderRecents();search.value=query;setBusy(busy);setMessage(message,messageError);
  if(focused){const target=[...host.querySelectorAll('[data-focus-key]')].find(el=>el.dataset.focusKey===focused);target?.focus();}
 }
 async function refresh(text){const token=++refreshToken;try{const next=await desktop.caseDeskState();if(token!==refreshToken)return;state=next||{recents:[],drafts:[]};if(text!==undefined)setMessage(text);else if(state.message)setMessage(state.message,true);render();return state;}catch(error){if(token===refreshToken)setMessage(error.message||'Case Desk could not load your recent investigations.',true);}}
 async function show(next,text){visible=true;host.hidden=false;document.body.classList.add('case-desk-open');if(next){state=next;setMessage(text??next.message??'',!!(text||next.message));render();}else{render();await refresh(text);}if(!visible)return;const preferred=host.querySelector('[data-case-action=resume]')||host.querySelector('[data-case-action=new]');preferred?.focus();}
 function hide(){visible=false;refreshToken++;host.hidden=true;document.body.classList.remove('case-desk-open');}
 search.addEventListener('input',()=>{query=search.value;renderRecents();});
 checkbox.addEventListener('change',async()=>{if(busy)return;const value=checkbox.checked;setBusy(true);try{await desktop.caseDeskPreference(value);await refresh();setMessage('');}catch(error){checkbox.checked=!!state.reopenLast;setMessage(error.message||'Launch preference could not be saved.',true);}finally{setBusy(false);if(visible)checkbox.focus();}});
 const choose=node('button','Choose a file…','case-desk-button outline compact');choose.type='button';choose.dataset.caseChooseFile='';choose.addEventListener('click',()=>fileInput.click());dropzone.append(choose);fileInput.addEventListener('change',()=>{const file=fileInput.files?.[0];fileInput.value='';if(file)dispatch('drop',{file});});
 let dragDepth=0;
 dropzone.addEventListener('dragenter',e=>{if(!e.dataTransfer?.types?.includes('Files'))return;e.preventDefault();dragDepth++;dropzone.classList.add('drag-over');});
 dropzone.addEventListener('dragover',e=>{if(!e.dataTransfer?.types?.includes('Files'))return;e.preventDefault();e.dataTransfer.dropEffect=busy?'none':'copy';});
 dropzone.addEventListener('dragleave',e=>{e.preventDefault();if(--dragDepth<=0){dragDepth=0;dropzone.classList.remove('drag-over');}});
 dropzone.addEventListener('drop',e=>{e.preventDefault();dragDepth=0;dropzone.classList.remove('drag-over');const files=e.dataTransfer?.files;if(files?.length>1){setMessage('Open one project folder, project.json file or .thbundle bundle at a time.',true);return;}const file=files?.[0];if(!file){setMessage('Drop a local project folder, project.json file or .thbundle bundle. Website links cannot open a project.',true);return;}dispatch('drop',{file});});
 document.addEventListener('keydown',e=>{if(!visible||host.hidden||document.querySelector('dialog[open]'))return;e.stopPropagation();if((e.ctrlKey||e.metaKey)&&['n','o','s'].includes(e.key.toLowerCase())){e.preventDefault();if(e.key.toLowerCase()==='n')dispatch('new');else if(e.key.toLowerCase()==='o')dispatch('open');else setMessage('Return to an investigation to save changes.');}if(e.key==='Escape'){e.preventDefault();if(query){query='';search.value='';renderRecents();search.focus();}else if(getCurrent()?.title)dispatch('current');}},true);
 return {show,hide,refresh,setMessage};
}
