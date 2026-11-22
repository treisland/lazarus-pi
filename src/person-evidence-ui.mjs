import {createFilterPopover, filterResultText, renderFilterChips} from './workspace-filters.mjs';
import {evidenceEntities,focusedEvidence,associatedEntityIds,sourceEvidence as findSourceEvidence,associateEvidence,evidenceFromSource,attachAudio,audioEvidenceFor,pinAudioEvidence} from './person-evidence-model.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
export function mountPersonEvidence({getProject,getSelectedId,apply,refresh,focusPage,selectEvidence,openClaim,openNote,playVoice,preview,showEvidence,pickAudio,readAsset,thumbnail,toast}){
 let key='',state={},dialog=null,player=null,playGeneration=0;
 const button=(text,fn,cls)=>{const b=el('button',text,cls);b.type='button';b.onclick=e=>{e.stopPropagation();Promise.resolve().then(fn).catch(e=>toast(e.message,true));};return b;};
 const field=(label,input)=>{const l=el('label',label,'field');l.append(input);return l;};
 function sync(){const id=getProject().id;if(key===id)return;key=id;let saved;try{saved=JSON.parse(localStorage.getItem('th-person-evidence:'+id));}catch{}state={entityId:typeof saved?.entityId==='string'?saved.entityId:'',query:typeof saved?.query==='string'?saved.query.slice(0,500):'',type:['all','note','audio','image','video','document','relationship'].includes(saved?.type)?saved.type:'all',status:typeof saved?.status==='string'?saved.status.slice(0,100):'',relationships:saved?.relationships===true,archived:saved?.archived===true};}
 function save(){localStorage.setItem('th-person-evidence:'+key,JSON.stringify(state));}
 function focus(id){sync();state.entityId=id;state.query='';state.type='all';state.status='';save();focusPage();refresh();const host=document.querySelector('#list-panel');if(host)host.scrollTop=0;}
 function chooser(host){sync();const select=el('select');select.id='person-evidence-focus';select.setAttribute('aria-label','Focus evidence on a person');const empty=el('option','All evidence — choose a person to focus');empty.value='';select.append(empty);for(const e of evidenceEntities(getProject())){const o=el('option',e.title);o.value=e.id;select.append(o);}select.value=state.entityId;select.onchange=()=>focus(select.value);host.querySelector('.workspace-actions')?.append(select);}
 function stopPlayer(){playGeneration++;if(player){player.querySelector('audio')?.pause();player.remove();player=null;}}
 async function play(sourceId,title,{start=0,end=null}={}){stopPlayer();const identity=getProject().id,generation=playGeneration;player=el('aside',undefined,'voice-note-popover audio-evidence-player');player.id='audio-evidence-player';const audio=el('audio');audio.controls=true;audio.setAttribute('aria-label',title);const from=Number(start)||0,to=Number.isFinite(end)?end:null;audio.onloadedmetadata=()=>{if(from>0)audio.currentTime=from;};audio.onplay=()=>{if(audio.currentTime<from||to!==null&&audio.currentTime>=to)audio.currentTime=from;};audio.ontimeupdate=()=>{if(audio.currentTime<from)audio.currentTime=from;if(to!==null&&audio.currentTime>=to){audio.pause();if(audio.currentTime>to+.02)audio.currentTime=to;}};player.append(el('strong',title),button('Close',stopPlayer),audio);document.body.append(player);try{const data=await readAsset(sourceId);if(generation!==playGeneration||getProject().id!==identity)return;if(typeof data!=='string')throw Error('Audio unavailable.');audio.src=data;await audio.play();}catch(e){if(generation===playGeneration)player?.append(el('p',e.message));}}
 function shell(title){if(dialog)throw Error('Finish the current association dialog first.');const d=el('dialog',undefined,'association-dialog');d.id='association-dialog';d.setAttribute('aria-label',title);d.append(el('h2',title));document.body.append(d);dialog=d;d.addEventListener('close',()=>{d.remove();if(dialog===d)dialog=null;});return d;}
 async function audio(targetId){
  const p=getProject(),target=p.evidence.find(e=>e.id===targetId);if(!target)return;const identity=p.id,d=shell('Attach audio to '+target.title),tabs=el('div',undefined,'workspace-tabs'),list=el('div',undefined,'audio-source-options'),search=el('input'),mode=el('select'),title=el('input'),pin=el('input'),error=el('p',undefined,'danger'),actions=el('footer');let tab='existing',chosen='';
  search.type='search';search.placeholder='Search audio sources…';search.setAttribute('aria-label','Search audio sources');title.maxLength=200;title.placeholder='Original source title';title.setAttribute('aria-label','Audio attachment title');mode.id='audio-attach-mode';for(const [value,text]of [['evidence','Audio evidence'],['private','Private voice note']]){const o=el('option',text);o.value=value;mode.append(o);}pin.type='checkbox';pin.checked=true;pin.id='audio-attach-pin';const pinLabel=el('label','Pin playback to this card');pinLabel.prepend(pin);const existing=button('Existing sources',()=>{tab='existing';draw();}),imported=button('Import audio file',()=>{tab='import';draw();});tabs.append(existing,imported);
  const help=el('p','Existing sources are reused. Audio evidence retains its source and citations; private notes stay in Notebook. Titles apply to new evidence or notes; existing evidence keeps its title.','muted'),submit=button('Attach audio',async()=>{error.textContent='';submit.disabled=true;try{if(getProject().id!==identity)throw Error('Project changed. Reopen this dialog.');let source;if(tab==='import')source=await pickAudio();else source=getProject().sources.find(s=>s.id===chosen);if(!source){submit.disabled=false;return;}if(getProject().id!==identity)throw Error('Project changed. Reopen this dialog.');apply(q=>attachAudio(q,targetId,source,{mode:mode.value,title:title.value,pin:pin.checked}));d.close();toast(mode.value==='private'?'Private audio note attached.':'Audio evidence attached.');}catch(e){error.textContent=e.message;}finally{submit.disabled=tab==='existing'&&!chosen;}});
  actions.append(button('Cancel',()=>d.close()),submit);d.append(tabs,help,search,list,field('Attach as',mode),field('Optional title',title),pinLabel,error,actions);
  function draw(){existing.setAttribute('aria-pressed',String(tab==='existing'));imported.setAttribute('aria-pressed',String(tab==='import'));search.hidden=list.hidden=tab!=='existing';submit.textContent=tab==='import'?'Choose file & attach…':'Attach audio';submit.disabled=tab==='existing'&&!chosen;list.replaceChildren();for(const source of getProject().sources.filter(s=>s.kind==='audio'&&(s.title||'').toLowerCase().includes(search.value.toLowerCase()))){const row=button(source.title+(source.privateNoteId?' · Private voice recording':' · Audio source'),()=>{chosen=source.id;if(source.privateNoteId)mode.value='private';draw();});row.dataset.attachAudioSource=source.id;row.setAttribute('aria-pressed',String(chosen===source.id));list.append(row);}if(!list.childNodes.length)list.append(el('p','No audio sources yet. Import an audio file.'));}
  search.oninput=draw;draw();d.showModal();
 }
 function associations(kind,id){
  const p=getProject(),identity=p.id,item=kind==='note'?p.notes?.find(n=>n.id===id):kind==='source'?p.sources.find(s=>s.id===id):p.evidence.find(e=>e.id===id);if(!item)return;
  if(kind==='source'&&item.privateNoteId){toast('Open the private note to change its associations.',true);return;}
  const d=shell('Associate “'+item.title+'” with…'),search=el('input'),list=el('div',undefined,'association-options'),error=el('p',undefined,'danger'),entities=evidenceEntities(p).filter(e=>e.id!==id),existingEvidence=kind==='source'?findSourceEvidence(p,id):null;
  const selected=new Set(kind==='note'?item.links.map(l=>l.evidenceId):[...((existingEvidence||item).attributes?.associatedEntityIds||[]),...entities.filter(e=>(e.attributes.linkedEvidenceIds?.includes(id)||e.attributes.attachedAudioEvidenceIds?.includes(id))).map(e=>e.id)]);search.type='search';search.placeholder='Find a person, organization or place…';search.setAttribute('aria-label','Find association targets');
  function draw(){list.replaceChildren();for(const entity of entities.filter(e=>e.title.toLowerCase().includes(search.value.toLowerCase()))){const row=el('label'),check=el('input');check.type='checkbox';check.checked=selected.has(entity.id);check.dataset.associateEntity=entity.id;check.onchange=()=>check.checked?selected.add(entity.id):selected.delete(entity.id);row.append(check,el('span',entity.title));list.append(row);}if(!list.childNodes.length)list.append(el('p','No matching entities. Create a person card first.'));}
  const actions=el('footer');actions.append(button('Cancel',()=>d.close()),button('Save associations',()=>{try{if(getProject().id!==identity)throw Error('Project changed. Reopen this dialog.');if(kind==='source'&&!selected.size)throw Error('Choose at least one entity for this source.');apply(q=>{if(kind==='note'){const n=q.notes.find(n=>n.id===id),entityIds=new Set(evidenceEntities(q).map(e=>e.id));n.links=n.links.flatMap(link=>{if(!entityIds.has(link.evidenceId)||selected.has(link.evidenceId))return [link];if(link.sourceId){const {evidenceId:removed,...rest}=link;return [rest];}return [];});for(const entityId of selected)if(!n.links.some(l=>l.evidenceId===entityId))n.links.push({evidenceId:entityId});if(n.pinnedEvidenceIds)n.pinnedEvidenceIds=n.pinnedEvidenceIds.filter(entityId=>!entityIds.has(entityId)||selected.has(entityId));n.updatedAt=new Date().toISOString();}else{const e=kind==='source'?evidenceFromSource(q,id):q.evidence.find(e=>e.id===id);associateEvidence(q,e.id,[...selected]);for(const entity of evidenceEntities(q))if(entity.attributes.linkedEvidenceIds?.includes(e.id)&&!selected.has(entity.id))entity.attributes.linkedEvidenceIds=entity.attributes.linkedEvidenceIds.filter(value=>value!==e.id);}});d.close();}catch(e){error.textContent=e.message;}}));d.append(el('p','Choose all applicable entities. Board connection lines remain independent.','muted'),search,list,error,actions);search.oninput=draw;draw();d.showModal();
 }
 function addToFocus(){sync();const p=getProject(),identity=p.id,entityId=state.entityId;if(!p.evidence.some(e=>e.id===entityId))return;const d=shell('Associate evidence with '+p.evidence.find(e=>e.id===entityId).title),search=el('input'),list=el('div',undefined,'association-options');search.type='search';search.placeholder='Search existing evidence and sources…';search.setAttribute('aria-label','Search evidence to associate');let tab='evidence';const tabs=el('div',undefined,'workspace-tabs');for(const [value,text]of [['evidence','Evidence'],['source','Sources']])tabs.append(button(text,()=>{tab=value;draw();}));
  function draw(){list.replaceChildren();const values=(tab==='evidence'?getProject().evidence.filter(e=>e.id!==entityId):getProject().sources.filter(s=>!s.privateNoteId)).filter(e=>e.title.toLowerCase().includes(search.value.toLowerCase()));for(const item of values){const b=button(item.title,()=>{if(getProject().id!==identity)throw Error('Project changed.');apply(q=>{const e=tab==='source'?evidenceFromSource(q,item.id):q.evidence.find(e=>e.id===item.id);associateEvidence(q,e.id,[...new Set([...associatedEntityIds(q,e.id),entityId])]);});d.close();});b.dataset.associateExisting=item.id;list.append(b);}if(!values.length)list.append(el('p','No matching records. Import evidence through Sources or Add evidence first.'));}
  d.append(tabs,search,list,button('Cancel',()=>d.close()));search.oninput=draw;draw();d.showModal();
 }
 function decorate(host,kind,item,panels){
  if(!item)return;
  const id=kind==='card'?item.evidenceId:item.id;
  const records=getProject();
  const entities=evidenceEntities(records);
  const section=el('section',undefined,'person-association-section');
  section.append(el('h3','Associated with'));
  let entityIds;
  if(kind==='source'){
   entityIds=records.evidence.filter(e=>e.sourceId===id).flatMap(e=>e.attributes?.associatedEntityIds||[]);
  }else if(kind==='note'){
   entityIds=item.links.map(link=>link.evidenceId);
  }else{
   entityIds=[
    ...(item.attributes?.associatedEntityIds||[]),
    ...entities.filter(e=>e.attributes.linkedEvidenceIds?.includes(id)||e.attributes.attachedAudioEvidenceIds?.includes(id)).map(e=>e.id),
   ];
  }
  for(const entity of entities.filter(e=>entityIds.includes(e.id))){
   section.append(button(entity.title,()=>focus(entity.id),'association-chip'));
  }
  const edit=button('Associate with…',()=>associations(kind==='card'?'evidence':kind,id));
  edit.dataset.associateItem=id;
  section.append(edit);
  if(item.type==='person'){
   const view=button('View associated evidence',()=>focus(id));
   view.dataset.focusEntity=id;
   const badges=host.querySelector('.dossier-badges');
   if(badges)badges.after(view);
   else section.append(view);
  }
  if(kind!=='source'){
   const attach=button('Attach audio…',()=>audio(id));
   attach.dataset.attachAudio=id;
   const audioSection=panels?el('section',undefined,'evidence-dossier-audio'):section;
   if(panels){
    audioSection.append(el('h3','Audio'));
    panels.notes.querySelector('.evidence-dossier-note-actions').append(attach);
    panels.notes.append(audioSection);
   }else{
    section.append(attach);
   }
   const clips=audioEvidenceFor(records,id);
   for(const audioItem of clips){
    const row=el('div',undefined,'associated-audio-row');
    const pinned=item.attributes?.pinnedAudioEvidenceIds?.includes(audioItem.id);
    row.append(
     button('▶ '+audioItem.title,()=>play(audioItem.sourceId,audioItem.title,{start:audioItem.attributes.audioStart,end:audioItem.attributes.audioEnd})),
     button(pinned?'Unpin audio':'Pin audio',()=>apply(q=>pinAudioEvidence(q,id,audioItem.id,!pinned)))
    );
    audioSection.append(row);
   }
   if(panels&&!clips.length)audioSection.append(el('p','No attached audio.','muted'));
  }
  if(panels)panels.related.prepend(section);
  else (host.querySelector('#dossier-panel-notes')||host).append(section);
 }
 function render(host,getSearch=()=> '',clearSearch=()=>{}){
  sync();const p=getProject(),entity=evidenceEntities(p).find(e=>e.id===state.entityId);if(!entity){state.entityId='';return false;}host.replaceChildren();const head=el('div',undefined,'person-evidence-header'),photo=el('div',undefined,'person-evidence-portrait');thumbnail(photo,entity);head.append(photo,el('div'),button('Show / place on board…',()=>showEvidence(entity.id)),button('＋ Associate evidence',addToFocus,'primary'));head.children[1].append(el('small','ASSOCIATED EVIDENCE'),el('h2',entity.title));host.append(head);const actions=el('div',undefined,'workspace-actions');host.append(actions);chooser(host);actions.append(button('Clear person focus',()=>focus('')));
  const query=el('input'),include=el('input'),archive=el('input'),status=el('select'),filters=el('div',undefined,'person-evidence-filters'),tabs=el('div',undefined,'workspace-tabs'),grid=el('div',undefined,'person-evidence-grid');query.type='search';query.id='person-evidence-search';query.placeholder='Search '+entity.title+'’s evidence…';query.setAttribute('aria-label','Search associated evidence');query.value=state.query;include.type=archive.type='checkbox';include.checked=state.relationships;archive.checked=state.archived;include.id='include-relationship-evidence';archive.id='person-evidence-archived';const includeLabel=el('label','Include relationship evidence');includeLabel.prepend(include);const archiveLabel=el('label','Include archived');archiveLabel.prepend(archive);status.setAttribute('aria-label','Associated evidence review state');const menu=createFilterPopover('associated-evidence-filter-popover',{title:'Associated evidence filters'});
  const statusLabel=el('label','Review state');statusLabel.append(status);
  menu.body.append(statusLabel,includeLabel,archiveLabel);
  const chips=el('div'),count=el('p','','muted');count.setAttribute('aria-live','polite');
  filters.append(query,menu.trigger,menu.panel);host.append(filters,chips,count,tabs,grid);
  const clear=()=>{
   query.value=state.query=status.value=state.status='';
   include.checked=state.relationships=archive.checked=state.archived=false;
   state.type='all';clearSearch();draw();
  };
  function draw(){
   const all=focusedEvidence(getProject(),entity.id,{relationships:state.relationships,archived:state.archived}),selectedStatus=status.value||state.status;status.replaceChildren();for(const value of ['',...new Set(all.map(r=>r.status).filter(Boolean))]){const o=el('option',value||'All review states');o.value=value;status.append(o);}status.value=all.some(r=>r.status===selectedStatus)?selectedStatus:'';state.status=status.value;
   const term=(state.query+' '+getSearch()).toLowerCase().trim().split(/\s+/).filter(Boolean),rows=all.filter(r=>(!state.status||r.status===state.status)&&term.every(word=>(r.title+' '+r.text+' '+r.status+' '+r.reasons.join(' ')+' '+(r.record.tags||'')).toLowerCase().includes(word)));
   tabs.replaceChildren();for(const [value,label]of [['all','All'],['note','Notes'],['audio','Audio'],['image','Images'],['video','Videos'],['document','Documents / links'],['relationship','Relationships']]){const b=button(label+' '+(value==='all'?rows.length:rows.filter(r=>r.category===value).length),()=>{state.type=value;save();draw();});b.dataset.personEvidenceType=value;b.setAttribute('aria-pressed',String(state.type===value));tabs.append(b);}
   grid.replaceChildren();const shown=rows.filter(r=>state.type==='all'||r.category===state.type);
   menu.setCount([state.status,state.relationships,state.archived].filter(Boolean).length);
   const active=[
    state.query.trim()&&{label:'Search · '+state.query.trim(),remove:()=>{query.value=state.query='';draw();}},
    getSearch()&&{label:'Workspace search · '+getSearch(),remove:()=>{clearSearch();draw();}},
    state.status&&{label:'Review state · '+state.status,remove:()=>{status.value=state.status='';draw();}},
    state.relationships&&{label:'Include relationship evidence',remove:()=>{include.checked=state.relationships=false;draw();}},
    state.archived&&{label:'Include archived',remove:()=>{archive.checked=state.archived=false;draw();}},
   ].filter(Boolean);
   count.textContent=filterResultText(shown.length,all.length);
   renderFilterChips(chips,active,{clear});for(const row of shown){const tile=el('article',undefined,'person-evidence-tile');tile.dataset.associatedResult=row.kind+':'+row.id;tile.classList.toggle('selected',row.kind==='evidence'&&getSelectedId?.()===row.id);const title=button(row.title,()=>{if(row.kind==='evidence')selectEvidence(row.id);else if(row.kind==='claim')openClaim(row.id);else if(row.kind==='note')openNote(row.id);else if(row.kind==='voice')playVoice(entity.id,row.noteId,row.sourceId);else preview(row.sourceId);});tile.append(title,el('small',row.category+(row.private?' · Private':'')+(row.status?' · '+row.status:'')));if(row.sourceId){const thumb=el('div',undefined,'associated-source-preview');thumbnail(thumb,row.record);tile.append(thumb);if(row.category==='audio')tile.append(button('▶ Play',()=>row.kind==='voice'?playVoice(entity.id,row.noteId,row.sourceId):play(row.sourceId,row.title,{start:row.record.attributes?.audioStart,end:row.record.attributes?.audioEnd})));else tile.append(button('Open source',()=>preview(row.sourceId)));}if(row.text)tile.append(el('p',row.text.slice(0,180)));for(const reason of row.reasons)tile.append(el('span',reason,'association-reason'));if(row.kind==='evidence'){const placements=p.cards.filter(c=>c.evidenceId===row.id);tile.append(el('small',placements.length?placements.map(c=>p.boards.find(b=>b.id===c.boardId)?.title).join(' · '):'No board placement'),button('Show / place on board…',()=>showEvidence(row.id)),button('Associate with…',()=>associations('evidence',row.id)));}else if(row.kind==='note')tile.append(button('Associate with…',()=>associations('note',row.id)));grid.append(tile);}if(!shown.length)grid.append(el('p','No matching associated evidence.','muted'));if(!shown.length&&(active.length||state.type!=='all'))grid.append(button('Clear filters',clear));save();
  }
  query.oninput=()=>{state.query=query.value;draw();};include.onchange=()=>{state.relationships=include.checked;draw();};archive.onchange=()=>{state.archived=archive.checked;draw();};status.onchange=()=>{state.status=status.value;draw();};draw();return true;
 }
 return {focused(){sync();return evidenceEntities(getProject()).find(e=>e.id===state.entityId)||null;},focus,chooser,render,audio,associations,decorate,play,reset(){stopPlayer();dialog?.close();key='';},decorateCards(layer,cards){for(const old of layer.querySelectorAll('.card-audio-evidence'))old.remove();for(const c of cards){const ids=c.attributes?.pinnedAudioEvidenceIds||[];if(!ids.length)continue;const clips=audioEvidenceFor(getProject(),c.evidenceId).filter(e=>ids.includes(e.id));if(!clips.length)continue;const b=button('♫ '+clips.length,()=>play(clips[0].sourceId,clips[0].title,{start:clips[0].attributes.audioStart,end:clips[0].attributes.audioEnd}),'card-audio-evidence');b.dataset.cardAudioEvidence=c.evidenceId;b.setAttribute('aria-label',clips.length+' pinned audio evidence for '+c.title);b.onpointerdown=e=>e.stopPropagation();layer.querySelector('[data-card="'+c.id+'"]')?.append(b);}}};
}
