export function mountBoardMotion({host,world,getCamera,setCamera,isReduced}){
 const transform=({x,y,zoom})=>'translate('+x+'px,'+y+'px) scale('+zoom+')';
 let animation,sliding=false;
 function getRenderedCamera(){
  if(!animation||!sliding)return getCamera();
  const matrix=new DOMMatrixReadOnly(getComputedStyle(world).transform);
  return {x:matrix.e,y:matrix.f,zoom:matrix.a};
 }
 function cancel({retainPosition=false}={}){
  if(!animation)return;
  const camera=retainPosition&&sliding?getRenderedCamera():null;
  animation.cancel();
  animation=null;
  if(camera)setCamera(camera);
 }
 function move(next,{crossBoard=false,interpolate=false}={}){
  const target=getCamera();
  if(animation&&!crossBoard&&next.x===target.x&&next.y===target.y&&next.zoom===target.zoom)return;
  cancel({retainPosition:!crossBoard});
  const current=getCamera();
  setCamera(next);
  const distance=Math.hypot(next.x-current.x,next.y-current.y);
  if(isReduced()||(!crossBoard&&distance<1&&Math.abs(next.zoom-current.zoom)<.001))return;
  sliding=!crossBoard&&(interpolate||distance<Math.max(host.clientWidth,host.clientHeight)*1.25&&Math.abs(Math.log(next.zoom/current.zoom))<.55);
  const zooming=Math.abs(next.zoom-current.zoom)>=.001;
  animation=sliding
   ?world.animate([{transform:transform(current)},{transform:transform(next)}],{
    duration:zooming?300:200,easing:zooming?'ease-in-out':'ease-out',
   })
   :world.animate([{opacity:0},{opacity:1}],{duration:150,easing:'ease-out'});
  animation.onfinish=()=>{animation=null;};
 }
 const interrupt=()=>cancel({retainPosition:true});
 host.addEventListener('wheel',interrupt,{capture:true,passive:true});
 host.addEventListener('pointerdown',event=>{
  if(!event.target.closest('.zoom-controls'))interrupt();
 },true);
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 preference.addEventListener('change',()=>{if(isReduced())cancel();});
 return {move,cancel,getRenderedCamera};
}
