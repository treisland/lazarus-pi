import {EVIDENCE_STATES,markEvidence} from './evidence-state.mjs';
import {isBranched} from './branching-connections.mjs';
import {entityImageSourceId} from './entity-images.mjs';
import {updateClaim} from './relationship-claims.mjs';
import {arrangeCards,stackedCards} from './board-actions-model.mjs';
import {CARD_PRESETS} from './card-appearance.mjs';
import {isYouTubePlaceholder} from './youtube-titles.mjs';
import {youtubeId} from './media-viewer.mjs';
import {safeLink} from './board-intake.mjs';
import {selectionSides} from './bulk-relationships.mjs';
import {CONNECTION_FIELDS,overrideConnection,resetConnectionProperty} from './connection-settings.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function mountBoardActions({host,previewCard,browseConnections,fitConnected,canFitConnected,getProject,getBoard,getSelection,select,mutate,openMedia,replaceMedia,attachMedia,locateOriginal,inspect,duplicate,remove,fitSelection,fitCardTitle,focusSelection,addBendHere,toast,openSharedClaim,convertImage,usePortrait,focusEntity,attachAudio,attachCardMedia,markSelection,canMarkSelection,branchActions,editBranchLabel,centerRadial,showInTimeline,fetchYouTubeTitle,fetchLinkPreview,openOriginalLink,bulkAction,useForCover,connectWithGumshoe,watchYouTube,researchLead,askWatson,addToWatson,onOpenMenu}){
 let menu=null,editor=null,origin=null,menuTrigger=null,lastLinkPointer=null,lastCardPointer=null,submenuHoverTimer=null;
 const resolve=id=>{const p=getProject(),c=p.cards.find(c=>c.id===id);return c?{...p.evidence.find(e=>e.id===c.evidenceId),...c}:null;};
 function focusOrigin(){const n=origin?.kind==='card'?host.querySelector('[data-card="'+origin.id+'"]'):host.querySelector('[data-connection="'+origin?.id+'"]');n?.focus({preventScroll:true});}
 function closeMenu(focus=true){clearTimeout(submenuHoverTimer);menu?.remove();menu=null;const trigger=menuTrigger;menuTrigger=null;trigger?.setAttribute('aria-expanded','false');if(focus){if(trigger?.getClientRects().length)trigger.focus({preventScroll:true});else focusOrigin();}}
 function closeEditor(focus=true){editor?.remove();editor=null;if(focus)focusOrigin();}
 function position(node,point){if(!node?.isConnected)return;const bounds=node.getBoundingClientRect();node.style.left=Math.max(8,Math.min(point.x,innerWidth-bounds.width-8))+'px';node.style.top=Math.max(8,Math.min(point.y,innerHeight-bounds.height-8))+'px';}
 function edit(id,kind,field,point){
  closeMenu(false);closeEditor(false);const p=getProject(),identity=p.id,item=kind==='card'?resolve(id):p.connections.find(c=>c.id===id);if(!item)return;if(kind==='connection'&&item.claimId){openSharedClaim(item.claimId);return;}if(kind==='connection'&&item.branchClaims){select(id,kind);editBranchLabel(item);return;}const scope=getSelection();if(scope.kind!==kind||scope.ids.length!==1||scope.ids[0]!==id)select(id,kind);origin={kind,id};
  editor=el('form',undefined,'board-inline-editor');editor.id='board-inline-editor';editor.setAttribute('role','dialog');editor.setAttribute('aria-label',field==='label'?'Edit connection label':field==='title'?'Edit card title':'Edit card content');const heading=el('strong',field==='label'?'Connection label':field==='title'?'Card title':'Card content'),input=el(field==='text'?'textarea':'input');input.setAttribute('aria-label',heading.textContent);input.value=item[field]||'';input.maxLength=field==='text'?20000:200;const help=el('small',field==='text'?'Ctrl+Enter to save · Escape to cancel':'Enter to save · Escape to cancel'),actions=el('div'),save=el('button','Save','primary'),cancel=el('button','Cancel');save.type='submit';cancel.type='button';cancel.onclick=()=>closeEditor();actions.append(save,cancel);editor.append(heading,input,help,actions);document.body.append(editor);const node=kind==='card'?host.querySelector('[data-card="'+id+'"]'):host.querySelector('[data-connection="'+id+'"]'),r=node?.getBoundingClientRect();position(editor,point||{x:(r?.left||100)+20,y:(r?.top||100)+45});
  editor.onsubmit=e=>{e.preventDefault();if(getProject().id!==identity){closeEditor();return;}const target=kind==='card'?getProject().evidence.find(e=>e.id===getProject().cards.find(c=>c.id===id)?.evidenceId):getProject().connections.find(c=>c.id===id);if(target&&target[field]!==input.value)mutate(()=>target[field]=input.value);closeEditor();};editor.onkeydown=e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();closeEditor();}else if(e.key==='Enter'&&(field!=='text'||e.ctrlKey||e.metaKey)){e.preventDefault();editor.requestSubmit();}else if(e.key==='Tab'){const nodes=[input,save,cancel],i=nodes.indexOf(document.activeElement);if(e.shiftKey&&i===0){e.preventDefault();cancel.focus();}else if(!e.shiftKey&&i===2){e.preventDefault();input.focus();}}};input.focus();input.select();
 }
 function show(kind,id,point,trigger=null){
  onOpenMenu();closeEditor(false);closeMenu(false);lastCardPointer=null;lastLinkPointer=null;const before=getSelection();if(before.kind!==kind||!before.ids.includes(id))select(id,kind);origin={kind,id};const selection=getSelection(),ids=selection.ids,p=getProject(),cards=ids.map(resolve).filter(Boolean),links=p.connections.filter(c=>ids.includes(c.id)),single=ids.length===1;
  menuTrigger=trigger;trigger?.setAttribute('aria-expanded','true');
  const sectionSelection=kind==='section'||kind==='board-items';
  const noun=kind==='card'?'card':kind==='connection'?'connection':ids.every(key=>p.sections.some(section=>section.id===key))?'section':'board item';
  menu=el('div',undefined,'board-context-menu');menu.id='board-context-menu';menu.setAttribute('role','menu');menu.setAttribute('aria-label',sectionSelection?'Selection actions':kind==='card'?'Card actions':'Connection actions');menu.append(el('small',trigger||!single?ids.length+' '+noun+(single?'':'s')+' selected':kind==='card'?cards[0]?.title:links[0]?.label||'Connection'));
  const add=(container,label,callback,{disabled=false,hint}={})=>{const b=el('button',label);b.type='button';b.setAttribute('role','menuitem');if(disabled){b.setAttribute('aria-disabled','true');b.title=hint||'Select one item to use this action.';}b.onclick=async e=>{e.stopPropagation();if(disabled)return;closeMenu();try{await callback();}catch(error){toast(error.message,true);}};(container.matches('details')?container.querySelector('.board-submenu'):container).append(b);return b;};
  function closeSubmenus(except=null){for(const d of menu.querySelectorAll(':scope > details'))if(d!==except){d.open=false;d.querySelector('summary').setAttribute('aria-expanded','false');}}
  function placeSubmenu(d){if(!d.open||!d.isConnected)return;const panel=d.querySelector('.board-submenu'),row=d.querySelector('summary').getBoundingClientRect(),root=menu.getBoundingClientRect(),bounds=panel.getBoundingClientRect(),right=root.right-1,left=root.left-bounds.width+1,opensLeft=right+bounds.width>innerWidth-8&&left>=8;panel.dataset.side=opensLeft?'left':'right';d.querySelector('summary').dataset.side=panel.dataset.side;panel.style.left=Math.max(8,Math.min(opensLeft?left:right,innerWidth-bounds.width-8))+'px';panel.style.top=Math.max(8,Math.min(row.top-5,innerHeight-bounds.height-8))+'px';}
  function openSubmenu(d,focus=false){clearTimeout(submenuHoverTimer);closeSubmenus(d);d.open=true;d.querySelector('summary').setAttribute('aria-expanded','true');placeSubmenu(d);if(focus)d.querySelector('.board-submenu button')?.focus();}
  const sub=label=>{const d=el('details'),s=el('summary',label),panel=el('div',undefined,'board-submenu');s.setAttribute('role','menuitem');s.setAttribute('aria-label',label);s.setAttribute('aria-haspopup','menu');s.setAttribute('aria-expanded','false');panel.setAttribute('role','menu');panel.setAttribute('aria-label',label+' options');d.append(s,panel);menu.append(d);s.onclick=e=>{e.preventDefault();openSubmenu(d);};s.onpointerenter=()=>{clearTimeout(submenuHoverTimer);if(menu.querySelector(':scope > details[open]')&&!d.open)submenuHoverTimer=setTimeout(()=>{if(d.isConnected)openSubmenu(d);},180);else openSubmenu(d);};return d;};
  function addRelationshipActions(){
   if(!bulkAction)return;
   const disabled=sectionSelection&&!selectionSides(p,getBoard(),kind,ids).length;
   const availability={disabled,hint:'Select a card or a section containing cards.'};
   add(menu,single?'Connect to…':'Connect selected…',()=>bulkAction(false),availability);
   add(menu,'Create claim…',()=>bulkAction(true),availability);
  }
  if(sectionSelection||(trigger&&kind==='card'))addRelationshipActions();
  if(kind==='card'){
   const overlap=stackedCards(p,getBoard()).filter(c=>point.x!==undefined&&(()=>{const n=host.querySelector('[data-card="'+c.id+'"]'),r=n?.getBoundingClientRect();return r&&point.x>=r.left&&point.x<=r.right&&point.y>=r.top&&point.y<=r.bottom;})()).reverse();if(overlap.length>1){const choices=sub('Select overlapping card');for(const c of overlap)add(choices,resolve(c.id).title||'Untitled card',()=>{select(c.id,'card');origin={kind:'card',id:c.id};focusOrigin();});}
   const separator=()=>{const line=el('hr');line.setAttribute('role','separator');menu.append(line);};
   const current=single?cards[0]:null;
   const media=current&&(entityImageSourceId(current)||current.sourceId);
   const source=p.sources.find(item=>item.id===media);
   const video=source&&youtubeId(source.url);
   const webLink=current?.type==='source'&&source?.kind==='url'&&!video&&safeLink(source.url);
   if(single){
    add(menu,'Show details',()=>inspect('details'));
    add(menu,'Preview card (P)',()=>previewCard(id));
    if(webLink)add(menu,'Open original',()=>openOriginalLink(webLink));
    else if(media)add(menu,'Open media / source',()=>openMedia(id));
    add(menu,'Edit title',()=>edit(id,kind,'title',point));
    add(menu,'Edit content',()=>edit(id,kind,'text',point));
    separator();
   }
   add(menu,'Fit selection',fitSelection);
   add(menu,'Focus selection',focusSelection);
   if(single){
    add(menu,'Browse connections',()=>browseConnections(id));
    add(menu,'Fit connected cards',()=>fitConnected(id),{disabled:!canFitConnected(id),hint:'This card has no visible linked cards.'});
    if(current?.type==='event')add(menu,'Show in Timeline',()=>showInTimeline(id));
   }

   separator();
   if(cards.length&&!document.body.hasAttribute('data-watson-disabled')){
    add(menu,single?'Ask Watson':'Ask Watson about '+cards.length+' cards',()=>askWatson(cards.map(card=>card.id)));
    if(addToWatson)add(menu,'Add to Watson context',()=>addToWatson(cards.map(card=>card.id)));
    add(menu,'Connect evidence with Watson',()=>connectWithGumshoe(id));
   }
   if(single&&current&&researchLead)add(menu,'Open-source research…',()=>researchLead(current));
   if(current?.type==='person')add(menu,'View associated evidence',()=>focusEntity(current.evidenceId));
   if(!trigger&&cards.length)addRelationshipActions();
   if(single){
    const mediaActions=sub('Source & media');
    add(mediaActions,'Attach image or video…',()=>attachCardMedia(current.evidenceId));
    add(mediaActions,'Attach audio…',()=>attachAudio(current.evidenceId));
    if(media){
     if(webLink)add(mediaActions,'Open media / source',()=>openMedia(id));
     add(mediaActions,'Replace media…',()=>replaceMedia(id));
     if(source?.linked)add(mediaActions,'Locate original…',()=>locateOriginal(source.id));
    }else if(['image','audio'].includes(current.type)||current.attributes?.mediaKind==='video'){
     add(mediaActions,'Attach media…',()=>attachMedia(id));
    }
    if(source&&(isYouTubePlaceholder(source)||current.type==='source'&&isYouTubePlaceholder(source,current.title))){
     add(mediaActions,'Fetch video title',()=>fetchYouTubeTitle(source.id));
    }
    if(video)add(mediaActions,'Watch for transcript',()=>watchYouTube(source));
    if(webLink){
     const preview=source.linkPreview?.url===source.url?source.linkPreview:null;
     add(mediaActions,preview?'Refresh preview':'Fetch link preview',()=>fetchLinkPreview(source));
     if(preview?.thumbnail){
      const evidence=p.evidence.find(item=>item.id===current.evidenceId);
      add(mediaActions,evidence.attributes.hideLinkThumbnail?'Show preview image':'Hide preview image',
       ()=>mutate(()=>{evidence.attributes.hideLinkThumbnail=!evidence.attributes.hideLinkThumbnail;}));
     }
    }
   }
   if(single&&cards[0]?.type==='image'&&p.sources.some(s=>s.id===cards[0].sourceId&&s.kind==='image')){const create=sub('Create entity from image');for(const [kind,title]of [['person','Person'],['organization','Organization'],['location','Place']])add(create,title,()=>convertImage(id,kind));add(menu,'Use as portrait for…',()=>usePortrait(id));}
   if(cards.length&&useForCover)add(menu,'Use for investigation cover…',()=>useForCover(ids));
   separator();
   const state=sub('State');for(const status of EVIDENCE_STATES)add(state,status,()=>mutate(()=>cards.forEach(c=>markEvidence(p.evidence.find(e=>e.id===c.evidenceId),{status}))));
   const appearance=sub('Appearance');for(const [name,color]of [['Ivory','#ffffff'],['Mint','#d7eadd'],['Gold','#f2e0ae'],['Rose','#edc6c0'],['Blue','#c7ddeb']])add(appearance,'Card color '+name,()=>mutate(()=>{for(const evidenceId of new Set(cards.map(c=>c.evidenceId)))p.evidence.find(e=>e.id===evidenceId).color=color;}));for(const [name,value]of Object.entries(CARD_PRESETS))add(appearance,name+' information',()=>mutate(()=>ids.forEach(id=>{const c=p.cards.find(c=>c.id===id);c.cardAppearance={...c.cardAppearance,...value};})));if(single)add(appearance,'More appearance…',()=>inspect('appearance'));
   const arrange=sub('Stacking');for(const [action,label]of [['forward','Bring forward'],['backward','Send backward'],['front','Bring to front'],['back','Send to back']])add(arrange,label,()=>{const copy=structuredClone(p);if(arrangeCards(copy,getBoard(),ids,action))mutate(()=>arrangeCards(p,getBoard(),ids,action));});
   if(single)add(menu,'Fit to title',()=>fitCardTitle(id));
   if(single)add(menu,'Center radial layout here',()=>centerRadial(id));
   add(menu,'Duplicate',()=>duplicate(ids));
   separator();
   add(menu,'Remove from board',()=>remove(ids,'card'));
  }else if(kind==='connection'){
   if(!document.body.hasAttribute('data-watson-disabled'))add(menu,'Re-evaluate with Watson',()=>connectWithGumshoe(id,true));
   add(menu,'Edit label',()=>edit(id,kind,'label',point),{disabled:!single});if(single)for(const branch of branchActions(links[0]))add(menu,branch.label,branch.action);if(!links.some(c=>c.branchClaims)){const type=sub('Relationship type');for(const [value,label]of [['','Plain connection'],['supports','Supports'],['contradicts','Contradicts'],['related','Related'],['reports','Reports'],['raises-question','Raises question']])add(type,label,()=>mutate(()=>links.forEach(c=>{if(c.claimId)updateClaim(p,c.claimId,{type:value||'Related to'});else if(value)c.relationshipType=value;else delete c.relationshipType;})));}
   const appearance=sub('Line appearance');for(const [value,label]of [['clean','Solid'],['thread','Curve'],['dashed','Dashed'],['dotted','Dotted'],['yarn','Yarn'],['elbow','Elbow']])add(appearance,label,()=>mutate(()=>links.forEach(c=>overrideConnection(p,c,'style',value))));for(const [name,color]of [['Mint','#247665'],['Red','#bd4545'],['Gold','#c29a36'],['Blue','#467dbb']])add(appearance,name,()=>mutate(()=>links.forEach(c=>overrideConnection(p,c,'color',color))));
   add(menu,'Add bend here',()=>addBendHere(id,point),{disabled:!single||isBranched(links[0])});add(menu,'Reverse direction',()=>mutate(()=>links.forEach(c=>{if(c.claimId){const claim=p.relationshipClaims.find(x=>x.id===c.claimId);updateClaim(p,c.claimId,{fromEvidenceId:claim.toEvidenceId,toEvidenceId:claim.fromEvidenceId});return;}for(const suffix of ['','Anchor','Point','Detail','Label']){const a=c['from'+suffix],b=c['to'+suffix];if(b===undefined)delete c['from'+suffix];else c['from'+suffix]=b;if(a===undefined)delete c['to'+suffix];else c['to'+suffix]=a;}if(isBranched(c)){[c.branches.from,c.branches.to]=[c.branches.to,c.branches.from];[c.branchFromSplit,c.branchToSplit]=[c.branchToSplit,c.branchFromSplit];}if(c.bends?.length){c.bends.reverse();c.bend={...c.bends[0]};}})),{disabled:links.some(c=>c.branchClaims)});add(menu,'Reset appearance',()=>mutate(()=>links.forEach(c=>CONNECTION_FIELDS.forEach(key=>resetConnectionProperty(p,c,key)))));add(menu,'Delete connection',()=>remove(ids,'connection'));
  }
  document.body.append(menu);position(menu,point);const menuRoot=menu;
  menu.addEventListener('scroll',()=>{for(const d of menuRoot.querySelectorAll(':scope > details[open]'))placeSubmenu(d);},true);
  menu.onpointerover=e=>{if(e.target.closest('.board-submenu')){clearTimeout(submenuHoverTimer);return;}const button=e.target.closest('button');if(button?.parentElement===menuRoot){clearTimeout(submenuHoverTimer);submenuHoverTimer=setTimeout(()=>{if(menuRoot.isConnected)closeSubmenus();},180);}};
  menu.onkeydown=e=>{clearTimeout(submenuHoverTimer);e.stopPropagation();const active=document.activeElement,panel=active.closest('.board-submenu'),d=active.closest('details'),scope=panel||menuRoot,items=[...scope.children].map(n=>n.tagName==='DETAILS'?n.querySelector('summary'):n).filter(n=>n.matches('button,summary')&&n.getClientRects().length),index=items.indexOf(active);
   if(e.key==='Escape'){e.preventDefault();const opened=panel?d:menuRoot.querySelector(':scope > details[open]');if(opened){opened.open=false;opened.querySelector('summary').setAttribute('aria-expanded','false');opened.querySelector('summary').focus();}else closeMenu();}
   else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?items.length-1:(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;if(!panel)closeSubmenus();items[next]?.focus();}
   else if(e.key==='ArrowRight'&&active.tagName==='SUMMARY'){e.preventDefault();openSubmenu(d,true);}
   else if(e.key==='ArrowLeft'&&panel){e.preventDefault();d.open=false;d.querySelector('summary').setAttribute('aria-expanded','false');d.querySelector('summary').focus();}
   else if(e.key==='Tab'){e.preventDefault();closeMenu();}
  };menu.querySelector(':scope > button, :scope > details > summary')?.focus();
 }
 const itemFor=target=>{const card=target.closest('[data-card]');if(card)return {kind:'card',id:card.dataset.card};const link=target.closest('[data-connection],[data-endpoint-connection],[data-branch-junction]');return link?{kind:'connection',id:link.dataset.connection||link.dataset.endpointConnection||link.dataset.branchJunction}:null;};
 host.addEventListener('contextmenu',e=>{if(e.target.closest('input,textarea,video,audio,iframe'))return;const item=itemFor(e.target);if(!item)return;e.preventDefault();e.stopPropagation();show(item.kind,item.id,{x:e.clientX,y:e.clientY});});
 host.addEventListener('pointerdown',e=>{if(e.button!==0||e.ctrlKey||e.metaKey||e.target.closest('button,input,textarea,video,audio,iframe,[data-endpoint],[data-pin],[data-resize],.card-media'))return;const item=itemFor(e.target);if(item?.kind!=='card'){lastCardPointer=null;return;}const field=e.target.closest('h3')?'title':'text',now=performance.now(),old=lastCardPointer;lastCardPointer={id:item.id,field,time:now,x:e.clientX,y:e.clientY};if(old?.id===item.id&&old.field===field&&now-old.time<500&&Math.hypot(e.clientX-old.x,e.clientY-old.y)<6){lastCardPointer=null;e.preventDefault();e.stopImmediatePropagation();edit(item.id,item.kind,field,{x:e.clientX,y:e.clientY});}},true);
 host.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button,[data-endpoint],[data-pin],[data-bend-connection],[data-branch-junction],input,textarea'))return;const item=itemFor(e.target);if(item?.kind!=='connection'){lastLinkPointer=null;return;}const now=performance.now(),old=lastLinkPointer;lastLinkPointer={id:item.id,time:now,x:e.clientX,y:e.clientY};if(old?.id===item.id&&now-old.time<500&&Math.hypot(e.clientX-old.x,e.clientY-old.y)<6){lastLinkPointer=null;e.preventDefault();e.stopImmediatePropagation();edit(item.id,item.kind,'label',{x:e.clientX,y:e.clientY});}},true);
 host.addEventListener('dblclick',e=>{if(e.target.closest('button,input,textarea,video,audio,iframe,[data-endpoint],[data-pin],[data-resize],[data-bend-connection],[data-branch-junction]'))return;const item=itemFor(e.target);if(!item)return;e.preventDefault();e.stopImmediatePropagation();if(item.kind==='connection')edit(item.id,item.kind,'label',{x:e.clientX,y:e.clientY});else if(e.target.closest('h3'))edit(item.id,item.kind,'title',{x:e.clientX,y:e.clientY});else if(e.target.closest('.card-media'))openMedia(item.id);else edit(item.id,item.kind,'text',{x:e.clientX,y:e.clientY});},true);
 host.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,video,audio,iframe'))return;const item=itemFor(e.target);if(!item)return;if(e.key==='ContextMenu'||e.shiftKey&&e.key==='F10'){e.preventDefault();e.stopPropagation();const r=e.target.getBoundingClientRect();show(item.kind,item.id,{x:r.left+20,y:r.top+20});}else if(e.key==='F2'){e.preventDefault();e.stopPropagation();edit(item.id,item.kind,item.kind==='card'?'title':'label');}});
 document.addEventListener('pointerdown',e=>{if(!host.contains(e.target)){lastCardPointer=null;lastLinkPointer=null;}if(e.target.closest('[data-card-menu],[data-selection-menu]')){e.stopPropagation();return;}if(menu&&!menu.contains(e.target))closeMenu(false);if(editor&&!editor.contains(e.target))closeEditor(false);},true);
 document.addEventListener('click',e=>{const b=e.target.closest('[data-card-menu],[data-selection-menu]');if(!b)return;e.preventDefault();e.stopPropagation();if(menuTrigger===b){closeMenu();return;}const selection=getSelection(),id=b.dataset.cardMenu||selection.ids[0],kind=b.dataset.cardMenu?'card':selection.kind;if(!id||b.disabled)return;const r=b.getBoundingClientRect();show(kind,id,{x:r.left,y:r.bottom+4},b.hasAttribute('data-selection-menu')?b:null);},true);
 window.addEventListener('resize',()=>closeMenu(false));
 const triggers=['board-selection-actions','focus-selection-actions'].map(id=>{
  const trigger=el('button','Selection');trigger.id=id;trigger.type='button';trigger.dataset.selectionMenu='';
  trigger.setAttribute('aria-haspopup','menu');trigger.setAttribute('aria-expanded','false');
  return trigger;
 });
 const [trigger,focusTrigger]=triggers;
 document.querySelector('#connect').after(trigger);
 document.querySelector('#focus-toolbar [aria-label="Connect evidence"]').after(focusTrigger);
 const markButton=el('button','Mark as evidence…');
 markButton.id='board-mark-evidence';
 markButton.type='button';
 markButton.setAttribute('aria-keyshortcuts','M');
 markButton.onclick=markSelection;
 host.querySelector('.zoom-controls').append(markButton);
 function refresh(){
  const {kind,ids}=getSelection();
  for(const button of triggers){
   button.disabled=!ids.length||!['card','connection','section','board-items'].includes(kind);
   button.textContent=ids.length>1&&!button.disabled?'Selection ('+ids.length+')':'Selection';
  }
  focusTrigger.hidden=!document.body.classList.contains('canvas-first');
  markButton.hidden=!canMarkSelection();
 }
 function rememberDisclosure(node,key){const storage='th-card-group-'+key;node.open=localStorage.getItem(storage)==='true';node.querySelector(':scope > summary')?.addEventListener('click',()=>localStorage.setItem(storage,String(!node.open)));node.ontoggle=()=>{if(node.isConnected)localStorage.setItem(storage,String(node.open));};}
 function decorateInspector(root){const s=getSelection();if(s.kind!=='card'||s.ids.length!==1)return;const c=resolve(s.ids[0]),panel=root.querySelector('#dossier-panel-details');if(!panel)return;const editButton=el('button','Edit content on board');editButton.type='button';editButton.dataset.editBoardContent=c.id;editButton.onclick=()=>edit(c.id,'card','text');panel.prepend(editButton);if(c.sourceId){const replace=el('button','Replace media…');replace.type='button';replace.onclick=()=>replaceMedia(c.id);panel.prepend(replace);}else if(['image','audio'].includes(c.type)||c.attributes?.mediaKind==='video'){const attach=el('button','Attach media…');attach.type='button';attach.onclick=()=>attachMedia(c.id);panel.prepend(attach);}const review=c.attributes?.mediaReplacementReview;if(review){const notice=el('details',undefined,'media-replacement-review');notice.open=true;notice.append(el('summary','Media replacement — review needed'),el('p','Original source retained. Review timestamps, detail pins, crops and audience approval before reusing them.'));if(review.ranges)notice.append(el('p','Previous range: '+review.ranges.start+'–'+review.ranges.end+' seconds'));if(review.detailPins?.length){notice.append(el('p',review.detailPins.length+' detail pins were detached to card edges. Review them against the replacement:'));for(const pin of review.detailPins){const c=getProject().connections.find(c=>c.id===pin.connectionId);if(!c)continue;const b=el('button','Review '+(c.label||'connection')+' · '+pin.end+' at '+Math.round(pin.point.x*100)+'%, '+Math.round(pin.point.y*100)+'%');b.type='button';b.onclick=()=>select(c.id,'connection');notice.append(b);}}if(review.savedDetailPins?.length){const saved=el('details');saved.append(el('summary','Saved story detail pins · '+review.savedDetailPins.length));for(const pin of review.savedDetailPins){const view=getProject().views.find(v=>v.id===pin.viewId);saved.append(el('p',(view?.title||'Saved view')+' · '+pin.end+' at '+Math.round(pin.point.x*100)+'%, '+Math.round(pin.point.y*100)+'%. Review the saved composition against the replacement.'));}notice.append(saved);}if(review.crops?.length)notice.append(el('p',review.crops.length+' placement crops were reset.'));if(review.previousSourceId){const original=el('button','Inspect original source');original.type='button';original.onclick=()=>{select(review.previousSourceId,'source');};notice.append(original);}const done=el('button','Mark reviewed');done.type='button';done.onclick=()=>mutate(()=>delete getProject().evidence.find(e=>e.id===c.evidenceId).attributes.mediaReplacementReview);notice.append(done);panel.prepend(notice);}
  for(const [key,selector,title]of [['privacy','.dossier-privacy','Privacy & presentation'],['source','.dossier-source-card','Source details']]){const node=panel.querySelector(selector);if(!node)continue;if(key==='privacy'){rememberDisclosure(node,key);}else{const group=el('details',undefined,'card-secondary-group');group.append(el('summary',title));node.before(group);group.append(node);rememberDisclosure(group,key);}}
  for(const [key,node,title]of [['tags',panel.querySelector('.tag-editor'),'Tags · '+(c.tagIds?.length||0)],['citations',[...panel.querySelectorAll('.inspector-block')].find(n=>n.querySelector('[data-action=cite]')),'Source references · '+c.citations.length]]){if(!node)continue;const group=el('details',undefined,'card-secondary-group');group.append(el('summary',title));node.before(group);group.append(node);rememberDisclosure(group,key);}
  const appearance=root.querySelector('#dossier-panel-appearance');for(const [key,selector,title]of [['typography','.card-typography','Typography & information'],['media-fit','.media-fit-controls','Media sizing & crop']]){const node=appearance?.querySelector(selector);if(node){const group=el('details',undefined,'card-secondary-group');group.append(el('summary',title));node.before(group);group.append(node);rememberDisclosure(group,key);}}
 }
 return {edit,show,decorateInspector,dismissMenu:()=>closeMenu(false),refresh,close:()=>{closeMenu(false);closeEditor(false);}};
}
