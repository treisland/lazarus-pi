import {fitNewMediaPlacement} from './media-fit.mjs';
import {evidenceDragType} from './evidence-tray.mjs';
import {card,addEvidence} from './core.mjs';
import {linkSourceTitle} from './youtube-titles.mjs';
import {youtubeId} from './media-viewer.mjs';
export function safeLink(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=4000?u.href:null;}catch{return null;}}
const imagePath=/\.(?:png|jpe?g|webp|gif)$/i;
const videoPath=/\.(?:mp4|webm|mov)$/i;
const imageType=/^image\/(?:png|jpeg|gif|webp)$/i;
const videoType=/^video\/(?:mp4|webm|quicktime)$/i;
const videoHosts=['vimeo.com','dailymotion.com','dai.ly','twitch.tv','tiktok.com'];
function videoStart(value){
 if(!value)return undefined;
 const parts=/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/i.exec(value);
 const seconds=/^\d+$/.test(value)?Number(value):parts?Number(parts[1]||0)*3600+Number(parts[2]||0)*60+Number(parts[3]||0):NaN;
 return Number.isSafeInteger(seconds)&&seconds>=0&&seconds<=86400?seconds:undefined;
}
export function videoLinkAttachment(value){
 const link=safeLink(value);if(!link)return null;
 const parsed=new URL(link),id=youtubeId(link);
 if(id){
  const fragment=new URLSearchParams(parsed.hash.slice(1));
  const startTime=videoStart(parsed.searchParams.get('t')||parsed.searchParams.get('start')||fragment.get('t'));
  return {url:'https://www.youtube.com/watch?v='+id,startTime};
 }
 if(videoPath.test(parsed.pathname)||videoHosts.some(host=>parsed.hostname===host||parsed.hostname.endsWith('.'+host)))return {url:link};
 return null;
}
export function attachmentTransfer({files=[],text='',uri='',html=''}={}){
 if(files.length>1||html.length>200000||text.length>20000||uri.length>20000)return null;
 const file=files[0];
 const links=uri.split(/\r?\n/).filter(value=>value&&!value.startsWith('#')).map(safeLink).filter(Boolean);
 const explicit=links[0]||safeLink(text.trim());
 let imageUrl=explicit&&imagePath.test(new URL(explicit).pathname)?explicit:null, pageUrl, title;
 if(html&&typeof document!=='undefined'){
  // Template contents are inert. A dragged HTML fragment must never fetch its own resources.
  const fragment=document.createElement('template');fragment.innerHTML=html;
  const images=fragment.content.querySelectorAll('img');
  const candidate=images.length===1?images[0]:null;
  const origin=/(?:<!--\s*)?SourceURL:\s*([^\r\n<>]*?)(?:\s*-->|\r?\n|$)/i.exec(html)?.[1];
  const referringPage=safeLink(origin);
  if(candidate){
   const original=candidate.getAttribute('src');
   let linkedImage=safeLink(original);
   if(!linkedImage&&original&&referringPage){try{linkedImage=safeLink(new URL(original,referringPage).href);}catch{}}
   const anchor=safeLink(candidate.closest('a[href]')?.getAttribute('href'));
   // A video thumbnail dragged as an actual image keeps its image semantics.
   imageUrl=linkedImage||imageUrl;
   pageUrl=[referringPage,anchor,...links,explicit].find(url=>url&&url!==imageUrl&&!imagePath.test(new URL(url).pathname));
   title=candidate.getAttribute('alt')?.trim().slice(0,200)||undefined;
  }else if(file){
   pageUrl=[referringPage,...links,explicit].find(url=>url&&url!==imageUrl);
  }else if(!explicit){
   const anchors=fragment.content.querySelectorAll('a[href]');
   if(anchors.length===1)return videoLinkAttachment(anchors[0].getAttribute('href'));
  }
 }
 if(file){
  if(imageType.test(file.type)||imagePath.test(file.name))return {file,imageUrl: imageUrl||undefined,pageUrl,title};
  if(videoType.test(file.type)||videoPath.test(file.name))return {file};
  return null;
 }
 const video=links.length<=1?videoLinkAttachment(explicit):null;
 if(video)return video;
 if(imageUrl&&links.length<=1)return {imageUrl,pageUrl,title};
 return null;
}
export function transferText({text='',uri='',html='',drop=false}={}){
 if(text.length>20000||html.length>200000||uri.length>20000)throw Error('Paste up to 20,000 characters of text.');
 const urls=uri.split(/\r?\n/).filter(s=>s&&!s.startsWith('#')).map(safeLink).filter(Boolean);const lines=text.trim().split(/\r?\n/).filter(Boolean),links=lines.map(safeLink);
 if(urls.length>64||(lines.length>64&&links.every(Boolean)))throw Error('Paste up to 64 links at a time.');
 if(lines.length&&links.every(Boolean))return links.map(url=>({kind:'url',url,text:''}));
 if(drop&&urls.length===1&&html&&typeof DOMParser!=='undefined'){
  const {body}=new DOMParser().parseFromString(html,'text/html');
  const anchors=body.querySelectorAll('a[href]');
  if(anchors.length===1&&safeLink(anchors[0].getAttribute('href'))===urls[0]&&
   body.textContent.trim()===anchors[0].textContent.trim()&&text.trim()===anchors[0].textContent.trim()){
   return [{kind:'url',url:urls[0],text:''}];
  }
 }
 if(text.trim()){
  let origin=urls[0];if(!origin&&html){const source=/(?:<!--\s*)?SourceURL:\s*([^\r\n<>]*?)(?:\s*-->|\r?\n|$)/i.exec(html)?.[1];origin=safeLink(source);if(!origin&&typeof DOMParser!=='undefined'){const doc=new DOMParser().parseFromString(html,'text/html');origin=safeLink(doc.querySelector('[cite]')?.getAttribute('cite')||doc.querySelector('a[href]')?.getAttribute('href'));}}
  return [{kind:origin?'quote':'note',text:text.trim(),url:origin||null}];
 }
 if(urls.length)return urls.map(url=>({kind:'url',url,text:''}));
 if(html&&typeof DOMParser!=='undefined'){const doc=new DOMParser().parseFromString(html,'text/html');doc.querySelectorAll('script,style').forEach(n=>n.remove());const content=doc.body.textContent.trim();if(content)return transferText({text:content,html});}
 return [];
}
export function addIntakeBatch(project,boardId,point,items,{compactWebLinks=false}={}){
 const rowHeight=items.some(item=>item.imageSize)?440:370;
 const ids=[];for(const [i,item] of items.entries()){
  let source=item.source;if(item.url)source=project.sources.find(s=>safeLink(s.url)===item.url)||{id:crypto.randomUUID(),title:linkSourceTitle(item.url),kind:'url',url:item.url,description:'',date:'',author:''};
  if(source&&!project.sources.some(s=>s.id===source.id))project.sources.push(source);
  const type=item.kind==='quote'?'quote':item.kind==='note'?'note':['image','audio'].includes(source?.kind)?source.kind:'source',c=card(type,Math.max(-100000,Math.min(99000,point.x+(i%3)*390)),Math.max(-100000,Math.min(99000,point.y+Math.floor(i/3)*rowHeight)));
  c.width=350;c.height=compactWebLinks&&item.kind==='url'&&!youtubeId(item.url)?164:320;
  c.title=(source?.title||item.text.split('\n')[0]||'Pasted evidence').slice(0,200);c.text=item.text||'';
  if(source){c.sourceId=source.id;c.citations=[{sourceId:source.id,locator:type==='quote'?'Selected passage':'Original source'}];if(source.kind==='video')c.attributes.mediaKind='video';}
  if(type==='image')fitNewMediaPlacement(c,item.imageSize);
  else if(source?.kind==='video'||youtubeId(source?.url))fitNewMediaPlacement(c,{width:16,height:9});
  addEvidence(project,c,boardId);ids.push(c.id);
 }return ids;
}
export function mountBoardIntake({host,enabled,onReceive,onError,onAttachment}){
 const hint=document.createElement('div');hint.className='board-drop-hint';hint.textContent='Drop files, links or selected text to add evidence';hint.hidden=true;host.append(hint);let depth=0;
 const supported=t=>!t.types.includes(evidenceDragType)&&[...t.types].some(type=>['Files','text/plain','text/uri-list','text/html','text/x-moz-url'].includes(type));
 host.addEventListener('dragenter',e=>{if(!enabled()||!supported(e.dataTransfer))return;e.preventDefault();depth++;hint.hidden=false;});
 const defaultHint=hint.textContent;
 const targetCard=target=>onAttachment&&target?.closest('[data-card]');
 const preview=target=>target?.closest('[data-media-attachment],.card-media');
 let activeTarget;
 function showTarget(card,media){
  if(activeTarget!==media){activeTarget?.classList.remove('attachment-drop-target');media?.classList.add('attachment-drop-target');activeTarget=media;}
  hint.classList.toggle('attachment-drop-hint',!!card);
  hint.textContent=card?((media!==card||card.querySelector('[data-media-attachment]'))?'Drop to replace media':'Drop an image or video to attach it'):defaultHint;
 }
 host.addEventListener('dragover',e=>{
  if(!enabled()||!supported(e.dataTransfer))return;
  e.preventDefault();e.dataTransfer.dropEffect='copy';hint.hidden=false;
  const items=[...(e.dataTransfer.items||[])];
  const nonMediaFile=items.some(item=>item.kind==='file'&&item.type&&!imageType.test(item.type)&&!videoType.test(item.type));
  const card=nonMediaFile?null:targetCard(e.target);
  showTarget(card,card&&(preview(e.target)||card));
 });
 host.addEventListener('dragleave',()=>{if(--depth<=0){depth=0;hint.hidden=true;showTarget(null,null);}});
 async function receive(transfer,point,target){try{
  const files=[...transfer.files],input={files,text:transfer.getData('text/plain'),uri:transfer.getData('text/uri-list')||transfer.getData('text/x-moz-url').split('\n')[0],html:transfer.getData('text/html')};
  const card=point&&targetCard(target),attachment=card&&attachmentTransfer(input);
  if(attachment){
   const media=preview(target),attachmentId=media?.dataset.mediaAttachment;
   await onAttachment({...attachment,cardId:card.dataset.card,attachmentId,primaryMedia:!!media&&!attachmentId,point});
   return;
  }
  const text=files.length?[]:transferText({...input,drop:!!point});
  if(!files.length&&!text.length)throw Error('No supported evidence found.');
  await onReceive({files,text,point});
 }catch(e){onError(e.message);}}
 host.addEventListener('drop',e=>{hint.hidden=true;showTarget(null,null);depth=0;if(!enabled()||e.dataTransfer.types.includes(evidenceDragType))return;e.preventDefault();e.stopPropagation();receive(e.dataTransfer,{x:e.clientX,y:e.clientY},e.target);});
 host.addEventListener('paste',e=>{if(!enabled()||e.target.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),.card-media')||document.querySelector('dialog[open]'))return;e.preventDefault();receive(e.clipboardData,null);});
 // Prevent an unsupported file drop from navigating away from the application.
 window.addEventListener('dragover',e=>e.preventDefault());window.addEventListener('drop',e=>e.preventDefault());
}
