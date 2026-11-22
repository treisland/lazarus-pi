import {photoEntity,entityImageSourceId} from './entity-images.mjs';
import {youtubeId} from './media-viewer.mjs';
export const MEDIA_FITS=['fit','fill','actual'];
export function mediaSettings(card){return {mode:card.mediaFit?.mode||'fit',x:card.mediaFit?.x??.5,y:card.mediaFit?.y??.5};}
export function validateMediaFit(value){if(value===undefined)return;if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!['mode','x','y'].includes(k))||!MEDIA_FITS.includes(value.mode)||!['x','y'].every(k=>Number.isFinite(value[k])&&value[k]>=0&&value[k]<=1))throw Error('Invalid media fit settings.');}
// Initial sizing reserves space for the card title, status and citation footer.
export function fitNewImagePlacement(placement,size){
 const {width,height}=size||{};
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return placement;
 const scale=Math.min((Math.min(360,Math.max(280,placement.width))-24)/width,320/height);
 placement.width=Math.round(Math.max(160,width*scale+24));
 placement.height=Math.round(Math.max(150,height*scale+92));
 placement.mediaFit={mode:'fit',x:.5,y:.5};
 return placement;
}
// Coordinates refer to the original media, even when a crop hides part of it.
export function mediaRect(width,height,naturalWidth,naturalHeight,settings={mode:'fit',x:.5,y:.5}){
 const scale=settings.mode==='actual'?1:Math[settings.mode==='fill'?'max':'min'](width/naturalWidth,height/naturalHeight),w=naturalWidth*scale,h=naturalHeight*scale;
 return {x:(width-w)*settings.x||0,y:(height-h)*settings.y||0,width:w,height:h};
}
export function applyMediaFit(slot,card){const fit=mediaSettings(card);slot.classList.add('fitted-media');slot.dataset.mediaFit=fit.mode;slot.style.setProperty('--media-object-fit',fit.mode==='fill'?'cover':fit.mode==='actual'?'none':'contain');slot.style.setProperty('--media-position',fit.x*100+'% '+fit.y*100+'%');slot.currentFit=fit;const update=()=>{const screen=slot.querySelector('.youtube-card-screen'),frame=screen?.querySelector('iframe');if(!frame)return;const r=mediaRect(screen.clientWidth,screen.clientHeight,640,360,slot.currentFit);Object.assign(frame.style,{inset:'auto',left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px',maxWidth:'none'});};if(slot.classList.contains('youtube-card-media')&&!slot.fitObserver){slot.fitObserver=new ResizeObserver(update);slot.fitObserver.observe(slot);slot.fitMutation=new MutationObserver(update);slot.fitMutation.observe(slot,{childList:true,subtree:true});}update();}
const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
export function createMediaFitUI({getProject,mutate,renderBoard,toast}){
 let editing=null,overlay=null;
 const placement=id=>getProject().cards.find(c=>c.id===id),slot=id=>document.querySelector('[data-media-slot="'+id+'"]');
 function stop(){if(editing){const host=slot(editing),c=placement(editing);if(host&&c)applyMediaFit(host,c);}overlay?.remove();overlay=null;editing=null;}
 document.addEventListener('keydown',e=>{if(editing&&e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();stop();}},true);
 function dimensions(id){const host=slot(id),media=host?.querySelector('img,video'),youtube=host?.classList.contains('youtube-card-media');return {host,media,width:youtube?640:media?.naturalWidth||media?.videoWidth,height:youtube?360:media?.naturalHeight||media?.videoHeight};}
 function commit(id,value){const c=placement(id);if(!c)return;const before=mediaSettings(c);if(before.mode===value.mode&&before.x===value.x&&before.y===value.y)return;mutate(()=>c.mediaFit=value,{render:false});renderBoard();for(const input of document.querySelectorAll('[data-media-position]'))input.value=value[input.dataset.mediaPosition]*100;}
 function adjust(id){stop();const c=placement(id),{host,media,width,height}=dimensions(id);if(!c||!width||!height||media?.tagName==='IFRAME'){toast('Wait for the local image or video preview to load.',true);return;}editing=id;overlay=el('div','Drag to position · Esc to finish');overlay.className='media-crop-overlay';overlay.tabIndex=0;overlay.setAttribute('role','group');overlay.setAttribute('aria-label','Adjust media crop. Arrow keys move the crop; Escape finishes.');host.append(overlay);overlay.focus();let drag=null;
 const preview=value=>{applyMediaFit(host,{mediaFit:value});};
 overlay.onpointerdown=e=>{e.stopPropagation();e.preventDefault();overlay.setPointerCapture(e.pointerId);const fit=mediaSettings(c),r=media.getBoundingClientRect(),zoom=r.width/media.clientWidth,geometry=mediaRect(media.clientWidth,media.clientHeight,width,height,fit);drag={startX:e.clientX,startY:e.clientY,fit,zoom,geometry,value:fit};};
 overlay.onpointermove=e=>{if(!drag)return;e.stopPropagation();const clamp=n=>Math.max(0,Math.min(1,n)),dx=media.clientWidth-drag.geometry.width,dy=media.clientHeight-drag.geometry.height;drag.value={...drag.fit,x:Math.abs(dx)>1?clamp(drag.fit.x+(e.clientX-drag.startX)/drag.zoom/dx):drag.fit.x,y:Math.abs(dy)>1?clamp(drag.fit.y+(e.clientY-drag.startY)/drag.zoom/dy):drag.fit.y};preview(drag.value);};
 overlay.onpointerup=e=>{if(!drag)return;e.stopPropagation();const value=drag.value;drag=null;commit(id,value);};
 overlay.onpointercancel=e=>{e.stopPropagation();drag=null;preview(mediaSettings(c));};
 overlay.onkeydown=e=>{if(e.key==='Escape'){e.stopPropagation();stop();return;}if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();const fit=mediaSettings(c),axis=['ArrowLeft','ArrowRight'].includes(e.key)?'x':'y';fit[axis]=Math.max(0,Math.min(1,fit[axis]+(['ArrowLeft','ArrowUp'].includes(e.key)?-.02:.02)));commit(id,fit);};
 }
 function decorate(host,card){if(editing&&editing!==card?.id)stop();if(!card||card.mediaAttachments?.length||card.type==='person'&&!photoEntity(card))return;const source=getProject().sources.find(s=>s.id===(photoEntity(card)?entityImageSourceId(card):card.sourceId));if(!['image','video','document'].includes(source?.kind)&&!youtubeId(source?.url))return;if(source?.kind==='document'&&!slot(card.id)?.querySelector('img')&&!/\.pdf$/i.test(source.asset||source.fileName||source.title))return;const panel=host.querySelector('#dossier-panel-appearance');if(!panel)return;const section=el('section');section.className='media-fit-controls';section.append(el('h3','Media fit'));const label=el('label','Sizing'),select=el('select');select.setAttribute('aria-label','Media fit');for(const [value,name]of [['fit','Fit — show all'],['fill','Fill — crop to frame'],['actual','Actual size']]){const option=el('option',name);option.value=value;select.append(option);}select.value=mediaSettings(card).mode;select.onchange=()=>{stop();commit(card.id,{...mediaSettings(placement(card.id)),mode:select.value});renderControls();};label.append(select);section.append(label);const positions=[];for(const [axis,name]of [['x','Horizontal crop position'],['y','Vertical crop position']]){const positionLabel=el('label',name),input=el('input');input.type='range';input.min='0';input.max='100';input.step='1';input.dataset.mediaPosition=axis;input.setAttribute('aria-label',name);input.value=mediaSettings(card)[axis]*100;input.onchange=()=>commit(card.id,{...mediaSettings(placement(card.id)),[axis]:Number(input.value)/100});positionLabel.append(input);section.append(positionLabel);positions.push(input);}
 const crop=el('button','Adjust crop on board'),reset=el('button','Reset position'),resize=el('button','Fit card to media'),help=el('p','Saved for this board placement. Originals stay unchanged.');crop.type=reset.type=resize.type='button';help.className='inspector-help';crop.onclick=()=>adjust(card.id);reset.onclick=()=>{stop();commit(card.id,{...mediaSettings(placement(card.id)),x:.5,y:.5});};resize.onclick=()=>{stop();const c=placement(card.id),{host:mediaSlot,width,height}=dimensions(card.id);if(!width||!height||!mediaSlot){toast('Wait for the local image or video preview to load.',true);return;}const outer=mediaSlot.closest('[data-card]'),zoom=outer.getBoundingClientRect().width/c.width,box=mediaSlot.getBoundingClientRect(),chrome=Math.max(0,c.height-box.height/zoom),horizontal=Math.max(0,c.width-box.width/zoom);let w=c.width,h=(w-horizontal)*height/width+chrome;if(h>1200){h=1200;w=(h-chrome)*width/height+horizontal;}w=Math.max(160,Math.min(1200,w));h=Math.max(120,Math.min(1200,(w-horizontal)*height/width+chrome));mutate(()=>{c.width=Math.round(w);c.height=Math.round(h);c.mediaFit={mode:'fit',x:.5,y:.5};});};section.append(crop,reset,resize,help);panel.prepend(section);function renderControls(){for(const input of positions)input.disabled=mediaSettings(placement(card.id)).mode!=='fill';crop.disabled=mediaSettings(placement(card.id)).mode!=='fill'||!!youtubeId(source?.url);}renderControls();}
 function decorateAttachments(host,card){
  const panel=host.querySelector('#dossier-panel-appearance');
  if(!panel||!placement(card?.id))return;
  for(const attachment of card.mediaAttachments?.slice(-1)||[]){
   const source=getProject().sources.find(item=>item.id===attachment.sourceId);
   const youtube=!!youtubeId(source?.url);
   if(!youtube&&!['image','video'].includes(source?.kind))continue;
   const read=()=>mediaSettings({mediaFit:placement(card.id)?.attachmentMediaFit?.[attachment.id]});
   const section=el('section');section.className='media-fit-controls';
   section.append(el('h3','Media fit · '+source.title));
   const label=el('label','Sizing'),select=el('select');
   select.setAttribute('aria-label','Attachment media fit · '+source.title);
   const choices=[['fit','Fit — show all'],['fill','Fill — crop to frame']];
   if(!youtube)choices.push(['actual','Actual size']);
   for(const [value,name] of choices){
    const option=el('option',name);option.value=value;select.append(option);
   }
   select.value=read().mode;
   label.append(select);section.append(label);
   const positions=[];
   const commit=value=>{
    const cardPlacement=placement(card.id);
    if(!cardPlacement)return;
    mutate(()=>{
     cardPlacement.attachmentMediaFit??={};
     cardPlacement.attachmentMediaFit[attachment.id]=value;
    },{render:false});
    renderBoard();
    for(const [axis,input] of positions){
     input.value=value[axis]*100;
     input.disabled=value.mode==='fit';
    }
   };
   for(const [axis,text] of [['x','Horizontal crop position'],['y','Vertical crop position']]){
    const positionLabel=el('label',text),input=el('input');
    input.type='range';input.min='0';input.max='100';input.step='1';
    input.setAttribute('aria-label',text+' · '+source.title);
    input.value=read()[axis]*100;input.disabled=read().mode==='fit';
    input.onchange=()=>commit({...read(),[axis]:Number(input.value)/100});
    positionLabel.append(input);section.append(positionLabel);positions.push([axis,input]);
   }
   select.onchange=()=>commit({...read(),mode:select.value});
   const reset=el('button','Reset position');reset.type='button';
   reset.onclick=()=>commit({...read(),x:.5,y:.5});section.append(reset);
   panel.prepend(section);
  }
 }
 return {decorate(host,card){decorate(host,card);decorateAttachments(host,card);},stop};
}

export function disposeMediaFits(node){for(const slot of node.querySelectorAll('[data-media-slot]')){slot.fitObserver?.disconnect();slot.fitMutation?.disconnect();}}
