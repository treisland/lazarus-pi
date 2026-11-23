import {buildStage} from './stage.mjs';
let resize;
window.audience.onView(d=>{document.getElementById('audience-project').textContent=d.title;document.getElementById('audience-title').textContent=d.viewTitle;document.body.classList.toggle('reduced',d.reduced);document.body.classList.toggle('presenter-output',!!d.presenter);document.body.classList.toggle('presenter-keyed',!!d.cutout);resize=buildStage(document.getElementById('audience-stage'),d,d.step);});
window.addEventListener('resize',()=>resize?.());
document.getElementById('audience-prev').onclick=()=>window.audience.command('previous');
document.getElementById('audience-next').onclick=()=>window.audience.command('next');
function toggleFullscreen(){
 const transition=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
 transition.catch(()=>{});
}
const fullscreen=document.getElementById('audience-fullscreen');
fullscreen.onclick=toggleFullscreen;
fullscreen.hidden=!document.fullscreenEnabled;
document.addEventListener('fullscreenchange',()=>{fullscreen.textContent=document.fullscreenElement?'Exit full screen':'Full screen';});
document.getElementById('audience-close').onclick=()=>window.audience.command('close');
window.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||
    event.target.closest('audio,video,input,select,textarea,[contenteditable]'))return;
 if(event.key===' '&&event.target.closest('button,a,summary'))return;
 const command={ArrowRight:'next',' ':'next',PageDown:'next',ArrowLeft:'previous',PageUp:'previous',Escape:'close'}[event.key];
 if(command){event.preventDefault();window.audience.command(command);}
 else if(event.key.toLowerCase()==='f'&&document.fullscreenEnabled){event.preventDefault();toggleFullscreen();}
});
window.audience.ready();
document.getElementById('audience-reset').onclick=()=>resize?.reset?.();
window.addEventListener('keydown',event=>{
 if(event.key.toLowerCase()==='k'&&!event.defaultPrevented&&!event.isComposing&&!event.target.closest('input,textarea,select,[contenteditable]')&&!event.repeat&&!event.ctrlKey&&!event.altKey&&!event.metaKey){
  document.body.classList.toggle('presenter-keyed');
  window.audience.command('cutout');
 }
});
