export function mediaMarkup(card){
 if(!['image','audio'].includes(card.type))return '';
 return '<div class="card-media" data-media-slot="'+card.id+'"></div>';
}

// Media elements stay mounted through selection, movement, resize and other card updates.
export function mountCardMedia(layer,cards,cache,sources){
 for(const card of cards.filter(c=>['image','audio'].includes(c.type))){
  const slot=layer.querySelector('[data-media-slot="'+card.id+'"]');if(!slot)continue;
  const source=sources.find(s=>s.id===card.sourceId&&s.kind===card.type);
  const data=source?cache.get(source.id):undefined;
  const key=JSON.stringify([card.sourceId,card.attributes?.audioStart,card.attributes?.audioEnd]);
  if(slot.mediaData===data&&slot.mediaKey===key)continue;
  slot.mediaData=data;slot.mediaKey=key;slot.replaceChildren();
  const unavailable=()=>{
   slot.replaceChildren();
   const message=document.createElement('span');message.className='media-placeholder';message.textContent=data?.error?'Media unavailable. Locate or replace the original file.':'Attach '+(card.type==='audio'?'an audio recording':'an image')+' to this evidence.';
   if(source)message.textContent='Media unavailable. Locate or replace the original file.';
   const button=document.createElement('button');button.type='button';button.dataset.attachMedia=card.id;button.textContent=source?'Replace media…':'Choose '+(card.type==='audio'?'recording':'image')+'…';slot.append(message,button);
  };
  if(!source||data?.error){unavailable();continue;}
  if(typeof data!=='string'){const message=document.createElement('span');message.className='media-placeholder';message.textContent='Loading '+card.type+'…';slot.append(message);continue;}
  if(card.type==='image'){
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
