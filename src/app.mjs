import {mountCaseDesk} from './case-desk-ui.mjs';
import {boardThumbnail} from './case-desk-preview.mjs';
import {evidenceRows} from './evidence-navigation.mjs';
import {entityKind,supportingEvidence,switchPeopleLayout,relationshipCertainty} from './people.mjs';
import {profileMarkup,personInspector,mountPeopleUI} from './people-ui.mjs';
import {revealGroups,audienceBounds} from './presentation-model.mjs';
import {mountSourceBacklinks} from './source-links.mjs';
import {narrationMarkup,setupNarration} from './audio-narration.mjs';
import {openAudioRecorder} from './audio-recorder.mjs';
import {mountFolderNavigation,folderDescendsFrom,removeFolder} from './folder-navigation.mjs';
import {mountBookmarks} from './bookmarks.mjs';
import {mountNotebook} from './notebook.mjs';
import {initializeTags,evidenceTags} from './tags.mjs';
import {createTagUI,tagChips} from './tag-ui.mjs';
import {junctions,endpointItem,endpointLabel,endpointPosition,newConnection,detachEndpoint,createJunction,removeJunction,routedPath,imageBounds,sectionJunctions,createRoutingContext} from './connectors.mjs';
import {setupResearchUI} from './research-watch-ui.mjs';
import {blankProject,sampleProject,card,clone,History,validateProject,duplicateCards,removeCard,anchor,connectionPath,audienceProjection,COLORS} from './core.mjs';
import {mediaMarkup,mountCardMedia} from './card-media.mjs';
import {buildStage} from './stage.mjs';
import {allCards,resolvedCard,evidenceFor,addEvidence,reuseEvidence,deleteEvidence,CONTENT_FIELDS,captureView,timeline} from './core.mjs';
import {mountSourcePreview} from './source-preview.mjs';
import {icon,CARD_GROUPS} from './icons.mjs';
import {setupCardMenu} from './card-menu.mjs';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
let loadGeneration=0;
let deskOpen=true,hasWorkspace=false,caseDeskUI=null,lastDeskWorkspace=null,caseActionBusy=false;
let project=sampleProject(),history=new History(),selection=[],selectedKind='card',panel='board',mode='research',projectPath=null,dirty=false,revision=0,saveTimer,pending=Promise.resolve(),viewIndex=0,step=1,presenting=false,connectFrom=null,search='',viewport={x:20,y:10,zoom:.85},drag=null,stageResize,assetCache=new Map();
const icons=Object.fromEntries(CARD_GROUPS.flatMap(group=>group.items.map(item=>[item.type,icon(item.type)])));
const researchUI=setupResearchUI({getProject:()=>project,getBoard:()=>activeBoardId,mutate,form,toast,jumpCard,navigateEvidence,onBoard:switchBoard,showPanel:()=>{panel='research';mode='research';selection=[];renderAll();}});
let isDraftProject=false,exportingAudience=false;
let activeBoardId=project.boards[0].id,storyToken=0,navigation=[],navigationIndex=-1;
const narrationUI=setupNarration({getProject:()=>project,getView:()=>project.views[viewIndex],mutate,persist,desktop:window.desktop,toast});
const statuses=['Unreviewed','Reported','Documented','Interpretation','Open question'];
initializeTags(project);
const tagUI=createTagUI({getProject:()=>project,getEvidenceIds:()=>selectedKind==='card'?[...new Set(project.cards.filter(c=>selection.includes(c.id)).map(c=>c.evidenceId))]:[],mutate,refresh:()=>{if(tagUI.filter.scope==='project'&&panel==='board')panel='list';renderAll();},goEvidence:id=>run(()=>navigateEvidence(id)),toast});
const peopleUI=mountPeopleUI({host:$('#people-controls'),getProject:()=>project,getBoard:()=>activeBoardId,refresh:()=>renderAll(),onToggle:()=>mutate(()=>{const b=project.boards.find(b=>b.id===activeBoardId);if(b.kind==='people'){if(b.peopleLayouts?.mode==='hierarchy')switchPeopleLayout(project,b.id,'freeform');b.kind='evidence';}else b.kind='people';}),onLayout:(layout,recalculate)=>{let result;mutate(()=>result=switchPeopleLayout(project,activeBoardId,layout,{recalculate}));fitBoard();toast((layout==='hierarchy'?'Hierarchy arranged. ':'Freeform arrangement restored. ')+result.cycles+' cycle groups retained; '+result.multipleParents+' entities with multiple parents.');},onAddEntity:kind=>run(()=>addEntity(kind))});
let reduced=localStorage.getItem('th-motion')==='reduced'||matchMedia('(prefers-reduced-motion: reduce)').matches;
document.body.classList.toggle('reduced',reduced);document.body.classList.toggle('dark',localStorage.getItem('th-theme')==='dark');
function toast(message,error=false){$('#toast').removeAttribute('data-finding-id');$('#toast').setAttribute('role','status');$('#toast').removeAttribute('tabindex');$('#toast').textContent=message;$('#toast').classList.remove('hidden');$('#toast').classList.toggle('error',error);clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.add('hidden'),error?8000:3500);}
function run(fn){return Promise.resolve().then(fn).catch(e=>toast(e.message,true));}
function updateSave(){const e=$('#save-status');e.textContent=dirty?(projectPath?'Unsaved changes':'Not saved to a folder'):projectPath?(isDraftProject?'Saved draft locally':'Saved locally'):'Unsaved sample';e.classList.toggle('unsaved',dirty||!projectPath);e.title=(isDraftProject?'Local draft. Use Save project to choose a folder.':projectPath)||'Use Save project to choose a local folder.';}
function changed(){$('#undo').disabled=!history.past.length;$('#redo').disabled=!history.future.length;project.updatedAt=new Date().toISOString();revision++;dirty=true;for(const v of project.views)if(mode==='research')v.needsReview=true;updateSave();clearTimeout(saveTimer);if(projectPath)saveTimer=setTimeout(()=>run(()=>persist()),650);}
function mutate(fn,{render=true}={}){history.record(project);fn();changed();if(render)renderAll();}
async function persist(){
 clearTimeout(saveTimer);const snapshot=clone(project),rev=revision;
 const job=async()=>{
 validateProject(snapshot);$('#save-status').textContent='Saving…';
 const r=projectPath?await window.desktop.save(snapshot):await window.desktop.newProject(snapshot);
 if(!r){updateSave();return false;}projectPath=r.path;isDraftProject=!!r.isDraft;if(revision===rev)dirty=false;updateSave();await rememberCaseDesk();return true;
 };
 const promise=pending.then(job);pending=promise.catch(()=>{});return promise;
}
window.flushProject=async()=>{try{document.activeElement?.blur();await pending;if(!hasWorkspace)return true;let ok=true;if(dirty){if(projectPath)ok=await persist();else if(confirm('Save this investigation before closing?'))ok=await persist();else ok=confirm('Close and discard unsaved changes?');}if(ok)await rememberCaseDesk();return ok;}catch(e){toast(e.message,true);return false;}};

async function saveProject(){
 if(!isDraftProject)return persist();
 clearTimeout(saveTimer);await pending;const rev=revision;const r=await window.desktop.saveAs(clone(project));if(!r)return false;
 projectPath=r.path;isDraftProject=false;if(revision===rev)dirty=false;updateSave();await rememberCaseDesk();return true;
}
async function maySwitch(){if(!hasWorkspace)return true;document.activeElement?.blur();clearTimeout(saveTimer);await pending;let ok=true;if(dirty){if(projectPath){try{ok=await persist();}catch(e){updateSave();ok=confirm(e.message+' Reopen from disk and discard unsaved changes?');}}else ok=confirm('Discard unsaved changes and switch projects?');}if(ok)await rememberCaseDesk();return ok;}
function deskWorkspace(){return {...context(),viewId:project.views[viewIndex]?.id||null,step};}
async function rememberCaseDesk(){if(!hasWorkspace||!projectPath)return;const workspace=deskOpen?(lastDeskWorkspace||deskWorkspace()):deskWorkspace();lastDeskWorkspace=workspace;let thumbnail;const rect=$('#viewport').getBoundingClientRect();if(!deskOpen&&mode==='research'&&panel==='board'&&rect.width>0&&rect.height>0)thumbnail=boardThumbnail(project,activeBoardId,{viewport,width:rect.width,height:rect.height});try{await window.desktop.rememberCaseDesk({workspace,thumbnail});}catch(e){if(!deskOpen)toast('Case Desk history could not be updated. '+e.message,true);}}
function restoreDeskWorkspace(saved){const boardValid=project.boards.some(b=>b.id===saved?.boardId);activeBoardId=boardValid?saved.boardId:project.boards[0].id;panel=['board','sources','notebook','list','timeline','preview','research'].includes(saved?.panel)?saved.panel:'board';mode=saved?.mode==='story'&&project.views.some(v=>v.id===saved.viewId)?'story':'research';selectedKind=['card','connection','section','source','junction'].includes(saved?.selectedKind)?saved.selectedKind:'card';const registry=selectedKind==='card'?project.cards:selectedKind==='connection'?project.connections:selectedKind==='section'?project.sections:selectedKind==='junction'?project.junctions:project.sources;selection=(saved?.selection||[]).filter(id=>registry.some(item=>item.id===id&&(!item.boardId||item.boardId===activeBoardId)));if(panel==='preview'&&(selectedKind!=='source'||!selection[0]))panel='board';viewIndex=Math.max(0,project.views.findIndex(v=>v.id===saved?.viewId));step=Number.isInteger(saved?.step)?Math.max(1,Math.min(5000,saved.step)):1;const v=saved?.viewport;if(boardValid&&v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.zoom)&&Math.abs(v.x)<=1000000&&Math.abs(v.y)<=1000000&&v.zoom>=.05&&v.zoom<=10)viewport={x:v.x,y:v.y,zoom:v.zoom};if(!boardValid){viewport={x:20,y:10,zoom:.85};panel='board';mode='research';selection=[];selectedKind='card';}return boardValid&&!!v;}
function load(result){if(!result)return;run(()=>window.desktop.setCaseDeskMode(false));const generation=++loadGeneration;run(()=>window.desktop.cancelViewPreparation());if(presenting){presenting=false;run(()=>window.desktop.stopPresentation());}narrationUI.stop();sourceAbort?.abort();sourceCleanup?.();sourceCleanup=null;sourceAbort=null;search='';$('#search').value='';project=initializeTags(validateProject(result.project));projectPath=result.path;isDraftProject=!!result.isDraft;dirty=false;history=new History();navigation=[];navigationIndex=-1;connectFrom=null;assetCache.clear();hasWorkspace=true;deskOpen=false;caseDeskUI?.hide();const restored=restoreDeskWorkspace(result.workspace);renderAll();if(restored)transformWorld();else setTimeout(()=>{if(loadGeneration===generation&&!deskOpen)fitBoard();},30);if(panel==='preview')run(()=>preview(selection[0],{remember:false}));lastDeskWorkspace=deskWorkspace();setTimeout(()=>{if(loadGeneration===generation)run(rememberCaseDesk);},70);}
async function showCaseDesk(){if(deskOpen){await caseDeskUI.refresh();return true;}if(!await maySwitch())return false;lastDeskWorkspace=deskWorkspace();document.querySelectorAll('audio,video').forEach(media=>media.pause());narrationUI.stop();stageResize=buildStage($('#story-stage'),null);sourceAbort?.abort();sourceCleanup?.();sourceCleanup=null;sourceAbort=null;await window.desktop.cancelViewPreparation();if(presenting){presenting=false;await window.desktop.stopPresentation();}await window.desktop.setCaseDeskMode(true);deskOpen=true;$('#file-menu').classList.add('hidden');await caseDeskUI.show(await window.desktop.caseDeskState());return true;}
async function caseDeskAction(action,payload={}){if(caseActionBusy)return false;caseActionBusy=true;try{if(!await maySwitch())return false;if(action==='current'&&hasWorkspace){await window.desktop.setCaseDeskMode(false);deskOpen=false;caseDeskUI.hide();restoreDeskWorkspace(lastDeskWorkspace);renderAll();transformWorld();if(panel==='preview')run(()=>preview(selection[0],{remember:false}));return true;}let result;if(action==='new'){const name=await form('New investigation',[{name:'title',label:'Investigation name',value:'Untitled investigation',required:true}],'Create investigation');if(!name)return false;result=await window.desktop.createCase('new',name.title);}if(action==='sample')result=await window.desktop.createCase('sample');if(action==='open')result=await window.desktop.openCaseProject();if(action==='import')result=await window.desktop.importProject();if(action==='resume')result=await window.desktop.openRecent(payload.id,{automatic:payload.automatic===true});if(action==='locate')result=await window.desktop.locateRecent(payload.id);if(action==='recover-draft')result=await window.desktop.recoverCaseDraft(payload.id);if(action==='drop')result=await window.desktop.openDroppedProject(payload.file);if(result){await window.desktop.setCaseDeskMode(false);load(result);return true;}return false;}catch(e){await caseDeskUI.refresh();caseDeskUI.setMessage(e.message,true);return false;}finally{caseActionBusy=false;}}

function form(title,fields,submit='Continue'){
 return new Promise(resolve=>{
 const d=$('#input-dialog');$('#dialog-title').textContent=title;$('#dialog-submit').textContent=submit;
 $('#dialog-fields').innerHTML=fields.map(f=>'<label>'+esc(f.label)+(f.type==='select'?'<select name="'+esc(f.name)+'">'+f.options.map(o=>'<option value="'+esc(o.value??o)+'" '+((o.value??o)===f.value?'selected':'')+'>'+esc(o.label??o)+'</option>').join('')+'</select>':f.type==='textarea'?'<textarea name="'+esc(f.name)+'" maxlength="'+(f.max||20000)+'">'+esc(f.value||'')+'</textarea>':'<input name="'+esc(f.name)+'" type="'+esc(f.type||'text')+'" maxlength="'+(f.max||200)+'" '+(f.type==='number'?'step="any" ':'')+'value="'+esc(f.value||'')+'" '+(f.required?'required':'')+'>')+'</label>').join('');
 d.returnValue='';d.showModal();
 const done=()=>{d.removeEventListener('close',done);resolve(d.returnValue==='ok'?Object.fromEntries(new FormData(d.querySelector('form'))):null);};d.addEventListener('close',done);setTimeout(()=>d.querySelector('input,select,textarea')?.focus(),20);
 });
}

let sourceCleanup=null,sourceAbort=null;
function context(){return {boardId:activeBoardId,panel,mode,selection:[...selection],selectedKind,viewport:{...viewport}};}
function rememberLocation(){
 const c=context();if(navigationIndex<0){navigation=[c];navigationIndex=0;}else navigation[navigationIndex]=c;
 navigation=navigation.slice(0,navigationIndex+1);navigation.push(null);navigationIndex++;
}
function finishLocation(){if(navigationIndex>=0)navigation[navigationIndex]=context();updateNavigationButtons();}
function updateNavigationButtons(){for(const id of ['history-back','navigation-back']){const b=$('#'+id);if(b)b.disabled=navigationIndex<=0;}for(const id of ['history-forward','navigation-forward']){const b=$('#'+id);if(b)b.disabled=navigationIndex>=navigation.length-1;}}
function restoreLocation(delta){
 const next=navigationIndex+delta;if(next<0||next>=navigation.length)return;
 navigation[navigationIndex]=context();navigationIndex=next;const state=navigation[next];if(!state)return;
 activeBoardId=state.boardId;panel=state.panel;mode=state.mode;selection=[...state.selection];selectedKind=state.selectedKind;viewport={...state.viewport};
 renderAll();transformWorld();if(panel==='preview'&&selection[0])run(()=>preview(selection[0],{remember:false}));
}
function switchBoard(id){
 if(!project.boards.some(b=>b.id===id))return;rememberLocation();activeBoardId=id;mode='research';panel='board';selection=[];renderAll();fitBoard();finishLocation();
}
function folderPath(id){const chain=[];let folder=project.folders.find(f=>f.id===id);while(folder){chain.unshift(folder.title);folder=project.folders.find(f=>f.id===folder.parentId);}return chain.join(' / ');}
function connectionGeometry(c){const box=visibleGeometry(c);if(box.id!==c.id||c.type!=='image')return box;const image=document.querySelector('[data-card="'+c.id+'"] .source-image'),bounds=imageBounds(c,image,viewport.zoom);return bounds?{...box,imageBounds:bounds}:box;}
function renderBoards(){
 const option=b=>'<option value="'+b.id+'" '+(b.id===activeBoardId?'selected':'')+'>'+esc(b.title)+'</option>';
 $('#board-select').innerHTML=project.boards.filter(b=>!b.folderId).map(option).join('')+project.folders.map(f=>'<optgroup label="'+esc(folderPath(f.id))+'">'+project.boards.filter(b=>b.folderId===f.id).map(option).join('')+'</optgroup>').join('');
 const title=project.boards.find(b=>b.id===activeBoardId)?.title||'Overview board';$('[data-panel="board"] span').textContent=title;
}
async function newBoard(){
 const r=await form('Create board',[{name:'title',label:'Board name',value:'New board',required:true},{name:'kind',label:'Workspace',type:'select',options:[{value:'evidence',label:'Evidence board'},{value:'people',label:'People & relationships'}]},{name:'folderId',label:'Folder',type:'select',options:[{value:'',label:'No folder'},...project.folders.map(f=>({value:f.id,label:folderPath(f.id)}))]}],'Create board');if(!r)return;
 const board={id:uid(),title:r.title,folderId:r.folderId||null,kind:r.kind||'evidence'};mutate(()=>project.boards.push(board));switchBoard(board.id);
}
async function reuseItem(){
 if(!project.evidence.length){toast('Add evidence first.');return;}
 const current=selectedKind==='card'?selected():null;
 const candidates=current?[project.evidence.find(e=>e.id===current.evidenceId),...project.evidence.filter(e=>e.id!==current.evidenceId)]:project.evidence;
 const r=await form('Reuse existing evidence',[{name:'evidenceId',label:'Evidence item',type:'select',options:candidates.map(e=>({value:e.id,label:e.title}))},{name:'boardId',label:'Place on board',type:'select',options:project.boards.map(b=>({value:b.id,label:b.title}))}],'Add linked appearance');if(!r)return;
 let placement;mutate(()=>placement=reuseEvidence(project,r.evidenceId,r.boardId,160,150));jumpCard(placement.id);
}
function renderTimeline(){
 $('#timeline-panel').innerHTML='<h2>Events on this board</h2><p class="muted">Reported dates and ranges remain distinct from source publication dates.</p>'+timeline(project,activeBoardId).map(c=>'<button class="timeline-event" data-jump-card="'+c.id+'"><span>'+esc(c.attributes.dateStart||'Date unknown')+(c.attributes.dateEnd?' – '+esc(c.attributes.dateEnd):'')+'</span><strong>'+esc(c.title)+'</strong><small>'+esc(c.attributes.datePrecision||'unknown')+' · '+esc(c.attributes.location||'Location not recorded')+'</small></button>').join('');
}
async function editBoard(){
 const board=project.boards.find(b=>b.id===activeBoardId);const r=await form('Board settings',[{name:'title',label:'Board name',value:board.title,required:true},{name:'folderId',label:'Folder',type:'select',value:board.folderId||'',options:[{value:'',label:'No folder'},...project.folders.map(f=>({value:f.id,label:folderPath(f.id)}))]}]);if(r)mutate(()=>{board.title=r.title;board.folderId=r.folderId||null;});
}
async function newFolder(){
 const r=await form('Create folder',[{name:'title',label:'Folder name',required:true},{name:'parentId',label:'Parent folder',type:'select',options:[{value:'',label:'Top level'},...project.folders.map(f=>({value:f.id,label:folderPath(f.id)}))]}]);if(r)mutate(()=>project.folders.push({id:uid(),title:r.title,parentId:r.parentId||null}));
}
function selectedNotebookCard(){
 const node=$('#notebook'),text=node.value.slice(node.selectionStart,node.selectionEnd).trim();if(!text){toast('Select notebook text first.');return;}
 const c=card('note',180,160);c.title='Notebook excerpt';c.text=text.slice(0,20000);c.private=true;mutate(()=>addEvidence(project,c,activeBoardId));jumpCard(c.id);
}
async function addBend(){
 const connection=selected();if(selectedKind!=='connection'||!connection)return;
 const a=endpointPosition(project,connection,'from'),b=endpointPosition(project,connection,'to');
 const r=await form('Manual bend',[{name:'x',label:'Board X',type:'number',value:connection.bend?.x??Math.round((a.x+b.x)/2)},{name:'y',label:'Board Y',type:'number',value:connection.bend?.y??Math.round((a.y+b.y)/2)}]);if(!r)return;
 const x=Number(r.x),y=Number(r.y);if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>100000||Math.abs(y)>100000){toast('Choose coordinates within the board limits.',true);return;}
 mutate(()=>connection.bend={x,y});
}


document.addEventListener('click',e=>{const b=e.target.closest('[data-story-order]');if(!b)return;const v=project.views[viewIndex],at=v.cardIds.indexOf(b.dataset.storyOrder),to=at+Number(b.dataset.direction);if(to<0||to>=v.cardIds.length)return;mutate(()=>{[v.cardIds[at],v.cardIds[to]]=[v.cardIds[to],v.cardIds[at]];});});
function viewBounds(v){return audienceBounds(audienceProjection(project,v.id));}

function recordAudio(purpose='research'){
 const narrationView=purpose==='narration'?project.views[viewIndex]:null;
 openAudioRecorder({desktop:window.desktop,getProject:()=>clone(project),purpose,onSaved:async result=>{
 projectPath=result.projectPath;isDraftProject=!!result.isDraft;
 const source={id:uid(),title:result.name,kind:'audio',asset:result.asset,description:'Recorded locally with microphone permission.',author:'',date:new Date().toISOString().slice(0,10),url:'',audioResearch:{duration:result.duration,markers:[]}};
 mutate(()=>{project.sources.push(source);if(narrationView){narrationView.narration={sourceId:source.id,start:0,end:result.duration,delay:0,volume:1,autoplay:false,approved:false};}else{const c=card('audio',200,180);c.title=source.title;c.sourceId=source.id;c.private=true;c.width=340;c.height=230;c.citations=[{sourceId:source.id,locator:'Original microphone recording'}];addEvidence(project,c,activeBoardId);selection=[c.id];selectedKind='card';mode='research';panel='board';}},{render:false});await persist();renderAll();
 }});
}
function viewControls(v){
 const frame=v.frame||viewBounds(v);
 return '<div class="inspector-block"><h3>Saved composition</h3><p class="inspector-help">Board movement does not change this layout. Refresh deliberately after arranging the board.</p><button class="secondary wide" data-action="refresh-layout">Refresh layout from board</button><button class="secondary wide" data-action="frame-layout">Frame saved evidence</button><button class="secondary wide" data-action="frame-auto">Fit all evidence automatically</button><div class="frame-fields">'+['x','y','width','height'].map(k=>label('Frame '+k,input('frame-'+k,frame[k],'number'))).join('')+'</div>'+label('Transition',options('view-transition',v.transition||'fade',['cut','fade','slide','zoom']))+label('Animation duration (milliseconds)',input('view-duration',v.transitionDuration??350,'number'))+label('Reveal by',options('view-reveal-mode',v.revealMode||'card',[{value:'card',label:'Individual cards'},{value:'section',label:'Whole sections'}]))+label('Highlight',options('view-highlight',v.highlightId||'',[{value:'',label:'No highlight'},...allCards(project).filter(c=>v.cardIds.includes(c.id)&&!c.private).map(c=>({value:c.id,label:c.title}))]))+'<button class="secondary wide" data-action="export-audience" '+(exportingAudience?'disabled':'')+'>Export offline audience story…</button><button class="secondary wide" data-action="cancel-audience-export" '+(exportingAudience?'':'hidden')+'>Cancel audience export</button><button class="secondary wide" data-action="story-reset">Return preview to saved framing</button></div>'+narrationMarkup(project,v);
}
function hydrateBoardImages(){
 if(!projectPath)return;
 const identity=project.id,session=loadGeneration;
 for(const sourceId of new Set(filteredCards({scope:'board'}).flatMap(c=>[...((['image','audio'].includes(c.type)||c.attributes?.mediaKind==='video')?[c.sourceId]:[]),c.attributes?.portraitSourceId]).filter(id=>id&&!assetCache.has(id)))){
 assetCache.set(sourceId,null);
 window.desktop.readAsset(sourceId).then(data=>{if(identity===project.id&&session===loadGeneration){assetCache.set(sourceId,data||{error:true});renderBoard();}}).catch(()=>{if(identity===project.id&&session===loadGeneration){assetCache.set(sourceId,{error:true});renderBoard();}});
 }
}

function safeSelectedCardId(){return selectedKind==='card'?selection[0]:null;}
function selected(){return selectedKind==='card'?resolvedCard(project,selection[0]):selectedKind==='connection'?project.connections.find(c=>c.id===selection[0]):selectedKind==='section'?project.sections.find(c=>c.id===selection[0]):selectedKind==='junction'?junctions(project).find(c=>c.id===selection[0]):project.sources.find(c=>c.id===selection[0]);}
function select(id,kind='card',multi=false){if(multi&&kind==='card'){selection=selection.includes(id)?selection.filter(x=>x!==id):[...selection,id];}else selection=id?[id]:[];selectedKind=kind;renderBoard();renderInspector();renderList();}
function filteredCards({scope=panel==='list'&&tagUI.filter.scope==='project'?'project':'board'}={}){tagUI.sync();return evidenceRows(project,activeBoardId,scope).filter(c=>tagUI.match(c)&&(scope==='project'||peopleUI.matches(c))&&(!search||(c.title+' '+c.text+' '+(c.attributes?.aliases||'')+' '+(c.attributes?.role||'')+' '+entityKind(c)+' '+evidenceTags(project,c).map(t=>t.name).join(' ')).toLowerCase().includes(search)));}

function renderAll(){
 initializeTags(project);peopleUI.render(mode==='research'&&panel==='board');tagUI.filters(filteredCards(),mode==='research'&&['board','list'].includes(panel));tagUI.render();
 $('#project-title').textContent=project.title;$('#source-count').textContent=project.sources.length;updateSave();$('#undo').disabled=!history.past.length;$('#redo').disabled=!history.future.length;
 $('#research-nav').classList.toggle('hidden',mode==='story');$('#story-nav').classList.toggle('hidden',mode!=='story');$$('[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
 $('#board-tools').classList.toggle('hidden',mode==='story');for(const id of ['connect','fit'])$('#'+id).classList.toggle('hidden',panel!=='board');
 if(panel!=='preview'){sourceAbort?.abort();sourceAbort=null;sourceCleanup?.();sourceCleanup=null;}
 renderBoards();renderTimeline();researchUI.render();updateNavigationButtons();bookmarksUI.render();folderUI.render();
 const names={research:['Keep the investigation current.','Review source changes before adding evidence.'],preview:['Inspect the source.','Read in context, then return to the evidence.'],timeline:['Put events in context.','Keep uncertain dates and competing accounts visible.'],board:['Follow the evidence.','Collect the details. Connect the accounts. Find the story.'],sources:['Every story starts somewhere.','Keep original sources and precise citations together.'],notebook:['Room to think.','Private observations, research questions, and next steps.'],list:['Evidence, in reach.','A searchable, keyboard-accessible view of your investigation.']};
 $('#breadcrumb').textContent=mode==='story'?'STORY / CHAPTERS':'RESEARCH / '+panel.toUpperCase();
 $('#panel-title').textContent=mode==='story'?'Frame the story.':names[panel][0];$('#panel-subtitle').textContent=mode==='story'?'Guide your audience through the evidence, one view at a time.':names[panel][1];
 for(const key of ['board','sources','notebook','list','timeline','preview','story','research'])$('#'+key+'-panel').classList.toggle('hidden',mode==='story'?key!=='story':key!==panel);
 $$('[data-panel]').forEach(b=>b.classList.toggle('active',b.dataset.panel===panel));
 $('#section-nav').innerHTML=project.sections.filter(s=>s.boardId===activeBoardId).map(s=>'<button class="section-link" data-jump="'+s.id+'"><span>▱</span>'+esc(s.title)+'<small>'+project.cards.filter(c=>c.sectionId===s.id).length+'</small></button>').join('')||'<p class="nav-empty">Group related evidence into sections.</p>';
 if(document.activeElement!==$('#notebook'))$('#notebook').value=project.notebook;notebookUI.render();
 renderBoard();renderSources();renderList();renderChapters();renderStory();renderInspector();hydrateBoardImages();
}
function transformWorld(){$('#viewport').scrollLeft=0;$('#viewport').scrollTop=0;$('#world').style.transform='translate('+viewport.x+'px,'+viewport.y+'px) scale('+viewport.zoom+')';$('#zoom-label').textContent=Math.round(viewport.zoom*100)+'%';}
function visibleGeometry(c){const section=project.sections.find(s=>s.id===c.sectionId&&s.collapsed);return section?{...section,width:Math.min(section.width,300),height:68}:c;}
function renderBoard(){
 const previousCardIds=new Set([...document.querySelectorAll('[data-card]')].map(n=>n.dataset.card));
 const previousSections=new Map([...document.querySelectorAll('[data-section]')].map(n=>[n.dataset.section,{width:n.style.width,height:n.style.height}]));
 transformWorld();
 $('#sections-layer').innerHTML=project.sections.filter(s=>s.boardId===activeBoardId).map(s=>'<div class="board-section '+(s.collapsed?'collapsed':'')+(selection.includes(s.id)?' selected':'')+'" data-section="'+s.id+'" style="left:'+s.x+'px;top:'+s.y+'px;width:'+(s.collapsed?Math.min(s.width,300):s.width)+'px;height:'+(s.collapsed?68:s.height)+'px"><div class="section-heading"><span class="section-grip" aria-hidden="true">&#x283f;</span><button data-toggle-section="'+s.id+'" aria-label="'+(s.collapsed?'Expand ':'Collapse ')+esc(s.title)+'">'+(s.collapsed?'▸':'▾')+'</button><button data-select-section="'+s.id+'">'+esc(s.title)+' <small>'+project.cards.filter(c=>c.sectionId===s.id).length+'</small></button></div>'+(!s.collapsed?'<div class="section-resize" data-section-resize="'+s.id+'" title="Resize section"></div>':'')+'</div>').join('');
 for(const node of document.querySelectorAll('[data-section]')){const old=previousSections.get(node.dataset.section);if(old&&!reduced){const width=node.style.width,height=node.style.height;node.style.width=old.width;node.style.height=old.height;requestAnimationFrame(()=>requestAnimationFrame(()=>{node.style.width=width;node.style.height=height;}));}}
 const cards=filteredCards({scope:'board'}).filter(c=>!project.sections.some(s=>s.id===c.sectionId&&s.collapsed));
 const markup=cards.map(c=>{
 return '<article class="evidence-card '+c.type+(!previousCardIds.has(c.id)?' entering':'')+(selection.includes(c.id)?' selected':'')+(c.private?' private-card':'')+'" tabindex="0" role="button" aria-label="'+esc(c.title)+', '+esc(c.type)+(c.private?', private':'')+'" data-card="'+c.id+'" style="left:'+c.x+'px;top:'+c.y+'px;width:'+c.width+'px;height:'+c.height+'px;background:'+c.color+'"><div class="card-meta"><span class="card-kind">'+icons[c.type]+' '+esc(c.type==='person'?entityKind(c):c.type)+'</span><span class="status-chip">'+esc(c.status)+'</span></div>'+
 (c.type==='person'?profileMarkup(project,c,assetCache):'')+

 '<h3>'+esc(c.title)+'</h3>'+mediaMarkup(c)+(c.text||!(['image','audio'].includes(c.type)||c.attributes?.mediaKind==='video')?'<p>'+esc(c.text||'Add details in the inspector…')+'</p>':'')+tagChips(project,c)+'<footer>'+ (c.private?'<span class="private-label">◈ Private</span>':c.citations.length?'<span>▤ '+esc(project.sources.find(s=>s.id===c.citations[0].sourceId)?.title)+' · '+esc(c.citations[0].locator)+'</span>':'<span class="uncited">No citation yet</span>')+'</footer>'+['top','right','bottom','left'].map(side=>'<button type="button" class="pin '+side+'" data-pin="'+side+'" data-pin-card="'+c.id+'" aria-label="Connect '+esc(c.title)+' from '+side+' pin"></button>').join('')+'<span class="resize-handle" data-resize="'+c.id+'" title="Resize card"></span></article>';
 }).join('');
 const layer=$('#cards-layer'),template=document.createElement('template');template.innerHTML=markup;
 const current=new Map([...layer.children].map(node=>[node.dataset.card,node])),wanted=new Set(cards.map(c=>c.id)),index=new Map(cards.map(c=>[c.id,c]));
 for(const candidate of [...template.content.children]){
 const c=index.get(candidate.dataset.card),key=JSON.stringify([c.type,c.title,c.text,c.status,c.private,c.color,c.citations,c.sourceId,c.attributes,c.tagIds,project.tags,typeof assetCache.get(c.attributes?.portraitSourceId)==='string'?'portrait-loaded':'portrait-pending',c.type==='person'?supportingEvidence(project,c).length:0]);
 const previous=current.get(c.id);
 if(previous?.renderKey===key){previous.className=candidate.className;previous.style.cssText=candidate.style.cssText;}
 else{candidate.renderKey=key;if(previous)previous.replaceWith(candidate);else layer.append(candidate);}
 }
 for(const [id,node]of current)if(!wanted.has(id))node.remove();
 let next=layer.firstElementChild;for(const card of cards){const node=layer.querySelector('[data-card="'+card.id+'"]');if(node===next)next=node.nextElementSibling;else layer.insertBefore(node,next);}
 mountCardMedia(layer,cards,assetCache,project.sources);
 for(const node of layer.querySelectorAll('.image-detail-pin'))node.remove();
 for(const connection of project.connections.filter(c=>c.boardId===activeBoardId))for(const end of ['from','to'])if(connection[end+'Detail']){const item=resolvedCard(project,connection[end]),node=layer.querySelector('[data-card="'+connection[end]+'"]');if(!item||!node)continue;const point=endpointPosition(project,connection,end,connectionGeometry),pin=document.createElement('button');pin.className='image-detail-pin';pin.type='button';pin.dataset.endpoint=end;pin.dataset.endpointConnection=connection.id;pin.setAttribute('aria-label','Move image detail pin for '+connection.label);pin.style.cssText='left:'+(point.x-item.x)+'px;top:'+(point.y-item.y)+'px;background:'+connection.color;node.append(pin);}

 $('#empty-state').classList.toggle('hidden',project.cards.some(c=>c.boardId===activeBoardId));
 const hiddenPoints=new Set(project.sections.filter(s=>s.collapsed&&s.boardId===activeBoardId).flatMap(s=>sectionJunctions(project,s.id).map(j=>j.id)));
 const routingContext=createRoutingContext(project,activeBoardId,connectionGeometry);
 const svg=$('#connections-layer');svg.replaceChildren();
 const ns='http://www.w3.org/2000/svg';const make=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;};
 for(const c of project.connections.filter(c=>c.boardId===activeBoardId&&peopleUI.matchesConnection(c)&&!hiddenPoints.has(c.from)&&!hiddenPoints.has(c.to))){
 const ca=endpointItem(project,c.from)||{title:'Free endpoint'},cb=endpointItem(project,c.to)||{title:'Free endpoint'};if(peopleUI.active()&&((ca.evidenceId&&!peopleUI.matches(ca))||(cb.evidenceId&&!peopleUI.matches(cb))))continue;
 if(search&&!cards.some(x=>x.id===ca.id)&&!cards.some(x=>x.id===cb.id))continue;
 if(ca.sectionId&&ca.sectionId===cb.sectionId&&project.sections.some(s=>s.id===ca.sectionId&&s.collapsed))continue;
 const a=endpointPosition(project,c,'from',connectionGeometry),b=endpointPosition(project,c,'to',connectionGeometry),d=routedPath(project,c,connectionGeometry,routingContext),g=make('g',{'data-connection':c.id,role:'button',tabindex:0,'aria-label':c.label+' from '+ca.title+' to '+cb.title});
 const hit=make('path',{d,stroke:'transparent','stroke-width':18,fill:'none',class:'connection-hit'});g.append(hit);
 if(selection.includes(c.id))g.append(make('path',{d,stroke:'#90cbbd','stroke-width':c.width+8,fill:'none',opacity:.4}));
 if(c.style==='yarn')g.append(make('path',{d,stroke:c.color,'stroke-width':c.width+3,fill:'none',opacity:.22}));
 g.append(make('path',{d,stroke:c.color,'stroke-width':c.width,fill:'none','stroke-linecap':'round','stroke-dasharray':c.certainty==='confirmed'?'':c.certainty==='unverified'||peopleUI.active()&&c.certainty===undefined?'7 5':c.style==='dashed'?'8 6':'',class:'connection-line'}));
 if(c.style==='thread'||c.style==='yarn')g.append(make('path',{d,stroke:'#ffffff','stroke-width':.7,fill:'none',opacity:.45,'stroke-dasharray':'2 4',class:'connection-line'}));
 const guide=make('path',{d}),length=guide.getTotalLength(),middle=guide.getPointAtLength(length/2),x=middle.x,y=middle.y;if(c.arrow){const near=guide.getPointAtLength(Math.max(0,length-15)),angle=Math.atan2(b.y-near.y,b.x-near.x),size=10;g.append(make('path',{d:'M '+(b.x-size*Math.cos(angle-.5))+' '+(b.y-size*Math.sin(angle-.5))+' L '+b.x+' '+b.y+' L '+(b.x-size*Math.cos(angle+.5))+' '+(b.y-size*Math.sin(angle+.5)),fill:'none',stroke:c.color,'stroke-width':c.width}));}
 const displayLabel=c.label+((c.certainty||peopleUI.active())?' · '+relationshipCertainty(c):'');const w=Math.min(300,Math.max(50,displayLabel.length*6.5+24));g.append(make('rect',{x:x-w/2,y:y-13,width:w,height:26,rx:13,fill:c.certainty==='confirmed'?'#247665':c.certainty==='unverified'||peopleUI.active()?'#a77825':c.color}));
 const label=make('text',{x,y:y+4,fill:'white','text-anchor':'middle',class:'connection-label'});label.textContent=displayLabel;g.append(label);
 for(const [end,p]of [['from',a],['to',b]])g.append(make('circle',{cx:p.x,cy:p.y,r:selection.includes(c.id)?8:5,fill:c.color,stroke:'#fff','stroke-width':1.5,...(selection.includes(c.id)?{'data-endpoint':end,'data-endpoint-connection':c.id,class:'endpoint-handle',role:'button',tabindex:0,'aria-label':'Move '+end+' endpoint'}:{})}));
 svg.append(g);
 }
 let pointsLayer=$('#junctions-layer');if(!pointsLayer){pointsLayer=document.createElement('div');pointsLayer.id='junctions-layer';$('#world').append(pointsLayer);}pointsLayer.replaceChildren();
 for(const j of junctions(project).filter(j=>j.boardId===activeBoardId&&!hiddenPoints.has(j.id))){const button=document.createElement('button');button.type='button';button.className='junction-control'+(selection.includes(j.id)?' selected':'');button.dataset.junction=j.id;button.setAttribute('aria-label',j.title+', connection point');button.style.cssText='left:'+j.x+'px;top:'+j.y+'px';const dot=document.createElement('span');dot.className='junction-dot';const title=document.createElement('span');title.className='junction-title';title.textContent=j.title;button.append(dot,title);pointsLayer.append(button);}

}
function label(title,content){return '<label class="field">'+title+content+'</label>';}
function input(field,value,type='text',max=200){return '<input data-field="'+field+'" type="'+type+'" maxlength="'+max+'" value="'+esc(value)+'">';}
function area(field,value){return '<textarea data-field="'+field+'" maxlength="20000">'+esc(value)+'</textarea>';}
function options(field,value,items){return '<select data-field="'+field+'">'+items.map(o=>{const val=o.value??o,title=o.label??o;return '<option value="'+esc(val)+'" '+(val===value?'selected':'')+'>'+esc(title)+'</option>';}).join('')+'</select>';}
function citationEditor(item){return '<div class="inspector-block"><h3>Source references <span>'+item.citations.length+'</span></h3>'+item.citations.map((c,i)=>'<div class="citation"><button class="citation-source" data-open-citation="'+c.sourceId+'" data-page="'+(c.page||1)+'"'+(c.start!==undefined?' data-start="'+c.start+'" data-end="'+c.end+'"':'')+'>'+esc(project.sources.find(s=>s.id===c.sourceId)?.title)+'</button><small>'+esc(c.locator)+'</small><button data-remove-citation="'+i+'" aria-label="Remove citation">×</button></div>').join('')+'<button class="secondary wide" data-action="cite">＋ Attach citation</button></div>';}
function renderInspector(){
 const el=$('#inspector'),s=selected();
 const subject=mode==='story'?'view:'+project.views[viewIndex]?.id:selectedKind+':'+selection.join(',');if(el.dataset.subject!==subject){el.scrollTop=0;el.dataset.subject=subject;}
 if(mode==='story'){
 const v=project.views[viewIndex];
 el.innerHTML='<div class="inspector-title">View settings</div>'+(v?label('View title',input('view-title',v.title))+label('Chapter',options('view-chapter',v.chapterId,project.chapters.map(c=>({value:c.id,label:c.title}))))+viewControls(v)+'<label class="check-field"><input type="checkbox" data-field="view-reveal" '+(v.reveal?'checked':'')+'> Reveal evidence in steps</label><div class="inspector-block"><h3>Reveal order</h3>'+v.cardIds.map((id,i)=>'<div class="story-order-row"><span>'+esc(resolvedCard(project,id)?.title)+'</span><button data-story-order="'+id+'" data-direction="-1" '+(!i?'disabled':'')+' aria-label="Move evidence earlier">↑</button><button data-story-order="'+id+'" data-direction="1" '+(i===v.cardIds.length-1?'disabled':'')+' aria-label="Move evidence later">↓</button></div>').join('')+'<h3>Included evidence</h3>'+allCards(project).filter(c=>c.boardId===v.boardId).map(c=>'<label class="check-field"><input type="checkbox" data-view-card="'+c.id+'" '+(v.cardIds.includes(c.id)?'checked':'')+' '+(c.private?'disabled':'')+'>'+esc(c.title)+(c.private?' · Private':'')+'</label>').join('')+'</div><p class="inspector-help">Approved images, audio and video are rendered without source metadata. Private cards and original files are excluded.</p><button class="secondary wide" data-action="view-up">↑ Move view earlier</button><button class="secondary wide" data-action="view-down">↓ Move view later</button><button class="danger-text" data-action="delete-view">Delete view</button>':'<p class="inspector-help">Save a board view to begin your story.</p>');
 return;
 }
 if(!s){el.innerHTML='<div class="inspector-title">Your investigation</div><div class="inspector-welcome"><div class="welcome-mark">⌁</div><h2>Details make the difference.</h2><p>Select a card, connection, or section to inspect its attributes.</p></div><div class="inspector-stats"><div><b>'+project.evidence.length+'</b>Evidence items</div><div><b>'+project.connections.length+'</b>Connections</div><div><b>'+project.sources.length+'</b>Sources</div></div><div class="inspector-block"><h3>Start with a question</h3><p class="inspector-help">Add what you know, cite where it came from, and keep interpretation distinct from the source.</p><button class="secondary wide" data-action="add-question">＋ Open question</button></div><p class="inspector-help">Sample material is fictional. “Documented” describes a source record, not a guarantee of truth.</p>';return;}
 if(selection.length>1&&selectedKind==='card'){el.innerHTML='<div class="inspector-title">'+selection.length+' cards selected</div>'+tagUI.inspector()+'<button class="secondary wide" data-action="duplicate">Duplicate selection</button><button class="secondary wide" data-action="group">Create section from selection</button><button class="danger-text" data-action="delete">Delete selected cards</button>';return;}
 let body='<div class="inspector-title">'+(selectedKind==='card'?'Evidence':selectedKind==='source'?'Source':selectedKind==='connection'?'Connection':selectedKind==='junction'?'Connection point':'Section')+'<button data-action="deselect" aria-label="Clear selection">×</button></div>';
 if(selectedKind==='card'){
 body+=label('Title',input('title',s.title))+label('Type',options('type',s.type,Object.keys(icons)))+label('Content',area('text',s.text))+label('Evidence state',options('status',s.status,statuses))+tagUI.inspector()+label('Card color',input('color',s.color,'color'))+
 label('Section',options('sectionId',s.sectionId||'',[{value:'',label:'No section'},...project.sections.filter(s=>s.boardId===activeBoardId).map(x=>({value:x.id,label:x.title}))]))+
 '<label class="check-field"><input type="checkbox" data-field="private" '+(s.private?'checked':'')+'> Private research only</label>'+citationEditor(s);
 body+=label('Original source',options('sourceId',s.sourceId||'',[{value:'',label:'No original file'},...project.sources.map(source=>({value:source.id,label:source.title}))]));
 if(s.type==='audio'||s.attributes?.mediaKind==='video')body+='<label class="check-field"><input type="checkbox" data-field="audienceMedia" '+(s.audienceMedia?'checked':'')+'> Approve rendered audio/video for audience delivery</label><p class="inspector-help">Review the entire selected clip. Audience delivery strips file metadata and includes up to five minutes; private sources are blocked.</p>';
 if(s.type==='image')body+='<label class="check-field"><input type="checkbox" data-field="audienceImage" '+(s.audienceImage?'checked':'')+'> Allow the whole rendered image in audience views</label><p class="inspector-help">Only enable this after checking the image for private details. Source metadata and original bytes stay out of the audience window.</p>';
 if(s.type==='person')body+=label('Role',input('attr-role',s.attributes.role||''))+label('Aliases',input('attr-aliases',s.attributes.aliases||''))+personInspector(project,s);
 if(s.type==='event')body+=label('Date / earliest date',input('attr-dateStart',s.attributes.dateStart||'','date'))+label('Latest date (optional)',input('attr-dateEnd',s.attributes.dateEnd||'','date'))+label('Date certainty',options('attr-datePrecision',s.attributes.datePrecision||'unknown',['unknown','exact','approximate','range','disputed']))+label('Location',input('attr-location',s.attributes.location||''));
 if(s.sourceId)body+='<button class="secondary wide" data-preview="'+s.sourceId+'">Preview original source</button>';
 body+='<div class="inspector-block"><h3>Connections</h3>'+project.connections.filter(c=>c.from===s.id||c.to===s.id).map(c=>'<button class="relationship-link" data-inspect-connection="'+c.id+'">'+esc(c.label)+' → '+esc(endpointLabel(project,c,c.from===s.id?'to':'from'))+'</button>').join('')+'<button class="secondary wide" data-action="connect-card">＋ Connect to evidence</button></div><button class="secondary wide" data-action="duplicate">Duplicate card</button><button class="secondary wide" data-action="reuse">Reuse this evidence on a board…</button><button class="danger-text" data-action="delete-evidence">Delete evidence everywhere…</button>';
 }else if(selectedKind==='connection'){
 const targets=[{value:'',label:'Free endpoint'},...allCards(project).filter(c=>c.boardId===activeBoardId).map(c=>({value:c.id,label:c.title})),...junctions(project).filter(j=>j.boardId===activeBoardId).map(j=>({value:j.id,label:j.title+' (point)'}))];
 body+=label('Relationship',input('label',s.label))+label('Relationship certainty',options('certainty',s.certainty||'unverified',['unverified','confirmed']))+'<label class="check-field"><input type="checkbox" data-field="hierarchy" '+(s.hierarchy!==false?'checked':'')+'> Use direction for hierarchy arrangement</label>'+label('From',options('from',s.from||'',targets))+label('From pin',options('fromAnchor',s.fromAnchor,['top','right','bottom','left']))+label('To',options('to',s.to||'',targets))+label('To pin',options('toAnchor',s.toAnchor,['top','right','bottom','left']))+label('Appearance',options('style',s.style,['clean','thread','yarn','dashed','elbow']))+label('Color',input('color',s.color,'color'))+label('Thickness',options('width',s.width,[1,2,3,4,5,6].map(n=>({value:n,label:n+' px'}))))+label('Routing',options('routing',s.routing||'auto',['auto','direct']))+['from','to'].map(end=>'<div class="inspector-block"><h3>'+end+' endpoint</h3><button class="secondary wide" data-action="endpoint-position" data-end="'+end+'">Set position / image detail pin</button><button class="secondary wide" data-action="endpoint-junction" data-end="'+end+'">Make shared connection point</button></div>').join('')+'<label class="check-field"><input data-field="arrow" type="checkbox" '+(s.arrow?'checked':'')+'> Direction arrow in label</label>'+label('Research note',area('notes',s.notes))+citationEditor(s)+'<button class="secondary wide" data-action="bend">Set manual bend…</button><button class="secondary wide" data-action="clear-bend">Clear bend</button>';
 }else if(selectedKind==='junction'){body+=label('Point name',input('title',s.title))+label('Board X',input('junction-x',s.x,'number'))+label('Board Y',input('junction-y',s.y,'number'))+'<button class="secondary wide" data-action="connect-junction">Connect from this point</button><p class="inspector-help">Drag the point to move every attached line. Deleting it leaves free endpoints.</p>';
 }else if(selectedKind==='section'){
 body+=label('Section title',input('title',s.title))+'<p class="inspector-help">'+project.cards.filter(c=>c.sectionId===s.id).length+' cards · Collapse preserves relationships and saved card positions.</p><button class="secondary wide" data-toggle-section="'+s.id+'">'+(s.collapsed?'Expand section':'Collapse section')+'</button><button class="secondary wide" data-action="fit-section">Fit boundary to members</button><p class="inspector-help">Drag the grip or title to move the group. Resize at the bottom-right corner. Overlapping outlines do not assign cards.</p><div class="inspector-block"><h3>Section members</h3>'+allCards(project).filter(c=>c.boardId===activeBoardId).map(c=>'<label class="check-field"><input type="checkbox" data-section-member="'+c.id+'" '+(c.sectionId===s.id?'checked':'')+'>'+esc(c.title)+'</label>').join('')+'</div>';
 }else{
 body+=label('Title',input('title',s.title))+label('Author / publisher',input('author',s.author||''))+label('Publication date',input('date',s.date||''))+label('URL',input('url',s.url||'','url',4000))+label('Description',area('description',s.description||''))+'<p class="inspector-help">'+(s.asset?'Copied into project · '+esc(s.kind):s.linked?'Linked local file · '+esc(s.kind):'Reference metadata · '+esc(s.kind))+'</p><button class="secondary wide" data-preview="'+s.id+'">Preview source</button><button class="secondary wide" data-open-source="'+s.id+'">Open original…</button>'+(s.linked?'<button class="secondary wide" data-relink="'+s.id+'">Locate / relink file…</button>':'')+'<button class="secondary wide" data-source-card="'+s.id+'">＋ Add source card</button><div class="inspector-block"><h3>Used by</h3>'+allCards(project).filter(c=>c.sourceId===s.id||c.attributes?.portraitSourceId===s.id||c.citations.some(ci=>ci.sourceId===s.id)).map(c=>'<button class="relationship-link" data-jump-card="'+c.id+'">'+esc(c.title)+'</button>').join('')+'</div>';
 }
 body+='<button class="danger-text" data-action="delete">Delete '+(selectedKind==='card'?'card':selectedKind)+'</button>';el.innerHTML=body;
}
function renderSources(){
 $('#sources-panel').innerHTML='<div class="content-actions"><button class="primary" id="import-source">＋ Import file</button><button id="link-source">Link local file</button><button data-record-audio>● Record audio</button><button id="add-source">＋ Add reference / link</button><span class="muted">Imported files are copied into your project.</span></div><div class="source-grid">'+project.sources.filter(s=>!search||(s.title+' '+(s.description||'')).toLowerCase().includes(search)).map(s=>'<button class="source-tile" data-inspect-source="'+s.id+'"><div class="source-icon">'+(s.kind==='audio'?'♫':s.kind==='image'?'▧':'▤')+'</div><span class="eyebrow">'+esc(s.kind)+'</span><h3>'+esc(s.title)+'</h3><p>'+esc(s.description||s.author||'Add source details and citations.')+'</p><small>'+esc(s.date||'Date not recorded')+'</small></button>').join('')+'</div>';
}
function renderList(){
 const rows=filteredCards();$('#list-panel').innerHTML='<h2>Evidence <span class="count">'+rows.length+'</span></h2>'+rows.map(c=>'<div class="list-row" data-evidence-row="'+c.evidenceId+'"><button '+(c.unplaced?'data-navigate-evidence="'+c.evidenceId+'"':'data-jump-card="'+c.id+'" data-navigate-evidence="'+c.evidenceId+'"')+'><span>'+icons[c.type]+'</span><strong>'+esc(c.title)+'</strong><small>'+esc(c.status)+(c.private?' · Private':'')+(c.unplaced?' · No board appearance':tagUI.filter.scope==='project'?' · '+esc(project.boards.find(b=>b.id===c.boardId)?.title)+' · '+c.appearanceCount+' appearance'+(c.appearanceCount===1?'':'s'):'')+'</small></button>'+(c.unplaced?'<button data-place-evidence="'+c.evidenceId+'" aria-label="Place '+esc(c.title)+' on a board">Place on board…</button>':'<button data-select-card="'+c.id+'" aria-label="Edit '+esc(c.title)+'">Edit</button>')+'</div>').join('')+'<h2>Relationships</h2>'+project.connections.filter(c=>c.boardId===activeBoardId).map(c=>'<button class="list-relationship" data-inspect-connection="'+c.id+'">'+esc(endpointLabel(project,c,'from'))+' <strong>'+esc(c.label)+(c.certainty?' · '+relationshipCertainty(c):'')+' →</strong> '+esc(endpointLabel(project,c,'to'))+'</button>').join('');
}

function renderChapters(){
 $('#chapter-nav').innerHTML=project.chapters.map(ch=>'<div class="chapter"><button class="chapter-title" data-rename-chapter="'+ch.id+'">'+esc(ch.title)+' <span>✎</span></button>'+project.views.map((v,i)=>v.chapterId===ch.id?'<button class="view-nav '+(i===viewIndex?'active':'')+'" data-view="'+i+'"><span>▣</span>'+esc(v.title)+(v.needsReview?'<i title="Research changed. Review this view.">•</i>':'')+'</button>':'').join('')+'</div>').join('');
}
function renderStory(){
 if(deskOpen)return;
 const token=++storyToken,v=project.views[viewIndex];
 if(!v){$('#story-stage').innerHTML='<div class="stage-empty"><h2>Your research has a story.</h2><p>Save a view of your board to start building it.</p></div>';$('#presenter-notes').value='';$('#view-strip').innerHTML='';return;}
 const data=audienceProjection(project,v.id);
 if(mode!=='story')stageResize=buildStage($('#story-stage'),data,step);$('#view-position').textContent='View '+(viewIndex+1)+' of '+project.views.length+' · '+v.title;
 if(document.activeElement!==$('#presenter-notes'))$('#presenter-notes').value=v.notes;
 $('#view-strip').innerHTML=project.views.map((v,i)=>'<button class="view-thumb '+(i===viewIndex?'active':'')+'" data-view="'+i+'"><span class="thumb-art"><i></i><i></i><i></i></span><strong>'+(i+1)+'. '+esc(v.title)+'</strong></button>').join('');
 $('#reveal-next').textContent=v.reveal&&step<revealGroups(data).length?'Reveal next →':'Next view →';
 if(mode==='story'){
   window.desktop.prepareView({project:clone(project),viewId:v.id}).then(prepared=>{if(token===storyToken&&prepared)stageResize=buildStage($('#story-stage'),prepared,step);}).catch(e=>{if(token===storyToken&&!e.message.includes('cancelled'))toast(e.message,true);});
 }
 if(presenting)run(()=>window.desktop.present({project:clone(project),viewId:v.id,step,reduced}));
}

function fitBoard(){
 const cards=[...allCards(project).filter(c=>c.boardId===activeBoardId&&!project.sections.some(s=>s.id===c.sectionId&&s.collapsed)).map(visibleGeometry),...junctions(project).filter(j=>j.boardId===activeBoardId).map(j=>({...j,width:24,height:24})),...project.connections.filter(c=>c.boardId===activeBoardId).flatMap(c=>['from','to'].filter(end=>c[end]===null).map(end=>({...c[end+'Point'],width:24,height:24})))];
 const rect=$('#viewport').getBoundingClientRect();if(!cards.length||rect.width<1)return;
 const minX=Math.min(...cards.map(c=>c.x))-55,minY=Math.min(...cards.map(c=>c.y))-70,maxX=Math.max(...cards.map(c=>c.x+c.width))+55,maxY=Math.max(...cards.map(c=>c.y+c.height))+50;
 viewport.zoom=Math.max(.15,Math.min(1.1,rect.width/(maxX-minX),rect.height/(maxY-minY)));viewport.x=(rect.width-(maxX-minX)*viewport.zoom)/2-minX*viewport.zoom;viewport.y=(rect.height-(maxY-minY)*viewport.zoom)/2-minY*viewport.zoom;transformWorld();
}
function zoom(factor,point){const rect=$('#viewport').getBoundingClientRect(),x=point?.x??rect.width/2,y=point?.y??rect.height/2;const z=Math.max(.15,Math.min(2,viewport.zoom*factor));viewport.x=x-(x-viewport.x)*z/viewport.zoom;viewport.y=y-(y-viewport.y)*z/viewport.zoom;viewport.zoom=z;transformWorld();}
async function navigateEvidence(evidenceId,{preferredBoardId=activeBoardId,forcePlace=false}={}){
 const original=project,evidence=original.evidence.find(e=>e.id===evidenceId);if(!evidence){toast('This evidence is no longer available.',true);return;}
 const reveal=placement=>{search='';$('#search').value='';Object.assign(tagUI.filter,{include:[],exclude:[],match:'any',scope:'board',untagged:false,type:'',status:'',privacy:'',dateFrom:'',dateTo:''});peopleUI.filter.kind='';peopleUI.filter.certainty='';jumpCard(placement.id);};
 const existing=original.cards.find(c=>c.evidenceId===evidenceId&&c.boardId===preferredBoardId)||original.cards.find(c=>c.evidenceId===evidenceId);if(existing&&!forcePlace){reveal(existing);return;}
 const r=await form('Place existing evidence on a board',[{name:'boardId',label:'Choose a board. Existing content, tags and sources are preserved.',type:'select',value:original.boards.some(b=>b.id===preferredBoardId)?preferredBoardId:activeBoardId,options:original.boards.map(b=>({value:b.id,label:b.title}))}],'Place evidence');if(!r||project!==original||!project.evidence.some(e=>e.id===evidenceId)||!project.boards.some(b=>b.id===r.boardId))return;
 let placement=project.cards.find(c=>c.evidenceId===evidenceId&&c.boardId===r.boardId);if(!placement){const occupied=project.cards.filter(c=>c.boardId===r.boardId),x=occupied.length?Math.min(99000,Math.max(...occupied.map(c=>c.x+c.width))+60):100;mutate(()=>placement=reuseEvidence(project,evidenceId,r.boardId,x,150));}reveal(placement);
}
function jumpCard(id){
 const c=resolvedCard(project,id);if(!c)return;rememberLocation();activeBoardId=c.boardId;
 const section=project.sections.find(s=>s.id===c.sectionId);if(section?.collapsed)mutate(()=>section.collapsed=false,{render:false});
 mode='research';panel='board';selection=[id];selectedKind='card';renderAll();
 const r=$('#viewport').getBoundingClientRect();viewport.x=r.width/2-(c.x+c.width/2)*viewport.zoom;viewport.y=r.height/2-(c.y+c.height/2)*viewport.zoom;transformWorld();finishLocation();
}

async function addEntity(kind){const r=await form('Add '+kind,[{name:'title',label:kind==='person'?'Full name':'Name',value:'',required:true},{name:'role',label:'Role / description',value:''},{name:'aliases',label:'Aliases / alternate names',value:''}],'Add '+kind);if(!r)return;const occupied=project.cards.filter(c=>c.boardId===activeBoardId),nextX=occupied.length?Math.max(...occupied.map(c=>c.x+c.width))+60:100;const c=card('person',Math.min(99000,nextX),160);c.title=r.title;c.height=280;c.width=280;c.attributes={...c.attributes,entityKind:kind,role:r.role,aliases:r.aliases,linkedEvidenceIds:[]};mutate(()=>addEvidence(project,c,activeBoardId));jumpCard(c.id);}
async function attachPortrait(){const id=selection[0],e=evidenceFor(project,id);if(!e||e.type!=='person')return;const source=await pickSource({kind:'image'});if(!source)return;mutate(()=>{project.sources.push(source);e.attributes.portraitSourceId=source.id;},{render:false});await persist();renderAll();hydrateBoardImages();}
async function addCard(type){
 if(!Object.hasOwn(icons,type))return;
 const mediaSource=['image','audio'].includes(type)?await pickSource({kind:type}):null;if(['image','audio'].includes(type)&&!mediaSource)return;
 mode='research';panel='board';renderAll();
 const rect=$('#viewport').getBoundingClientRect(),c=card(type,Math.max(0,(rect.width/2-viewport.x)/viewport.zoom-130),Math.max(0,(rect.height/2-viewport.y)/viewport.zoom-90));
 if(mediaSource){c.title=mediaSource.title;c.sourceId=mediaSource.id;c.citations=[{sourceId:mediaSource.id,locator:'Original source'}];c.width=type==='audio'?340:300;c.height=type==='image'?320:230;}
 mutate(()=>{if(mediaSource)project.sources.push(mediaSource);addEvidence(project,c,activeBoardId);},{render:!mediaSource});if(mediaSource)await persist();mode='research';panel='board';select(c.id);renderAll();setTimeout(()=>$('[data-field="title"]')?.focus(),0);
}
function fitSection(s){
 const cards=project.cards.filter(c=>c.sectionId===s.id);if(!cards.length)return;
 s.x=Math.min(...cards.map(c=>c.x))-25;s.y=Math.min(...cards.map(c=>c.y))-60;
 s.width=Math.max(...cards.map(c=>c.x+c.width))-s.x+25;s.height=Math.max(...cards.map(c=>c.y+c.height))-s.y+25;
}
document.addEventListener('change',e=>{
 if(!e.target.dataset.sectionMember||selectedKind!=='section')return;
 const s=selected();mutate(()=>{const c=project.cards.find(c=>c.id===e.target.dataset.sectionMember);c.sectionId=e.target.checked?s.id:null;if(e.target.checked)fitSection(s);});
});
async function addSection(){
 const r=await form('New section',[{name:'title',label:'Section name',value:'New section',required:true}],'Create section');if(!r)return;
 const chosen=project.cards.filter(c=>c.boardId===activeBoardId&&selection.includes(c.id));
 const occupied=[...project.cards,...project.sections].filter(c=>c.boardId===activeBoardId);
 const s={id:uid(),boardId:activeBoardId,title:r.title,x:occupied.length?Math.max(...occupied.map(c=>c.x+c.width))+60:100,y:100,width:500,height:300,collapsed:false};
 mutate(()=>{project.sections.push(s);chosen.forEach(c=>c.sectionId=s.id);if(chosen.length)fitSection(s);});select(s.id,'section');
 const rect=$('#viewport').getBoundingClientRect();viewport.x=rect.width/2-(s.x+s.width/2)*viewport.zoom;viewport.y=rect.height/2-(s.y+s.height/2)*viewport.zoom;transformWorld();
}
async function editEndpoint(end){
 const c=selected(),item=endpointItem(project,c[end]),point=endpointPosition(project,c,end),image=item?.type==='image';
 const pendingForm=form(image?'Image detail pin':'Endpoint position',[{name:'x',label:image?'Horizontal position (%)':'Board X',type:'number',value:image?(c[end+'Detail']?.x??.5)*100:point.x},{name:'y',label:image?'Vertical position (%)':'Board Y',type:'number',value:image?(c[end+'Detail']?.y??.5)*100:point.y}]);
 if(image){const data=assetCache.get(item.sourceId);if(typeof data==='string'){const preview=document.createElement('div');preview.className='detail-pin-preview';const img=document.createElement('img');img.src=data;img.alt='Click a detail in '+item.title+' or enter percentages below';const mark=document.createElement('span');mark.className='detail-pin-marker';preview.append(img,mark);$('#dialog-fields').prepend(preview);const update=()=>{mark.style.left=$('#dialog-fields input[name=x]').value+'%';mark.style.top=$('#dialog-fields input[name=y]').value+'%';};img.onclick=e=>{const r=img.getBoundingClientRect();$('#dialog-fields input[name=x]').value=Math.round((e.clientX-r.x)/r.width*10000)/100;$('#dialog-fields input[name=y]').value=Math.round((e.clientY-r.y)/r.height*10000)/100;update();};for(const input of $('#dialog-fields').querySelectorAll('input'))input.addEventListener('input',update);update();}}
 const r=await pendingForm;if(!r)return;
 const x=Number(r.x),y=Number(r.y);if(!Number.isFinite(x)||!Number.isFinite(y)||(image?x<0||x>100||y<0||y>100:Math.abs(x)>100000||Math.abs(y)>100000)){toast('Choose coordinates within '+(image?'0–100%.':'the board limits.'),true);return;}
 mutate(()=>{if(image)c[end+'Detail']={x:x/100,y:y/100};else{c[end]=null;c[end+'Point']={x,y};}});
}
async function connectJunction(){const j=selected(),targets=[...allCards(project),...junctions(project)].filter(c=>c.boardId===activeBoardId&&c.id!==j.id);if(!targets.length){toast('Add evidence or another connection point first.');return;}const r=await form('Connect from point',[{name:'to',label:'Target',type:'select',options:targets.map(c=>({value:c.id,label:c.title}))},{name:'label',label:'Relationship',value:'relates to',required:true}]);if(!r)return;const c=newConnection(activeBoardId,j.id,r.to,{label:r.label});if(peopleUI.active()){c.arrow=true;c.certainty='unverified';}mutate(()=>project.connections.push(c));select(c.id,'connection');}
async function connectCard(){
 const from=resolvedCard(project,selection[0]);if(!from){toast('Select a card first, then choose Connect.');return;}
 const others=allCards(project).filter(c=>c.id!==from.id&&c.boardId===activeBoardId);if(!others.length){toast('Add another card to connect.');return;}
 const r=await form('Connect evidence',[{name:'to',label:'Connect '+from.title+' to',type:'select',options:others.map(c=>({value:c.id,label:c.title}))},{name:'label',label:'Relationship',value:'relates to',required:true}],'Connect');
 if(!r)return;const c={id:uid(),boardId:activeBoardId,from:from.id,to:r.to,fromAnchor:'right',toAnchor:'left',label:r.label,color:COLORS[0],style:'thread',width:3,arrow:false,notes:'',citations:[]};if(peopleUI.active()){c.arrow=true;c.certainty='unverified';}mutate(()=>project.connections.push(c));select(c.id,'connection');
}
async function cite(){
 const item=selected();if(!item||!item.citations)return;if(!project.sources.length){toast('Add a source in Sources first.');return;}
 const r=await form('Attach source citation',[{name:'sourceId',label:'Source',type:'select',options:project.sources.map(s=>({value:s.id,label:s.title}))},{name:'locator',label:'Page, paragraph, or timestamp',value:'',required:true,max:2000}],'Attach citation');
 if(r)mutate(()=>{const target=selectedKind==='card'?evidenceFor(project,item.id):item;const match=r.locator.match(/^page\s+(\d+)$/i);if(match)r.page=Number(match[1]);target.citations.push(r);});
}
async function addSource(){
 const r=await form('Add a source',[{name:'title',label:'Source title',required:true},{name:'url',label:'Web URL (optional)',type:'url',max:4000},{name:'author',label:'Author or publisher'},{name:'description',label:'Source context',type:'textarea'}],'Add source');if(!r)return;
 const s={id:uid(),...r,kind:r.url?'url':'reference',date:''};mutate(()=>project.sources.push(s));select(s.id,'source');
}
let importing=false;
async function pickSource({linked=false,kind}={}){
 if(importing)return null;importing=true;
 try{
  await pending;
  const options={project:clone(project),...(kind?{kind}:{})};
  const r=linked?await window.desktop.linkSource(options):await window.desktop.importSource(options);if(!r)return null;
  projectPath=r.projectPath;isDraftProject=!!r.isDraft;updateSave();
  return {id:r.id||uid(),title:r.name,...(r.asset?{asset:r.asset}:{}),...(r.linked?{linked:true}:{}),kind:r.kind,description:'',author:'',date:'',url:''};
 }finally{importing=false;}
}
async function importSource(linked=false){
 const source=await pickSource({linked});if(!source)return;
 mutate(()=>project.sources.push(source));await persist();select(source.id,'source');await preview(source.id);
 toast(linked?'Source linked. The original file stays in its current location.':isDraftProject?'Source imported into a local draft. Save project to choose a folder.':'Source copied into the project.');
}
async function attachMedia(placementId){
 const existing=resolvedCard(project,placementId);if(!existing||!['image','audio'].includes(existing.type)&&existing.attributes?.mediaKind!=='video')return;
 const source=await pickSource({kind:existing.attributes?.mediaKind==='video'?'video':existing.type});if(!source)return;
 mutate(()=>{project.sources.push(source);const evidence=evidenceFor(project,placementId);evidence.sourceId=source.id;delete evidence.attributes.audioStart;delete evidence.attributes.audioEnd;evidence.audienceImage=false;delete evidence.audienceImageHash;evidence.audienceMedia=false;delete evidence.audienceMediaHash;evidence.citations.push({sourceId:source.id,locator:'Original source'});},{render:false});
 await persist();select(placementId);hydrateBoardImages();
}

function refreshAudioHistory(){if(panel==='preview'&&selectedKind==='source'&&project.sources.find(s=>s.id===selection[0])?.kind==='audio')run(()=>preview(selection[0],{remember:false}));}
async function preview(id,{remember=true,page=1,range=null}={}){
 const source=project.sources.find(s=>s.id===id);if(!source)return;
 if(remember)rememberLocation();
 mode='research';panel='preview';selection=[id];selectedKind='source';renderAll();finishLocation();
 const identity=project.id;const target=$('#asset-preview');sourceAbort?.abort();sourceCleanup?.();sourceCleanup=null;const controller=new AbortController();sourceAbort=controller;
 const current=()=>!controller.signal.aborted&&sourceAbort===controller&&project.id===identity&&mode==='research'&&panel==='preview'&&selectedKind==='source'&&selection[0]===id&&project.sources.find(s=>s.id===id)===source;
 if((source.asset||source.linked)&&(!projectPath||dirty)){if(!await persist()){controller.abort();return;}}
 if(!current())return;
 const cleanup=await mountSourcePreview(target,source,window.desktop,excerpt=>{
   if(!current())return;
   const c=card(excerpt.type||'quote',200,180);c.title=('Excerpt · '+source.title).slice(0,200);c.text=excerpt.text||'';c.sourceId=source.id;
   const citation={sourceId:source.id,locator:excerpt.locator};
   for(const k of ['page','start','end'])if(excerpt[k]!==undefined)citation[k]=excerpt[k];
   c.citations=[citation];
   if(excerpt.type==='audio')c.attributes={...c.attributes,audioStart:excerpt.start,audioEnd:excerpt.end};
   if(excerpt.type==='image')c.height=300;if(excerpt.mediaKind==='video'){c.attributes.mediaKind='video';c.width=360;c.height=330;}
   mutate(()=>addEvidence(project,c,activeBoardId));jumpCard(c.id);
 },page,range,controller.signal,{onAudioUpdate:value=>{if(project.id!==identity||project.sources.find(s=>s.id===id)!==source)return;const target=source;if(target)mutate(()=>target.audioResearch=value,{render:false});}});
 if(current()){sourceCleanup=cleanup;mountSourceBacklinks(target,project,id,{onEvidence:id=>{if(current())jumpCard(id);},onConnection:id=>{if(current())jumpConnection(id);}});}else cleanup();
}

function jumpConnection(id){const c=project.connections.find(c=>c.id===id);if(!c)return;rememberLocation();activeBoardId=c.boardId;mode='research';panel='board';selection=[id];selectedKind='connection';renderAll();fitBoard();finishLocation();}
function addSourceCard(id){
 const s=project.sources.find(s=>s.id===id);if(!s)return;const c=card(['image','audio'].includes(s.kind)?s.kind:'source',200,180);if(s.kind==='video'){c.attributes.mediaKind='video';c.width=360;c.height=330;}c.title=s.title;c.text=s.description;c.sourceId=id;if(c.type==='image'){c.width=300;c.height=320;}if(c.type==='audio'){c.width=340;c.height=230;}c.citations=[{sourceId:id,locator:'Original source'}];mutate(()=>addEvidence(project,c,activeBoardId));jumpCard(c.id);
}
async function saveView(){
 const r=await form('Save a story view',[{name:'title',label:'View title',value:'New view',required:true},{name:'chapterId',label:'Chapter',type:'select',options:project.chapters.map(c=>({value:c.id,label:c.title}))}],'Save view');if(!r)return;
 const ids=selection.length&&selectedKind==='card'?selection:filteredCards({scope:'board'}).map(c=>c.id);
 mutate(()=>{const v={id:uid(),boardId:activeBoardId,...r,cardIds:ids.filter(id=>!resolvedCard(project,id)?.private),notes:'',reveal:false,transition:'fade'};captureView(project,v);project.views.push(v);});
 viewIndex=project.views.length-1;step=1;mode='story';renderAll();
}
function chooseView(index){narrationUI.stop();viewIndex=Math.max(0,Math.min(project.views.length-1,index));step=1;renderChapters();renderStory();renderInspector();}
function previousStep(){if(step>1){step--;renderStory();}else chooseView(viewIndex-1);}
function next(){const v=project.views[viewIndex];if(!v)return;const d=audienceProjection(project,v.id);if(v.reveal&&step<revealGroups(d).length){step++;renderStory();}else if(viewIndex<project.views.length-1)chooseView(viewIndex+1);else toast('End of story.');}
async function deleteSelection(){
 const s=selected();if(!s)return;
 if(!confirm('Delete '+(selection.length>1?selection.length+' selected cards':s.title||s.label)+'? This can be undone.'))return;
 if(selectedKind==='source'&&(project.evidence.some(c=>c.sourceId===s.id||c.attributes?.portraitSourceId===s.id||c.citations.some(ci=>ci.sourceId===s.id))||project.connections.some(c=>c.citations.some(ci=>ci.sourceId===s.id)))){toast('This source is referenced. Remove its card and relationship citations before deleting it.',true);return;}
 mutate(()=>{if(selectedKind==='card')selection.forEach(id=>removeCard(project,id));else if(selectedKind==='connection')project.connections=project.connections.filter(c=>c.id!==s.id);else if(selectedKind==='junction')removeJunction(project,s.id);else if(selectedKind==='section'){project.cards.forEach(c=>{if(c.sectionId===s.id)c.sectionId=null;});project.sections=project.sections.filter(x=>x.id!==s.id);}else{project.sources=project.sources.filter(x=>x.id!==s.id);project.views.forEach(v=>{if(v.narration?.sourceId===s.id)v.narration=null;});}selection=[];});
}
function toggleSection(id){const s=project.sections.find(s=>s.id===id);if(s)mutate(()=>s.collapsed=!s.collapsed);}
$('#inspector').addEventListener('change',e=>{
 const v=project.views[viewIndex],field=e.target.dataset.field;
 if(e.target.dataset.viewCard&&v){mutate(()=>{const id=e.target.dataset.viewCard;v.cardIds=e.target.checked?[...new Set([...v.cardIds,id])]:v.cardIds.filter(x=>x!==id);if(e.target.checked){const c=project.cards.find(c=>c.id===id);v.layout.push({id:c.id,x:c.x,y:c.y,width:c.width,height:c.height});}else{v.layout=v.layout.filter(c=>c.id!==id);if(v.highlightId===id)v.highlightId=null;}v.needsReview=false;});return;}
 if(!field)return;
 const s=selected();
 const value=e.target.type==='checkbox'?e.target.checked:e.target.value;
 if(selectedKind==='junction'&&field.startsWith('junction-')){const n=Number(value);if(!Number.isFinite(n)||Math.abs(n)>100000){renderInspector();return;}mutate(()=>s[field.slice(9)]=n);return;}
 if(selectedKind==='connection'&&['from','to'].includes(field)){if(value===s[field==='from'?'to':'from']){toast('Choose a different endpoint.',true);renderInspector();return;}mutate(()=>{if(!value)detachEndpoint(project,s,field);else{s[field]=value;delete s[field+'Point'];delete s[field+'Detail'];}});return;}
 if(selectedKind==='connection'&&['fromAnchor','toAnchor'].includes(field)){mutate(()=>{s[field]=value;delete s[field.replace('Anchor','Detail')];});return;}
 if(field.startsWith('attr-')){const item=evidenceFor(project,selection[0]);if(!item)return;const key=field.slice(5);const next={...item.attributes,[key]:value};if(next.dateStart&&next.dateEnd&&next.dateStart>next.dateEnd){toast('End date must not precede start date.',true);renderInspector();return;}mutate(()=>item.attributes=next);return;}
 if(field.startsWith('frame-')&&v){const key=field.slice(6),n=Number(value);if(!Number.isFinite(n)||(key==='width'||key==='height'?n<100||n>200000:Math.abs(n)>100000)){toast('Choose a frame value within the board limits.',true);renderInspector();return;}mutate(()=>{v.frame={...viewBounds(v),...v.frame,[key]:n};});return;}
 if(field==='view-duration'&&v){const n=Number(value);if(!Number.isInteger(n)||n<0||n>2000){toast('Choose 0–2000 milliseconds.',true);renderInspector();return;}mutate(()=>v.transitionDuration=n);return;}
 if(field==='view-reveal-mode'&&v){mutate(()=>v.revealMode=value);step=1;return;}
 if(field==='view-transition'&&v){mutate(()=>v.transition=value);return;}
 if(field==='view-highlight'&&v){mutate(()=>v.highlightId=value||null);return;}
 if(field==='audienceMedia'){const id=safeSelectedCardId();if(!id)return;const item=evidenceFor(project,id);if(!value){mutate(()=>{item.audienceMedia=false;delete item.audienceMediaHash;});return;}if(!item.sourceId){toast('Attach a source first.',true);renderInspector();return;}const identity=project.id,sourceId=item.sourceId;run(async()=>{try{if(!await persist())return;const approval=await window.desktop.approveMedia(sourceId);const current=evidenceFor(project,id);if(project.id===identity&&current?.sourceId===sourceId)mutate(()=>{current.audienceMedia=true;current.audienceMediaHash=approval.hash;});}finally{renderInspector();}});return;}
 if(field==='audienceImage'){const id=safeSelectedCardId();if(!id)return;const item=evidenceFor(project,id);if(!value){mutate(()=>{item.audienceImage=false;delete item.audienceImageHash;});return;}if(!item.sourceId){toast('Attach an image source before approving it.',true);renderInspector();return;}const sourceId=item.sourceId;e.target.disabled=true;run(async()=>{try{if(!await persist())return;const approval=await window.desktop.approveImage(sourceId);const current=evidenceFor(project,id);if(current?.sourceId===sourceId)mutate(()=>{current.audienceImage=true;current.audienceImageHash=approval.hash;});}finally{renderInspector();}});return;}
 if(field.startsWith('view-')&&v){mutate(()=>{v[field==='view-title'?'title':field==='view-chapter'?'chapterId':'reveal']=value;v.needsReview=false;});return;}
 if(!s)return;
 if(selectedKind==='connection'&&((field==='from'&&value===s.to)||(field==='to'&&value===s.from))){toast('Choose two different cards.');renderInspector();return;}
 mutate(()=>{const target=selectedKind==='card'&&CONTENT_FIELDS.includes(field)||field==='audienceImage'?evidenceFor(project,s.id):selectedKind==='card'?project.cards.find(c=>c.id===s.id):s;if(selectedKind==='card'&&(field==='sourceId'||field==='type')){if(field==='sourceId'&&target.sourceId!==value){delete target.attributes.audioStart;delete target.attributes.audioEnd;}target.audienceImage=false;delete target.audienceImageHash;target.audienceMedia=false;delete target.audienceMediaHash;if((field==='type'?value:target.type)==='source'&&project.sources.find(s=>s.id===(field==='sourceId'?value:target.sourceId))?.kind==='video')target.attributes.mediaKind='video';else delete target.attributes.mediaKind;}target[field]=field==='width'?Number(value):field==='sectionId'?value||null:value;if(field==='sectionId'&&value)fitSection(project.sections.find(s=>s.id===value));});
});
function bindNotes(selector,assign){
 const node=$(selector);let editing=false;
 node.addEventListener('input',()=>{if(!editing){history.record(project);editing=true;}assign(node.value);changed();});
 node.addEventListener('blur',()=>{editing=false;});
}
bindNotes('#notebook',text=>project.notebook=text);
const notebookUI=mountNotebook({textarea:$('#notebook'),getProject:()=>project,onChange:text=>{if(text.length>500000){toast('Notebook limit is 500,000 characters.',true);return;}mutate(()=>project.notebook=text);},onNavigate:id=>run(()=>navigateEvidence(id)),onLink:insert=>run(async()=>{if(!project.evidence.length){toast('Add evidence before inserting a link.');return;}const r=await form('Link notebook to evidence',[{name:'evidenceId',label:'Evidence',type:'select',options:project.evidence.map(e=>({value:e.id,label:e.title}))}],'Insert link');if(r)insert(r.evidenceId);})});
const bookmarkHost=document.createElement('div');$('#section-nav').after(bookmarkHost);
const bookmarksUI=mountBookmarks({host:bookmarkHost,getProject:()=>project,getLocation:()=>({boardId:activeBoardId,viewport:{...viewport},cardId:selectedKind==='card'?selection[0]||null:null}),onChange:fn=>mutate(fn),onNavigate:b=>{rememberLocation();activeBoardId=b.boardId;mode='research';panel='board';viewport={...b.viewport};selection=b.cardId?[b.cardId]:[];selectedKind='card';const c=project.cards.find(c=>c.id===b.cardId),section=project.sections.find(s=>s.id===c?.sectionId);if(section?.collapsed)mutate(()=>section.collapsed=false,{render:false});renderAll();transformWorld();finishLocation();},ask:(title,value,done)=>run(async()=>{const r=await form(title,[{name:'title',label:'Bookmark name',value,required:true}]);if(r?.title.trim())done(r.title);})});
const folderHost=document.createElement('div');$('.board-switcher').after(folderHost);
const folderUI=mountFolderNavigation({host:folderHost,getProject:()=>project,getBoardId:()=>activeBoardId,onBoard:switchBoard,onEdit:id=>run(async()=>{const folder=project.folders.find(f=>f.id===id);if(!folder)return;const r=await form('Edit folder',[{name:'title',label:'Folder name',value:folder.title,required:true},{name:'parentId',label:'Parent folder',type:'select',value:folder.parentId||'',options:[{value:'',label:'Top level'},...project.folders.filter(f=>!folderDescendsFrom(project,f.id,id)).map(f=>({value:f.id,label:folderPath(f.id)}))]},{name:'operation',label:'Action',type:'select',options:[{value:'save',label:'Save folder'},{value:'delete',label:'Remove folder; keep boards and subfolders'}]}]);if(r)mutate(()=>{if(r.operation==='delete')removeFolder(project,id);else{folder.title=r.title;folder.parentId=r.parentId||null;}});})});
bindNotes('#presenter-notes',text=>{const v=project.views[viewIndex];if(v)v.notes=text;});
document.addEventListener('click',e=>run(async()=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.attachMedia){await attachMedia(b.dataset.attachMedia);return;}
 if(b.dataset.openCitation){const start=Number(b.dataset.start),end=Number(b.dataset.end),range=Number.isFinite(start)&&Number.isFinite(end)&&end>start?{start,end}:null;await preview(b.dataset.openCitation,{page:Number(b.dataset.page)||1,range});return;}
 if(b.hasAttribute('data-record-audio')){recordAudio();return;}
 if(b.hasAttribute('data-record-narration')){recordAudio('narration');return;}
 if(b.dataset.mode){if(b.dataset.mode==='research')run(()=>window.desktop.cancelViewPreparation());if(b.dataset.mode==='story')document.querySelectorAll('audio,video').forEach(audio=>audio.pause());mode=b.dataset.mode;renderAll();if(mode==='research')fitBoard();return;}
 if(b.dataset.panel){panel=b.dataset.panel;mode='research';selection=[];renderAll();if(panel==='board')fitBoard();return;}
 if(b.dataset.file){$('#file-menu').classList.add('hidden');$('#file-menu-button').setAttribute('aria-expanded','false');const action=b.dataset.file;
 if(action==='case-desk'){await showCaseDesk();return;}
 if(action==='save'){await saveProject();return;}
 if(action==='export'){if(!await persist())return;const r=await window.desktop.exportProject(clone(project));if(r)toast('Complete research bundle exported, including private content.');return;}
 if(!await maySwitch())return;
 if(action==='open')load(await window.desktop.openProject());
 if(action==='recover')load(await window.desktop.recover());
 if(action==='import')load(await window.desktop.importProject());
 if(action==='new'||action==='sample'){const p=action==='sample'?sampleProject():blankProject();const r=await window.desktop.newProject(p);load(r);}
 return;}
 if(b.dataset.view!==undefined){chooseView(Number(b.dataset.view));return;}
 if(b.dataset.toggleSection){toggleSection(b.dataset.toggleSection);return;}
 if(b.dataset.selectSection){select(b.dataset.selectSection,'section');return;}
 if(b.dataset.inspectSource){select(b.dataset.inspectSource,'source');return;}
 if(b.dataset.inspectConnection){select(b.dataset.inspectConnection,'connection');return;}
 if(b.dataset.navigateEvidence||b.dataset.placeEvidence){await navigateEvidence(b.dataset.navigateEvidence||b.dataset.placeEvidence,{forcePlace:!!b.dataset.placeEvidence});return;}
 if(b.dataset.selectCard){const c=project.cards.find(c=>c.id===b.dataset.selectCard);if(c&&c.boardId!==activeBoardId)await navigateEvidence(c.evidenceId,{preferredBoardId:c.boardId});else select(b.dataset.selectCard);return;}
 if(b.dataset.jumpCard){jumpCard(b.dataset.jumpCard);return;}
 if(b.dataset.preview){const c=selectedKind==='card'?selected():null,citation=c?.citations.find(ci=>ci.sourceId===b.dataset.preview&&Number.isFinite(ci.start)&&Number.isFinite(ci.end)&&ci.end>ci.start),range=c?.type==='audio'&&Number.isFinite(c.attributes.audioStart)?{start:c.attributes.audioStart,end:c.attributes.audioEnd}:citation?{start:citation.start,end:citation.end}:null;await preview(b.dataset.preview,{range});return;}
 if(b.dataset.linkedEvidence){await navigateEvidence(b.dataset.linkedEvidence);return;}
 if(b.dataset.removeSupporting){const e=evidenceFor(project,selection[0]);if(e)mutate(()=>e.attributes.linkedEvidenceIds=(e.attributes.linkedEvidenceIds||[]).filter(id=>id!==b.dataset.removeSupporting));return;}
 if(b.dataset.relink){await persist();const r=await window.desktop.relinkSource(b.dataset.relink);if(r){assetCache.delete(b.dataset.relink);toast('Linked source updated.');}return;}
 if(b.dataset.openSource){await persist();await window.desktop.openSource(b.dataset.openSource);return;}
 if(b.dataset.sourceCard){addSourceCard(b.dataset.sourceCard);return;}
 if(b.dataset.jump){rememberLocation();const s=project.sections.find(s=>s.id===b.dataset.jump);mode='research';panel='board';select(s.id,'section');renderAll();const r=$('#viewport').getBoundingClientRect();viewport.x=r.width/2-(s.x+s.width/2)*viewport.zoom;viewport.y=r.height/2-(s.y+s.height/2)*viewport.zoom;transformWorld();return;}
 if(b.dataset.renameChapter){const ch=project.chapters.find(c=>c.id===b.dataset.renameChapter);const r=await form('Rename chapter',[{name:'title',label:'Chapter title',value:ch.title,required:true}]);if(r)mutate(()=>ch.title=r.title);return;}
 if(b.dataset.removeCitation!==undefined){const s=selected();mutate(()=>s.citations.splice(Number(b.dataset.removeCitation),1));return;}
 const action=b.dataset.action;
 if(action==='refresh-layout'){const v=project.views[viewIndex];if(v)mutate(()=>captureView(project,v));return;}
 if(action==='frame-auto'){const v=project.views[viewIndex];if(v)mutate(()=>v.frame=null);return;}
 if(action==='frame-layout'){const v=project.views[viewIndex];if(v)mutate(()=>v.frame=viewBounds(v));return;}
 if(action==='story-reset'){stageResize?.reset?.();return;}
 if(action==='reuse'){await reuseItem();return;}
 if(action==='delete-evidence'){const s=selected();if(s&&confirm('Delete this evidence and all its appearances, relationships, and story references?'))mutate(()=>{deleteEvidence(project,s.evidenceId);selection=[];});return;}
 if(action==='bend'){await addBend();return;}
 if(action==='clear-bend'){const s=selected();if(s)mutate(()=>delete s.bend);return;}
 if(action==='deselect'){select(null);return;}
 if(action==='cite'){await cite();return;}
 if(action==='duplicate'){mutate(()=>selection=duplicateCards(project,selection));return;}
 if(action==='portrait'){await attachPortrait();return;}
 if(action==='remove-portrait'){const e=evidenceFor(project,selection[0]);mutate(()=>delete e.attributes.portraitSourceId);return;}
 if(action==='link-supporting'){const id=$('[data-supporting-choice]')?.value,e=evidenceFor(project,selection[0]);if(id&&e)mutate(()=>e.attributes.linkedEvidenceIds=[...new Set([...(e.attributes.linkedEvidenceIds||[]),id])]);return;}
 if(action==='cancel-audience-export'){await window.desktop.cancelAudienceExport();toast('Cancelling audience export…');return;}
 if(action==='export-audience'){exportingAudience=true;renderInspector();toast('Preparing approved audience media…');try{const result=await window.desktop.exportAudience(clone(project));toast(result?'Exported '+result.views+' audience-only views. Open the HTML file in your browser.':'Audience export cancelled.');}finally{exportingAudience=false;renderInspector();}return;}
 if(action==='fit-section'){mutate(()=>fitSection(selected()));return;}
 if(action==='endpoint-position'){await editEndpoint(b.dataset.end);return;}
 if(action==='endpoint-junction'){const c=selected();mutate(()=>createJunction(project,c,b.dataset.end));return;}
 if(action==='connect-junction'){await connectJunction();return;}
 if(action==='group'){await addSection();return;}
 if(action==='delete'){await deleteSelection();return;}
 if(action==='connect-card'){await connectCard();return;}
 if(action==='add-question'){await addCard('question');return;}
 if(action==='delete-view'){const v=project.views[viewIndex];if(v&&confirm('Delete this story view?'))mutate(()=>{project.views.splice(viewIndex,1);viewIndex=Math.max(0,viewIndex-1);});return;}
 if(action==='view-up'||action==='view-down'){const nextIndex=viewIndex+(action==='view-up'?-1:1);if(nextIndex>=0&&nextIndex<project.views.length)mutate(()=>{const[v]=project.views.splice(viewIndex,1);project.views.splice(nextIndex,0,v);viewIndex=nextIndex;});return;}
 switch(b.id){
 case'file-menu-button':$('#file-menu').classList.toggle('hidden');b.setAttribute('aria-expanded',!$('#file-menu').classList.contains('hidden'));break;
 case'project-title':{const r=await form('Rename investigation',[{name:'title',label:'Project name',value:project.title,required:true}]);if(r)mutate(()=>project.title=r.title);break;}
 case'new-board':await newBoard();break;
 case'board-settings':await editBoard();break;
 case'new-folder':await newFolder();break;
 case'reuse-evidence':await reuseItem();break;
 case'note-to-card':selectedNotebookCard();break;
 case'history-back':case'back-from-source':case'navigation-back':restoreLocation(-1);break;
 case'history-forward':case'navigation-forward':restoreLocation(1);break;
 case'add-evidence':case'empty-add':break; // Handled by the accessible card picker.
 case'add-section':await addSection();break;
 case'add-source':await addSource();break;
 case'import-source':await importSource();break;
 case'link-source':await importSource(true);break;
 case'connect':await connectCard();break;
 case'undo':project=history.undo(project);changed();renderAll();refreshAudioHistory();break;
 case'redo':project=history.redo(project);changed();renderAll();refreshAudioHistory();break;
 case'fit':fitBoard();break;
 case'zoom-in':zoom(1.15);break;
 case'zoom-out':zoom(1/1.15);break;
 case'theme':document.body.classList.toggle('dark');localStorage.setItem('th-theme',document.body.classList.contains('dark')?'dark':'light');break;
 case'motion':reduced=!reduced;document.body.classList.toggle('reduced',reduced);localStorage.setItem('th-motion',reduced?'reduced':'full');b.setAttribute('aria-pressed',reduced);toast(reduced?'Reduced motion enabled.':'Subtle motion enabled.');break;
 case'save-view':await saveView();break;
 case'add-chapter':{const r=await form('New chapter',[{name:'title',label:'Chapter name',required:true}]);if(r)mutate(()=>project.chapters.push({id:uid(),title:r.title}));break;}
 case'present':narrationUI.stop();document.querySelectorAll('audio,video').forEach(audio=>audio.pause());if(!project.views.length){mode='story';renderAll();toast('Save a story view before presenting.');break;}mode='story';presenting=true;renderAll();break;
 case'previous-view':previousStep();break;
 case'next-view':chooseView(viewIndex+1);break;
 case'reveal-next':next();break;
 }
}));
document.addEventListener('load',e=>{if(e.target.matches?.('.source-image')&&panel==='board')renderBoard();},true);
document.addEventListener('play',event=>{if(event.target instanceof HTMLMediaElement)document.querySelectorAll('audio,video').forEach(audio=>{if(audio!==event.target)audio.pause();});},true);
$('#board-select').onchange=e=>switchBoard(e.target.value);
$('#search').oninput=e=>{search=e.target.value.toLowerCase();renderBoard();renderSources();renderList();tagUI.filters(filteredCards(),mode==='research'&&['board','list'].includes(panel));};
$('#viewport').addEventListener('pointerdown',e=>{
 if(e.button!==0)return;
 const endpoint=e.target.closest('[data-endpoint]');if(endpoint){const c=project.connections.find(c=>c.id===endpoint.dataset.endpointConnection);drag={kind:'endpoint',id:c.id,end:endpoint.dataset.endpoint,before:clone(project),moved:false};$('#viewport').setPointerCapture(e.pointerId);e.preventDefault();return;}
 const junction=e.target.closest('[data-junction]');if(junction){const j=junctions(project).find(j=>j.id===junction.dataset.junction);select(j.id,'junction');drag={kind:'junction',id:j.id,start:{x:e.clientX,y:e.clientY},original:{x:j.x,y:j.y},items:[],before:clone(project),moved:false};$('#viewport').setPointerCapture(e.pointerId);e.preventDefault();return;}
 const pin=e.target.closest('[data-pin]');if(pin){const c=resolvedCard(project,pin.dataset.pinCard);drag={kind:'connection',from:c.id,side:pin.dataset.pin,start:anchor(c,pin.dataset.pin)};$('#viewport').setPointerCapture(e.pointerId);e.preventDefault();return;}
 if(e.target.closest('button,audio,video,.card-media')&&!e.target.closest('[data-select-section]'))return;
 const cardNode=e.target.closest('[data-card]'),connection=e.target.closest('[data-connection]'),sec=e.target.closest('[data-section]');
 if(connection){select(connection.dataset.connection,'connection');return;}
 if(cardNode){const id=cardNode.dataset.card;if(!selection.includes(id)||e.shiftKey)select(id,'card',e.shiftKey);if(e.shiftKey)return;
 const resize=!!e.target.closest('[data-resize]');
 drag={kind:resize?'resize':'cards',start:{x:e.clientX,y:e.clientY},items:project.cards.filter(c=>selection.includes(c.id)).map(c=>({id:c.id,x:c.x,y:c.y,width:c.width,height:c.height})),before:clone(project),moved:false};}
 else if(sec&&e.target.closest('[data-section-resize]')){const s=project.sections.find(s=>s.id===sec.dataset.section);select(s.id,'section');drag={kind:'section-resize',id:s.id,start:{x:e.clientX,y:e.clientY},original:{width:s.width,height:s.height},items:[],before:clone(project),moved:false};}
 else if(sec&&e.target.closest('.section-heading')){const s=project.sections.find(s=>s.id===sec.dataset.section);select(s.id,'section');drag={kind:'section',junctionItems:sectionJunctions(project,s.id).map(j=>({id:j.id,x:j.x,y:j.y})),id:s.id,start:{x:e.clientX,y:e.clientY},original:{x:s.x,y:s.y},items:project.cards.filter(c=>c.sectionId===s.id).map(c=>({id:c.id,x:c.x,y:c.y})),before:clone(project),moved:false};}
 else{selection=[];renderInspector();renderBoard();drag={kind:'pan',start:{x:e.clientX,y:e.clientY},original:{...viewport},moved:false};}
 $('#viewport').setPointerCapture(e.pointerId);e.preventDefault();
});
$('#viewport').addEventListener('pointermove',e=>{
 if(!drag)return;
 if(drag.kind==='endpoint'){const c=project.connections.find(c=>c.id===drag.id);c[drag.end]=null;c[drag.end+'Point']=boardPoint(e);delete c[drag.end+'Detail'];drag.moved=true;renderBoard();return;}
 if(drag.kind==='connection'){const rect=$('#viewport').getBoundingClientRect(),point={x:(e.clientX-rect.left-viewport.x)/viewport.zoom,y:(e.clientY-rect.top-viewport.y)/viewport.zoom};let path=$('#connection-draft');if(!path){path=document.createElementNS('http://www.w3.org/2000/svg','path');path.id='connection-draft';path.setAttribute('fill','none');path.setAttribute('stroke','#308b76');path.setAttribute('stroke-width','2');path.setAttribute('stroke-dasharray','6 4');path.style.pointerEvents='none';$('#connections-layer').append(path);}path.setAttribute('d',connectionPath(drag.start,point,'thread'));return;}
 const dx=e.clientX-drag.start.x,dy=e.clientY-drag.start.y;if(Math.abs(dx)+Math.abs(dy)<3&&!drag.moved)return;drag.moved=true;
 if(drag.kind==='pan'){viewport.x=drag.original.x+dx;viewport.y=drag.original.y+dy;transformWorld();return;}
 for(const original of drag.items){const c=project.cards.find(c=>c.id===original.id);if(drag.kind==='resize'){c.width=Math.min(800,Math.max(180,original.width+dx/viewport.zoom));c.height=Math.min(900,Math.max(140,original.height+dy/viewport.zoom));}else{c.x=original.x+dx/viewport.zoom;c.y=original.y+dy/viewport.zoom;}}
 if(drag.kind==='junction'){const j=junctions(project).find(j=>j.id===drag.id);j.x=drag.original.x+dx/viewport.zoom;j.y=drag.original.y+dy/viewport.zoom;}
 if(drag.kind==='section-resize'){const s=project.sections.find(s=>s.id===drag.id);s.width=Math.max(240,drag.original.width+dx/viewport.zoom);s.height=Math.max(150,drag.original.height+dy/viewport.zoom);}
 if(drag.kind==='section'){for(const item of drag.junctionItems||[]){const j=junctions(project).find(j=>j.id===item.id);j.x=item.x+dx/viewport.zoom;j.y=item.y+dy/viewport.zoom;}const s=project.sections.find(s=>s.id===drag.id);s.x=drag.original.x+dx/viewport.zoom;s.y=drag.original.y+dy/viewport.zoom;}
 renderBoard();
});
function boardPoint(e){const r=$('#viewport').getBoundingClientRect();return {x:(e.clientX-r.left-viewport.x)/viewport.zoom,y:(e.clientY-r.top-viewport.y)/viewport.zoom};}
function dropTarget(event){const node=document.elementFromPoint(event.clientX,event.clientY),j=node?.closest('[data-junction]'),card=node?.closest('[data-card]');return {id:j?.dataset.junction||card?.dataset.card||null,side:node?.closest('[data-pin]')?.dataset.pin||'left'};}
function endDrag(event){
 if(drag?.kind==='connection'){const gesture=drag;drag=null;$('#connection-draft')?.remove();if(!event)return;const point=boardPoint(event);if(Math.hypot(point.x-gesture.start.x,point.y-gesture.start.y)<8)return;const target=dropTarget(event);if(target.id===gesture.from)return;const c=newConnection(activeBoardId,gesture.from,target.id,{fromAnchor:gesture.side,toAnchor:target.side,...(!target.id?{toPoint:point}:{})});if(peopleUI.active()){c.arrow=true;c.certainty='unverified';}mutate(()=>project.connections.push(c));select(c.id,'connection');return;}
 if(drag?.kind==='endpoint'&&drag.moved&&event){const c=project.connections.find(c=>c.id===drag.id),target=dropTarget(event);if(target.id&&target.id!==c[drag.end==='from'?'to':'from']){c[drag.end]=target.id;c[drag.end+'Anchor']=target.side;delete c[drag.end+'Point'];}}
 if(drag?.moved&&drag.kind!=='pan'){history.record(drag.before);changed();renderAll();}drag=null;
}
$('#viewport').addEventListener('pointerup',endDrag);$('#viewport').addEventListener('pointercancel',()=>{if(drag?.kind==='connection'){$('#connection-draft')?.remove();drag=null;}else endDrag();});
$('#viewport').addEventListener('dblclick',e=>{const link=e.target.closest('[data-connection]');if(link){const rect=$('#viewport').getBoundingClientRect();const c=project.connections.find(c=>c.id===link.dataset.connection);mutate(()=>c.bend={x:(e.clientX-rect.left-viewport.x)/viewport.zoom,y:(e.clientY-rect.top-viewport.y)/viewport.zoom});select(c.id,'connection');return;}const c=e.target.closest('[data-card]');if(c){select(c.dataset.card);$('[data-field="text"]')?.focus();}});
$('#viewport').addEventListener('wheel',e=>{if(e.target.closest('audio,video,.card-media'))return;e.preventDefault();const r=$('#viewport').getBoundingClientRect();if(e.ctrlKey||e.metaKey)zoom(Math.exp(-e.deltaY*.003),{x:e.clientX-r.left,y:e.clientY-r.top});else{viewport.x-=e.deltaX;viewport.y-=e.deltaY;transformWorld();}},{passive:false});
document.addEventListener('keydown',e=>{
 if(deskOpen){if((e.ctrlKey||e.metaKey)&&['s','d','z'].includes(e.key.toLowerCase()))e.preventDefault();return;}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&!$('#input-dialog').open){e.preventDefault();document.activeElement?.blur();run(saveProject);return;}
 const editing=e.target.matches('input,textarea,select')||!!e.target.closest('audio,video')||!!document.querySelector('dialog[open]');if(editing)return;
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();run(saveProject);return;}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){e.preventDefault();project=e.shiftKey?history.redo(project):history.undo(project);changed();renderAll();refreshAudioHistory();return;}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'&&selectedKind==='card'){e.preventDefault();mutate(()=>selection=duplicateCards(project,selection));return;}
 if(e.key==='Escape'){selection=[];$('#file-menu').classList.add('hidden');renderAll();}
 if(e.key==='Delete')run(deleteSelection);
 if(e.key==='Enter'){const j=e.target.closest('[data-junction]');if(j)select(j.dataset.junction,'junction');const c=e.target.closest('[data-card]'),con=e.target.closest('[data-connection]');if(c){select(c.dataset.card);$('[data-field="title"]')?.focus();}else if(con)select(con.dataset.connection,'connection');}
 if(mode==='story'&&e.key==='ArrowRight')next();if(mode==='story'&&e.key==='ArrowLeft')previousStep();
 if(mode==='research'&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)&&selection.length&&selectedKind==='card'){e.preventDefault();mutate(()=>project.cards.filter(c=>selection.includes(c.id)).forEach(c=>{c.x+=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*(e.shiftKey?20:5);c.y+=(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)*(e.shiftKey?20:5);}));}
});
setupCardMenu({triggers:[$('#add-evidence'),$('#empty-add')],onChoose:type=>run(()=>addCard(type))});
for(const [target,name]of [['[data-panel="board"]','board'],['[data-panel="sources"]','source'],['[data-panel="notebook"]','notebook'],['[data-panel="list"]','relationships']]){
 const node=$(target);node.firstChild.replaceWith(document.createRange().createContextualFragment(icon(name)));
}
$('#add-evidence').firstChild.replaceWith(document.createRange().createContextualFragment(icon('plus')+'<span>Add evidence</span>'));
window.desktop.onAudienceClosed(()=>{presenting=false;});
window.desktop.onAudienceCommand(command=>command==='next'?next():previousStep());
window.addEventListener('resize',()=>stageResize?.());
caseDeskUI=mountCaseDesk({host:$('#case-desk'),desktop:window.desktop,onAction:caseDeskAction,getCurrent:()=>hasWorkspace?{title:project.title,path:projectPath}:null,sampleThumbnail:boardThumbnail(project,project.boards[0].id)});
renderAll();
(async()=>{try{await window.desktop.setCaseDeskMode(true);const state=await window.desktop.caseDeskState();await caseDeskUI.show(state);if(state.reopenLast&&state.lastId)await caseDeskAction('resume',{id:state.lastId,automatic:true});}catch(e){await caseDeskUI.show({recents:[],drafts:[],reopenLast:false},'Case Desk could not read its local history. New, Open and Sample remain available. '+e.message);}finally{document.documentElement.dataset.startupState='ready';}})();
