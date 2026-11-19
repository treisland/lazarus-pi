import {chooseLibraryIcon} from './icon-library.mjs';
import {icon} from './icons.mjs';
import {coverColors, coverLayouts, defaultCover, coverImage} from './project-cover.mjs';

const element = (tag, text) => {
 const node = document.createElement(tag);
 if(text) node.textContent = text;
 return node;
};
async function loadImage(data) {
 const image = new Image();
 image.src = data;
 await image.decode();
 return image;
}
export async function coverLayer(data, title) {
 const image = await loadImage(data);
 const canvas = element('canvas');
 const scale = Math.min(1, 420 / Math.max(image.width, image.height));
 canvas.width = Math.max(1, Math.round(image.width * scale));
 canvas.height = Math.max(1, Math.round(image.height * scale));
 const context = canvas.getContext('2d');
 context.fillStyle = '#fff';
 context.fillRect(0, 0, canvas.width, canvas.height);
 context.drawImage(image, 0, 0, canvas.width, canvas.height);
 const compressed = canvas.toDataURL('image/jpeg', .72);
 if(!coverImage(compressed)) throw Error('This image could not fit on the cover.');
 return {image:compressed, title:title.slice(0,200), crop:1};
}
export function coverClipping(card) {
 const canvas = element('canvas');
 canvas.width = 420;
 canvas.height = 270;
 const context = canvas.getContext('2d');
 context.fillStyle = '#f4ebd9';
 context.fillRect(0,0,420,270);
 context.fillStyle = '#302c24';
 context.font = 'bold 27px Georgia';
 context.fillText(card.title,24,46,372);
 context.font = '18px Georgia';
 const words = (card.text || card.type).split(/\s+/).slice(0,85);
 let line = '', y = 85;
 for(const word of words){
  if(context.measureText(line+word).width > 370){
   context.fillText(line,24,y,372);
   line='';y+=24;
   if(y>230)break;
  }
  line += word+' ';
 }
 if(y<=230)context.fillText(line,24,y,372);
 return coverLayer(canvas.toDataURL(),card.title);
}
export async function renderCover(cover) {
 const canvas=element('canvas');
 canvas.width=480;canvas.height=280;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle=cover.color;
 ctx.beginPath();
 ctx.roundRect(8,25,464,246,12);
 ctx.roundRect(25,9,157,55,12);
 ctx.fill();
 const layers=cover.layout==='Single image'?cover.layers.slice(0,1):cover.layers;
 const images=await Promise.all(layers.map(layer=>loadImage(layer.image).catch(()=>null)));
 const placements=layers.length===1?[[240,137,372,194,0]]:
  cover.layout==='Clippings'?[[145,122,222,155,-.04],[340,121,200,147,.05],[250,182,205,120,-.03]]:
  [[146,126,224,155,-.09],[312,116,210,148,.10],[326,178,192,120,-.04]];
 images.forEach((image,index)=>{
  if(!image)return;
  const [x,y,width,height,angle]=placements[index],crop=layers[index].crop;
  const scale=Math.max(width/image.width,height/image.height)*crop;
  ctx.save();ctx.translate(x,y);ctx.rotate(angle);
  ctx.fillStyle='#fbf4e6';ctx.fillRect(-width/2-5,-height/2-5,width+10,height+10);
  ctx.beginPath();ctx.rect(-width/2,-height/2,width,height);ctx.clip();
  ctx.drawImage(image,-image.width*scale/2,-image.height*scale/2,image.width*scale,image.height*scale);
  ctx.restore();
 });
 if(cover.icon){
  const svg=icon(cover.icon).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" ').replace('currentColor','#332e25');
  const art=await loadImage('data:image/svg+xml,'+encodeURIComponent(svg));
  const size=layers.length?24:92;
  ctx.drawImage(art,layers.length?39:(480-size)/2,layers.length?19:82,size,size);
 }
 if(cover.note){
  ctx.fillStyle='#fff1c2';ctx.fillRect(28,212,424,40);
  ctx.fillStyle='#302c24';ctx.font='italic 21px Georgia';ctx.fillText(cover.note,41,238,398);
 }
 const full=canvas.toDataURL('image/png');
 if(full.length<=300000)return full;
 const reduced=element('canvas');reduced.width=320;reduced.height=187;
 reduced.getContext('2d').drawImage(canvas,0,0,reduced.width,reduced.height);
 return reduced.toDataURL('image/png');
}
export async function editProjectCover({current, incoming=[], sources, readSource, onSave}) {
 const dialog=element('dialog');
 dialog.className='project-cover-editor';
 dialog.setAttribute('aria-label','Customize cover');
 const draft=structuredClone(current || defaultCover());
 const heading=element('h2','Customize cover'), preview=element('img');
 preview.alt='Case Desk cover preview';
 const error=element('p');error.setAttribute('role','status');
 const labels=element('div'),rows=element('ol'),actions=element('footer');
 const control=(title,input)=>{
  const label=element('label',title);
  label.append(input);labels.append(label);
 };
 const button=(title,action)=>{const b=element('button',title);b.type='button';b.onclick=action;return b;};
 const select=(items,value)=>{const input=element('select');for(const [key,label] of items){const option=element('option',label);option.value=key;input.append(option);}input.value=value;return input;};
 const layout=select(coverLayouts.map(value=>[value,value]),draft.layout);
 const color=select(coverColors.map((value,index)=>[value,['Manila','Teal','Blue','Rose','Olive'][index]]),draft.color);
 const note=element('input');note.maxLength=100;note.value=draft.note;
 control('Layout',layout);control('Folder color',color);control('Cover note',note);
 const source=select([['','Choose a project image'],...sources.map(item=>[item.id,item.title])],'');
 control('Project images',source);
 const file=element('input');file.type='file';file.accept='image/*';
 control('Local image',file);
 let revision=0,dragged=-1;
 const iconControl=button('Choose cover icon…',async()=>{
  const choice=await chooseLibraryIcon({recommended:draft.icon||'folder',label:'Clear cover icon'});
  if(choice===undefined)return;
  if(choice)draft.icon=choice;else delete draft.icon;
  updatePreview();
 });
 labels.append(iconControl);
 async function updatePreview(){
  const next=++revision;
  const data=await renderCover(draft);
  if(revision===next)preview.src=data;
 }
 function render(){
  rows.replaceChildren();
  draft.layers.forEach((layer,index)=>{
   const row=element('li'),title=element('span',layer.title);
   const grip=element('span','⠿');grip.className='cover-layer-grip';grip.draggable=true;
   grip.setAttribute('aria-hidden','true');
   grip.ondragstart=event=>{dragged=index;event.dataTransfer.setData('text/plain',String(index));event.dataTransfer.effectAllowed='move';};
   grip.ondragend=()=>{dragged=-1;};
   row.ondragover=event=>{if(dragged>=0){event.preventDefault();event.dataTransfer.dropEffect='move';}};
   row.ondrop=event=>{
    if(dragged<0||dragged===index)return;
    event.preventDefault();const [moved]=draft.layers.splice(dragged,1);
    draft.layers.splice(index,0,moved);dragged=-1;render();
   };
   const zoom=element('input');zoom.type='range';zoom.min=1;zoom.max=2;zoom.step=.05;zoom.value=layer.crop;
   zoom.setAttribute('aria-label','Crop '+layer.title);
   zoom.oninput=()=>{layer.crop=Number(zoom.value);updatePreview();};
   const move=delta=>{const target=index+delta;[draft.layers[index],draft.layers[target]]=[draft.layers[target],draft.layers[index]];render();};
   const up=button('Move back',()=>move(-1)),down=button('Move forward',()=>move(1));
   up.disabled=index===0;down.disabled=index===draft.layers.length-1;
   row.append(grip,title,zoom,up,down,button('Remove',()=>{draft.layers.splice(index,1);render();}));rows.append(row);
  });
  updatePreview();
 }
 async function addImage(getData,title){
  try{
   if(draft.layers.length>=3)throw Error('Remove a layer before adding another image.');
   const layer=await coverLayer(await getData(),title);
   if(draft.layers.length>=3)throw Error('Remove a layer before adding another image.');
   draft.layers.push(layer);error.textContent='';render();
  }catch(err){error.textContent=err.message;}
 }
 source.onchange=async()=>{
  const item=sources.find(item=>item.id===source.value);
  source.value='';
  if(item)await addImage(()=>readSource(item.id),item.title);
 };
 file.onchange=async()=>{
  const item=file.files[0];file.value='';
  if(!item)return;
  if(item.size>25*1024*1024){error.textContent='Choose an image smaller than 25 MB.';return;}
  await addImage(()=>new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result);
   reader.onerror=()=>reject(Error('The image could not be read.'));
   reader.readAsDataURL(item);
  }),item.name);
 };
 layout.onchange=()=>{draft.layout=layout.value;updatePreview();};
 color.onchange=()=>{draft.color=color.value;updatePreview();};
 note.oninput=()=>{draft.note=note.value;updatePreview();};
 if(incoming.length){
  draft.layers=incoming.slice(0,3);
  if(draft.layers.length>1&&draft.layout==='Single image')draft.layout=layout.value='Photo stack';
  if(current?.layers.length){
   const add=button('Add to existing cover',()=>{
    if(current.layers.length+incoming.length>3){error.textContent='The existing and new layers exceed the three-layer limit.';return;}
    draft.layers=[...structuredClone(current.layers),...incoming];error.textContent='';render();
   });
   const replace=button('Replace cover images',()=>{draft.layers=incoming.slice(0,3);error.textContent='';render();});
   dialog.append(heading,preview,add,replace);
  }
 }
 if(!dialog.contains(heading))dialog.append(heading,preview);
 const save=button('Save cover',async()=>{
  save.disabled=true;
  try{const value=structuredClone(draft);value.preview=await renderCover(value);await onSave(value);dialog.close();}
  catch(err){error.textContent=err.message;save.disabled=false;}
 });
 save.className='primary';
 actions.append(button('Restore default',async()=>{await onSave(null);dialog.close();}),button('Cancel',()=>dialog.close()),save);
 dialog.append(labels,rows,error,actions);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 document.body.append(dialog);dialog.showModal();render();
}
