import {buildStage} from './stage.mjs';
let resize;
window.audience.onView(d=>{document.getElementById('audience-project').textContent=d.title;document.getElementById('audience-title').textContent=d.viewTitle;document.body.classList.toggle('reduced',d.reduced);document.body.classList.toggle('presenter-output',!!d.presenter);document.body.classList.toggle('presenter-keyed',!!d.cutout);resize=buildStage(document.getElementById('audience-stage'),d,d.step);});
window.addEventListener('resize',()=>resize?.());
document.getElementById('audience-prev').onclick=()=>window.audience.command('previous');
document.getElementById('audience-next').onclick=()=>window.audience.command('next');
window.addEventListener('keydown',e=>{if(e.target.closest('audio,video,input,select'))return;if(['ArrowRight',' ','PageDown'].includes(e.key)){e.preventDefault();window.audience.command('next');}if(['ArrowLeft','PageUp'].includes(e.key))window.audience.command('previous');if(e.key==='Escape')window.audience.command('close');if(e.key.toLowerCase()==='f'){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen();}});
window.audience.ready();
document.getElementById('audience-reset').onclick=()=>resize?.reset?.();
window.addEventListener('keydown',event=>{
 if(event.key.toLowerCase()==='k'&&!event.repeat&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
  document.body.classList.toggle('presenter-keyed');
  window.audience.command('cutout');
 }
});
