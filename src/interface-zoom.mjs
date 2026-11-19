const levels=[80,90,100,110,125,150];
const preference='th-interface-zoom';

export function mountInterfaceZoom({apply,onError}){
 let percent=Number(localStorage.getItem(preference));
 if(!levels.includes(percent))percent=100;
 let pending=Promise.resolve();
 const events=new EventTarget();
 function set(next){
  if(next===percent)return;
  percent=next;
  events.dispatchEvent(new Event('change'));
  pending=pending.then(async()=>{
   await apply(next);
   localStorage.setItem(preference,next);
  }).catch(error=>{
   if(percent===next){
    percent=Number(localStorage.getItem(preference))||100;
    events.dispatchEvent(new Event('change'));
   }
   onError(error);
  });
 }
 function act(action){
  if(action==='reset')set(100);
  else set(levels[Math.max(0,Math.min(levels.length-1,levels.indexOf(percent)+action))]);
 }
 window.addEventListener('keydown',event=>{
  if(!(event.ctrlKey||event.metaKey)||event.altKey||event.defaultPrevented)return;
  const action={'+':1,'=':1,'-':-1,'0':'reset'}[event.key];
  if(action===undefined)return;
  event.preventDefault();
  event.stopPropagation();
  act(action);
 },true);
 function controls(){
  const row=document.createElement('div');
  row.className='interface-zoom';
  const label=document.createElement('label');
  label.textContent='Interface zoom';
  const select=document.createElement('select');
  for(const value of levels)select.add(new Option(value+'%',value));
  select.onchange=()=>set(Number(select.value));
  label.append(select);
  row.append(label);
  const buttons=[[-1,'Zoom out','−'],[1,'Zoom in','+'],['reset','Reset interface zoom','Reset']].map(([action,name,text])=>{
   const button=document.createElement('button');
   button.type='button';
   button.textContent=text;
   button.setAttribute('aria-label',name);
   button.title=name;
   button.onclick=()=>act(action);
   row.append(button);
   return button;
  });
  function sync(){
   select.value=percent;
   buttons[0].disabled=percent===levels[0];
   buttons[1].disabled=percent===levels.at(-1);
   buttons[2].disabled=percent===100;
  }
  return {row,sync};
 }
 // The two controls share the same application preference.
 const menu=controls(),settings=controls();
 events.addEventListener('change',()=>{
  menu.sync();
  settings.sync();
 });
 menu.sync();
 settings.sync();
 if(percent!==100)pending=apply(percent).catch(onError);
 return {menu:menu.row,settings:settings.row};
}
