import {applyCardAppearance,renderConnectionLabels,renderConnectionPin} from './appearance-render.mjs';
import {relationshipCertainty} from './people.mjs';
import {revealedCards,audienceBounds} from './presentation-model.mjs';
import {imageBounds} from './connectors.mjs';
import {branchAnchor, branchGeometry, branchLabelPoint, branchLayoutData, connectionIds, isBranched} from './branching-connections.mjs';
import {anchor,connectionPath} from './core.mjs';
import {buildPresenterStage} from './presenter-card.mjs';
const ns='http://www.w3.org/2000/svg';
const previous=new WeakMap(),mediaStates=new WeakMap();
export function buildStage(container,d,step=5000){
 const old=previous.get(container)||new Set();const visible=d?revealedCards(d,step):[];
 const keys=new Set(visible.map(c=>d.viewId+'/'+c.id));previous.set(container,keys);
 const last=mediaStates.get(container),sameView=last?.viewId===d?.viewId,oldMedia=new Map([...container.querySelectorAll('[data-stage-card]')].map(el=>[el.dataset.stageCard,el.querySelector('audio,video')]));if(!sameView)last?.cleanup?.();for(const [id,media]of oldMedia){const card=visible.find(c=>c.id===id);if(media&&(!sameView||!card?.mediaApproved||!card.media||media.src!==card.media))media.pause();}
 for(const child of [...container.children])if(!child.classList.contains('presenter-frame')||!d?.presenter){if(!sameView||!child.classList.contains('stage-narration'))child.remove();}
 container.onpointerdown=container.onpointermove=container.onpointerup=container.onpointercancel=container.onwheel=null;
 if(d?.presenter){
  last?.cleanup?.();
  mediaStates.delete(container);
  buildPresenterStage(container,d,{preview:container.id!=='audience-stage',step});
  return ()=>{};
 }
 if(!d?.cards?.length){last?.cleanup?.();container.replaceChildren();mediaStates.delete(container);const n=document.createElement('div');n.className='stage-empty';n.textContent='No audience-visible evidence in this view.';container.append(n);return;}
 const frame=d.frame||audienceBounds(d);
 const scene=document.createElement('div');scene.className='stage-scene transition-'+(d.transition||'fade');scene.style.setProperty('--story-duration',(d.transitionDuration??350)+'ms');scene.style.width=frame.width+'px';scene.style.height=frame.height+'px';scene.style.overflow=d.frame?'hidden':'visible';
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('width',frame.width);svg.setAttribute('height',frame.height);scene.append(svg);const pins=document.createElementNS(ns,'svg');pins.setAttribute('width',frame.width);pins.setAttribute('height',frame.height);pins.classList.add('stage-pin-layer');pins.style.cssText='position:absolute;inset:0;z-index:10001;overflow:visible;pointer-events:none';scene.append(pins);
 for(const c of visible){
 const el=document.createElement('article');el.className='stage-card '+c.type+(d.transition!=='cut'&&!old.has(d.viewId+'/'+c.id)?' entering':'')+(d.highlightId&&d.highlightId!==c.id?' dimmed':'');
 el.dataset.stageCard=c.id;el.style.cssText='left:'+(c.x-frame.x)+'px;top:'+(c.y-frame.y)+'px;width:'+c.width+'px;height:'+c.height+'px;background:'+c.color+';z-index:'+(c.stackOrder??0);
 const kind=document.createElement('div');kind.className='eyebrow';kind.textContent=c.type+' · '+c.status;kind.dataset.audienceMeta='';kind.dataset.type=c.type;kind.dataset.status=c.status;
 const title=document.createElement('h3');title.textContent=c.title;const body=document.createElement('p');body.textContent=c.text;
 el.append(kind,title);
 if(c.type==='image'){
 if(c.imageApproved&&typeof c.image==='string'&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(c.image)){const img=document.createElement('img');img.className='stage-image';img.onload=()=>renderLinks();img.src=c.image;img.alt=c.title;el.append(img);}
 else{const message=document.createElement('p');message.className='image-permission';message.textContent=c.imageError|| (c.imageApproved?'Preparing approved image…':'Image not approved for audience');el.append(message);}
 }
 if(c.mediaKind){if(c.mediaApproved&&typeof c.media==='string'&&/^data:(audio\/wav|video\/webm);base64,[A-Za-z0-9+/=]+$/.test(c.media)){const oldPlayer=sameView?oldMedia.get(c.id):null,media=oldPlayer||document.createElement(c.mediaKind==='video'?'video':'audio');media.controls=true;media.preload='metadata';media.className='stage-media';media.setAttribute('aria-label','Play '+c.title);if(media.src!==c.media)media.src=c.media;el.append(media);}else{const message=document.createElement('p');message.className='image-permission';message.textContent=c.mediaError||(c.mediaApproved?'Preparing approved media…':'Media not approved for audience');el.append(message);}}
 const cites=document.createElement('small');cites.dataset.audienceCitations='';cites.textContent=c.citations.map(ci=>ci.title+' · '+ci.locator).join(' | ');
 el.append(body,cites);applyCardAppearance(el,c.cardAppearance);scene.append(el);
 }
 container.append(scene);
 let narration=container.querySelector('.stage-narration');const n=d.narration,key=n?.data,sameNarration=sameView&&last?.narrationKey===key;
 if(narration&&(!n||!sameNarration)){clearTimeout(last?.narrationTimer);narration.querySelector('audio')?.pause();narration.remove();narration=null;}
 if(n&&/^data:audio\/wav;base64,[A-Za-z0-9+/=]+$/.test(n.data)&&!narration){narration=document.createElement('div');narration.className='stage-narration';const label=document.createElement('span');label.textContent='Narration';const audio=document.createElement('audio');audio.src=n.data;audio.controls=true;audio.setAttribute('aria-label','View narration');narration.append(label,audio);container.append(narration);}
 const audio=narration?.querySelector('audio');if(audio&&n)audio.volume=n.volume;
 const settingsSame=sameNarration&&last?.narrationDelay===n?.delay&&last?.narrationAutoplay===n?.autoplay;
 const state={viewId:d.viewId,narrationKey:key,narrationDelay:n?.delay,narrationAutoplay:n?.autoplay,narrationTimer:settingsSame?last?.narrationTimer:null,cleanup:()=>{clearTimeout(state.narrationTimer);audio?.pause();for(const media of container.querySelectorAll('.stage-media'))media.pause();}};
 if(!settingsSame){clearTimeout(last?.narrationTimer);if(n?.autoplay&&audio&&container.id==='audience-stage')state.narrationTimer=setTimeout(()=>{const current=mediaStates.get(container);if(current?.narrationKey===key&&current.narrationAutoplay&&current.narrationDelay===n.delay){current.narrationTimer=null;audio.play().catch(()=>{const label=narration.querySelector('span');if(label)label.textContent='Narration · press Play';});}},n.delay*1000);}
 mediaStates.set(container,state);

 container.onplay=e=>{if(e.target instanceof HTMLMediaElement)for(const media of container.querySelectorAll('audio,video'))if(media!==e.target)media.pause();};

 function renderLinks(){svg.replaceChildren();pins.replaceChildren();
 const ids=new Set(visible.map(c=>c.id));
 const junctions=d.junctions||[];const revealed=new Set(ids);for(const j of junctions)revealed.add(j.id);
 const hiddenComponents=new Set();for(const c of d.connections)if((c.from&&!revealed.has(c.from))||(c.to&&!revealed.has(c.to)))for(const end of [c.from,c.to])if(junctions.some(j=>j.id===end))hiddenComponents.add(end);
 let expanded=true;while(expanded){expanded=false;for(const c of d.connections)if(hiddenComponents.has(c.from)||hiddenComponents.has(c.to))for(const end of [c.from,c.to])if(junctions.some(j=>j.id===end)&&!hiddenComponents.has(end)){hiddenComponents.add(end);expanded=true;}}
 for(const c of d.connections.filter(c=>connectionIds(c).every(id=>!id||revealed.has(id))&&!hiddenComponents.has(c.from)&&!hiddenComponents.has(c.to))){
 const position=end=>{const item=d.cards.find(x=>x.id===c[end]);if(item){const detail=c[end+'Detail'],img=scene.querySelector('[data-stage-card="'+item.id+'"] img'),bounds=imageBounds(item,img,scene.getBoundingClientRect().width/frame.width)||item;return detail?{x:bounds.x+bounds.width*detail.x,y:bounds.y+bounds.height*detail.y}:anchor(item,c[end+'Anchor']);}const j=junctions.find(j=>j.id===c[end]);return j?{x:j.x,y:j.y}:{...c[end+'Point']};};const geometry=c.optimizedGeometry,points=geometry?.points;
 const a=points?{...points[0]}:position('from'),b=points?{...points.at(-1)}:position('to');
 a.x-=frame.x;a.y-=frame.y;b.x-=frame.x;b.y-=frame.y;
 const bend=c.bends?.length?c.bends.map(p=>({x:p.x-frame.x,y:p.y-frame.y})):c.bend?{x:c.bend.x-frame.x,y:c.bend.y-frame.y}:null;
 const branch=isBranched(c)?branchGeometry({...c,...branchLayoutData(c,frame)},(end,id,index)=>{
   if(!index&&c[end+'Detail'])return end==='from'?a:b;
   const point=anchor(d.cards.find(card=>card.id===id),branchAnchor(c,end));
   return {x:point.x-frame.x,y:point.y-frame.y};
 },d.cards.filter(card=>revealed.has(card.id)&&!connectionIds(c).includes(card.id)).map(card=>({...card,x:card.x-frame.x,y:card.y-frame.y}))):null;
 const path=document.createElementNS(ns,'path');if(branch)path.dataset.stageBranch=c.id;path.setAttribute('d',branch?.path||(points?points.map(({x,y},index)=>(index?'L ':'M ')+(x-frame.x)+' '+(y-frame.y)).join(' '):connectionPath(a,b,c.style,bend)));path.setAttribute('stroke',c.color);path.setAttribute('stroke-width',c.width);path.setAttribute('fill','none');path.setAttribute('stroke-linecap','round');
 if(c.certainty==='unverified')path.setAttribute('stroke-dasharray','7 5');else if(c.style==='dotted'&&c.certainty!=='confirmed')path.setAttribute('stroke-dasharray','1 6');else if(c.style==='dashed'&&c.certainty!=='confirmed')path.setAttribute('stroke-dasharray','8 6');
 if(d.transition!=='cut'&&(!old.has(d.viewId+'/'+c.from)||!old.has(d.viewId+'/'+c.to))&&c.style!=='dashed'){path.classList.add('revealed-link');path.style.setProperty('--path-length',Math.max(1,path.getTotalLength()));}
 svg.append(path);for(const point of branch?[...branch.sides.from,...branch.sides.to]:[a,b])renderConnectionPin(pins,c,point,{className:'stage-connection-pin'});
 if(c.arrow)for(const target of branch?.sides.to||[b]){const p=points?{x:points.at(-2).x-frame.x,y:points.at(-2).y-frame.y}:Array.isArray(bend)?bend.at(-1):bend||a,angle=target.angle??Math.atan2(target.y-p.y,target.x-p.x),size=9;const head=document.createElementNS(ns,'path');head.setAttribute('d','M '+(target.x-size*Math.cos(angle-.5))+' '+(target.y-size*Math.sin(angle-.5))+' L '+target.x+' '+target.y+' L '+(target.x-size*Math.cos(angle+.5))+' '+(target.y-size*Math.sin(angle+.5)));head.setAttribute('fill','none');head.setAttribute('stroke',c.color);head.setAttribute('stroke-width',c.width);svg.append(head);}
 const label=branch?branchLabelPoint(c,branch.center):geometry?.label?{x:geometry.label.x-frame.x,y:geometry.label.y-frame.y}:{x:(a.x+b.x)/2,y:(a.y+b.y)/2-10};
 renderConnectionLabels(svg,c,label,path,branch,{pill:false});
 }
 }

 let zoom=1,x=0,y=0,base=1,drag=null;
 function apply(){scene.style.transform='translate(-50%,-50%) translate('+x+'px,'+y+'px) scale('+(base*zoom)+')';}
 const resize=()=>{base=Math.max(.0001,Math.min((container.clientWidth-32)/frame.width,(container.clientHeight-24)/frame.height,1.4));apply();};
 resize.reset=()=>{zoom=1;x=0;y=0;resize();};
 container.onpointerdown=e=>{if(e.button!==0||e.target.closest('audio,video,button,.stage-narration'))return;drag={x:e.clientX,y:e.clientY,originalX:x,originalY:y};container.setPointerCapture(e.pointerId);e.preventDefault();};
 container.onpointermove=e=>{if(drag){x=drag.originalX+e.clientX-drag.x;y=drag.originalY+e.clientY-drag.y;apply();}};
 container.onpointerup=container.onpointercancel=()=>drag=null;
 container.onwheel=e=>{if(e.target.closest('audio,video,.stage-narration'))return;e.preventDefault();zoom=Math.min(5,Math.max(.25,zoom*Math.exp(-e.deltaY*.002)));apply();};
 resize();renderLinks();return resize;
}
