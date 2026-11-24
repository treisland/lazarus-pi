import {playDeskEvent} from './desk-audio.mjs';
import {icon} from './icons.mjs';

const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const clamp=value=>Math.max(180,Math.min(360,Number(value)||190));
const panelDuration={open:250,close:190};
const panelEasing='cubic-bezier(.25,.8,.25,1)';
export function mountWorkspaceLayout({getContext,getCamera,setCamera,fitSelection,canFitSelection,connect,inspect,onOriginShift=()=>{}}){
 const body=document.body,workspace=document.querySelector('.workspace'),sidebar=workspace.querySelector('.sidebar'),inspector=document.querySelector('#inspector'),viewport=document.querySelector('#viewport');
 const world=viewport.querySelector('#world'),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
 let panelMotion,motionPage;
 const motionDisabled=()=>reducedMotion.matches||body.classList.contains('reduced');
 let saved;try{saved=JSON.parse(localStorage.getItem('th-workspace-panels'));}catch{}
 const preferences={leftCollapsed:saved?.leftCollapsed!==false,rightCollapsed:saved?.rightCollapsed??(saved?.boardDossierPinned!==true),leftWidth:clamp(saved?.leftWidth)};
 let focused=false,snapshot=null,details=false,media=false,menuOpen=false,resize=null;
 const button=(text,label,fn)=>{const b=el('button',text);b.type='button';b.setAttribute('aria-label',label);b.title=label;if(fn)b.onclick=fn;return b;};
 const leftHead=el('header',undefined,'sidebar-panel-header'),leftLabel=el('strong','Navigation'),leftToggle=button('‹','Collapse navigation',()=>toggleLeft());leftToggle.id='toggle-navigation';leftHead.append(leftLabel,leftToggle);sidebar.prepend(leftHead);
 const railAdd=button('＋','Add to board');railAdd.id='rail-add-evidence';sidebar.insertBefore(railAdd,leftHead.nextSibling);
 const shell=el('div',undefined,'inspector-shell'),rightHead=el('header',undefined,'inspector-panel-header'),rightToggle=button('›','Collapse right panel',()=>toggleRight());rightToggle.id='toggle-inspector';rightHead.append(el('strong','Details'),rightToggle);inspector.before(shell);shell.append(rightHead,inspector);
 leftToggle.innerHTML=icon('panelLeft');rightToggle.innerHTML=icon('panelRight');
 const restore=button('‹ Details','Show details panel',()=>toggleDetails());restore.id='restore-inspector';workspace.append(restore);
 const viewer=document.querySelector('#media-viewer');const viewerToggle=button('›','Collapse right panel',()=>toggleRight());viewerToggle.className='viewer-panel-collapse';viewer?.querySelector('header')?.append(viewerToggle);
 const leftResize=el('div',undefined,'navigation-resize');leftResize.tabIndex=0;leftResize.setAttribute('role','separator');leftResize.setAttribute('aria-label','Resize navigation');leftResize.setAttribute('aria-orientation','vertical');leftResize.setAttribute('aria-valuemin','180');leftResize.setAttribute('aria-valuemax','360');workspace.append(leftResize);
 const entry=el('span',undefined,'focus-entry'),focusButton=button('Focus','Focus workspace',()=>enter()),options=button('▾','Focus options',()=>showMenu(!menuOpen));focusButton.id='focus-workspace';options.id='focus-options-toggle';options.setAttribute('aria-haspopup','menu');options.setAttribute('aria-expanded','false');entry.append(focusButton,options);document.querySelector('#board-tools').append(entry);
 sidebar.id='workspace-navigation';
 const menu=el('div',undefined,'focus-options');menu.id='focus-options';menu.hidden=true;menu.setAttribute('role','menu');const workspaceOption=button('Focus workspace','Focus workspace',()=>enter()),selectionOption=button('Focus selection','Focus selection',()=>enter({selection:true}));selectionOption.id='focus-selection';for(const b of [workspaceOption,selectionOption])b.setAttribute('role','menuitem');menu.append(workspaceOption,selectionOption);document.body.append(menu);
 const toolbar=el('nav',undefined,'focus-toolbar');toolbar.id='focus-toolbar';toolbar.hidden=true;toolbar.setAttribute('aria-label','Focus controls');const detailsButton=button('Details','Show selected details',()=>{const wasOpen=details;inspect();if(!wasOpen&&details)playDeskEvent('workspace.panel.opened');});const exitButton=button('← Exit focus','Exit focus',()=>exit()),add=button('＋ Add to board','Add to board'),connectButton=button('⌁ Connect','Connect evidence',()=>connect()),fit=button('Fit selection','Fit selected cards',()=>fitSelection()),label=el('span',undefined,'focus-context'),save=el('span',undefined,'focus-save-status');save.setAttribute('role','status');connectButton.innerHTML=icon('link')+'<span>Connect</span>';toolbar.append(exitButton,label,add,connectButton,fit,detailsButton,save);document.body.append(toolbar);
 document.querySelector('#board-select').setAttribute('aria-label','Choose board');
 const navLabels=new Map([...sidebar.querySelectorAll('.nav-item')].map(b=>[b,(b.querySelector('span')?.textContent||b.textContent).trim()]));
 const navTooltip=el('div',undefined,'nav-rail-tooltip');
 navTooltip.popover='manual';
 navTooltip.setAttribute('aria-hidden','true');
 document.body.append(navTooltip);
 let tooltipOwner;
 function hideTooltip(owner){
  if(tooltipOwner!==owner)return;
  tooltipOwner=null;
  if(navTooltip.matches(':popover-open'))navTooltip.hidePopover();
 }
 for(const [item,label] of navLabels){
  const show=()=>{
   if(!preferences.leftCollapsed)return;
   tooltipOwner=item;
   const bounds=item.getBoundingClientRect();
   navTooltip.textContent=label;
   navTooltip.style.left=bounds.right+8+'px';
   navTooltip.style.top=bounds.top+bounds.height/2+'px';
   if(!navTooltip.matches(':popover-open'))navTooltip.showPopover();
  };
  item.addEventListener('focus',show);
  item.addEventListener('pointerenter',show);
  item.addEventListener('blur',()=>hideTooltip(item));
  item.addEventListener('pointerleave',()=>{if(document.activeElement!==item)hideTooltip(item);});
  item.addEventListener('click',()=>hideTooltip(item));
 }
 function persist(){localStorage.setItem('th-workspace-panels',JSON.stringify(preferences));}
 function preserve(change){const before=viewport.getBoundingClientRect(),camera={...getCamera()},visible=before.width>0&&before.height>0;change();const after=viewport.getBoundingClientRect();if(visible&&after.width>0&&after.height>0&&(before.left!==after.left||before.top!==after.top)){const dx=before.left-after.left,dy=before.top-after.top;onOriginShift(dx,dy);setCamera({...camera,x:camera.x+dx,y:camera.y+dy});}}
 function finishPanelMotion(){
  if(!panelMotion)return;
  for(const animation of panelMotion)animation.cancel();
  panelMotion=null;
  delete workspace.dataset.panelMotion;
  workspace.style.removeProperty('--panel-motion-details-width');
  shell.inert=false;
 }
 function startPanelMotion(target,duration,frames,counterFrames){
  const options={duration,easing:panelEasing};
  const animations=[target.animate(frames,options)];
  if(counterFrames)animations.push(world.animate(counterFrames,options));
  panelMotion=animations;
  motionPage=getContext().page;
  animations[0].onfinish=()=>{if(panelMotion===animations)finishPanelMotion();};
 }
 function animatePanel(side,opening,change){
  const context=getContext();
  const canAnimate=!motionDisabled()&&(side==='left'?context.board:
   context.details&&!body.classList.contains('media-viewer-open'));
  if(!canAnimate){finishPanelMotion();change();return;}
  const duration=opening?panelDuration.open:panelDuration.close;
  const evidenceOverlay=body.classList.contains('evidence-workspace-open')&&matchMedia('(max-width: 1000px)').matches;
  if(side==='right'&&(focused||evidenceOverlay)){
   const presentation=focused?'focus-details':'evidence-details';
   const from=panelMotion&&workspace.dataset.panelMotion===presentation?
    getComputedStyle(shell).transform:opening?'translateX(100%)':'translateX(0)';
   finishPanelMotion();
   change();
   workspace.dataset.panelMotion=presentation;
   shell.inert=!opening;
   startPanelMotion(shell,duration,[{transform:from},{transform:opening?'translateX(0)':'translateX(100%)'}]);
   return;
  }
  const from=getComputedStyle(workspace).gridTemplateColumns;
  const fromLeft=viewport.getBoundingClientRect().left;
  finishPanelMotion();
  const previous=getComputedStyle(workspace).gridTemplateColumns;
  change();
  const to=getComputedStyle(workspace).gridTemplateColumns;
  if(from===to)return;
  const offset=viewport.getBoundingClientRect().left-fromLeft;
  const trackWidth=(columns,index)=>parseFloat(columns.split(' ').at(index));
  const index=side==='left'?0:-1;
  const endWidth=trackWidth(to,index);
  const distance=Math.abs(endWidth-trackWidth(from,index));
  const fullDistance=Math.abs(endWidth-trackWidth(previous,index));
  const remaining=fullDistance?Math.max(45,duration*Math.min(1,distance/fullDistance)):duration;
  const detailsWidth=Math.max(trackWidth(from,-1),trackWidth(to,-1));
  workspace.dataset.panelMotion=detailsWidth>0?'dock-details':'dock';
  if(detailsWidth>0){
   workspace.style.setProperty('--panel-motion-details-width',detailsWidth+'px');
   shell.inert=preferences.rightCollapsed;
  }
  startPanelMotion(workspace,remaining,[{gridTemplateColumns:from},{gridTemplateColumns:to}],
   offset?[{translate:offset+'px 0px'},{translate:'0px 0px'}]:null);
 }
 // Pointer and wheel gestures use the committed canvas geometry.
 viewport.addEventListener('pointerdown',finishPanelMotion,true);
 viewport.addEventListener('wheel',finishPanelMotion,{capture:true,passive:true});
 reducedMotion.addEventListener('change',()=>{if(motionDisabled())finishPanelMotion();});
 window.addEventListener('resize',finishPanelMotion);
 function apply(){
  body.classList.toggle('navigation-collapsed',preferences.leftCollapsed);body.classList.toggle('inspector-collapsed',preferences.rightCollapsed);body.classList.toggle('workspace-focused',focused);body.classList.toggle('focus-details-visible',focused&&details);body.classList.toggle('focus-media-visible',focused&&media);
  document.documentElement.style.setProperty('--navigation-width',preferences.leftWidth+'px');leftResize.setAttribute('aria-valuenow',String(preferences.leftWidth));leftToggle.setAttribute('aria-label',preferences.leftCollapsed?'Expand navigation':'Collapse navigation');leftToggle.title=leftToggle.getAttribute('aria-label');leftToggle.setAttribute('aria-expanded',String(!preferences.leftCollapsed));leftToggle.setAttribute('aria-controls',sidebar.id);rightToggle.setAttribute('aria-expanded',String(!preferences.rightCollapsed));restore.hidden=focused||!preferences.rightCollapsed;restore.textContent=body.classList.contains('media-viewer-open')?'‹ Media':'‹ Details';restore.setAttribute('aria-label',body.classList.contains('media-viewer-open')?'Show media viewer':'Show details panel');
  for(const [b,text]of navLabels){if(preferences.leftCollapsed)b.removeAttribute('title');else b.title=text;if(preferences.leftCollapsed)b.setAttribute('aria-label',text);else b.removeAttribute('aria-label');}
  if(!preferences.leftCollapsed||focused)hideTooltip(tooltipOwner);
  toolbar.hidden=!focused;
 }
 function showMenu(value){menuOpen=value;menu.hidden=!value;options.setAttribute('aria-expanded',String(value));if(value){const r=options.getBoundingClientRect();menu.style.left=Math.max(8,Math.min(r.right-210,innerWidth-218))+'px';menu.style.top=Math.min(r.bottom+6,innerHeight-100)+'px';workspaceOption.focus();}}
 function toggleLeft(){
  if(focused)return;
  const opening=preferences.leftCollapsed;
  animatePanel('left',opening,()=>preserve(()=>{preferences.leftCollapsed=!opening;persist();apply();}));
  playDeskEvent(opening?'workspace.panel.opened':'workspace.panel.closed');leftToggle.focus();
 }
 function toggleRight({keepFocus=false}={}){
  const closing=focused||!preferences.rightCollapsed;
  const focusInside=shell.contains(document.activeElement);
  animatePanel('right',!closing,()=>preserve(()=>{if(focused){details=false;media=false;}else{preferences.rightCollapsed=closing;persist();}apply();}));
  playDeskEvent(closing?'workspace.panel.closed':'workspace.panel.opened');
  if(keepFocus&&focusInside)workspace.querySelector('#main').focus({preventScroll:true});
  if(!keepFocus){
   if(focused)(getContext().board?viewport:workspace.querySelector('#main')).focus({preventScroll:true});
   else if(preferences.rightCollapsed&&!focused)restore.focus();
  }
 }
 function toggleDetails({keepFocus=false}={}){
  if(!getContext().details)return;
  if(focused?details||media:!preferences.rightCollapsed){toggleRight({keepFocus});return;}
  const showingMedia=body.classList.contains('media-viewer-open');
  animatePanel('right',true,()=>{if(showingMedia)showMedia();else inspect();});
  playDeskEvent('workspace.panel.opened');
  if(!keepFocus)(showingMedia?viewerToggle:rightToggle).focus();
 }
 function showRight({animate=false}={}){
  const opening=focused?!details:preferences.rightCollapsed;
  const change=()=>preserve(()=>{if(focused){details=true;media=false;}else{preferences.rightCollapsed=false;persist();}apply();});
  if(animate&&opening){
   animatePanel('right',true,change);
   playDeskEvent('workspace.panel.opened');
  }else{
   finishPanelMotion();
   change();
  }
 }
 function showMedia(){finishPanelMotion();preserve(()=>{if(focused){media=true;details=false;}else{preferences.rightCollapsed=false;persist();}apply();});}
 function enter({selection=false}={}){if(!getContext().available||selection&&!canFitSelection())return;finishPanelMotion();showMenu(false);document.querySelector('.board-tool-popover:popover-open')?.hidePopover();document.activeElement?.blur();if(!focused){snapshot={...preferences};preserve(()=>{focused=true;details=false;media=false;apply();});}if(selection)fitSelection();update();exitButton.focus();}
 function exit({restoreFocus=true}={}){if(!focused)return;finishPanelMotion();preserve(()=>{focused=false;details=media=false;if(snapshot)Object.assign(preferences,snapshot);snapshot=null;apply();});update();if(restoreFocus&&getContext().available)focusButton.focus();}
 function update(){const context=getContext();if(panelMotion&&(motionPage!==context.page||motionDisabled()||(!context.board&&!context.details)))finishPanelMotion();restore.hidden=focused||!preferences.rightCollapsed||!context.details;if(focused&&!context.available)exit({restoreFocus:false});if(!body.classList.contains('media-viewer-open')){media=false;if(body.classList.contains('focus-media-visible'))body.classList.remove('focus-media-visible');}focusButton.disabled=options.disabled=!context.available;selectionOption.disabled=!context.available||!canFitSelection();fit.hidden=connectButton.hidden=!context.board;detailsButton.hidden=context.board;detailsButton.disabled=!context.hasSelection;fit.disabled=!canFitSelection();label.textContent=context.label||'';save.textContent=document.querySelector('#save-status').textContent;save.classList.toggle('unsaved',document.querySelector('#save-status').classList.contains('unsaved'));if(!context.available&&menuOpen)showMenu(false);restore.textContent=body.classList.contains('media-viewer-open')?'‹ Media':'‹ Details';restore.setAttribute('aria-label',body.classList.contains('media-viewer-open')?'Show media viewer':'Show details panel');}
 leftResize.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();resize={width:preferences.leftWidth,x:e.clientX};leftResize.setPointerCapture(e.pointerId);};leftResize.onpointermove=e=>{if(!resize)return;preserve(()=>{preferences.leftWidth=clamp(resize.width+e.clientX-resize.x);apply();});};leftResize.onpointerup=()=>{if(resize){resize=null;persist();}};leftResize.onpointercancel=()=>{if(resize){const original=resize.width;resize=null;preserve(()=>{preferences.leftWidth=original;apply();});}};
 leftResize.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();e.stopPropagation();preserve(()=>{preferences.leftWidth=clamp(preferences.leftWidth+(e.key==='ArrowLeft'?-10:10));persist();apply();});}};
 document.addEventListener('pointerdown',e=>{if(menuOpen&&!menu.contains(e.target)&&!entry.contains(e.target))showMenu(false);},true);
 menu.onkeydown=e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();showMenu(false);options.focus();}else if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){e.preventDefault();const items=[workspaceOption,selectionOption].filter(b=>!b.disabled),at=items.indexOf(document.activeElement);items[e.key==='Home'?0:e.key==='End'?items.length-1:(at+(e.key==='ArrowUp'?items.length-1:1))%items.length]?.focus();}};
 new MutationObserver(update).observe(document.querySelector('#save-status'),{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
 new MutationObserver(update).observe(body,{attributes:true,attributeFilter:['class']});
 function resetLayout(){
  finishPanelMotion();
  if(focused)exit({restoreFocus:false});
  preserve(()=>{
   Object.assign(preferences,{leftCollapsed:true,rightCollapsed:true,leftWidth:190});
   localStorage.removeItem('th-inspector-width');
   document.documentElement.style.removeProperty('--inspector-width');
   persist();apply();
  });
 }
 apply();update();return {addButton:add,railAddButton:railAdd,enter,exit,update,showRight,showMedia,toggleDetails,resetLayout,get isFocused(){return focused;}};
}
