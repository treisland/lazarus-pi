import {fitNewImagePlacement} from './media-fit.mjs';
import {evidenceDragType} from './evidence-tray.mjs';
import {card,addEvidence} from './core.mjs';
import {linkSourceTitle} from './youtube-titles.mjs';
import {youtubeId} from './media-viewer.mjs';
export function safeLink(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&u.href.length<=4000?u.href:null;}catch{return null;}}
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
  if(type==='image')fitNewImagePlacement(c,item.imageSize);
  addEvidence(project,c,boardId);ids.push(c.id);
 }return ids;
}
export function mountBoardIntake({host,enabled,onReceive,onError}){
 const hint=document.createElement('div');hint.className='board-drop-hint';hint.textContent='Drop files, links or selected text to add evidence';hint.hidden=true;host.append(hint);let depth=0;
 const supported=t=>!t.types.includes(evidenceDragType)&&[...t.types].some(type=>['Files','text/plain','text/uri-list','text/html','text/x-moz-url'].includes(type));
 host.addEventListener('dragenter',e=>{if(!enabled()||!supported(e.dataTransfer))return;e.preventDefault();depth++;hint.hidden=false;});
 host.addEventListener('dragover',e=>{if(!enabled()||!supported(e.dataTransfer))return;e.preventDefault();e.dataTransfer.dropEffect='copy';hint.hidden=false;});
 host.addEventListener('dragleave',()=>{if(--depth<=0){depth=0;hint.hidden=true;}});
 async function receive(transfer,point){try{const files=[...transfer.files],text=files.length?[]:transferText({text:transfer.getData('text/plain'),uri:transfer.getData('text/uri-list')||transfer.getData('text/x-moz-url').split('\n')[0],html:transfer.getData('text/html'),drop:!!point});if(!files.length&&!text.length)throw Error('No supported evidence found.');await onReceive({files,text,point});}catch(e){onError(e.message);}}
 host.addEventListener('drop',e=>{hint.hidden=true;depth=0;if(!enabled()||e.dataTransfer.types.includes(evidenceDragType))return;e.preventDefault();e.stopPropagation();receive(e.dataTransfer,{x:e.clientX,y:e.clientY});});
 host.addEventListener('paste',e=>{if(!enabled()||e.target.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),.card-media')||document.querySelector('dialog[open]'))return;e.preventDefault();receive(e.clipboardData,null);});
 // Prevent an unsupported file drop from navigating away from the application.
 window.addEventListener('dragover',e=>e.preventDefault());window.addEventListener('drop',e=>e.preventDefault());
}
