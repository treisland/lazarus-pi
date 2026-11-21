export function mountBoardMotion({host,world,getCamera,setCamera,isReduced}){
 const transform=({x,y,zoom})=>'translate('+x+'px,'+y+'px) scale('+zoom+')';
 let animation,sliding=false;
 function cancel({retainPosition=false}={}){
  if(!animation)return;
  const matrix=retainPosition&&sliding?new DOMMatrixReadOnly(getComputedStyle(world).transform):null;
  animation.cancel();
  animation=null;
  if(matrix)setCamera({x:matrix.e,y:matrix.f,zoom:matrix.a});
 }
 function move(next,{crossBoard=false}={}){
  cancel({retainPosition:!crossBoard});
  const current=getCamera();
  setCamera(next);
  const distance=Math.hypot(next.x-current.x,next.y-current.y);
  if(isReduced()||(!crossBoard&&distance<1&&Math.abs(next.zoom-current.zoom)<.001))return;
  sliding=!crossBoard&&distance<Math.max(host.clientWidth,host.clientHeight)*1.25&&Math.abs(Math.log(next.zoom/current.zoom))<.55;
  animation=sliding
   ?world.animate([{transform:transform(current)},{transform:transform(next)}],{duration:200,easing:'ease-out'})
   :world.animate([{opacity:0},{opacity:1}],{duration:150,easing:'ease-out'});
  animation.onfinish=()=>{animation=null;};
 }
 const interrupt=()=>cancel({retainPosition:true});
 host.addEventListener('wheel',interrupt,{capture:true,passive:true});
 host.addEventListener('pointerdown',interrupt,true);
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 preference.addEventListener('change',()=>{if(isReduced())cancel();});
 return {move,cancel};
}
