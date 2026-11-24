import {youtubeId} from './media-viewer.mjs';
const LIMIT=200;
export const youtubeThumbnail = id => 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
export async function linkPreviewThumbnail(image){
 if(!image)return;
 let bitmap;
 try{
  bitmap=await createImageBitmap(new Blob([image.bytes],{type:image.type}));
  const scale=Math.min(1,320/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  const context=canvas.getContext('2d');
  context.fillStyle='#f5f4ef';
  context.fillRect(0,0,canvas.width,canvas.height);
  context.drawImage(bitmap,0,0,canvas.width,canvas.height);
  const thumbnail=canvas.toDataURL('image/jpeg',0.75).split(',')[1];
  if(thumbnail&&thumbnail.length<=131072)return thumbnail;
 }catch{}finally{bitmap?.close();}
}


export function createSourcePreviews(desktop){
 let epoch=0,running=0;const cache=new Map(),versions=new Map(),queue=[];
 function reset(id){if(id){cache.delete(id);versions.set(id,(versions.get(id)||0)+1);}else{epoch++;cache.clear();versions.clear();for(const job of queue.splice(0))job.resolve({error:'Preview superseded.'});}}
 async function thumbnail(source){
  const youtube=youtubeId(source.url);if(youtube)return desktop.web?{placeholder:'YouTube video',kind:'youtube'}:{image:youtubeThumbnail(youtube),kind:'youtube'};
  if(!source.asset&&!source.linked)return {kind:source.kind,placeholder:source.url?new URL(source.url).hostname:'Reference'};
  const info=desktop.sourceInfo?await desktop.sourceInfo(source.id):{available:true};if(!info.available)return {missing:true,error:info.error||'Original file unavailable.'};
  if(source.kind==='document'){
   const doc=await desktop.readDocument(source.id);if(doc.format==='text')return {text:doc.text.slice(0,400),kind:'text',...info};
   const pdfjs=await import('../node_modules/pdfjs-dist/build/pdf.mjs');pdfjs.GlobalWorkerOptions.workerSrc=new URL('../node_modules/pdfjs-dist/build/pdf.worker.mjs',import.meta.url).href;const bytes=Uint8Array.from(atob(doc.data),c=>c.charCodeAt(0));const task=pdfjs.getDocument({data:bytes,isEvalSupported:false,useWasm:false,useSystemFonts:true,disableAutoFetch:true,disableStream:true,maxImageSize:4000000});try{const pdf=await task.promise,page=await pdf.getPage(1),base=page.getViewport({scale:1}),view=page.getViewport({scale:Math.min(280/base.width,180/base.height)}),canvas=document.createElement('canvas');canvas.width=Math.ceil(view.width);canvas.height=Math.ceil(view.height);await page.render({canvasContext:canvas.getContext('2d'),viewport:view}).promise;return {image:canvas.toDataURL(),pages:pdf.numPages,kind:'pdf',...info};}finally{await task.destroy();}
  }
  const data=await desktop.readAsset(source.id);if(typeof data!=='string')throw Error('Media unavailable.');
  if(source.kind==='audio'){
   if(source.audioResearch?.duration>600||data.length>15*1024*1024)return {kind:'audio',placeholder:'Audio recording',duration:source.audioResearch?.duration,...info};
   const context=new AudioContext();try{const bytes=Uint8Array.from(atob(data.split(',')[1]),c=>c.charCodeAt(0));const decoded=await context.decodeAudioData(bytes.buffer);if(decoded.duration>600)return {kind:'audio',placeholder:'Audio recording',duration:decoded.duration,...info};const canvas=document.createElement('canvas');canvas.width=280;canvas.height=120;const g=canvas.getContext('2d'),samples=decoded.getChannelData(0),step=Math.max(1,Math.floor(samples.length/140));g.fillStyle='#18372c';g.fillRect(0,0,280,120);g.fillStyle='#96d9bd';for(let i=0;i<140;i++){let peak=0;for(let j=i*step;j<Math.min((i+1)*step,samples.length);j+=Math.max(1,Math.floor(step/200)))peak=Math.max(peak,Math.abs(samples[j]));const h=Math.max(2,peak*100);g.fillRect(i*2,60-h/2,1,h);}return {image:canvas.toDataURL(),duration:decoded.duration,kind:'audio',...info};}finally{await context.close();}
  }
  const media=document.createElement(source.kind==='video'?'video':'img');if(data.startsWith('holmes-media:'))media.crossOrigin='anonymous';if(source.kind==='video'){media.muted=true;media.preload='auto';}
  try{
   await new Promise((resolve,reject)=>{const timer=setTimeout(()=>finish(Error('Preview timed out.')),8000),finish=error=>{clearTimeout(timer);media.onload=media.onloadeddata=media.onerror=null;error?reject(error):resolve();};media.onload=media.onloadeddata=()=>finish();media.onerror=()=>finish(Error('Unsupported media preview.'));media.src=data;});
   const canvas=document.createElement('canvas');
   const width=media.videoWidth||media.naturalWidth,height=media.videoHeight||media.naturalHeight;
   const scale=Math.min(280/width,160/height);
   canvas.width=Math.max(1,Math.round(width*scale));
   canvas.height=Math.max(1,Math.round(height*scale));
   canvas.getContext('2d').drawImage(media,0,0,canvas.width,canvas.height);
   return {image:canvas.toDataURL(),kind:source.kind,duration:Number.isFinite(media.duration)?media.duration:undefined,...info};
  }finally{
   if(media.tagName==='VIDEO')media.pause();
   media.removeAttribute('src');
   if(media.tagName==='VIDEO')media.load();
  }
 }
 function pump(){while(running<2&&queue.length){const job=queue.shift();running++;Promise.resolve().then(()=>job.epoch===epoch?thumbnail(job.source):{error:'Preview superseded.'}).catch(e=>({error:e.message,kind:job.source.kind})).then(job.resolve).finally(()=>{running--;pump();});}}
 function get(source){const signature=[source.kind,source.asset,source.linked,source.url].join('|'),old=cache.get(source.id);if(old?.signature===signature)return old.promise;if(queue.length>=100)return Promise.resolve({error:'Preview queue is busy.'});if(cache.size>=LIMIT)cache.delete(cache.keys().next().value);const promise=new Promise(resolve=>queue.push({source:{...source},epoch,resolve}));cache.set(source.id,{signature,promise});
  // A preview may start before an imported source has finished saving.
  promise.then(result=>{if(result.error&&!result.missing&&cache.get(source.id)?.promise===promise)cache.delete(source.id);});
  pump();return promise;}
 function mount(host,source){host.dataset.previewSource=source.id;host.textContent='Loading preview…';const generation=epoch,version=versions.get(source.id)||0;get(source).then(result=>{if(generation!==epoch||version!==(versions.get(source.id)||0)||!host.isConnected||host.dataset.previewSource!==source.id)return;host.replaceChildren();if(result.image){const image=document.createElement('img');image.alt=source.title;image.className='source-image';if(['image','video','youtube'].includes(result.kind))image.dataset.noirMedia='';image.src=result.image;image.referrerPolicy='no-referrer';image.onerror=()=>{image.remove();host.append(document.createTextNode('Preview unavailable'));};host.append(image);}else if(result.text){const text=document.createElement('pre');text.textContent=result.text;host.append(text);}else host.textContent=result.missing?'Original file unavailable':result.placeholder||source.kind+' preview unavailable';if(result.duration){const length=document.createElement('small');length.className='preview-duration';length.textContent=Math.floor(result.duration/60)+':'+String(Math.floor(result.duration%60)).padStart(2,'0');host.append(length);}host.dataset.previewMissing=String(!!result.missing);});}
 return {get,mount,reset,revision:id=>epoch+':'+(versions.get(id)||0)};
}
