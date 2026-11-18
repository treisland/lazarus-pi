const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const clamp=value=>Math.max(180,Math.min(360,Number(value)||190));
export function mountWorkspaceLayout({getContext,getCamera,setCamera,fitSelection,canFitSelection,connect,inspect,onOriginShift=()=>{}}){
 const body=document.body,workspace=document.querySelector('.workspace'),sidebar=workspace.querySelector('.sidebar'),inspector=document.querySelector('#inspector'),viewport=document.querySelector('#viewport');
 let saved;try{saved=JSON.parse(localStorage.getItem('th-workspace-panels'));}catch{}
 const preferences={leftCollapsed:saved?.leftCollapsed===true,rightCollapsed:saved?.rightCollapsed===true,leftWidth:clamp(saved?.leftWidth)};
 let onBoard=false,boardNavigationOpen=false,boardDetailsOpen=false,boardMediaOpen=false;
 let dockPinned=saved?.boardDossierPinned===true;
 let focused=false,snapshot=null,details=false,media=false,menuOpen=false,resize=null;
 const button=(text,label,fn)=>{const b=el('button',text);b.type='button';b.setAttribute('aria-label',label);b.title=label;if(fn)b.onclick=fn;return b;};
 const leftHead=el('header',undefined,'sidebar-panel-header'),leftLabel=el('strong','Navigation'),leftToggle=button('‹','Collapse navigation',()=>toggleLeft());leftToggle.id='toggle-navigation';leftHead.append(leftLabel,leftToggle);sidebar.prepend(leftHead);
 const railAdd=button('＋','Add evidence');railAdd.id='rail-add-evidence';sidebar.insertBefore(railAdd,leftHead.nextSibling);
 const shell=el('div',undefined,'inspector-shell'),rightHead=el('header',undefined,'inspector-panel-header'),rightToggle=button('›','Collapse right panel',()=>toggleRight());rightToggle.id='toggle-inspector';rightHead.append(el('strong','Details'),rightToggle);inspector.before(shell);shell.append(rightHead,inspector);
 const restore=button('‹ Details','Show details panel',()=>body.classList.contains('media-viewer-open')?showMedia():showRight());restore.id='restore-inspector';workspace.append(restore);
 const viewer=document.querySelector('#media-viewer');const viewerToggle=button('›','Collapse right panel',()=>toggleRight());viewerToggle.className='viewer-panel-collapse';viewer?.querySelector('header')?.append(viewerToggle);
 const leftResize=el('div',undefined,'navigation-resize');leftResize.tabIndex=0;leftResize.setAttribute('role','separator');leftResize.setAttribute('aria-label','Resize navigation');leftResize.setAttribute('aria-orientation','vertical');leftResize.setAttribute('aria-valuemin','180');leftResize.setAttribute('aria-valuemax','360');workspace.append(leftResize);
 const entry=el('span',undefined,'focus-entry'),focusButton=button('Focus','Focus workspace',()=>enter()),options=button('▾','Focus options',()=>showMenu(!menuOpen));focusButton.id='focus-workspace';options.id='focus-options-toggle';options.setAttribute('aria-haspopup','menu');options.setAttribute('aria-expanded','false');entry.append(focusButton,options);document.querySelector('#board-tools').append(entry);
 const workspaceButton=button('Workspace','Workspace',()=>toggleBoardNavigation());
 const dossierButton=button('Dossier','Dossier',()=>{
  if(boardDetailsOpen&&!body.classList.contains('media-viewer-open'))toggleRight();
  else{
   inspect();
   rightToggle.focus({preventScroll:true});
  }
 });
 workspaceButton.id='board-workspace';dossierButton.id='board-dossier';
 sidebar.id='workspace-navigation';
 workspaceButton.setAttribute('aria-controls',sidebar.id);dossierButton.setAttribute('aria-controls','inspector');
 workspaceButton.className='board-edge-tab';dossierButton.className='board-edge-tab';
 workspace.querySelector('#main').before(workspaceButton,dossierButton);
 const pin=button('Pin','Pin dossier',()=>preserve(()=>{dockPinned=!dockPinned;persist();apply();}));
 pin.id='pin-dossier';rightHead.insertBefore(pin,rightToggle);
 const menu=el('div',undefined,'focus-options');menu.id='focus-options';menu.hidden=true;menu.setAttribute('role','menu');const workspaceOption=button('Focus workspace','Focus workspace',()=>enter()),selectionOption=button('Focus selection','Focus selection',()=>enter({selection:true}));selectionOption.id='focus-selection';for(const b of [workspaceOption,selectionOption])b.setAttribute('role','menuitem');menu.append(workspaceOption,selectionOption);document.body.append(menu);
 const toolbar=el('nav',undefined,'focus-toolbar');toolbar.id='focus-toolbar';toolbar.hidden=true;toolbar.setAttribute('aria-label','Focus controls');const detailsButton=button('Details','Show selected details',()=>inspect());const exitButton=button('← Exit focus','Exit focus',()=>exit()),add=button('＋ Add evidence','Add evidence'),connectButton=button('⌁ Connect','Connect evidence',()=>connect()),fit=button('Fit selection','Fit selected cards',()=>fitSelection()),label=el('span',undefined,'focus-context'),save=el('span',undefined,'focus-save-status');save.setAttribute('role','status');toolbar.append(exitButton,label,add,connectButton,fit,detailsButton,save);document.body.append(toolbar);
 document.querySelector('#board-select').setAttribute('aria-label','Choose board');
 const navLabels=new Map([...sidebar.querySelectorAll('.nav-item')].map(b=>[b,(b.querySelector('span')?.textContent||b.textContent).trim()]));
 function persist(){localStorage.setItem('th-workspace-panels',JSON.stringify({...preferences,boardDossierPinned:dockPinned}));}
 function preserve(change){const before=viewport.getBoundingClientRect(),camera={...getCamera()},visible=before.width>0&&before.height>0;change();const after=viewport.getBoundingClientRect();if(visible&&after.width>0&&after.height>0&&(before.left!==after.left||before.top!==after.top)){const dx=before.left-after.left,dy=before.top-after.top;onOriginShift(dx,dy);setCamera({...camera,x:camera.x+dx,y:camera.y+dy});}}
 function apply(){
  body.classList.toggle('navigation-collapsed',!onBoard&&preferences.leftCollapsed);body.classList.toggle('inspector-collapsed',!onBoard&&preferences.rightCollapsed);body.classList.toggle('workspace-focused',focused);body.classList.toggle('focus-details-visible',focused&&details);body.classList.toggle('focus-media-visible',focused&&media);
  document.documentElement.style.setProperty('--navigation-width',preferences.leftWidth+'px');leftResize.setAttribute('aria-valuenow',String(preferences.leftWidth));leftToggle.textContent=preferences.leftCollapsed?'☰':'‹';leftToggle.setAttribute('aria-label',preferences.leftCollapsed?'Expand navigation':'Collapse navigation');leftToggle.title=leftToggle.getAttribute('aria-label');leftToggle.setAttribute('aria-expanded',String(!preferences.leftCollapsed));leftToggle.setAttribute('aria-controls','research-nav');rightToggle.setAttribute('aria-expanded',String(!preferences.rightCollapsed));restore.hidden=focused||!preferences.rightCollapsed;restore.textContent=body.classList.contains('media-viewer-open')?'‹ Media':'‹ Details';restore.setAttribute('aria-label',body.classList.contains('media-viewer-open')?'Show media viewer':'Show details panel');
  for(const [b,text]of navLabels){b.title=text;if(!onBoard&&preferences.leftCollapsed)b.setAttribute('aria-label',text);else b.removeAttribute('aria-label');}
  const mediaOpen=body.classList.contains('media-viewer-open');
  body.classList.toggle('board-navigation-open',onBoard&&boardNavigationOpen);
  body.classList.toggle('board-details-open',onBoard&&boardDetailsOpen);
  body.classList.toggle('board-media-visible',onBoard&&boardMediaOpen);
  body.classList.toggle('board-dossier-pinned',onBoard&&dockPinned);
  workspaceButton.hidden=dossierButton.hidden=!onBoard;
  workspaceButton.setAttribute('aria-expanded',String(boardNavigationOpen));
  dossierButton.setAttribute('aria-expanded',String(boardDetailsOpen&&!mediaOpen));
  pin.hidden=!onBoard||focused;
  pin.setAttribute('aria-pressed',String(dockPinned));
  pin.textContent=dockPinned?'Unpin':'Pin';
  pin.setAttribute('aria-label',dockPinned?'Unpin dossier':'Pin dossier');
  pin.title=pin.getAttribute('aria-label');
  if(onBoard){
   leftToggle.textContent='×';leftToggle.setAttribute('aria-label','Close workspace navigation');leftToggle.title='Close workspace navigation';
   leftToggle.setAttribute('aria-expanded',String(boardNavigationOpen));
   leftToggle.setAttribute('aria-controls',sidebar.id);
   rightToggle.setAttribute('aria-expanded',String(boardDetailsOpen));
   restore.hidden=focused||!mediaOpen||boardMediaOpen;
  }
  toolbar.hidden=!focused;
 }
 function showMenu(value){menuOpen=value;menu.hidden=!value;options.setAttribute('aria-expanded',String(value));if(value){const r=options.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(r.right-210,innerWidth-218))+'px';menu.style.top=Math.min(r.bottom+6,innerHeight-100)+'px';workspaceOption.focus();}}
 function toggleBoardNavigation(){
  boardNavigationOpen=!boardNavigationOpen;
  if(boardNavigationOpen&&!dockPinned)boardDetailsOpen=false;
  apply();
  (boardNavigationOpen?leftToggle:workspaceButton).focus();
 }
 function toggleLeft(){if(focused)return;if(onBoard){toggleBoardNavigation();return;}preserve(()=>{preferences.leftCollapsed=!preferences.leftCollapsed;persist();apply();});leftToggle.focus();}
 function toggleRight(){preserve(()=>{if(focused){details=false;media=false;}else if(onBoard){if(body.classList.contains('media-viewer-open'))boardMediaOpen=false;else boardDetailsOpen=false;}else{preferences.rightCollapsed=!preferences.rightCollapsed;persist();}apply();});if(onBoard&&!focused)(restore.hidden?dossierButton:restore).focus();else if(preferences.rightCollapsed&&!focused)restore.focus();}
 function showRight(){preserve(()=>{if(focused){details=true;media=false;}else if(onBoard){boardDetailsOpen=true;boardNavigationOpen=false;}else{preferences.rightCollapsed=false;persist();}apply();});}
 function showMedia(){preserve(()=>{if(focused){media=true;details=false;}else if(onBoard){boardMediaOpen=true;boardNavigationOpen=false;}else{preferences.rightCollapsed=false;persist();}apply();});}
 function enter({selection=false}={}){if(!getContext().available||selection&&!canFitSelection())return;showMenu(false);document.querySelector('.board-tool-popover:popover-open')?.hidePopover();document.activeElement?.blur();if(!focused){snapshot={...preferences};preserve(()=>{focused=true;details=false;media=false;boardNavigationOpen=false;apply();});}if(selection)fitSelection();update();exitButton.focus();}
 function exit({restoreFocus=true}={}){if(!focused)return;preserve(()=>{focused=false;details=media=false;if(snapshot)Object.assign(preferences,snapshot);snapshot=null;apply();});update();if(restoreFocus&&getContext().available)focusButton.focus();}
 function update(){const context=getContext();if(onBoard!==context.board){onBoard=context.board;boardNavigationOpen=false;boardDetailsOpen=dockPinned;apply();}if(focused&&!context.available)exit({restoreFocus:false});if(!body.classList.contains('media-viewer-open')){media=false;if(body.classList.contains('focus-media-visible'))body.classList.remove('focus-media-visible');}focusButton.disabled=options.disabled=!context.available;selectionOption.disabled=!context.available||!canFitSelection();fit.hidden=connectButton.hidden=!context.board;detailsButton.hidden=context.board;detailsButton.disabled=!context.hasSelection;fit.disabled=!canFitSelection();label.textContent=context.label||'';save.textContent=document.querySelector('#save-status').textContent;save.classList.toggle('unsaved',document.querySelector('#save-status').classList.contains('unsaved'));if(!context.available&&menuOpen)showMenu(false);restore.textContent=body.classList.contains('media-viewer-open')?'‹ Media':'‹ Details';restore.setAttribute('aria-label',body.classList.contains('media-viewer-open')?'Show media viewer':'Show details panel');}
 leftResize.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();resize={width:preferences.leftWidth,x:e.clientX};leftResize.setPointerCapture(e.pointerId);};leftResize.onpointermove=e=>{if(!resize)return;preserve(()=>{preferences.leftWidth=clamp(resize.width+e.clientX-resize.x);apply();});};leftResize.onpointerup=()=>{if(resize){resize=null;persist();}};leftResize.onpointercancel=()=>{if(resize){const original=resize.width;resize=null;preserve(()=>{preferences.leftWidth=original;apply();});}};
 leftResize.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();preserve(()=>{preferences.leftWidth=clamp(preferences.leftWidth+(e.key==='ArrowLeft'?-10:10));persist();apply();});}};
 function dismissNavigation(){if(boardNavigationOpen){boardNavigationOpen=false;apply();}}
 document.addEventListener('pointerdown',e=>{
  if(onBoard&&boardNavigationOpen&&!sidebar.contains(e.target)&&!workspaceButton.contains(e.target))dismissNavigation();
 },true);
 sidebar.addEventListener('click',e=>{
  if(onBoard&&e.target.closest('[data-panel], [data-folder-board], [data-bookmark], [data-jump]'))dismissNavigation();
 });
 sidebar.addEventListener('change',e=>{if(onBoard&&e.target.id==='board-select')dismissNavigation();});
 document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!onBoard||focused||menuOpen||
   document.querySelector('dialog[open],.board-tool-popover:popover-open,#add-card-popover:not([hidden]),#board-context-menu:not([hidden])'))return;
  if(boardNavigationOpen){
   e.preventDefault();e.stopPropagation();dismissNavigation();workspaceButton.focus();
  }else if(boardDetailsOpen&&getComputedStyle(shell).position==='absolute'&&!body.classList.contains('media-viewer-open')&&shell.contains(e.target)){
   e.preventDefault();e.stopPropagation();toggleRight();
  }
 },true);
 document.addEventListener('pointerdown',e=>{if(menuOpen&&!menu.contains(e.target)&&!entry.contains(e.target))showMenu(false);},true);
 menu.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();showMenu(false);options.focus();}else if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();const items=[workspaceOption,selectionOption].filter(b=>!b.disabled),at=items.indexOf(document.activeElement);items[e.key==='Home'?0:e.key==='End'?items.length-1:(at+(e.key==='ArrowUp'?items.length-1:1))%items.length]?.focus();}};
 new MutationObserver(update).observe(document.querySelector('#save-status'),{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 new MutationObserver(()=>{update();if(onBoard){const visible=body.classList.contains('media-viewer-open');restore.hidden=focused||!visible||boardMediaOpen;}}).observe(body,{attributes:true,attributeFilter:['class']});
 apply();update();return {addButton:add,railAddButton:railAdd,enter,exit,update,showRight,showMedia,get isFocused(){return focused;}};
}
