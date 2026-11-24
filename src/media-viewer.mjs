import {matchesShortcut} from './keyboard-shortcuts.mjs';

export function youtubeId(value){
 try{const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)return null;const host=u.hostname.toLowerCase();let id;if(host==='youtu.be')id=u.pathname.slice(1).split('/')[0];else if(['youtube.com','www.youtube.com','m.youtube.com','youtube-nocookie.com','www.youtube-nocookie.com'].includes(host))id=u.pathname==='/watch'?u.searchParams.get('v'):/^\/(?:embed|shorts|live)\/([^/]+)/.exec(u.pathname)?.[1];return /^[\w-]{11}$/.test(id||'')?id:null;}catch{return null;}
}
export function viewerKind(source){return source&&(source.asset||source.linked)&&['image','video'].includes(source.kind)?source.kind:youtubeId(source?.url)?'youtube':null;}
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function createYouTubeFrame(id, title, {web = false, autoplay = false, startTime = 0, api = false} = {}) {
 const frame = el('iframe');
 frame.title = title;
 frame.allow = 'autoplay; encrypted-media; picture-in-picture';
 frame.referrerPolicy = web ? 'strict-origin' : 'strict-origin-when-cross-origin';
 frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
 const embed = new URL('https://www.youtube-nocookie.com/embed/' + id);
 if (autoplay) embed.searchParams.set('autoplay', '1');
 if (startTime) embed.searchParams.set('start', String(Math.floor(startTime)));
 if (api) {
  embed.searchParams.set('enablejsapi', '1');
  embed.searchParams.set('origin', web ? window.location.origin : 'https://true-holmes.local');
 }
 frame.src = embed.href;
 return frame;
}
export function mountMediaViewer({desktop,getSources,onMarkEvidence}){
 const host=el('aside');host.id='media-viewer';host.hidden=true;host.setAttribute('aria-label','Media viewer');document.querySelector('.workspace').append(host);
 const handle=el('div');handle.className='media-viewer-resize';handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-label','Resize media viewer');handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-valuemin','320');handle.setAttribute('aria-valuemax','900');
 const header=el('header'),title=el('h2'),expand=el('button','Full screen'),close=el('button','Close viewer');const mark=el('button','Mark as evidence…');mark.type='button';mark.setAttribute('aria-keyshortcuts','M');
 header.append(title,mark,expand,close);
 const tools=el('div'),minus=el('button','−'),zoomLabel=el('output','Fit'),plus=el('button','+'),fit=el('button','Fit');minus.setAttribute('aria-label','Zoom out');plus.setAttribute('aria-label','Zoom in');tools.className='media-viewer-tools';tools.append(minus,zoomLabel,plus,fit);
 const colorToggle=el('button','Show original color');colorToggle.type='button';colorToggle.className='media-viewer-color-toggle';
 const stage=el('div');stage.className='media-viewer-stage';const status=el('p');status.setAttribute('role','status');const external=el('button','Open on YouTube'),thumbs=el('nav');thumbs.setAttribute('aria-label','Available media');thumbs.className='media-viewer-thumbnails';host.append(handle,header,tools,colorToggle,stage,status,external,thumbs);
 let generation=0,active=null,media=null,zoom=null,returnFocus=null,timer=null,full=false,observer=null;const posters=new Map();
 const setWidth=value=>{const width=Math.max(320,Math.min(900,window.innerWidth-450,value));host.style.setProperty('--viewer-width',width+'px');host.parentElement.style.setProperty('--viewer-width',width+'px');handle.setAttribute('aria-valuenow',String(Math.round(width)));};setWidth(460);
 handle.onpointerdown=e=>{handle.setPointerCapture(e.pointerId);handle.onpointermove=event=>setWidth(window.innerWidth-event.clientX);handle.onpointerup=()=>{handle.onpointermove=null;};handle.onpointercancel=()=>{handle.onpointermove=null;};};
 handle.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();setWidth(e.key==='Home'?320:e.key==='End'?900:host.getBoundingClientRect().width+(e.key==='ArrowLeft'?20:-20));}};
 function setFull(value){full=value;host.classList.toggle('expanded',full);host.setAttribute('aria-modal',String(full));host.setAttribute('role',full?'dialog':'complementary');expand.textContent=full?'Exit full screen':'Full screen';for(const child of document.querySelector('.workspace').children)if(child!==host)child.inert=full;for(const child of document.body.children)if(child!==host.parentElement&&child.tagName!=='SCRIPT'&&!child.contains(host))child.inert=full;}
 function clear(){generation++;observer?.disconnect();clearTimeout(timer);if(media?.tagName==='VIDEO'){media.pause();media.removeAttribute('src');media.load();}media=null;stage.replaceChildren();}
 function showOriginalColor(value){stage.toggleAttribute('data-original-color',value);colorToggle.textContent=value?'Show black and white':'Show original color';}
 colorToggle.onclick=()=>showOriginalColor(!stage.hasAttribute('data-original-color'));
 function hide(){showOriginalColor(false);if(document.fullscreenElement===host)document.exitFullscreen().catch(()=>{});setFull(false);clear();host.hidden=true;document.body.classList.remove('media-viewer-open');active=null;posters.clear();returnFocus?.isConnected&&returnFocus.focus();}
 function imageZoom(value){zoom=value;if(!media||media.tagName!=='IMG')return;media.style.width=value?Math.round(media.naturalWidth*value)+'px':'';media.classList.toggle('zoomed',!!value);zoomLabel.textContent=value?Math.round(value*100)+'%':'Fit';}
 minus.onclick=()=>imageZoom(Math.max(.1,(zoom||Math.min(stage.clientWidth/(media?.naturalWidth||1),stage.clientHeight/(media?.naturalHeight||1)))/1.25));plus.onclick=()=>imageZoom(Math.min(8,(zoom||Math.min(stage.clientWidth/(media?.naturalWidth||1),stage.clientHeight/(media?.naturalHeight||1)))*1.25));fit.onclick=()=>imageZoom(null);
 expand.onclick=async()=>{if(full){if(document.fullscreenElement===host)await document.exitFullscreen();setFull(false);}else{setFull(true);try{await host.requestFullscreen();}catch{/* Expanded window remains usable when native full screen is unavailable. */}}};close.onclick=hide;
 document.addEventListener('fullscreenchange',()=>{if(full&&!document.fullscreenElement)setFull(false);});
 external.onclick=()=>desktop.openResearchURL('https://www.youtube.com/watch?v='+youtubeId(active?.url)).catch(e=>status.textContent=e.message);
 async function markActive(){
  const source=active;
  if(!source||source.privateNoteId||!onMarkEvidence)return;
  if(full){
   if(document.fullscreenElement===host)await document.exitFullscreen();
   setFull(false);
  }
  if(active===source)await onMarkEvidence(source.id);
 }
 mark.onclick=markActive;
 async function show(source,{focus=true}={}){
  if(active?.id!==source.id)showOriginalColor(false);
  clear();const token=generation;active=source;const kind=viewerKind(source);host.hidden=false;document.body.classList.add('media-viewer-open');title.textContent=source.title;mark.hidden=!onMarkEvidence||!!source.privateNoteId;status.textContent='';tools.hidden=kind!=='image';external.hidden=kind!=='youtube';zoom=null;zoomLabel.textContent='Fit';if(focus){returnFocus=document.activeElement;close.focus();}
  thumbs.replaceChildren();let queue=Promise.resolve();
  const poster=async(item,b)=>{if(token!==generation)return;const cached=posters.get(item.id);if(cached){const img=el('img');img.alt='';img.src=cached;b.prepend(img);return;}try{const data=await desktop.readAsset(item.id);if(token!==generation||typeof data!=='string')return;const node=el(item.kind==='image'?'img':'video');if(data.startsWith('holmes-media:'))node.crossOrigin='anonymous';if(item.kind==='video'){node.muted=true;node.preload='auto';}await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>{dispose();reject(Error('Preview timeout'));},5000);const dispose=()=>{clearTimeout(timeout);node.onload=null;node.onloadeddata=null;node.onerror=null;};const done=()=>{dispose();resolve();};node.onload=done;node.onloadeddata=done;node.onerror=()=>{dispose();reject(Error('Preview unavailable'));};node.src=data;});if(token===generation){const canvas=el('canvas');canvas.width=160;canvas.height=90;canvas.getContext('2d').drawImage(node,0,0,160,90);const url=canvas.toDataURL();if(posters.size>=80)posters.delete(posters.keys().next().value);posters.set(item.id,url);const img=el('img');img.alt='';img.src=url;b.prepend(img);}if(node.tagName==='VIDEO'){node.removeAttribute('src');node.load();}}catch(e){b.dataset.previewError=e.message;}};
  observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){observer.unobserve(entry.target);const item=getSources().find(s=>s.id===entry.target.dataset.mediaSource);if(item)queue=queue.then(()=>poster(item,entry.target));}},{root:thumbs});
  for(const item of getSources().filter(viewerKind)){const b=el('button');b.dataset.mediaSource=item.id;b.setAttribute('aria-label',item.title);b.setAttribute('aria-pressed',String(item.id===source.id));b.append(el('span',viewerKind(item)==='youtube'?'▶ YouTube':item.kind==='video'?'▶ Video':'▧ Image'),el('span',item.title));thumbs.append(b);b.onclick=()=>show(item,{focus:false});if((item.asset||item.linked)&&['image','video'].includes(item.kind))observer.observe(b);}

  if(kind==='youtube'){
   const load = () => {
    if (token !== generation) return;
    const frame = createYouTubeFrame(youtubeId(source.url), source.title, {web: desktop.web, api: true});
    media = frame;
    frame.onload = () => frame.contentWindow?.postMessage(JSON.stringify({event:'listening',id:'true-holmes-viewer'}),'https://www.youtube-nocookie.com');
    stage.replaceChildren(frame);
    status.textContent = 'Loading YouTube player…';
    timer = setTimeout(() => {
     if (token === generation) status.textContent = 'Player unavailable or taking too long? Choose Open on YouTube.';
    }, 15000);
   };
   if (desktop.web) {
    const consent = el('button', 'Load YouTube video');
    consent.type = 'button';
    consent.onclick = () => {
     load();
     media?.focus();
    };
    stage.append(consent);
    status.textContent = 'Loading the player connects to YouTube.';
   } else load();
   return;
  }
  status.textContent='Loading media…';try{const data=await desktop.readAsset(source.id);if(token!==generation)return;const node=el(kind==='image'?'img':'video');media=node;if(kind==='image'){node.alt=source.title;node.onload=()=>{if(token===generation)status.textContent='';};}else{node.controls=true;node.preload='metadata';node.onloadedmetadata=()=>{if(token===generation)status.textContent='';};}node.onerror=()=>{if(token===generation)status.textContent='Media unavailable or unsupported. Locate / relink the source or replace the file.';};if(typeof data!=='string')throw Error('The original media is not attached.');node.src=data;stage.append(node);}catch(e){if(token===generation)status.textContent='Media unavailable. '+e.message;}
 }
 window.addEventListener('message',e=>{if(!media||media.tagName!=='IFRAME'||e.source!==media.contentWindow||e.origin!=='https://www.youtube-nocookie.com')return;try{const data=typeof e.data==='string'?JSON.parse(e.data):e.data;if(data.event==='onReady'){clearTimeout(timer);status.textContent='YouTube player ready. If playback is restricted, choose Open on YouTube.';media.contentWindow.postMessage(JSON.stringify({event:'command',func:'addEventListener',args:['onError']}),'https://www.youtube-nocookie.com');}if(data.event==='onError'){clearTimeout(timer);status.textContent='YouTube embedding is unavailable for this video. Choose Open on YouTube.';}}catch{}});
 document.addEventListener('keydown',e=>{if(host.hidden||!host.getClientRects().length||document.querySelector('dialog[open]'))return;
 if(!mark.hidden&&host.contains(e.target)&&!e.target.closest('input,textarea,select,video,[contenteditable]')&&matchesShortcut(e,'M')){
  e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)markActive();return;
 }
 if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(full){if(document.fullscreenElement===host)document.exitFullscreen().catch(()=>{});setFull(false);expand.focus();}else hide();}else if(full&&e.key==='Tab'){const nodes=[...host.querySelectorAll('button:not([hidden]),[tabindex="0"],iframe,video')].filter(n=>n.getClientRects().length);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}},true);
 return {show,hide,get currentSourceId(){return active?.id||null;},get isOpen(){return !host.hidden;}};
}
