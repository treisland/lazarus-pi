export const presenterLayouts=[
 {value:'split',label:'Presenter + Card'},
 {value:'card',label:'Full-screen Card'},
 {value:'presenter',label:'Presenter Only'}
];

export function validatePresenterStep(view){
 const step=view.presenter;
 if(step===undefined)return;
 if(!step||!presenterLayouts.some(layout=>layout.value===step.layout)||
  !['left','right'].includes(step.cameraSide)||
  !['headline','quote','image'].includes(step.format)||
  typeof step.headline!=='string'||step.headline.length>160||
  typeof step.detail!=='string'||step.detail.length>480||
  typeof step.hold!=='boolean'||
  step.imageDetail!=null&&(!Number.isInteger(step.imageDetail.zoom)||step.imageDetail.zoom<2||step.imageDetail.zoom>4||
   !['x','y'].every(key=>Number.isInteger(step.imageDetail[key])&&step.imageDetail[key]>=0&&step.imageDetail[key]<=100))||
  step.duration!=null&&(!Number.isInteger(step.duration)||step.duration<300||step.duration>3600000)||
  (step.layout==='presenter'?view.cardIds.length!==0:view.cardIds.length>1)){
  throw Error('Invalid presenter step.');
 }
}

export function presenterProjection(view,card){
 if(!view.presenter)return {};
 const {layout,cameraSide,format,headline,detail,imageDetail}=view.presenter;
 return {presenter:{layout,cameraSide,format,
  headline:card?(headline||card.title):'',
  detail:card&&format==='quote'?(detail||card.text).slice(0,480):'',
  ...(card&&format==='image'&&imageDetail?{imageDetail:{x:imageDetail.x,y:imageDetail.y,zoom:imageDetail.zoom}}:{})}};
}

export function buildPresenterStage(container,data,{preview=false,step=1}={}){
 const {layout,cameraSide,format,headline,detail,imageDetail}=data.presenter;
 const card=data.cards[0];
 const frame=document.createElement('div');
 frame.className='presenter-frame';
 frame.dataset.layout=layout;
 frame.dataset.cameraSide=cameraSide;
 if(layout!=='card'){
  const camera=document.createElement('div');
  camera.className='presenter-camera';
  if(preview)camera.textContent='OBS camera area';
  frame.append(camera);
 }
 if(layout!=='presenter'){
  const content=document.createElement('article');
  content.className='presenter-clue';
  content.dataset.format=format;
  const title=document.createElement('h2');
  title.textContent=card?headline:'Evidence unavailable';
  if(headline.length>80)title.className='presenter-long-headline';
  content.append(title);
  if(detail){
   const text=document.createElement('blockquote');
   text.textContent=detail;
   content.append(text);
  }
  if(format==='image'&&card?.imageApproved&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(card.image)){
   const image=document.createElement('img');
   image.src=card.image;
   image.alt=card.title;
   const viewport=document.createElement('div');
   viewport.className='presenter-image-window';
   if(imageDetail){
    image.style.transformOrigin=imageDetail.x+'% '+imageDetail.y+'%';
    image.style.scale=step>1?String(imageDetail.zoom):'1';
   }
   viewport.append(image);
   content.append(viewport);
  }else if(preview&&format==='image'&&card){
   const status=document.createElement('p');
   status.className='presenter-citation';
   status.textContent=card.imageError||(!card.imageAvailable?'This card has no image available for presentation.':card.type==='person'?'Allow the portrait below to show it here.':'Allow the image below to show it here.');
   content.append(status);
  }
  if(card?.citations.length){
   const citation=document.createElement('p');
   citation.className='presenter-citation';
   const {title,locator}=card.citations[0];
   citation.textContent=[title,locator].filter(Boolean).join(' · ');
   content.append(citation);
  }
  frame.append(content);
 }
 const previous=container.firstElementChild;
 frame.dataset.view=data.viewId;
 if(previous?.dataset.view===data.viewId&&previous.dataset.layout===layout&&previous.dataset.cameraSide===cameraSide){
  const oldClue=previous.querySelector('.presenter-clue'),newClue=frame.querySelector('.presenter-clue');
  if(oldClue&&newClue){
   oldClue.dataset.format=format;
   const oldImage=oldClue.querySelector('img'),newImage=newClue.querySelector('img');
   if(oldImage&&newImage&&oldImage.src===newImage.src){
    const viewport=oldImage.parentNode,newViewport=newImage.parentNode;
    oldImage.style.transformOrigin=newImage.style.transformOrigin;
    oldImage.style.scale=newImage.style.scale;
    for(const child of [...oldClue.children])if(child!==viewport)child.remove();
    for(const child of [...newClue.children]){
     if(child===newViewport)continue;
     oldClue.insertBefore(child,child.tagName==='H2'?viewport:null);
    }
   }else{
    oldClue.replaceChildren(...newClue.childNodes);
   }
  }
  return;
 }
 if(data.transition!=='cut')frame.classList.add('presenter-enter');
 container.replaceChildren(frame);
}
