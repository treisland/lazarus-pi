import {photoEntity,entityImageSourceId} from './entity-images.mjs';
import {applyMediaFit} from './media-fit.mjs';
import {youtubeId} from './media-viewer.mjs';
import {attachmentMarkup,mountCardAttachments} from './card-attachment-media.mjs';
export function mediaMarkup(card,sources=[]){
 const attachments=attachmentMarkup(card);
 if(attachments)return attachments;
 if(!photoEntity(card)&&!['image','audio'].includes(card.type)&&card.attributes?.mediaKind!=='video'&&sources.find(s=>s.id===card.sourceId)?.kind!=='document'&&!youtubeId(sources.find(s=>s.id===card.sourceId)?.url))return '';
 return '<div class="card-media" data-media-slot="'+card.id+'"></div>';
}

// Media elements stay mounted through selection, movement, resize and other card updates.
export function mountCardMedia(layer,cards,cache,sources,previews=null){
 mountCardAttachments(layer,cards,cache,sources);
 for(const original of cards){const card=photoEntity(original)?{...original,type:'image',sourceId:entityImageSourceId(original)}:original;
  const slot=layer.querySelector('[data-media-slot="'+card.id+'"]');if(!slot)continue;
  const reference=sources.find(s=>s.id===card.sourceId),youtube=youtubeId(reference?.url);if(reference?.kind!=='audio')applyMediaFit(slot,card);
  if(reference?.kind==='document'&&previews){const key='document:'+reference.id+':'+reference.asset+':'+previews.revision(reference.id);if(slot.mediaKey!==key){slot.mediaKey=key;previews.mount(slot,reference);}continue;}
  if(youtube){
   const key='youtube:'+youtube;if(slot.mediaKey===key)continue;slot.mediaKey=key;slot.replaceChildren();slot.classList.add('youtube-card-media');applyMediaFit(slot,card);
   const actions=document.createElement('div');actions.className='youtube-card-actions';
   const external=document.createElement('button');external.type='button';external.textContent='Open on YouTube';external.onclick=()=>window.desktop.openResearchURL('https://www.youtube.com/watch?v='+youtube).catch(()=>{external.textContent='Could not open. Try again';});
   if(window.desktop.web){actions.append(external);slot.append(actions);continue;}
   const poster=document.createElement('button');poster.type='button';poster.className='youtube-card-poster';poster.setAttribute('aria-label','Play '+card.title+' on board');
   const image=document.createElement('img');image.src='https://i.ytimg.com/vi/'+youtube+'/hqdefault.jpg';image.alt='';image.referrerPolicy='no-referrer';image.loading='lazy';image.onerror=()=>image.remove();
   const play=document.createElement('span');play.textContent='▶ Play YouTube video';poster.append(image,play);
   const larger=document.createElement('button');larger.type='button';larger.dataset.viewMedia=reference.id;larger.textContent='Open viewer';actions.append(larger,external);const screen=document.createElement('div');screen.className='youtube-card-screen';screen.append(poster);slot.append(screen,actions);
   poster.onclick=()=>{const frame=document.createElement('iframe');frame.title=card.title;frame.dataset.boardYoutube='';frame.allow='autoplay; encrypted-media; picture-in-picture';frame.referrerPolicy='strict-origin-when-cross-origin';frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');frame.src='https://www.youtube-nocookie.com/embed/'+youtube+'?autoplay=1&enablejsapi=1&origin=https%3A%2F%2Ftrue-holmes.local';poster.replaceWith(frame);};
   continue;
  }
  slot.classList.remove('youtube-card-media');
  const kind=card.attributes?.mediaKind==='video'?'video':card.type;
  const source=sources.find(s=>s.id===card.sourceId&&s.kind===(card.attributes?.mediaKind==='video'?'video':card.type));
  const data=source?cache.get(source.id):undefined;
  const key=JSON.stringify([kind,card.sourceId,card.attributes?.audioStart,card.attributes?.audioEnd]);
  if(slot.mediaData===data&&slot.mediaKey===key)continue;
  slot.mediaData=data;slot.mediaKey=key;slot.replaceChildren();
  const unavailable=()=>{
   slot.replaceChildren();
   const message=document.createElement('span');message.className='media-placeholder';message.textContent=data?.error?'Media unavailable. Locate or replace the original file.':'Attach '+(kind==='audio'?'an audio recording':kind==='video'?'a video':'an image')+' to this evidence.';
   if(source)message.textContent='Media unavailable. Locate or replace the original file.';
   const button=document.createElement('button');button.type='button';if(source)button.dataset.replaceMedia=card.id;else button.dataset.attachMedia=card.id;button.textContent=source?'Replace media…':'Choose '+(kind==='audio'?'recording':kind==='video'?'video':'image')+'…';slot.append(message,button);
  };
  if(!source||data?.error){unavailable();continue;}
  if(typeof data!=='string'){const message=document.createElement('span');message.className='media-placeholder';message.textContent='Loading '+card.type+'…';slot.append(message);continue;}
  if(card.attributes?.mediaKind==='video'){const video=document.createElement('video');video.controls=true;video.preload='metadata';video.src=data;video.setAttribute('aria-label','Play '+card.title);video.onerror=unavailable;slot.append(video);}
  else if(card.type==='image'){
   const image=document.createElement('img');image.className='source-image';image.onerror=unavailable;image.src=data;image.alt=card.title;image.draggable=false;slot.append(image);
  }else{
   const audio=document.createElement('audio');audio.controls=true;audio.preload='metadata';audio.onerror=unavailable;audio.src=data;audio.setAttribute('aria-label','Play '+card.title);
   const start=Number.isFinite(card.attributes?.audioStart)?card.attributes.audioStart:0;
   const end=Number.isFinite(card.attributes?.audioEnd)?card.attributes.audioEnd:Infinity;
   audio.addEventListener('loadedmetadata',()=>{if(start<audio.duration)audio.currentTime=start;});
   audio.addEventListener('play',()=>{if(audio.currentTime<start||audio.currentTime>=end-.01)audio.currentTime=start;});
   audio.addEventListener('timeupdate',()=>{if(!audio.paused&&audio.currentTime>=end){audio.pause();audio.currentTime=end;}});
   audio.addEventListener('seeking',()=>{if(audio.currentTime<start)audio.currentTime=start;else if(Number.isFinite(end)&&audio.currentTime>end)audio.currentTime=end;});
   slot.append(audio);
   if(Number.isFinite(end)){const range=document.createElement('small');range.className='media-range';range.textContent=start.toFixed(1)+'–'+end.toFixed(1)+' seconds · excerpt';slot.append(range);}
  }
 }
}
export function pauseBoardYouTube(){
 for(const frame of document.querySelectorAll('[data-board-youtube]')){
  if(frame.resetBoardAttachment)frame.resetBoardAttachment();
  else frame.contentWindow?.postMessage(JSON.stringify({event:'command',func:'pauseVideo',args:[]}),'https://www.youtube-nocookie.com');
 }
}
