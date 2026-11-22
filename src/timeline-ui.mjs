import {createFilterPopover, filterResultText, renderFilterChips} from './workspace-filters.mjs';
import {compareEvents, day, eventDateText, eventSpan, minute} from './timeline-events.mjs';

const el=(tag,text,cls)=>{
 const node=document.createElement(tag);
 if(text!==undefined)node.textContent=text;
 if(cls)node.className=cls;
 return node;
};
const monthLabel=new Intl.DateTimeFormat(undefined,{year:'numeric',month:'long',timeZone:'UTC'});
const dateLabel=new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',timeZone:'UTC'});
const timeLabel=new Intl.DateTimeFormat(undefined,{hour:'numeric',minute:'2-digit',timeZone:'UTC'});
const hour=60*minute;
const steps=[minute,5*minute,15*minute,30*minute,hour,3*hour,6*hour,12*hour,day,2*day,7*day,14*day,30*day,90*day,365*day];
const padding=28;
const labelWidth=180;

function timeTicks(start,end,target){
 const step=steps.find(value=>value>=target);
 if(step&&step<30*day){
  const ticks=[];
  for(let value=Math.ceil(start/step)*step;value<=end;value+=step){
   const text=step<day?(value%day===0?dateLabel.format(value):timeLabel.format(value)):dateLabel.format(value);
   ticks.push([value,text]);
  }
  return ticks;
 }
 const months=target<30*day?1:target<90*day?3:target<365*day?12:12*Math.ceil(target/(365*day));
 const date=new Date(start);
 date.setUTCHours(0,0,0,0);date.setUTCDate(1);
 const month=date.getUTCFullYear()*12+date.getUTCMonth();
 date.setUTCFullYear(0,Math.floor(month/months)*months,1);
 const ticks=[];
 for(;date.getTime()<=end;date.setUTCMonth(date.getUTCMonth()+months)){
  if(date.getTime()>=start)ticks.push([date.getTime(),months>=12?String(date.getUTCFullYear()):monthLabel.format(date)]);
 }
 return ticks;
}

export function mountTimeline({host,getEvents,getSelected,onSelect,onAdd,onCitation}){
 let view=localStorage.getItem('th-timeline-view')==='scale'?'scale':'chronology',scope='board',query='',certainty='',zoom=1,timer=null,playingId=null;
 let chart=null,plot=null,axis=null,viewMode='',scroll={left:0,top:0},context=null;
 let from='',to='',openingId=null,jumpDate='',visible=false,measuredWidth=0;
 const button=(text,action)=>{const node=el('button',text);node.type='button';node.onclick=action;return node;};
 function stop(clear=false){
  clearInterval(timer);timer=null;
  if(clear)playingId=null;
  updateSelection();
 }
 function entries(){
  return getEvents(scope).filter(event=>{
   const a=event.attributes,span=eventSpan(event);
   return (!query||[event.title,event.text,a.location,...(event.boardTitles||[])].some(value=>value?.toLowerCase().includes(query.toLowerCase())))&&
    (!certainty||a.datePrecision===certainty||certainty==='unknown'&&!a.dateStart)&&
    (!from||span&&span.end-(span.endExclusive?1:0)>=Date.parse(from))&&(!to||span&&span.start<Date.parse(to)+day);
  }).sort(compareEvents);
 }
 function jumpTo(value){
  if(!chart||!axis)return;
  chart.scrollLeft=axis.x(value)-chart.clientWidth/2;
 }
 function reveal(id){
  const target=[...host.querySelectorAll('[data-timeline-event]')].find(node=>node.dataset.timelineEvent===id);
  if(!target)return false;
  target.closest('details')?.setAttribute('open','');
  target.scrollIntoView({block:'nearest',inline:'center',behavior:'instant'});
  const plotTime=Number(target.dataset.plotTime);
  if(Number.isFinite(plotTime))jumpTo(plotTime);
  return true;
 }
 function updateSelection(){
  const selected=getSelected();
  for(const item of host.querySelectorAll('[data-timeline-event]'))item.setAttribute('aria-pressed',String(item.dataset.timelineEvent===selected));
  const head=plot?.querySelector('.timeline-playhead');
  if(head){
   const event=entries().find(item=>item.id===playingId);
   head.hidden=!event;
   if(event)head.style.left=axis.x(eventSpan(event).start)+'px';
  }
  const play=host.querySelector('#timeline-play');
  if(play)play.textContent=timer?'Pause timeline':'▶ Play timeline';
 }
 function changeSelection(id,follow=false){
  onSelect(id);
  updateSelection();
  if(follow)reveal(id);
 }
 function playbackEvents(){return entries().filter(event=>{const span=eventSpan(event);return span&&(!axis?.byHour||event.attributes.timeStart);});}
 function step(delta){
  const events=playbackEvents();
  if(!events.length)return;
  const index=events.findIndex(event=>event.id===(playingId||getSelected()));
  const next=index<0?(delta<0?events.at(-1):events[0]):events[index+delta];
  if(!next){stop();return;}
  playingId=next.id;changeSelection(next.id,true);
 }
 function play(){
  if(timer){stop();return;}
  const events=playbackEvents();
  if(!events.length)return;
  const event=events.find(item=>item.id===(playingId||getSelected()))||events[0];
  playingId=event.id;changeSelection(event.id,true);
  timer=setInterval(()=>step(1),1700);updateSelection();
 }
 function eventButton(event,compact=false){
  const choose=button('',()=>{stop(true);changeSelection(event.id);});
  choose.className='timeline-event';
  choose.dataset.timelineEvent=event.id;
  const date=el('span',eventDateText(event));
  choose.append(date,el('strong',event.title));
  if(!compact&&(event.attributes.location||event.boardTitles?.length)){
   choose.append(el('small',[event.attributes.location,event.boardTitles?.join(' · ')].filter(Boolean).join(' · ')));
  }
  return choose;
 }
 function eventRow(event){
  const row=el('div',undefined,'timeline-entry');
  row.append(eventButton(event));
  const actions=el('div',undefined,'timeline-entry-actions');
  if(event.citations.length)actions.append(button('Open citation',()=>{stop(true);changeSelection(event.id);onCitation(event);}));
  const show=button('Show on board',()=>stop(true));
  show.dataset.jumpCard=event.id;
  actions.append(show);row.append(actions);return row;
 }
 function undated(events,open=false){
  if(!events.length)return;
  const group=el('details',undefined,'timeline-undated');group.open=open;
  group.append(el('summary','Undated · '+events.length+' '+(events.length===1?'event':'events')));
  group.append(...events.map(eventRow));host.append(group);
 }
 function chronology(events){
  const dated=events.filter(event=>eventSpan(event));
  let last='',group;
  for(const event of dated){
   const key=event.attributes.dateStart.slice(0,7);
   if(key!==last){group=el('section',undefined,'timeline-month');group.append(el('h3',monthLabel.format(eventSpan(event).start)));host.append(group);last=key;}
   group.append(eventRow(event));
  }
  undated(events.filter(event=>!eventSpan(event)),true);
 }
 function timeScale(events){
  const dated=events.filter(event=>eventSpan(event));
  if(!dated.length){undated(events);return;}
  const spans=dated.map(event=>({event,...eventSpan(event)}));
  const earliest=Math.min(...spans.map(span=>span.start)),latest=Math.max(...spans.map(span=>span.end));
  const start=Math.floor(earliest/day)*day,end=Math.max(start+day,Math.ceil(latest/day)*day);
  const base=Math.max(host.clientWidth-36,740);
  measuredWidth=host.clientWidth;
  const width=Math.min(base*zoom,160_000);
  axis={x:value=>padding+(value-start)/(end-start)*(width-2*padding-labelWidth),byHour:(end-start)/(width-2*padding-labelWidth)*100<day};
  chart=el('div',undefined,'timeline-chart');chart.tabIndex=0;chart.setAttribute('aria-label','Horizontal event timeline');
  chart.title='Times are plotted as reported. Time zone labels appear on events when provided.';
  plot=el('div',undefined,'timeline-plot');plot.style.width=width+'px';
  const ticks=el('div',undefined,'timeline-ruler');
  for(const [value,text] of timeTicks(start,end,(end-start)/(width-2*padding-labelWidth)*105)){
   const tick=el('div',undefined,'timeline-tick');tick.style.left=axis.x(value)+'px';tick.append(el('span',text));ticks.append(tick);
  }
  plot.append(ticks);
  const lanes=[];
  for(const span of spans.filter(item=>!axis.byHour||!item.dateOnly)){
   const left=axis.x(span.start),duration=axis.x(span.end)-left,occupied=left+Math.max(labelWidth,duration);
   let lane=lanes.findIndex(right=>right+12<=left);
   if(lane===-1)lane=lanes.length;
   lanes[lane]=occupied;
   const marker=eventButton(span.event,true);marker.dataset.plotTime=span.start;
   marker.classList.add('timeline-marker',duration?'duration':'moment');
   if(['approximate','disputed'].includes(span.event.attributes.datePrecision))marker.classList.add('uncertain');
   marker.style.setProperty('--mark-length',Math.max(10,duration)+'px');
   marker.style.setProperty('--guide-length',(9+lane*64)+'px');
   marker.style.left=left+'px';marker.style.top=(55+lane*64)+'px';
   plot.append(marker);
  }
  plot.style.height=Math.max(150,70+lanes.length*64)+'px';
  const head=el('div',undefined,'timeline-playhead');head.hidden=true;head.setAttribute('aria-hidden','true');plot.append(head);
  chart.append(plot);
  const dateOnly=spans.filter(span=>axis.byHour&&span.dateOnly);
  if(dateOnly.length){
   const group=el('section',undefined,'timeline-time-unknown');group.append(el('h3','Time unknown'));
   group.append(...dateOnly.map(span=>eventRow(span.event)));host.append(group);
  }
  host.append(chart);
  undated(events.filter(event=>!eventSpan(event)));
 }
 function render(key,active){
  visible=active;
  if(!active){stop();return;}
  const filtersOpen=context===key&&Boolean(host.querySelector('#timeline-filter-popover:popover-open'));
  if(context!==key){context=key;stop(true);scroll={left:0,top:0};query=certainty=from=to=jumpDate='';zoom=1;}
  else if(viewMode===view)scroll={left:chart?.scrollLeft||0,top:host.scrollTop};
  const focused=document.activeElement;
  const focus=focused?.id;
  const selectionRange=focused?.type==='search'?[focused.selectionStart,focused.selectionEnd]:null;
  host.replaceChildren();chart=plot=axis=null;viewMode=view;
  const events=entries();
  const actions=el('div',undefined,'workspace-actions timeline-toolbar');
  actions.append(el('h2',scope==='board'?'Events on this board':'Events across boards'));
  for(const [value,text] of [['chronology','Chronology'],['scale','Time scale']]){
   const toggle=button(text,()=>{if(view===value)return;stop(true);view=value;localStorage.setItem('th-timeline-view',view);scroll={left:0,top:0};render(key,true);reveal(getSelected());});
   toggle.setAttribute('aria-pressed',String(view===value));toggle.id='timeline-view-'+value;actions.append(toggle);
  }
  const add=button('＋ Add event',onAdd);add.className='primary';add.id='timeline-add-event';actions.append(add);
  host.append(actions);
  const filters=el('div',undefined,'timeline-filters');
  const filterMenu=createFilterPopover('timeline-filter-popover',{title:'Timeline filters'});
  filterMenu.trigger.id='timeline-filter-toggle';
  const field=(id,name,node,target=filters)=>{const label=el('label',name);node.id=id;label.append(node);target.append(label);};
  const search=el('input');search.type='search';search.value=query;search.oninput=()=>{query=search.value;stop(true);render(key,true);};
  field('timeline-search','Search events',search);
  const select=(id,name,items,current,change,target)=>{
   const node=el('select');
   for(const [value,label] of items){const option=el('option',label);option.value=value;node.append(option);}
   node.value=current;node.onchange=()=>{change(node.value);stop(true);render(key,true);};field(id,name,node,target);
  };
  select('timeline-scope','Scope',[['board','This board'],['project','All boards']],scope,value=>scope=value);
  const certaintyOptions=[['','Any certainty'],['exact','Exact'],['approximate','Approximate'],['disputed','Disputed'],['range','Range recorded'],['unknown','Unknown']];
  select('timeline-certainty','Date certainty',certaintyOptions,certainty,value=>certainty=value,filterMenu.body);
  for(const [id,name,value,change] of [['timeline-from','From',from,v=>from=v],['timeline-to','To',to,v=>to=v]]){
   const input=el('input');input.type='date';input.value=value;input.onchange=()=>{change(input.value);stop(true);render(key,true);};field(id,name,input,filterMenu.body);
  }
  const updateFilters=()=>{stop(true);render(key,true);};
  const clearFilters=()=>{query=certainty=from=to='';updateFilters();};
  const chips=el('div');
  const activeFilters=[
   query&&{label:'Search · '+query,remove:()=>{query='';updateFilters();}},
   certainty&&{label:'Date certainty · '+certaintyOptions.find(([value])=>value===certainty)?.[1],remove:()=>{certainty='';updateFilters();}},
   from&&{label:'From · '+from,remove:()=>{from='';updateFilters();}},
   to&&{label:'To · '+to,remove:()=>{to='';updateFilters();}},
  ].filter(Boolean);
  filterMenu.setCount([certainty,from,to].filter(Boolean).length);
  renderFilterChips(chips,activeFilters,{clear:clearFilters});
  const count=el('p',filterResultText(events.length,getEvents(scope).length,'event'),'muted');
  count.setAttribute('aria-live','polite');
  filters.append(filterMenu.trigger,filterMenu.panel);
  host.append(filters,chips,count);
  if(filtersOpen)filterMenu.panel.showPopover();
  if(view==='scale'){
   const controls=el('div',undefined,'timeline-scale-controls');
   const date=el('input');date.id='timeline-jump-date';date.type='date';date.value=jumpDate;
   const jumpLabel=el('label','Jump to date');jumpLabel.append(date);
   date.onchange=()=>{jumpDate=date.value;if(jumpDate)jumpTo(Date.parse(jumpDate));};
   function resize(next){
    const center=chart&&axis?(chart.scrollLeft+chart.clientWidth/2-axis.x(0))/(axis.x(day)-axis.x(0))*day:null;
    zoom=next;render(key,true);
    if(next===1&&chart)chart.scrollLeft=0;else if(center!==null)jumpTo(center);
   }
   const fit=button('Fit all',()=>resize(1)),out=button('−',()=>resize(Math.max(1,zoom/2))),inside=button('+',()=>resize(Math.min(128,zoom*2)));
   out.setAttribute('aria-label','Zoom out timeline');inside.setAttribute('aria-label','Zoom in timeline');
   fit.disabled=out.disabled=zoom===1;inside.disabled=zoom===128;
   const previous=button('Previous event',()=>{stop();step(-1);}),next=button('Next event',()=>{stop();step(1);});
   const playButton=button('▶ Play timeline',play);playButton.id='timeline-play';
   controls.append(jumpLabel,fit,out,inside,previous,playButton,next);host.append(controls);
   timeScale(events);
   if(!chart)date.disabled=fit.disabled=out.disabled=inside.disabled=true;
   previous.disabled=next.disabled=playButton.disabled=!playbackEvents().length;
   if(timer&&playButton.disabled)stop();
  }else chronology(events);
  if(!events.length){
   host.append(el('p',activeFilters.length?'No events match these filters.':'No events yet. Add an event to start the timeline.','muted'));
   if(activeFilters.length)host.append(button('Clear filters',clearFilters));
  }
  if(chart)chart.scrollLeft=scroll.left;
  host.scrollTop=scroll.top;
  updateSelection();
  if(focus){
   const field=document.getElementById(focus);
   if(host.contains(field)){field.focus({preventScroll:true});if(selectionRange)field.setSelectionRange(...selectionRange);}
  }
  if(openingId){reveal(openingId);openingId=null;}
 }
 new ResizeObserver(()=>{
  if(visible&&chart&&host.clientWidth&&host.clientWidth!==measuredWidth)render(context,true);
 }).observe(host);
 return {render,updateSelection,stop,reveal(id){openingId=id;query=certainty=from=to='';},reset(){stop(true);context=null;scope='board';}};
}
