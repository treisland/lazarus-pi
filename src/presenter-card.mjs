export const presenterLayouts=[
 {value:'split',label:'Presenter + Card'},
 {value:'card',label:'Full-screen Card'},
 {value:'presenter',label:'Presenter Only'}
];
const storyFonts=['editorial','sans','classic','mono'];
const storyShapes=['original','rounded','square','circle','portrait','landscape'];
export const defaultStoryAppearance={font:'editorial',textColor:'#faf1e1',background:'#201c19',accent:'#d89545',imageShape:'original'};
const imageFilename=/\.(?:png|jpe?g|webp|gif|avif|heic|tiff?|bmp|svg)$/i;

export function validateStoryAppearance(appearance){
 if(appearance===undefined)return;
 if(!appearance||!storyFonts.includes(appearance.font)||!storyShapes.includes(appearance.imageShape)||
  !['textColor','background','accent'].every(key=>typeof appearance[key]==='string'&&/^#[\da-f]{6}$/i.test(appearance[key])))throw Error('Invalid story appearance.');
}

export function validatePresenterStep(view){
 const step=view.presenter;
 if(step===undefined)return;
 if(!step||!presenterLayouts.some(layout=>layout.value===step.layout)||
  !['left','right'].includes(step.cameraSide)||
  !['headline','quote','image'].includes(step.format)||
  typeof step.headline!=='string'||step.headline.length>160||
  typeof step.detail!=='string'||step.detail.length>480||
  typeof step.hold!=='boolean'||
  step.imageShape!=null&&!storyShapes.includes(step.imageShape)||
  step.imageDetail!=null&&(!Number.isInteger(step.imageDetail.zoom)||step.imageDetail.zoom<2||step.imageDetail.zoom>4||
   !['x','y'].every(key=>Number.isInteger(step.imageDetail[key])&&step.imageDetail[key]>=0&&step.imageDetail[key]<=100))||
  [step.duration,step.detailDuration].some(value=>value!=null&&(!Number.isInteger(value)||value<300||value>3600000))||
  (step.layout==='presenter'?view.cardIds.length!==0:view.cardIds.length>1)){
  throw Error('Invalid presenter step.');
 }
}

export function presenterProjection(view,card,appearance=defaultStoryAppearance){
 if(!view.presenter)return {};
 const {layout,cameraSide,format,headline,detail,imageDetail,imageShape}=view.presenter;
 const cardTitle=card?.title.trim()||'';
 const title=card?(headline.trim()||(format==='image'&&imageFilename.test(cardTitle)?'':cardTitle)):'';
 return {presenter:{layout,cameraSide,format,
  headline:title,
  detail:card&&format!=='headline'?(detail.trim()||card.text.trim()).slice(0,480):'',
  appearance:{font:appearance.font,textColor:appearance.textColor,background:appearance.background,accent:appearance.accent,imageShape:imageShape||appearance.imageShape},
  ...(card&&format==='image'&&imageDetail?{imageDetail:{x:imageDetail.x,y:imageDetail.y,zoom:imageDetail.zoom}}:{})}};
}

export function buildPresenterStage(container,data,{preview=false,step=1}={}){
 const {layout,cameraSide,format,headline,detail,imageDetail,appearance=defaultStoryAppearance}=data.presenter;
 const card=data.cards[0];
 const frame=document.createElement('div');
 frame.className='presenter-frame';
 frame.dataset.layout=layout;
 frame.dataset.cameraSide=cameraSide;
 frame.dataset.font=appearance.font;
 frame.style.setProperty('--story-ink',appearance.textColor);
 frame.style.setProperty('--story-background',appearance.background);
 frame.style.setProperty('--story-accent',appearance.accent);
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
  if(headline||!card)content.append(title);
  if(detail){
   const text=document.createElement(format==='image'?'p':'blockquote');
   if(format==='image')text.className='presenter-image-detail';
   text.textContent=detail;
   content.append(text);
  }
  if(format==='image'&&card?.imageApproved&&/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(card.image)){
   const image=document.createElement('img');
   image.src=card.image;
   image.alt=headline||detail||'Evidence image';
   const viewport=document.createElement('div');
   viewport.className='presenter-image-window';
   viewport.dataset.shape=appearance.imageShape;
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
  const source=card?.citations.find(citation=>format!=='image'||!imageFilename.test(citation.title.trim()));
  if(source){
   const citation=document.createElement('p');
   citation.className='presenter-citation';
   const {title,locator}=source;
   citation.textContent=[title,locator].filter(Boolean).join(' · ');
   content.append(citation);
  }
  frame.append(content);
 }
 const previous=container.firstElementChild;
 frame.dataset.view=data.viewId;
 if(previous?.dataset.view===data.viewId&&previous.dataset.layout===layout&&previous.dataset.cameraSide===cameraSide){
  previous.dataset.font=frame.dataset.font;
  previous.style.cssText=frame.style.cssText;
  const oldClue=previous.querySelector('.presenter-clue'),newClue=frame.querySelector('.presenter-clue');
  if(oldClue&&newClue){
   oldClue.dataset.format=format;
   const oldImage=oldClue.querySelector('img'),newImage=newClue.querySelector('img');
   if(oldImage&&newImage&&oldImage.src===newImage.src){
    const viewport=oldImage.parentNode,newViewport=newImage.parentNode;
    viewport.dataset.shape=newViewport.dataset.shape;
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
