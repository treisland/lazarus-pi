import {playDeskEvent} from './desk-audio.mjs';
import {fitCamera} from './board-actions-model.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function mountBoardNavigation({host,getItems,getSelection,getCamera,setCamera,moveCamera,getContext,onJump,onReturn}){
 let previous=null,fittedSelection=null,frame=0,lastContext='',open=localStorage.getItem('th-board-minimap')==='true',autoCollapsed=false,gesture=null;
 const fit=el('button','Fit selection'),back=el('button','Return view');fit.id='fit-selection';fit.setAttribute('aria-keyshortcuts','F');fit.title='Fit selected cards (F)';back.id='return-board-view';back.setAttribute('aria-keyshortcuts','R');back.title='Return to the previous board view (R)';host.querySelector('.zoom-controls').prepend(fit,back);
 const map=el('aside');map.id='board-minimap';map.setAttribute('aria-label','Board overview');const toggle=el('button','▧ Board overview');toggle.setAttribute('aria-expanded',String(open));const body=el('div'),svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 220 150');svg.setAttribute('role','group');svg.setAttribute('tabindex','0');svg.setAttribute('aria-label','Board minimap. Click to focus; drag the viewport rectangle to pan. Arrow keys pan the board; Fit board and Fit selection frame evidence.');body.append(svg);map.append(toggle,body);host.append(map);
 function applyOpen(){body.hidden=!open;toggle.setAttribute('aria-expanded',String(open));host.classList.toggle('minimap-open',open);schedule();}toggle.onclick=()=>{open=!open;autoCollapsed=false;localStorage.setItem('th-board-minimap',String(open));applyOpen();};
 function syncContext(){const context=getContext();if(context!==lastContext){previous=fittedSelection=null;lastContext=context;itemsDirty=shapesDirty=true;}}
 function fitItems(ids,{toggle=false,extraBounds=[],ifNeeded=false,availableWidth}={}){
  syncContext();
  const items=getItems().filter(item=>ids.has(item.id));
  const key=items.map(item=>item.id).sort().join(',');
  if(toggle&&previous&&(!key||key===fittedSelection)){returnView();return;}
  const rect=host.getBoundingClientRect(),width=availableWidth??rect.width,current=getCamera();
  if(ifNeeded&&items.length===1&&!extraBounds.length){
   const [item]=items,{x,y,zoom}=current;
   if(x+item.x*zoom>=0&&y+item.y*zoom>=0&&x+(item.x+item.width)*zoom<=width&&y+(item.y+item.height)*zoom<=rect.height)return;
  }
  const next=fitCamera([...items,...extraBounds],width,rect.height);
  if(!next)return;
  const changed=Math.abs(next.x-current.x)>1e-6||Math.abs(next.y-current.y)>1e-6||Math.abs(next.zoom-current.zoom)>1e-8;
  if(toggle)previous??={...current};
  else if(changed)previous={...current};
  fittedSelection=key;
  if(changed){moveCamera(next);playDeskEvent('board.view.adjusted');}
  schedule();
 }
 function fitSelection(options){fitItems(new Set(getSelection()),options);}
 function returnView(){
  syncContext();
  if(!previous)return;
  const next=previous;
  previous=fittedSelection=null;
  const current=getCamera();
  moveCamera(next);
  if(Math.abs(next.x-current.x)>1e-6||Math.abs(next.y-current.y)>1e-6||Math.abs(next.zoom-current.zoom)>1e-8)playDeskEvent('board.view.adjusted');
  onReturn();schedule();
 }
 fit.onclick=()=>fitSelection();back.onclick=returnView;
 let geometry=null,cachedItems=[],itemsDirty=true,shapesDirty=true,viewportRect=null;
 function updateRect(node,c){const {left,top,scale,offsetX,offsetY}=geometry;for(const [key,value]of Object.entries({x:(c.x-left)*scale+offsetX,y:(c.y-top)*scale+offsetY,width:Math.max(2,c.width*scale),height:Math.max(2,c.height*scale)}))node.setAttribute(key,value);}
 function render(){
  frame=0;syncContext();
  if(itemsDirty){cachedItems=getItems();itemsDirty=false;}
  const selected=new Set(getSelection());fit.disabled=!cachedItems.some(c=>selected.has(c.id));back.disabled=!previous;applyVisibility();if(!open||!host.clientWidth||!host.clientHeight)return;
  const camera=getCamera(),view={x:-camera.x/camera.zoom,y:-camera.y/camera.zoom,width:host.clientWidth/camera.zoom,height:host.clientHeight/camera.zoom};
  if(shapesDirty||!geometry){const bounds=[...cachedItems,view],left=Math.min(...bounds.map(c=>c.x))-30,top=Math.min(...bounds.map(c=>c.y))-30,right=Math.max(...bounds.map(c=>c.x+c.width))+30,bottom=Math.max(...bounds.map(c=>c.y+c.height))+30,scale=Math.min(220/(right-left),150/(bottom-top));geometry={left,top,scale,offsetX:(220-(right-left)*scale)/2,offsetY:(150-(bottom-top)*scale)/2};svg.replaceChildren();
   for(const c of cachedItems){const n=document.createElementNS(svg.namespaceURI,'rect');n.setAttribute('class',selected.has(c.id)?'minimap-item selected':'minimap-item');updateRect(n,c);svg.append(n);}
   viewportRect=document.createElementNS(svg.namespaceURI,'rect');viewportRect.setAttribute('class','minimap-viewport');svg.append(viewportRect);shapesDirty=false;
  }
  updateRect(viewportRect,view);
 }
 function applyVisibility(){body.hidden=!open;}
 function schedule(contentChanged=false){if(contentChanged)itemsDirty=shapesDirty=true;if(!frame)frame=requestAnimationFrame(render);}
 function point(e){const r=svg.getBoundingClientRect();return {x:(e.clientX-r.left)*220/r.width,y:(e.clientY-r.top)*150/r.height};}
 svg.onpointerdown=e=>{if(e.button!==0||!geometry)return;e.preventDefault();e.stopPropagation();const p=point(e),camera=getCamera();previous={...camera};gesture={start:p,camera:{...camera},geometry:{...geometry},rectangle:e.target.classList.contains('minimap-viewport')};svg.setPointerCapture(e.pointerId);if(!gesture.rectangle){const x=(p.x-geometry.offsetX)/geometry.scale+geometry.left,y=(p.y-geometry.offsetY)/geometry.scale+geometry.top;onJump({...camera,x:host.clientWidth/2-x*camera.zoom,y:host.clientHeight/2-y*camera.zoom});schedule();}};
 svg.onpointermove=e=>{if(!gesture?.rectangle)return;const p=point(e),{camera,geometry}=gesture;setCamera({...camera,x:camera.x-(p.x-gesture.start.x)/geometry.scale*camera.zoom,y:camera.y-(p.y-gesture.start.y)/geometry.scale*camera.zoom});schedule();};svg.onpointerup=()=>{gesture=null;shapesDirty=true;schedule();};svg.onpointercancel=()=>{if(gesture)setCamera(gesture.camera);gesture=null;schedule();};
 svg.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();const camera=getCamera(),step=e.shiftKey?120:40;if(!previous)previous={...camera};setCamera({...camera,x:camera.x+(e.key==='ArrowLeft'?step:e.key==='ArrowRight'?-step:0),y:camera.y+(e.key==='ArrowUp'?step:e.key==='ArrowDown'?-step:0)});schedule();};
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&gesture){e.preventDefault();e.stopImmediatePropagation();setCamera(gesture.camera);gesture=null;schedule();}},true);
 new ResizeObserver(()=>{shapesDirty=true;if(host.clientWidth>0&&host.clientWidth<600&&open){open=false;autoCollapsed=true;applyOpen();}else if(host.clientWidth>=600&&autoCollapsed&&localStorage.getItem('th-board-minimap')==='true'){open=true;autoCollapsed=false;applyOpen();}schedule();}).observe(host);applyOpen();
 return {schedule,fitItems,fitSelection,returnView,canReturn(){syncContext();return Boolean(previous);},toggleSelection:()=>fitSelection({toggle:true}),shiftOrigin(dx,dy){if(previous){previous.x+=dx;previous.y+=dy;}schedule();},reset:()=>{previous=fittedSelection=null;lastContext=getContext();schedule(true);}};
}
