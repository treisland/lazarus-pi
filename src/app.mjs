import {EVIDENCE_STATES,markEvidence} from './evidence-state.mjs';
import {playDeskEvent,playTransferComplete} from './desk-audio.mjs';
import {mountWorkspaceAlerts} from './workspace-alerts.mjs';
import {toggleDeskAudioMute} from './desk-audio-ui.mjs';
import {boardSpacing,optimizationSignature,planBoardConnections,measureConnectionClearance} from './connection-optimizer.mjs';
import {mountWorkspaceCommands} from './workspace-commands.mjs';
import {mountResearchPanels} from './research-panels.mjs';
import {applyGumshoeConnections} from './gumshoe-connections-board.mjs';
import {mountGumshoeJobs} from './gumshoe-jobs-ui.mjs';
import {appendJobVersion} from './gumshoe-jobs-model.mjs';
import {isCaptureHeadline} from './research-capture-text.mjs';
import {mountWatsonExtraction} from './watson-extraction-ui.mjs';
import {extractionTargets,promoteSourceExtraction} from './watson-extraction.mjs';
import {acceptGumshoeClaim} from './gumshoe-claims.mjs';
import {setupGumshoe} from './gumshoe-ui.mjs';
import {applyGumshoe} from './gumshoe-board.mjs';
import {assertInvestigationDraftFreshness} from './watson-investigation-freshness.mjs';
import {duplicateBoard} from './board-reuse.mjs';
import {mountConnectionReuse} from './connection-reuse-ui.mjs';
import {mountEvidenceTray} from './evidence-tray.mjs';
import {chooseLibraryIcon} from './icon-library.mjs';
import {evidenceCategories,categoryFor} from './evidence-organization.mjs';
import {openInvestigationSearch} from './investigation-search.mjs';
import {coverClipping,coverLayer,editProjectCover} from './project-cover-ui.mjs';
import {mountInvestigationStarter} from './investigation-starter.mjs';
import {mountBoardPicker} from './board-picker.mjs';
import {mountInvestigationClaims} from './investigation-claims-ui.mjs';
import {bundledConnections, claimLinkMatches, saveBulkRelationships, selectionSides} from './bulk-relationships.mjs';
import {chooseBulkRelationships} from './bulk-relationships-ui.mjs';
import {branchAnchor, branchGeometry, branchLabelPoint, branchLayoutKeys, branchLimit, branchRouteKeys, connectionIds, connectionSides, hasEndpoint, isBranched, setBranchSide, sideIds} from './branching-connections.mjs';
import {rankedBoard,removeRankedGroup} from './ranked-board.mjs';
import {mountRankedNavigation} from './ranked-board-ui.mjs';
import {mountBoardToolbar} from './board-toolbar.mjs';
import {applyBoardLayout, planBoardLayout} from './board-layouts.mjs';
import {mountWorkspaceLayout} from './workspace-layout.mjs';
import {mountPersonEvidence} from './person-evidence-ui.mjs';
import {audioRecord} from './person-evidence-model.mjs';
import {mountLifecycle} from './lifecycle-ui.mjs';
import {deletionSummary,setEvidenceArchived,sourceUsage,unusedEvidence} from './evidence-lifecycle.mjs';
import {mountVoiceNotes} from './voice-notes-ui.mjs';
import {entityImageSourceId,photoEntity,setEntityPortrait,useExistingImageAsPortrait,chooseEntityPortrait,mountEntityImageActions} from './entity-images.mjs';
import {mountResearchWorkspaces} from './research-workspaces.mjs';
import {eventAttributes,eventDateText} from './timeline-events.mjs';
import {mountTimeline} from './timeline-ui.mjs';
import {applyClaimBranches, connectionClaimIds, planClaimBranches, renameConnectionClaims, CLAIM_CERTAINTIES, updateClaim,removeClaim,newClaim,addClaim} from './relationship-claims.mjs';
import {mountBoardActions} from './board-actions-ui.mjs';
import {mountBoardNavigation} from './board-navigation.mjs';
import {fitCamera,stackedCards,mediaReplacementImpact,replaceEvidenceMedia} from './board-actions-model.mjs';
import {mountWorkspaceAppearance} from './workspace-appearance-ui.mjs';
import {keyboardBindings,matchesKeyboardHelp,matchesShortcut} from './keyboard-shortcuts.mjs';
import {mountInterfaceZoom} from './interface-zoom.mjs';
import {applyWorkspaceCardTreatment} from './workspace-appearance.mjs';
import {projectFilesUI} from './project-files-ui.mjs';
import {boardCardAccent} from './board-card-colors.mjs';
import {effectiveCardAppearance} from './card-appearance.mjs';
import {applyCardAppearance,renderConnectionLabels,renderConnectionPin,connectionPinRadius} from './appearance-render.mjs';
import {createCardAppearanceUI} from './card-appearance-ui.mjs';
import {createMediaFitUI,disposeMediaFits,mediaSettings,fitNewMediaPlacement} from './media-fit.mjs';
import {initializeConnectionSettings,effectiveConnection,inheritConnection,overrideConnection,resetConnectionProperty,CONNECTION_FIELDS,boardConnectionDefaults,pickConnectionTarget,pinFill} from './connection-settings.mjs';
import {connectionControls,newBoardConnectionDefaults} from './connection-ui.mjs';
import {publicLink} from './gumshoe-context.mjs';
import {mountSourceLibrary,sourceUse} from './source-library.mjs';
import {createSourcePreviews,linkPreviewThumbnail} from './source-previews.mjs';
import {createDossier} from './dossier.mjs';
import {ensureNotes,noteExcerpt,deleteNote,createNote,updateNote} from './notes-model.mjs';
import {mountNoteWorkspace} from './notes-workspace.mjs';
import {mountBoardIntake,addIntakeBatch,safeLink,videoLinkAttachment} from './board-intake.mjs';
import {attachmentSourceAllowed,privateAttachmentSourceIds,setCardAttachment,removeCardAttachment} from './card-attachments.mjs';
import {mountMediaViewer,viewerKind,youtubeId} from './media-viewer.mjs';
import {isYouTubePlaceholder,linkSourceTitle} from './youtube-titles.mjs';
import {mountCaseDesk} from './case-desk-ui.mjs';
import {boardThumbnail} from './case-desk-preview.mjs';
import {evidenceRows} from './evidence-navigation.mjs';
import {ENTITY_KINDS,evidenceType,entityKind,supportingEvidence,switchPeopleLayout,relationshipCertainty} from './people.mjs';
import {profileMarkup,personInspector,mountPeopleUI} from './people-ui.mjs';
import {revealGroups,audienceBounds} from './presentation-model.mjs';
import {mountSourceBacklinks} from './source-links.mjs';
import {narrationMarkup,setupNarration} from './audio-narration.mjs';
import {openAudioRecorder} from './audio-recorder.mjs';
import {mountFolderNavigation,folderDescendsFrom,removeFolder} from './folder-navigation.mjs';
import {mountBoardMotion} from './board-motion.mjs';
import {mountApplicationGuide} from './application-guide.mjs';
import {mountBoardInspection} from './board-inspection.mjs';
import {mountBookmarks} from './bookmarks.mjs';
import {mountNotebook} from './notebook.mjs';
import {initializeTags,evidenceTags} from './tags.mjs';
import {createTagUI,tagChips} from './tag-ui.mjs';
import {cardTags} from './tags.mjs';
import {initializeRecordFields,matchesRecordFields} from './record-fields.mjs';
import {mountRecordFields} from './record-fields-ui.mjs';
import {renderSourceAssessment} from './source-assessment-ui.mjs';
import {createPersonStatementsUI} from './person-statements-ui.mjs';
import {personProvidedMaterial,setMaterialProvider,setSourceAssessment} from './source-assessment.mjs';
import {junctions,endpointItem,endpointLabel,endpointPosition,newConnection,detachEndpoint,createJunction,removeJunction,routedPath,imageBounds,sectionJunctions,createRoutingContext} from './connectors.mjs';
import {setupResearchUI} from './research-watch-ui.mjs';
import {blankProject,sampleProject,card,clone,History,validateProject,duplicateCards,removeCard,anchor,connectionPath,audienceProjection,COLORS} from './core.mjs';
import {mediaMarkup,mountCardMedia,pauseBoardYouTube} from './card-media.mjs';
import {buildStage} from './stage.mjs';
import {defaultStoryAppearance,presenterLayouts} from './presenter-card.mjs';
import {allCards,resolvedCard,evidenceFor,addEvidence,reuseEvidence,deleteEvidence,addEvidenceRecord,CONTENT_FIELDS,captureView,timeline} from './core.mjs';
import {mountSourcePreview,sourcePreviewNoteContext} from './source-preview.mjs';
import {icon,CARD_TYPE_OPTIONS} from './icons.mjs';
import {setupCardMenu} from './card-menu.mjs';
import {webWatsonContext} from './web-watson-context.mjs';
import {reviewResearchFinding, saveResearchSource} from './web-research-model.mjs';
import {mountWebResearch} from './web-research-ui.mjs';
const webCompanion=!window.desktop;
let webWatson,workspaceAlerts;
let webResearch, webResearchPaneOpen=false;
let sharedBrowserServices=false;
if(webCompanion){
 const {createWebDesktop}=await import('./web-desktop.mjs');
 const {createBrowserProviderClient}=await import('./web-provider-settings.mjs');
 const {createWebProviderAdapter}=await import('./web-provider-adapter.mjs');
 const providerClient=createBrowserProviderClient();
 const discovery=await providerClient.status();
 sharedBrowserServices=discovery.available;
 window.desktop=createWebDesktop(createWebProviderAdapter(providerClient,{...discovery,getProject:()=>project}));
 document.documentElement.dataset.platform='web';
 navigator.serviceWorker?.register('./web-worker.js').catch(()=>{});
 if(sharedBrowserServices)document.documentElement.dataset.webProviders='enabled';
 if(discovery.audienceMedia)document.documentElement.dataset.webAudienceMedia='enabled';
 if(window.showOpenFilePicker)document.documentElement.dataset.webFileLinks='enabled';
 if(navigator.mediaDevices?.getUserMedia&&window.MediaRecorder&&window.AudioContext)
  document.documentElement.dataset.webRecording='enabled';
 window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
}
const bindings=keyboardBindings(webCompanion);
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const workspaceSearch=$('#search');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
const filesUI=projectFilesUI(window.desktop);
const sourcePreviews=createSourcePreviews(window.desktop);const dossier=createDossier({getProject:()=>project,previews:sourcePreviews,getBoard:()=>activeBoardId,desktop:window.desktop});
let loadGeneration=0,intakeBusy=false,lastTitlePointer=null;
document.addEventListener('pointerdown',e=>{if(!e.target.closest('#cards-layer h3'))lastTitlePointer=null;},true);
let deskOpen=true,hasWorkspace=false,caseDeskUI=null,lastDeskWorkspace=null,caseActionBusy=false;
let boardMotion,boardInspection,connectedFit,connectedFitTimer;
let workspaceLayout=null,boardActions=null,boardNavigation=null,researchWorkspaces=null,entityImageUI=null;
let project=sampleProject(),history=new History(),selection=[],selectedKind='card',panel='board',mode='research',projectPath=null,dirty=false,revision=0,saveTimer,pending=Promise.resolve(),viewIndex=0,step=1,presenting=false,connectFrom=null,search='',viewport={x:20,y:10,zoom:.85},drag=null,stageResize,assetCache=new Map();
const icons=Object.fromEntries(CARD_TYPE_OPTIONS.map(({value})=>[value,icon(value)]));
function createTypedCard(type,x,y){
 const c=card(ENTITY_KINDS.includes(type)?'person':type,x,y);
 if(ENTITY_KINDS.includes(type)){c.attributes.entityKind=type;c.title='New '+type;}
 return c;
}
const cardIcon=type=>type==='statement'?icon('source'):icons[type];
const researchUI=webCompanion&&!sharedBrowserServices?{render(){}}:setupResearchUI({getProject:()=>project,getCaseKey:()=>projectPath,getBoard:()=>activeBoardId,mutate,form,toast,jumpCard,isAvailable:()=>!webCompanion||(hasWorkspace&&!deskOpen),syncProject:syncResearchProject,navigateEvidence,onBoard:switchBoard,showPanel:()=>openWorkspacePanel('research')});
let isDraftProject=false,exportingAudience=false;
let activeBoardId=project.boards[0].id,storyToken=0,navigation=[],navigationIndex=-1;
let draftEvidenceLocation=null;
const workspaceAppearance=mountWorkspaceAppearance({interfaceZoom:()=>interfaceZoom.settings,onChange:settings=>{for(const node of document.querySelectorAll('#cards-layer [data-card]')){const c=resolvedCard(project,node.dataset.card);if(c)applyWorkspaceCardTreatment(node,c,settings);}}});
document.addEventListener('open-workspace-appearance',()=>workspaceAppearance.show());
const narrationUI=setupNarration({getProject:()=>project,getView:()=>project.views[viewIndex],mutate,persist,desktop:window.desktop,toast});
const cardAppearanceUI=createCardAppearanceUI({getProject:()=>project,getBoard:()=>activeBoardId,mutate});
document.addEventListener('card-appearance-change',()=>{renderBoard();if(mode==='story')renderStory();});
const mediaFitUI=createMediaFitUI({getProject:()=>project,mutate,renderBoard,toast});

initializeRecordFields(initializeTags(project));ensureNotes(project);initializeConnectionSettings(project);
const classificationDefaults=()=>({fieldId:'',optionId:''});
const sourceClassifications=classificationDefaults();
const personStatements=createPersonStatementsUI({
 getProject:()=>project,getGeneration:()=>loadGeneration,getRows:id=>personProvidedMaterial(project,id),
 setLink:(personId,kind,id,linked)=>{const next=clone(project);setMaterialProvider(next,personId,kind,id,linked);validateProject(next);mutate(()=>{project=next;});},
 openSource:(id,citation)=>run(()=>preview(id,citation?{page:citation.page,range:citation.start===undefined?null:{start:citation.start,end:citation.end},locator:citation.locator,captureVersion:citation.captureVersion,quote:citation.captureVersion?citation.locator:undefined}:{})),
 openStatement:id=>{if(project.evidence.some(item=>item.id===id))investigations.openEvidence(id);},
 createStatement:id=>run(()=>investigations.createStatement({personId:id})),
});
function appendAssessment(host,record,kind){
 const caseId=project.id,generation=loadGeneration;
 host.append(renderSourceAssessment({source:record,onSave:(id,assessment)=>{
  if(deskOpen||project.id!==caseId||loadGeneration!==generation)throw Error('Return to the original case to save this assessment.');
  const next=clone(project);setSourceAssessment(next,kind,id,assessment);validateProject(next);
  mutate(()=>{project=next;},{render:false});
  if(panel==='sources')sourceLibrary.render();
 }}));
}
function appendProvidedMaterial(host,record,id){
 if(record.type==='person'&&(!record.attributes?.entityKind||record.attributes.entityKind==='person'))personStatements.render(host,id);
 if(['statement','quote'].includes(record.type))appendAssessment(host,project.evidence.find(item=>item.id===id),'statement');
}
const recordFields=mountRecordFields({getProject:()=>project,apply:change=>{
 const next=structuredClone(project);change(next);validateProject(next);mutate(()=>{project=next;});
}});
const tagUI=createTagUI({getProject:()=>project,getEvidenceIds:()=>selectedKind==='evidence'?selection:selectedKind==='card'?[...new Set(project.cards.filter(c=>selection.includes(c.id)).map(c=>c.evidenceId))]:[],
 getSourceIds:()=>selectedKind==='source'?selection:[],getCardId:()=>selectedKind==='card'&&selection.length===1?selection[0]:null,
 getBoardId:()=>activeBoardId,renderRecordFilters:()=>classificationFilters('evidence'),
 clearRecordFilters:()=>Object.assign(tagUI.filter,classificationDefaults()),
 getSearch:()=>workspaceSearch.value.trim(),clearSearch:()=>{search='';workspaceSearch.value='';},
 getBoardEntries:()=>peopleUI.active()?[['kind','Entity'],['certainty','Relationship']].flatMap(([key,label])=>
  peopleUI.filter[key]?[{label:label+' · '+peopleUI.filter[key],remove:()=>peopleUI.filter[key]=''}]:[]):[],
 clearBoardFilters:()=>{peopleUI.filter.kind='';peopleUI.filter.certainty='';peopleUI.render(true);},
 mutate,refresh:applyWorkspaceSearch,goEvidence:id=>run(()=>navigateEvidence(id)),
 goCard:id=>jumpCard(id),goSource:id=>run(()=>preview(id)),toast});
Object.assign(tagUI.filter,classificationDefaults());
function syncClassificationFilter(filter){
 const field=project.recordFields?.find(item=>item.id===filter.fieldId);
 if(!field)filter.fieldId='';
 if(!field?.options.some(option=>option.id===filter.optionId))filter.optionId='';
}
function classificationFilters(kind){
 const filter=kind==='source'?sourceClassifications:tagUI.filter;
 syncClassificationFilter(filter);
 return recordFields.renderFilters(kind,filter,patch=>{Object.assign(filter,patch);if(kind==='source')renderAll();else applyWorkspaceSearch();});
}
const peopleUI=mountPeopleUI({host:$('#people-controls'),filtersHost:$('#people-filters'),getProject:()=>project,getBoard:()=>activeBoardId,refresh:()=>renderAll(),onToggle:()=>mutate(()=>{const b=project.boards.find(b=>b.id===activeBoardId);if(b.kind==='people'){if(b.peopleLayouts?.mode==='hierarchy')switchPeopleLayout(project,b.id,'freeform');b.kind='evidence';}else b.kind='people';}),onLayout:(layout,recalculate)=>{let result;mutate(()=>result=switchPeopleLayout(project,activeBoardId,layout,{recalculate}));fitBoard();toast((layout==='hierarchy'?'Hierarchy arranged. ':'Freeform arrangement restored. ')+result.cycles+' cycle groups retained; '+result.multipleParents+' entities with multiple parents.');},onAddEntity:kind=>run(()=>addEntity(kind))});
let reduced=localStorage.getItem('th-motion')==='reduced'||localStorage.getItem('th-motion')!=='full'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
let autoLinkPreviews=webCompanion?sharedBrowserServices&&localStorage.getItem('th-auto-link-previews')==='on':localStorage.getItem('th-auto-link-previews')!=='off';
let droppedLinkQueue=Promise.resolve();
const pendingLinkPreviews=new WeakMap();
const contextDisclosures='.source-tile-menu,.source-add-menu,.workspace-command-menu,[data-review-menu]';
function closeContextMenus(except){
 for(const menu of document.querySelectorAll(contextDisclosures))if(menu!==except&&menu.open)menu.open=false;
 if(except!==$('#help-menu')&&$('#help-menu').matches(':popover-open'))$('#help-menu').hidePopover();
 if(except!==$('#board-context-menu'))boardActions?.dismissMenu();
}
document.addEventListener('toggle',event=>{
 const menu=event.target;
 if(menu.matches(contextDisclosures)&&menu.open)closeContextMenus(menu);
 else if(menu.id==='help-menu'&&event.newState==='open')closeContextMenus(menu);
},true);
document.addEventListener('click',event=>{
 const target=event.target;
 if(!target.closest(contextDisclosures+',#board-context-menu,[data-card-menu],[data-selection-menu],#help-menu,#help-menu-button'))closeContextMenus();
},true);
document.addEventListener('keydown',event=>{
 if(event.key!=='Escape')return;
 const menu=[...document.querySelectorAll('.source-tile-menu[open],.source-add-menu[open],[data-review-menu][open]')].at(-1);
 if(!menu)return;
 event.preventDefault();
 event.stopPropagation();
 closeContextMenus();
 menu.querySelector('summary')?.focus();
},true);

document.body.classList.toggle('reduced',reduced);
document.querySelector('#motion').setAttribute('aria-pressed',String(reduced));
function toast(message,error=false){$('#toast').textContent=message;$('#toast').classList.remove('hidden');$('#toast').classList.toggle('error',error);clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').classList.add('hidden'),error?8000:3500);}
function run(fn){return Promise.resolve().then(fn).catch(e=>toast(e.message,true));}
function updateSave(){
 const status=$('#save-status'),location=$('#save-location');
 status.textContent=dirty?(projectPath?'Unsaved changes':'Not saved to a folder'):projectPath?(isDraftProject&&!webCompanion?'Saved draft locally':'Saved locally'):'Unsaved sample';
 status.classList.toggle('unsaved',dirty||!projectPath);
 status.title=webCompanion
  ?(isDraftProject?'Draft stored in this browser. Save to investigations when ready.':'Stored in this browser profile. Download a backup from the Case menu.')
  :(isDraftProject?'Saved inside Lazarus PI. Choose a permanent location when ready.':projectPath)||'Choose a permanent location when ready.';
 location.hidden=!hasWorkspace||(webCompanion&&!isDraftProject);
 location.textContent=webCompanion?'Save to investigations':isDraftProject||!projectPath?'Choose permanent location':'Show folder';
 location.title=webCompanion?'Move this local draft into your saved investigations.':projectPath||'Create an investigation folder';
}
function changed({reviewViews=true}={}){$('#undo').disabled=!history.past.length;$('#redo').disabled=!history.future.length;project.updatedAt=new Date().toISOString();revision++;dirty=true;for(const v of project.views)if(reviewViews&&mode==='research')v.needsReview=true;updateSave();workspaceAlerts?.update();clearTimeout(saveTimer);if(projectPath)saveTimer=setTimeout(()=>run(()=>persist()),650);}
let resumeWatsonAfterJob=null;
function editJobProject(change){
 const next=structuredClone(project);
 change(next);
 validateProject(next);
 mutate(()=>{project=next;});
}
async function fetchReviewContext(job, capture, version,{token,isCurrent}){
 const caseId=project.id, generation=loadGeneration;
 const locate=target=>target.gumshoeJobs?.jobs.find(item=>item.id===job.id)?.captures.find(item=>item.key===capture.key);
 const original=locate(project);
 if(!isCurrent()||!original||original.url!==capture.url||JSON.stringify(original.versions.at(-1))!==JSON.stringify(version)||version.private||version.transcript){
  throw Error('Refresh Review and select the latest public page capture.');
 }
 const origin=new URL(capture.url).origin;
 let result;
 try{
  result=await window.desktop.captureSourcePage({token,url:capture.url,discover:false,origin,textOnly:true});
 }catch{
  throw Error('Article text could not be fetched. Open the original to read the page.');
 }
 if(!isCurrent()||deskOpen||generation!==loadGeneration||project.id!==caseId)throw Error('The investigation changed.');
 if(!result?.text||result.text.length>10000||new URL(result.url).origin!==origin||
  result.text.trim()===version.text.trim()||isCaptureHeadline(result.text,result.title||capture.title)){
  throw Error('The page didn’t provide more readable article text. Open the original to read it.');
 }
 let saved;
 editJobProject(next=>{
  const current=locate(next);
  const latest=current?.versions.at(-1);
  if(!current||current.url!==capture.url||JSON.stringify(latest)!==JSON.stringify(version))throw Error('A newer capture is available. Refresh Review before trying again.');
  const snapshot={hash:result.version,at:result.capturedAt,text:result.text,private:false,contentKind:'article'};
  saved=appendJobVersion(current,snapshot,{keep:latest});
  current.lastCapturedAt=saved.at;
  const fullTitle=result.title?.trim();
  if(fullTitle?.length>current.title.length&&/(?:\.{3}|…)$/u.test(current.title)){
   current.title=fullTitle.slice(0,200);
  }
 });
 return saved;
}
function canResearchLeads(){return !webCompanion||sharedBrowserServices;}
function startResearchLead(kind,record){
 if(!canResearchLeads())return;
 const source=kind==='source'?record:project.sources.find(item=>item.id===record.sourceId);
 gumshoeJobs.researchLead({kind,originId:kind==='card'?record.evidenceId:record.id,terms:record.title,url:source?.url});
}
document.addEventListener('contextmenu',event=>{
 if(!canResearchLeads()||!hasWorkspace||deskOpen||event.target.closest('dialog,input[type=password],video,audio,iframe'))return;
 const target=event.target, textRange=window.getSelection();
 const selectedText=textRange?.rangeCount&&textRange.containsNode(target,true)?textRange.toString().trim():'';
 const link=target.closest('a[href]');
 const evidence=target.closest('[data-evidence-row]');
 const sourceNode=target.closest('[data-inspect-source]');
 const cardNode=target.closest('#cards-layer [data-card]');
 const card=cardNode&&resolvedCard(project,cardNode.dataset.card);
 const source=sourceNode?project.sources.find(item=>item.id===sourceNode.dataset.inspectSource)
   : target.closest('#preview-panel')&&selectedKind==='source'?project.sources.find(item=>item.id===selection[0]):null;
 const evidenceRecord=evidence&&project.evidence.find(item=>item.id===evidence.dataset.evidenceRow);
 let origin;
 if(selectedText)origin={kind:'text',originId:(card?.evidenceId||evidenceRecord?.id||source?.id||'')+' '+selectedText.slice(0,300),terms:selectedText};
 else if(link&&/^https?:/i.test(link.href))origin={kind:'link',originId:link.href.slice(0,3000),terms:link.textContent.trim()||new URL(link.href).hostname,url:link.href};
 else if(source)origin={kind:'source',originId:source.id,terms:source.title,url:source.url};
 else if(evidenceRecord)origin={kind:'evidence',originId:evidenceRecord.id,terms:evidenceRecord.title,
  url:project.sources.find(item=>item.id===evidenceRecord.sourceId)?.url};
 if(!origin)return;
 event.preventDefault();event.stopPropagation();closeContextMenus();
 const menu=document.createElement('div');menu.className='board-context-menu';
 menu.setAttribute('role','menu');menu.setAttribute('aria-label','Research actions');
 const action=document.createElement('button');action.type='button';action.setAttribute('role','menuitem');
 action.textContent='Open-source research…';menu.append(action);document.body.append(menu);
 menu.style.left=Math.min(event.clientX,innerWidth-menu.offsetWidth-8)+'px';
 menu.style.top=Math.min(event.clientY,innerHeight-menu.offsetHeight-8)+'px';
 const close=()=>{menu.remove();document.removeEventListener('pointerdown',outside,true);};
 const outside=pointer=>{if(!menu.contains(pointer.target))close();};
 document.addEventListener('pointerdown',outside,true);
 menu.onkeydown=key=>{if(key.key==='Escape'){key.stopPropagation();key.preventDefault();close();target.focus();}};
 action.onclick=()=>{close();gumshoeJobs.researchLead(origin);};
 action.focus();
},true);
const gumshoeJobs=mountGumshoeJobs({
 desktop:window.desktop,getProject:()=>project,getCaseKey:()=>projectPath,getBoard:()=>activeBoardId,isAvailable:()=>hasWorkspace&&!deskOpen,
 syncProject:syncResearchProject,
 change:fn=>{fn(project);changed({reviewViews:false});},
 edit:editJobProject,apply:editJobProject,fetchReviewContext,
 showWorkspace:()=>{if(hasWorkspace&&!deskOpen)openWorkspacePanel('research-hub');},
 leaveWorkspace:()=>{restoreLocation(-1);if(panel==='research-hub')openWorkspacePanel('board');},
 isVisible:()=>hasWorkspace&&!deskOpen&&mode==='research'&&panel==='research-hub',
 openResearchSettings:()=>gumshoe.openResearchSettings(),
 openWatsonSettings:()=>gumshoe.openSettings(),
 isWatsonEnabled:()=>gumshoe.enabled(),askCapture:(capture,version)=>gumshoe.askCapture(capture,version),
 viewSource:id=>preview(id), form,toast,
});
$('#gumshoe-jobs-toggle').onclick=()=>gumshoeJobs.open();
let gumshoePreviewPairs=[];
function renderGumshoePreview(){
 const svg=$('#gumshoe-links-preview');
 if(!gumshoePreviewPairs.length){svg.replaceChildren();return;}
 const cards=new Map(project.cards.filter(card=>card.boardId===activeBoardId).map(card=>[card.id,card]));
 const lines=[];
 for(const [from,to] of gumshoePreviewPairs){
  const a=cards.get(from),b=cards.get(to);if(!a||!b)continue;
  const line=document.createElementNS('http://www.w3.org/2000/svg','line');
  line.setAttribute('x1',a.x+a.width/2);line.setAttribute('y1',a.y+a.height/2);
  line.setAttribute('x2',b.x+b.width/2);line.setAttribute('y2',b.y+b.height/2);
  lines.push(line);
 }
 svg.replaceChildren(...lines);
}
const gumshoe=setupGumshoe({
 previewConnections:pairs=>{gumshoePreviewPairs=pairs;renderGumshoePreview();},
 applyConnections:({caseId,boardId,origin},proposals)=>{
  if(project.id!==caseId||activeBoardId!==boardId)throw Error('Return to the board where the links were reviewed.');
  const next=applyGumshoeConnections(project,boardId,origin,proposals);
  mutate(()=>{project=next;});
 },
 openJobs:preset=>{
  resumeWatsonAfterJob=gumshoe.suspendForResearch();
  gumshoeJobs.open(preset);
 },
 desktop:window.desktop,
 getContext:()=>({project,casePath:projectPath,boardId:activeBoardId,selection,selectedKind}),
 getWorkspaceContext:workspaceWatsonContext,
 draftsHost:$('#watson-drafts-panel'),
 openDrafts:()=>{if(hasWorkspace&&!deskOpen)openWorkspacePanel('watson-drafts');},
 isDraftsOpen:()=>hasWorkspace&&!deskOpen&&mode==='research'&&panel==='watson-drafts',
 closeDrafts:()=>{if(panel==='watson-drafts'){restoreLocation(-1);if(panel==='watson-drafts')openWorkspacePanel('board');}},
 viewDraftEvidence:({caseId,evidenceId})=>{
  if(deskOpen||!gumshoe.enabled()||project.id!==caseId||panel!=='watson-drafts'||!project.evidence.some(item=>item.id===evidenceId))throw Error('This saved item is no longer available here.');
  rememberLocation();mode='research';panel='list';selection=[evidenceId];selectedKind='evidence';
  draftEvidenceLocation={caseId,evidenceId};
  mediaViewer.hide();renderAll();workspaceLayout.showRight();finishLocation();
  const record=$('#list-panel [data-select-evidence="'+CSS.escape(evidenceId)+'"]');
  record?.scrollIntoView({block:'nearest'});
  record?.focus({preventScroll:true});
 },
 updateChats:(caseId,next)=>{
  if(project.id!==caseId||deskOpen)throw Error('Open the original case to update this chat.');
  const candidate=validateProject({...project,watsonChats:next});
  if(new TextEncoder().encode(JSON.stringify(candidate,null,2)).length>20*1024*1024)throw Error('This chat would exceed the 20 MB case document limit.');
  project.watsonChats=next;
  changed({reviewViews:false});
 },
 updateBriefings:async (caseId, next)=>{
  if(project.id!==caseId)throw Error('Return to the original case to save this briefing.');
  const candidate=validateProject({...project,briefings:next});
  if(new TextEncoder().encode(JSON.stringify(candidate,null,2)).length>20*1024*1024)throw Error('This briefing would exceed the 20 MB case document limit.');
  history.record(project);project.briefings=next;changed({reviewViews:false});
  if(projectPath)await persist();
 },
 openEvidence:id=>navigateEvidence(id),
 openProjectSource:(id,options)=>preview(id,options),
 acceptClaim:({caseId,claim},proposal,sources)=>{
  if(project.id!==caseId)throw Error('Return to the original case to accept this proposal.');
  const accepted=acceptGumshoeClaim(project,proposal,sources,claim);
  mutate(()=>{project=accepted.project;});
  return accepted.id;
 },
 openClaim:id=>{rememberLocation();mode='research';panel='claims';selection=[id];selectedKind='investigation-claim';renderAll();finishLocation();},
 saveVoiceAudio:async token=>{
  const caseId=project.id, boardId=activeBoardId;
  const clip=await window.desktop.saveGumshoeVoice({token,project:structuredClone(project)});
  if(project.id!==caseId)throw Error('Return to the clip’s investigation.');
  const next=structuredClone(project);
  const note=createNote(next,{title:'Watson briefing · AI-generated audio',boardId});
  updateNote(next,note.id,{text:clip.text});
  const id=crypto.randomUUID();
  note.audioSourceIds.push(id);
  next.sources.push({id,title:'Watson briefing · AI-generated',kind:'audio',asset:clip.asset,privateNoteId:note.id,
   description:'AI-generated Watson narration',date:'',url:''});
  validateProject(next);
  projectPath=clip.projectPath;isDraftProject=!!clip.isDraft;
  mutate(()=>{project=next;});
  await persist();
 },
 saveNote:text=>{
  const next=structuredClone(project);
  const note=createNote(next,{title:'Watson note',boardId:activeBoardId});
  updateNote(next,note.id,{text});
  validateProject(next);
  mutate(()=>{project=next;});
 },
 apply:({caseId,boardId,newBoard,inputSnapshot},result,indices,saveBriefing,links)=>{
  if(deskOpen||panel!=='watson-drafts'||!gumshoe.enabled()||project.id!==caseId)throw Error('Open this draft in its original case before applying changes.');
  if(!newBoard&&!project.boards.some(board=>board.id===boardId))throw Error('The original board is no longer available. Choose Create new board.');
  assertInvestigationDraftFreshness(project,inputSnapshot,result,indices,links,saveBriefing);
  let base=project;
  if(newBoard){
   base=structuredClone(project);
   const original=base.boards.find(board=>board.id===boardId);
   boardId=uid();
   base.boards.push({id:boardId,title:'Watson investigation',kind:'evidence',folderId:original?.folderId??null,connectionDefaults:newBoardConnectionDefaults()});
  }
  const applied=[];
  const next=applyGumshoe(base,boardId,result,indices,links,applied);
  const existingEvidence=new Set(project.evidence.map(item=>item.id));
  const newSources=new Set(next.evidence.filter(item=>item.type==='source'&&!existingEvidence.has(item.id)).map(item=>item.sourceId));
  if(saveBriefing){
   const note=createNote(next,{title:'Investigation briefing',boardId});
   updateNote(next,note.id,{text:result.summary});
   validateProject(next);
  }
  mutate(()=>{project=next;if(newBoard)activeBoardId=boardId;});
  queueLinkPreviews(next.sources.filter(source=>newSources.has(source.id)));
  const reviewed=applied.map(item=>({...item,boardTitle:next.cards.some(card=>card.boardId===boardId&&card.evidenceId===item.evidenceId)
   ?next.boards.find(board=>board.id===boardId)?.title:undefined}));
  return {caseId,boardId,applied:reviewed};
 },
});
function requireExtractionSource(snapshot,{place=false}={}){
 const current=project.sources.find(source=>source.id===snapshot.sourceId);
 if(!gumshoe.enabled()||deskOpen||loadGeneration!==snapshot.generation||project.id!==snapshot.caseId||
   !current||JSON.stringify(current)!==snapshot.sourceState||(place&&snapshot.boardId!==activeBoardId)){
  throw Error('The investigation or source changed. Open the source again before continuing.');
 }
}
const watsonExtraction=mountWatsonExtraction({
 listModels:()=>gumshoe.listExtractionModels(),
 extract:(input,snapshot)=>{
  requireExtractionSource(snapshot);
  return gumshoe.extractSource(input);
 },
 cancelExtraction:()=>gumshoe.cancelSourceExtraction(),
 openSettings:()=>gumshoe.openSettings(),
 getExisting:(snapshot,kind,title)=>extractionTargets(project,snapshot,kind,title),
 onPromote:(snapshot,selections,options)=>{
  requireExtractionSource(snapshot,options);
  const next=structuredClone(project);
  const result=promoteSourceExtraction(next,snapshot,selections,{place:options?.place,boardId:snapshot.boardId});
  validateProject(next);
  if(result.added||result.linked||result.placed)mutate(()=>{project=next;});
  return result;
 },
});
function mutate(fn,{render=true,reviewViews=true}={}){history.record(project);fn();changed({reviewViews});if(render)renderAll();}
async function syncResearchProject(){
 const activePath=projectPath;
 if(!activePath||!await persist())throw Error('Save this case before running Research.');
 if(webCompanion&&await window.desktop.assertCaseRevision()!==activePath)throw Error('The active investigation changed.');
}
async function persist(){
 clearTimeout(saveTimer);const snapshot=clone(project),rev=revision;
 const job=async()=>{
 if(webCompanion&&!dirty)return true;
 validateProject(snapshot);$('#save-status').textContent='Saving…';
 const r=projectPath?await window.desktop.save(snapshot):await window.desktop.newProject(snapshot);
 if(!r){updateSave();return false;}projectPath=r.path;isDraftProject=!!r.isDraft;if(revision===rev)dirty=false;updateSave();await rememberCaseDesk();return true;
 };
 const promise=pending.then(job).catch(error=>{updateSave();throw error;});pending=promise.catch(()=>{});return promise;
}
window.flushProject=async()=>{try{document.activeElement?.blur();await pending;if(!hasWorkspace)return true;let ok=true;if(dirty){if(projectPath)ok=await persist();else if(confirm('Save this investigation before closing?'))ok=await persist();else ok=confirm('Close and discard unsaved changes?');}if(ok)await rememberCaseDesk();return ok;}catch(e){toast(e.message,true);return false;}};

async function saveProject(){if(intakeBusy){toast('Wait for the evidence import to finish.',true);return false;}
 if(!isDraftProject)return persist();
 clearTimeout(saveTimer);await pending;const rev=revision;const r=await filesUI.save(clone(project));if(!r)return false;
 projectPath=r.path;isDraftProject=false;if(revision===rev)dirty=false;updateSave();await rememberCaseDesk();toast(webCompanion?'Saved to investigations.':'Saved to '+r.path);return true;
}
async function exportAudienceStory(){if(!project.views.length){mode='story';renderAll();toast('Save your board as a story view, then export an audience story.');return;}exportingAudience=true;updatePresenterControls();renderInspector();toast('Preparing approved audience media…');try{const result=await window.desktop.exportAudience(clone(project));toast(result?'Exported '+result.views+' audience-only views. Open the HTML file in your browser.':'Audience export cancelled.');playTransferComplete(result);}finally{exportingAudience=false;updatePresenterControls();renderInspector();}return;}
async function maySwitch(){if(intakeBusy||(webCompanion&&importing)){toast('Wait for the evidence import to finish.',true);return false;}if(!hasWorkspace)return true;document.activeElement?.blur();clearTimeout(saveTimer);await pending;let ok=true;if(dirty){if(projectPath){try{ok=await persist();}catch(e){updateSave();ok=confirm(e.message+(webCompanion?' Leave this investigation and discard unsaved changes?':' Reopen from disk and discard unsaved changes?'));}}else ok=confirm('Discard unsaved changes and switch projects?');}if(ok)await rememberCaseDesk();return ok;}
function deskWorkspace(){return {...context(),viewId:project.views[viewIndex]?.id||null,step};}
async function rememberCaseDesk(){
 if(!hasWorkspace||!projectPath)return;
 const workspace=deskOpen?(lastDeskWorkspace||deskWorkspace()):deskWorkspace();
 lastDeskWorkspace=workspace;
 try{await window.desktop.rememberCaseDesk({workspace});}
 catch(e){if(!deskOpen)toast('Case Desk history could not be updated. '+e.message,true);}
}
function restoreDeskWorkspace(saved){bulkClaimId='';bulkBranchIds=[];const boardValid=project.boards.some(b=>b.id===saved?.boardId);activeBoardId=boardValid?saved.boardId:project.boards[0].id;panel=['board','sources','notebook','list','timeline','preview','research','research-hub','relationships','claims'].includes(saved?.panel)?saved.panel:'board';mode=saved?.mode==='story'&&project.views.some(v=>v.id===saved.viewId)?'story':'research';selectedKind=['card','connection','section','source','junction','evidence','claim','investigation-claim','board-items'].includes(saved?.selectedKind)?saved.selectedKind:'card';const registry=selectedKind==='board-items'?[...project.cards,...project.sections]:selectedKind==='evidence'?project.evidence:selectedKind==='claim'?(project.relationshipClaims||[]):selectedKind==='investigation-claim'?(project.investigationClaims||[]):selectedKind==='card'?project.cards:selectedKind==='connection'?project.connections:selectedKind==='section'?project.sections:selectedKind==='junction'?project.junctions:project.sources;selection=(saved?.selection||[]).filter(id=>registry.some(item=>item.id===id&&(!item.boardId||item.boardId===activeBoardId)));if(panel==='preview'&&(selectedKind!=='source'||!selection[0]))panel='board';viewIndex=Math.max(0,project.views.findIndex(v=>v.id===saved?.viewId));step=Number.isInteger(saved?.step)?Math.max(1,Math.min(5000,saved.step)):1;const v=saved?.viewport;if(boardValid&&v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.zoom)&&Math.abs(v.x)<=1000000&&Math.abs(v.y)<=1000000&&v.zoom>=.000001&&v.zoom<=10)viewport={x:v.x,y:v.y,zoom:v.zoom};if(!boardValid){viewport={x:20,y:10,zoom:.85};panel='board';mode='research';selection=[];selectedKind='card';}return boardValid&&!!v;}
async function load(result){if(!result)return;workspaceAlerts?.reset();
 let migratedResearch=false,migrationError=false;
 if(sharedBrowserServices&&result.project.webResearch){
  try{
   const {migrateWebResearch}=await import('./web-research-migration.mjs');
   migratedResearch=await migrateWebResearch(validateProject(result.project));
  }catch{migrationError=true;}
 }
 webWatson?.reset();webResearch?.reset();webResearchPaneOpen=false;window.desktop.cancelWebProviderRequests?.();watsonExtraction.close();timelineUI.reset();workspaceLayout?.exit({restoreFocus:false});boardActions?.close();boardNavigation?.reset();mediaFitUI.stop();voiceNotes.close();personEvidence.reset();notesWorkspace.reset();sourceLibrary.reset();sourcePreviews.reset();pauseBoardYouTube();document.querySelectorAll('#cards-layer audio,#cards-layer video').forEach(media=>{media.pause();media.removeAttribute('src');media.load();});disposeMediaFits($('#cards-layer'));$('#cards-layer').replaceChildren();mediaViewer.hide();run(()=>window.desktop.setCaseDeskMode(false));const generation=++loadGeneration;run(()=>window.desktop.cancelViewPreparation());if(presenting){presenting=false;run(()=>window.desktop.stopPresentation());}narrationUI.stop();sourceAbort?.abort();sourceCleanup?.();sourceCleanup=null;sourceAbort=null;search='';workspaceSearch.value='';recordFields.close();personStatements.close();project=initializeRecordFields(initializeTags(validateProject(result.project)));Object.assign(sourceClassifications,classificationDefaults());Object.assign(tagUI.filter,classificationDefaults());ensureNotes(project);initializeConnectionSettings(project);projectPath=result.path;isDraftProject=!!result.isDraft;dirty=false;history=new History();navigation=[];navigationIndex=-1;connectFrom=null;assetCache.clear();hasWorkspace=true;deskOpen=false;caseDeskUI?.hide();const restored=restoreDeskWorkspace(result.workspace);gumshoeJobs.reset();researchUI.reset?.();gumshoe.reset();researchPanels.reset();renderAll();if(migratedResearch)changed({reviewViews:false});if(migrationError)toast('Legacy browser Research could not be imported. The original data is still saved with this case.',true);if(restored)transformWorld();else setTimeout(()=>{if(loadGeneration===generation&&!deskOpen)fitBoard({animate:false});},30);if(panel==='preview')run(()=>preview(selection[0],{remember:false}));lastDeskWorkspace=deskWorkspace();setTimeout(()=>{if(loadGeneration===generation)run(rememberCaseDesk);},70);}
async function showCaseDesk(){webWatson?.reset();recordFields.close();personStatements.close();personEvidence.reset();voiceNotes.close();mediaFitUI.stop();pauseBoardYouTube();mediaViewer.hide();if(deskOpen){await caseDeskUI.refresh();return true;}if(!await maySwitch())return false;webResearch?.reset();webResearchPaneOpen=false;window.desktop.cancelWebProviderRequests?.();watsonExtraction.close();gumshoe.close();notesWorkspace.dismissQuickNote({restoreFocus:false});researchPanels.reset();timelineUI.stop(true);workspaceLayout?.exit({restoreFocus:false});lastDeskWorkspace=deskWorkspace();document.querySelectorAll('audio,video').forEach(media=>media.pause());narrationUI.stop();stageResize=buildStage($('#story-stage'),null);sourceAbort?.abort();sourceCleanup?.();sourceCleanup=null;sourceAbort=null;await window.desktop.cancelViewPreparation();if(presenting){presenting=false;await window.desktop.stopPresentation();}await window.desktop.setCaseDeskMode(true);deskOpen=true;workspaceAlerts?.update();gumshoeJobs.reset();researchUI.reset?.();await caseDeskUI.show(await window.desktop.caseDeskState());return true;}
async function caseDeskAction(action,payload={}){if(caseActionBusy)return false;caseActionBusy=true;try{if(!await maySwitch())return false;if(action==='current'&&hasWorkspace){await window.desktop.setCaseDeskMode(false);deskOpen=false;caseDeskUI.hide();restoreDeskWorkspace(lastDeskWorkspace);renderAll();transformWorld();if(panel==='preview')run(()=>preview(selection[0],{remember:false}));return true;}let result;if(action==='new'){const name=await form('New investigation',[{name:'title',label:'Investigation name',placeholder:'Untitled investigation',required:true}],'Create investigation');if(!name)return false;result=await window.desktop.createCase('new',name.title);}if(action==='sample')result=await window.desktop.createCase('sample');if(action==='open')result=await filesUI.open();if(action==='import')result=await window.desktop.importProject();if(action==='resume')result=await window.desktop.openRecent(payload.id,{automatic:payload.automatic===true});if(action==='locate')result=await window.desktop.locateRecent(payload.id);if(action==='recover-draft'||action==='save-draft')result=await window.desktop.recoverCaseDraft(payload.id);if(action==='drop')result=await window.desktop.openDroppedProject(payload.file,payload.directory);if(result){if(action==='new')investigationStarter.enableFor(result.project.id);if(action==='new'||action==='sample')for(const board of result.project.boards)board.connectionDefaults??=newBoardConnectionDefaults();await window.desktop.setCaseDeskMode(false);await load(result);if(action==='save-draft')await saveProject();if(action==='import'||action==='drop')playTransferComplete(result);return true;}return false;}catch(e){await caseDeskUI.refresh();caseDeskUI.setMessage(e.message,true);return false;}finally{caseActionBusy=false;}}

$('#input-dialog [value=cancel]').onclick=()=>$('#input-dialog').close('cancel');
function form(title,fields,submit='Continue',validate,message,{enterSubmits=false}={}){
 return new Promise(resolve=>{
 const d=$('#input-dialog');$('#dialog-title').textContent=title;$('#dialog-submit').textContent=submit;
 const fieldMarkup=f=>'<label>'+esc(f.label)+(f.type==='select'?'<select name="'+esc(f.name)+'">'+f.options.map(o=>'<option value="'+esc(o.value??o)+'" '+((o.value??o)===f.value?'selected':'')+'>'+esc(o.label??o)+'</option>').join('')+'</select>':f.type==='textarea'?'<textarea name="'+esc(f.name)+'" maxlength="'+(f.max||20000)+'"'+(f.readOnly?' readonly':'')+'>'+esc(f.value||'')+'</textarea>':'<input name="'+esc(f.name)+'" type="'+esc(f.type||'text')+'" maxlength="'+(f.max||200)+'" '+(f.type==='number'?'step="any" ':'')+'value="'+esc(f.value||'')+'" '+(f.placeholder?'placeholder="'+esc(f.placeholder)+'" ':'')+(f.required?'required ':'')+(f.checked?'checked':'')+'>')+'</label>';
 const fieldGroup=fields.filter(f=>f.section==='time');
 $('#dialog-fields').innerHTML=fields.filter(f=>!f.section).map(fieldMarkup).join('')+(fieldGroup.length?'<details class="event-time-fields" '+(fieldGroup.some(f=>f.value)?'open':'')+'><summary>Add time, end time or time zone</summary>'+fieldGroup.map(fieldMarkup).join('')+'</details>':'');
 if(message){
  const description=document.createElement('p');description.id='dialog-description';description.style.whiteSpace='pre-line';description.textContent=message;
  $('#dialog-fields').prepend(description);
  d.setAttribute('aria-describedby',description.id);
 }else d.removeAttribute('aria-describedby');
 const formNode=d.querySelector('form'),error=document.createElement('p');error.className='workspace-error';error.setAttribute('role','alert');error.hidden=true;$('#dialog-fields').append(error);
 for(const f of fields.filter(field=>field.type==='select'&&field.searchLabel)){
  const select=formNode.elements.namedItem(f.name),label=document.createElement('label'),search=document.createElement('input');
  label.textContent=f.searchLabel;search.type='search';label.append(search);select.closest('label').before(label);
  const options=Array.from(select.options);
  search.addEventListener('input',()=>{
   const query=search.value.trim().toLowerCase(),selected=select.value;
   select.replaceChildren(...options.filter(option=>option.value===''||option.value===selected||option.text.toLowerCase().includes(query)));
   select.value=selected;
  });
 }
 const check=event=>{if(!validate||event.submitter?.value!=='ok')return;try{validate(Object.fromEntries(new FormData(formNode)));error.hidden=true;}catch(cause){event.preventDefault();error.textContent=cause.message;error.hidden=false;}};
 const submitOnEnter=event=>{
  if(event.key==='Enter'&&!event.isComposing&&event.target.matches('select')){
   event.preventDefault();formNode.requestSubmit($('#dialog-submit'));
  }
 };
 formNode.addEventListener('submit',check);
 if(enterSubmits)formNode.addEventListener('keydown',submitOnEnter);
 d.returnValue='';d.showModal();
 if(message)d.querySelector('[value=cancel]').focus();
 const done=()=>{d.removeEventListener('close',done);formNode.removeEventListener('submit',check);formNode.removeEventListener('keydown',submitOnEnter);resolve(d.returnValue==='ok'?Object.fromEntries(new FormData(d.querySelector('form'))):null);};d.addEventListener('close',done);
 const focusFirstField=()=>d.querySelector('input,select,textarea')?.focus();
 if(webCompanion)focusFirstField();else setTimeout(focusFirstField,20);
 });
}

let sourceCleanup=null,sourceAbort=null,sourceLocation=null;
function context(){return {boardId:activeBoardId,panel,mode,selection:[...selection],selectedKind,viewport:{...viewport},viewIndex,step,sourceLocation:panel==='preview'?sourceLocation:null,draftEvidenceLocation:panel==='list'?draftEvidenceLocation:null,search,searchValue:workspaceSearch.value,filters:clone(tagUI.filter),evidenceScroll:panel==='list'?$('#list-panel').scrollTop:0};}
function rememberLocation(){
 const c={...context(),bookmarkId:navigation[navigationIndex]?.bookmarkId};if(navigationIndex<0){navigation=[c];navigationIndex=0;}else navigation[navigationIndex]=c;
 navigation=navigation.slice(0,navigationIndex+1);navigation.push(null);navigationIndex++;
}
function finishLocation(bookmarkId){if(navigationIndex>=0)navigation[navigationIndex]={...context(),bookmarkId};updateNavigationButtons();}
function updateNavigationButtons(){
 $('#history-back').disabled=navigationIndex<=0;
 $('#history-forward').disabled=navigationIndex>=navigation.length-1;
 const button=$('#history-menu-button'),menu=$('#history-menu');
 button.disabled=navigation.length<2;
 if(button.disabled&&menu.matches(':popover-open'))menu.hidePopover();
}
function historyTitle(state){
 const id=state.selection[0];
 if(state.mode==='story')return project.views[state.viewIndex]?.title||'Story';
 if(state.panel==='board'){
  const bookmark=project.bookmarks?.find(item=>item.id===state.bookmarkId&&item.boardId===state.boardId);
  if(bookmark)return bookmark.title;
  if(state.selectedKind==='section')return project.sections.find(item=>item.id===id)?.title||'Board view';
  if(state.selectedKind==='card')return resolvedCard(project,id)?.title||'Board view';
  if(state.selectedKind==='connection')return project.connections.find(item=>item.id===id)?.label||'Connection';
  return 'Board view';
 }
 if(state.panel==='preview')return project.sources.find(item=>item.id===id)?.title||'Source preview';
 return ({list:'Evidence',sources:'Sources',notebook:'Notebook',claims:'Claims',relationships:'Relationships',timeline:'Timeline',research:'Research alerts','research-hub':'Research','watson-drafts':'Watson Drafts'})[state.panel]||'Investigation';
}
function openWorkspacePanel(destination){
 if(mode==='research'&&panel===destination){if(panel==='board')$('#board-picker-trigger').click();return;}
 rememberLocation();bulkBranchIds=[];bulkClaimId='';panel=destination;
 if(panel==='list')tagUI.filter.scope='project';
 mode='research';selection=[];renderAll();if(panel==='board')fitBoard();finishLocation();
}
function restoreLocation(delta){
 let next=navigationIndex+delta;
 while(next>=0&&next<navigation.length&&(!project.boards.some(board=>board.id===navigation[next]?.boardId)
  ||navigation[next]?.panel==='watson-drafts'&&!gumshoe.enabled()))next+=delta;
 if(next<0||next>=navigation.length)return;
 navigation[navigationIndex]={...context(),bookmarkId:navigation[navigationIndex]?.bookmarkId};navigationIndex=next;const state=navigation[next];if(!state)return;
 activeBoardId=state.boardId;panel=state.panel;mode=state.mode;selection=[...state.selection];selectedKind=state.selectedKind;viewport={...state.viewport};
 draftEvidenceLocation=state.draftEvidenceLocation||null;
 viewIndex=state.viewIndex;step=state.step;search=state.search;workspaceSearch.value=state.searchValue;
 Object.assign(tagUI.filter,state.filters);
 renderAll();transformWorld();if(panel==='list')$('#list-panel').scrollTop=state.evidenceScroll||0;if(panel==='preview'&&selection[0])run(()=>preview(selection[0],{...state.sourceLocation,remember:false}));
}
function switchBoard(id){
 bulkBranchIds=[];bulkClaimId='';
 if(!project.boards.some(b=>b.id===id))return;
 const transition=id!==activeBoardId||mode!=='research'||panel!=='board';
 rememberLocation();activeBoardId=id;mode='research';panel='board';selection=[];renderAll();fitBoard({transition});finishLocation();
}
function folderPath(id){const chain=[];let folder=project.folders.find(f=>f.id===id);while(folder){chain.unshift(folder.title);folder=project.folders.find(f=>f.id===folder.parentId);}return chain.join(' / ');}
function connectionGeometry(c,scale=viewport.zoom){const box=visibleGeometry(c);if(box.id!==c.id)return box;const image=document.querySelector('[data-card="'+c.id+'"] :is(.source-image,.entity-portrait)'),bounds=imageBounds(c,image,scale);return bounds?{...box,imageBounds:bounds}:box;}
function renderBoards(){
 const option=b=>'<option value="'+b.id+'" '+(b.id===activeBoardId?'selected':'')+'>'+esc(b.title)+'</option>';
 $('#board-select').innerHTML=project.boards.filter(b=>!b.folderId).map(option).join('')+project.folders.map(f=>'<optgroup label="'+esc(folderPath(f.id))+'">'+project.boards.filter(b=>b.folderId===f.id).map(option).join('')+'</optgroup>').join('');
 boardPicker.update(project.boards,activeBoardId,folderPath,project);

}
async function newBoard(){
 const r=await form('Create board',[{name:'title',label:'Board name',value:'New board',required:true},{name:'kind',label:'Workspace',type:'select',options:[{value:'evidence',label:'Evidence board'},{value:'people',label:'People & relationships'}]},{name:'folderId',label:'Folder',type:'select',options:[{value:'',label:'No folder'},...project.folders.map(f=>({value:f.id,label:folderPath(f.id)}))]}],'Create board');if(!r)return;
 const board={id:uid(),title:r.title,folderId:r.folderId||null,kind:r.kind||'evidence',connectionDefaults:newBoardConnectionDefaults()};mutate(()=>project.boards.push(board));switchBoard(board.id);
}
function reuseItem(){
 workspaceLayout.exit({restoreFocus:false});
 if(mode!=='research'||panel!=='board')switchBoard(activeBoardId);
 evidenceTray.open($('#board-add'));
}
const importedImageSizes=new WeakMap();
async function mediaPlacementSize(record,originalSource){
 if(!record)return null;
 const attachment=record.mediaAttachments?.at(-1);
 const visualSourceId=attachment?.sourceId||
  (record.type==='person'?(photoEntity(record)?entityImageSourceId(record):null):record.sourceId);
 const source=originalSource||project.sources.find(item=>item.id===visualSourceId);
 if(!source)return null;
 if(source.kind==='image'&&(attachment||originalSource||record.type==='image'||photoEntity(record))){
  return importedImageSizes.get(source)||window.desktop.imageSize(source.id).catch(()=>null);
 }
 const widescreen={width:16,height:9};
 if(youtubeId(source.url))return widescreen;
 if(source.kind!=='video'||!attachment&&!originalSource&&record.attributes?.mediaKind!=='video')return null;
 if(!project.sources.some(item=>item.id===source.id))return widescreen;
 const url=await window.desktop.readAsset(source.id).catch(()=>null);
 if(typeof url!=='string')return widescreen;
 return new Promise(resolve=>{
  const video=document.createElement('video');
  const finish=size=>{
   clearTimeout(timer);
   video.onloadedmetadata=video.onerror=null;
   video.removeAttribute('src');video.load();
   resolve(size);
  };
  const timer=setTimeout(()=>finish(widescreen),1500);
  video.preload='metadata';
  video.onloadedmetadata=()=>finish(video.videoWidth&&video.videoHeight?{width:video.videoWidth,height:video.videoHeight}:widescreen);
  video.onerror=()=>finish(widescreen);
  video.src=url;
 });
}
async function placeTrayEvidence(ids,boardId,event){
 if(!project.boards.some(board=>board.id===boardId))return;
 const targets=[...new Set(ids)].filter(id=>project.evidence.some(record=>record.id===id&&!record.attributes?.archived));
 if(!targets.length)return;
 const bounds=$('#viewport').getBoundingClientRect();
 const point=event?boardPoint(event):boardId===activeBoardId?
  {x:(bounds.width/2-viewport.x)/viewport.zoom-130,y:(bounds.height/2-viewport.y)/viewport.zoom-105}:{x:160,y:150};
 const owner=project,origin=activeBoardId;
 const sizes=await Promise.all(targets.map(id=>mediaPlacementSize(owner.evidence.find(record=>record.id===id))));
 if(project!==owner||activeBoardId!==origin||!project.boards.some(board=>board.id===boardId))return;
 const occupied=project.cards.filter(card=>card.boardId===boardId);
 const rowHeight=sizes.some(Boolean)?435:235;
 const clamp=value=>Math.max(-100000,Math.min(99000,value));
 const placed=[];
 mutate(()=>{
  for(const [index,id] of targets.entries()){
   if(!project.evidence.some(record=>record.id===id&&!record.attributes?.archived))continue;
   const dimensions=fitNewMediaPlacement({width:260,height:210},sizes[index]);
   let x=clamp(point.x+(index%3)*305),y=clamp(point.y+Math.floor(index/3)*rowHeight);
   if(!event){
    const overlaps=()=>occupied.some(item=>x<item.x+item.width+20&&x+dimensions.width+20>item.x&&y<item.y+item.height+20&&y+dimensions.height+20>item.y);
    for(let step=0;step<50&&overlaps();step++){x=clamp(x+290);if(step%3===2){x=clamp(point.x);y=clamp(y+rowHeight);}}
    if(overlaps())x=clamp(Math.max(x,...occupied.map(item=>item.x+item.width+25)));
   }
   const placement=Object.assign(reuseEvidence(project,id,boardId,x,y),dimensions);
   occupied.push(placement);placed.push(placement.id);
  }
 },{render:false});
 if(!placed.length)return;
 playDeskEvent('board.evidence.added-by-drop');
 connectionReuse.offer(project.id,boardId,targets);
 focusNewBoardCards(placed,{boardId,remember:boardId!==activeBoardId});
 toast(placed.length===1?'Linked evidence placed.':'Placed '+placed.length+' linked evidence items.');
}
async function chooseTrayBoard(ids){
 const owner=project;
 const boards=owner.boards.filter(board=>board.id!==activeBoardId);
 if(!boards.length){toast('Create another board to place evidence there.');return;}
 const selected=await form('Place on another board',[{name:'boardId',label:'Destination board',type:'select',
  options:boards.map(board=>({value:board.id,label:board.title}))}],'Place linked evidence');
 if(selected&&owner===project)await placeTrayEvidence(ids,selected.boardId);
}
function renderTimeline(){
 timelineUI.render(project.id+':'+activeBoardId,!deskOpen&&mode==='research'&&panel==='timeline');
}
function timelineEntries(scope){
 const events=timeline(project,scope==='board'?activeBoardId:undefined);
 if(scope==='board')return events;
 const boards=new Map(project.boards.map(board=>[board.id,board.title])),byEvidence=new Map();
 for(const event of events){
  const previous=byEvidence.get(event.evidenceId),boardTitles=[...(previous?.boardTitles||[]),boards.get(event.boardId)].filter(Boolean);
  const placement=!previous||event.boardId===activeBoardId?event:previous;
  byEvidence.set(event.evidenceId,{...placement,boardTitles:[...new Set(boardTitles)]});
 }
 return [...byEvidence.values()];
}
function eventFields(attributes={}){
 return [
  {name:'dateStart',label:'Event date (optional)',type:'date',value:attributes.dateStart},
  {name:'dateEnd',label:'End date (optional)',type:'date',value:attributes.dateEnd},
  {name:'datePrecision',label:'Date certainty',type:'select',value:attributes.datePrecision||'unknown',options:['unknown','exact','approximate',...(attributes.datePrecision==='range'?['range']:[]),'disputed']},
  {name:'location',label:'Location (optional)',value:attributes.location},
  {name:'timeStart',label:'Start time',type:'time',value:attributes.timeStart,section:'time'},
  {name:'timeEnd',label:'End time (optional)',type:'time',value:attributes.timeEnd,section:'time'},
  {name:'timeZone',label:'Time zone as reported (optional)',value:attributes.timeZone,max:80,section:'time'}
 ];
}
async function editEvent(id,canonical=false){
 const record=canonical?project.evidence.find(e=>e.id===id):evidenceFor(project,id);
 if(record?.type!=='event')return;
 const before=project;
 const values=await form('Edit event date and time',eventFields(record.attributes),'Save event',eventAttributes);
 if(!values||project!==before)return;
 mutate(()=>Object.assign(record.attributes,eventAttributes(values)));
}
async function addTimelineEvent(citation=null,{board=false,placement}={}){
 const before=project,boardId=activeBoardId;
 const r=await form('Add timeline event',[{name:'title',label:'Event title',required:true},...eventFields(),
  {name:'sourceId',label:'Citation source (optional)',value:citation?.sourceId||'',type:'select',options:[{value:'',label:'No source'},...project.sources.map(s=>({value:s.id,label:s.title}))]},
  {name:'locator',label:'Citation locator (optional)',value:citation?.locator||'',max:2000}
 ],'Add event',eventAttributes);
 if(!r||project!==before||activeBoardId!==boardId)return;
 const c=card('event',120,120);c.title=r.title;c.attributes={...c.attributes,...eventAttributes(r)};
 if(r.sourceId)c.citations=[{sourceId:r.sourceId,locator:r.locator||'Original source',...(citation?.sourceId===r.sourceId?Object.fromEntries(['page','start','end'].filter(k=>citation[k]!==undefined).map(k=>[k,citation[k]])): {})}];
 if(placement){c.x=placement.x;c.y=placement.y;}
 else {
  const occupied=project.cards.filter(card=>card.boardId===boardId);
  c.x=Math.min(99000,occupied.length?Math.max(...occupied.map(card=>card.x+card.width))+60:120);
 }
 mode='research';panel=board?'board':'timeline';
 const navigateFromSource=!!citation;
 if(navigateFromSource){panel='preview';rememberLocation();panel='timeline';}
 mutate(()=>{selection=[addEvidence(project,c,boardId).id];selectedKind='card';if(!board)timelineUI.reveal(selection[0]);});
 if(board)focusNewBoardCards([c.id],{editTitle:true});
 else if(!workspaceLayout.isFocused)workspaceLayout.showRight();
 if(navigateFromSource)finishLocation();
}
function showInTimeline(id){
 const event=resolvedCard(project,id);
 if(event?.type!=='event'||event.attributes?.archived)return;
 rememberLocation();activeBoardId=event.boardId;mode='research';panel='timeline';selection=[id];selectedKind='card';
 timelineUI.reveal(id);renderAll();workspaceLayout.showRight();finishLocation();
}

async function createWorkspaceRecord(){const r=await form('Add evidence record',[{name:'title',label:'Title',required:true},{name:'type',label:'Type',value:'note',type:'select',options:CARD_TYPE_OPTIONS},{name:'text',label:'Content',type:'textarea'},{name:'place',label:'Board appearance',type:'select',options:[{value:'none',label:'Save record only'},{value:'board',label:'Also place on current board'}]}],'Create record');if(!r)return;const c=createTypedCard(r.type,120,120);c.title=r.title;c.text=r.text;let id;mutate(()=>{if(r.place==='board')id=addEvidence(project,c,activeBoardId).evidenceId;else id=addEvidenceRecord(project,c).id;},{render:false});panel='list';mode='research';workspaceLayout?.showRight();select(id,'evidence');renderAll();}
async function placeWorkspaceRecord(id){
 const owner=project;
 const r=await form('Place evidence on a board',[{name:'boardId',label:'Board',value:activeBoardId,type:'select',options:owner.boards.map(b=>({value:b.id,label:b.title}))}],'Place record');
 if(!r||owner!==project)return;
 const record=owner.evidence.find(item=>item.id===id);
 const size=await mediaPlacementSize(record);
 if(owner!==project||!owner.evidence.includes(record)||!owner.boards.some(board=>board.id===r.boardId))return;
 mutate(()=>fitNewMediaPlacement(reuseEvidence(owner,id,r.boardId,160,160),size));
 connectionReuse.offer(owner.id,r.boardId,[id]);
}

async function duplicateActiveBoard(){
 const owner=project,source=owner.boards.find(board=>board.id===activeBoardId);
 if(!source)return;
 const count=owner.connections.filter(edge=>edge.boardId===source.id).length;
 const result=await form('Duplicate board',[
  {name:'title',label:'New board name',value:source.title.slice(0,193)+' (copy)',required:true},
  {name:'connections',label:'Include connections ('+count+')',type:'checkbox',value:'yes',checked:true}
 ],'Duplicate board',fields=>{if(!fields.title.trim())throw Error('Enter a board name.');});
 if(!result||owner!==project||!owner.boards.includes(source))return;
 const candidate=clone(owner);
 const board=duplicateBoard(candidate,source.id,result.title,result.connections==='yes');
 validateProject(candidate);
 mutate(()=>{project=candidate;},{render:false});
 switchBoard(board.id);
}
async function editBoard(){
 const board=project.boards.find(b=>b.id===activeBoardId);const r=await form('Board settings',[{name:'title',label:'Board name',value:board.title,required:true},{name:'folderId',label:'Folder',type:'select',value:board.folderId||'',options:[{value:'',label:'No folder'},...project.folders.map(f=>({value:f.id,label:folderPath(f.id)}))]}]);if(r)mutate(()=>{board.title=r.title;board.folderId=r.folderId||null;});
}
async function editBoardGroupColors(){
 const board=project.boards.find(b=>b.id===activeBoardId);
 if(!board)return;
 const layer=$('#sections-layer'),theme=getComputedStyle(layer);
 const defaults={
  background:theme.getPropertyValue('--theme-group-fill').trim(),
  border:theme.getPropertyValue('--theme-group-border').trim(),
 };
 let colors={...defaults,...board.groupColors};
 const response=form('Group colors',[
  {name:'useDefaults',label:'Use theme colors',type:'checkbox',value:'theme',checked:!board.groupColors},
 ],'Apply');
 const useDefaults=$('#input-dialog form').elements.namedItem('useDefaults');
 const pickers=document.createElement('div');
 useDefaults.closest('label').after(pickers);
 function renderPickers(){
  const active=document.activeElement;
  const key=active.closest('[data-group-color]')?.dataset.groupColor;
  const label=active.getAttribute('aria-label');
  pickers.replaceChildren(...[['background','Group background'],['border','Group border']].map(([field,title])=>{
   const picker=connectionUI.colorPicker(title,colors[field],value=>{
    colors[field]=value;
    useDefaults.checked=false;
    applyBoardGroupColors(layer,colors);
    renderPickers();
   });
   picker.dataset.groupColor=field;
   return picker;
  }));
  if(key&&label)[...pickers.querySelectorAll('[data-group-color="'+key+'"] [aria-label]')]
   .find(control=>control.getAttribute('aria-label')===label)?.focus({preventScroll:true});
 }
 useDefaults.onchange=()=>{
  if(useDefaults.checked)colors={...defaults};
  applyBoardGroupColors(layer,useDefaults.checked?null:colors);
  renderPickers();
 };
 renderPickers();
 const result=await response;
 const current=project.boards.find(b=>b.id===board.id);
 if(activeBoardId===board.id)applyBoardGroupColors(layer,current?.groupColors);
 if(!result||!current||result.useDefaults&&!current.groupColors)return;
 if(!result.useDefaults&&colors.background===current.groupColors?.background&&colors.border===current.groupColors?.border)return;
 mutate(()=>{
  if(result.useDefaults)delete current.groupColors;
  else current.groupColors=colors;
 },{reviewViews:false});
}
async function newFolder(){
 const r=await form('Create folder',[{name:'title',label:'Folder name',required:true},{name:'parentId',label:'Parent folder',type:'select',options:[{value:'',label:'Top level'},...project.folders.map(f=>({value:f.id,label:folderPath(f.id)}))]}]);if(r)mutate(()=>project.folders.push({id:uid(),title:r.title,parentId:r.parentId||null}));
}
function undoWorkspace(){
 const before=project;
 project=history.undo(project);
 if(project===before)return;
 const existing=new Map(before.evidence.map(item=>[item.id,item]));
 const placements=new Set(before.cards.map(card=>card.id));
 const connections=new Set(before.connections.map(edge=>edge.id));
 const restored=project.evidence.some(item=>!existing.has(item.id)||(!item.attributes?.archived&&existing.get(item.id)?.attributes?.archived))||
  project.cards.some(card=>!placements.has(card.id))||project.connections.some(edge=>!connections.has(edge.id));
 if(restored)playDeskEvent('items.restore.succeeded');
 changed();renderAll();refreshAudioHistory();
}
function selectedNotebookCard(){notesWorkspace.excerpt();}

async function addBend(){
 const connection=selected();if(selectedKind!=='connection'||!connection)return;
 const a=endpointPosition(project,connection,'from'),b=endpointPosition(project,connection,'to');
 const r=await form('Manual bend',[{name:'x',label:'Board X',type:'number',value:Math.round(((connection.bends?.at(-1)?.x??connection.bend?.x??a.x)+b.x)/2)},{name:'y',label:'Board Y',type:'number',value:Math.round(((connection.bends?.at(-1)?.y??connection.bend?.y??a.y)+b.y)/2)}]);if(!r)return;
 const x=Number(r.x),y=Number(r.y);if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>100000||Math.abs(y)>100000){toast('Choose coordinates within the board limits.',true);return;}
 mutate(()=>{const points=connection.bends?.length?[...connection.bends]:connection.bend?[{...connection.bend}]:[];if(points.length>=20)throw Error('Connection limit: 20 bends.');points.push({x,y});connection.bends=points;connection.bend={...points[0]};overrideConnection(project,connection,'routing','manual');});
}


document.addEventListener('click',e=>{const b=e.target.closest('[data-story-order]');if(!b)return;const v=project.views[viewIndex],at=v.cardIds.indexOf(b.dataset.storyOrder),to=at+Number(b.dataset.direction);if(to<0||to>=v.cardIds.length)return;mutate(()=>{[v.cardIds[at],v.cardIds[to]]=[v.cardIds[to],v.cardIds[at]];});});
function viewBounds(v){return audienceBounds(audienceProjection(project,v.id));}

function recordAudio(purpose='research'){
 const narrationView=purpose==='narration'?project.views[viewIndex]:null;
 openAudioRecorder({desktop:window.desktop,getProject:()=>clone(project),purpose,onSaved:async result=>{
 projectPath=result.projectPath;isDraftProject=!!result.isDraft;
 const source={id:uid(),title:result.name,kind:'audio',asset:result.asset,description:'Recorded locally with microphone permission.',author:'',date:new Date().toISOString().slice(0,10),url:'',audioResearch:{duration:result.duration,markers:[]}};
 mutate(()=>{project.sources.push(source);if(narrationView){narrationView.narration={sourceId:source.id,start:0,end:result.duration,delay:0,volume:1,autoplay:false,approved:false};}else{const c=card('audio',200,180);c.title=source.title;c.sourceId=source.id;c.private=true;c.width=340;c.height=230;c.citations=[{sourceId:source.id,locator:'Original microphone recording'}];addEvidence(project,c,activeBoardId);selection=[c.id];selectedKind='card';mode='research';panel='board';}},{render:false});if(narrationView)renderAll();else focusNewBoardCards(selection);await persist();
 }});
}
function viewControls(v){
 const frame=v.frame||viewBounds(v);
 return '<div class="inspector-block"><h3>Saved composition</h3><p class="inspector-help">Board movement does not change this layout. Refresh deliberately after arranging the board.</p><button class="secondary wide" data-action="refresh-layout">Refresh layout from board</button><button class="secondary wide" data-action="frame-layout">Frame saved evidence</button><button class="secondary wide" data-action="frame-auto">Fit all evidence automatically</button><div class="frame-fields">'+['x','y','width','height'].map(k=>label('Frame '+k,input('frame-'+k,frame[k],'number'))).join('')+'</div>'+label('Transition',options('view-transition',v.transition||'fade',['cut','fade','slide','zoom']))+label('Animation duration (milliseconds)',input('view-duration',v.transitionDuration??350,'number'))+label('Reveal by',options('view-reveal-mode',v.revealMode||'card',[{value:'card',label:'Individual cards'},{value:'section',label:'Whole sections'}]))+label('Highlight',options('view-highlight',v.highlightId||'',[{value:'',label:'No highlight'},...allCards(project).filter(c=>v.cardIds.includes(c.id)&&!c.private).map(c=>({value:c.id,label:c.title}))]))+'<button class="secondary wide" data-action="export-audience" '+(exportingAudience?'disabled':'')+'>Export offline audience story…</button><button class="secondary wide" data-action="cancel-audience-export" '+(exportingAudience?'':'hidden')+'>Cancel audience export</button><button class="secondary wide" data-action="story-reset">Return preview to saved framing</button></div>'+narrationMarkup(project,v);
}
function hydrateBoardImages(){
 if(!projectPath)return;
 const identity=project.id,session=loadGeneration;
 const localMedia=new Set(project.sources.filter(source=>['image','video'].includes(source.kind)).map(source=>source.id));
 for(const sourceId of new Set(filteredCards({scope:'board'}).flatMap(c=>[...((['image','audio'].includes(c.type)||c.attributes?.mediaKind==='video')?[c.sourceId]:[]),c.attributes?.portraitSourceId,...(c.mediaAttachments||[]).map(a=>a.sourceId).filter(id=>localMedia.has(id))]).filter(id=>id&&(!assetCache.has(id)||assetCache.get(id)?.error)))){
 assetCache.set(sourceId,null);
 window.desktop.readAsset(sourceId).then(data=>{if(identity===project.id&&session===loadGeneration){assetCache.set(sourceId,data||{error:true});renderBoard();}}).catch(()=>{if(identity===project.id&&session===loadGeneration){assetCache.set(sourceId,{error:true});renderBoard();}});
 }
}

function safeSelectedCardId(){return selectedKind==='card'?selection[0]:null;}
function entityThumbnail(host,record){const source=project.sources.find(s=>s.id===entityImageSourceId(record));if(!source)return;host.classList.add('entity-image-preview');sourcePreviews.mount(host,source);}
function evidencePreview(host,record,sources){
 const portrait=record.type==='person';
 const source=portrait?sources.get(entityImageSourceId(record)):sources.get(record.sourceId)||sources.get(record.citations[0]?.sourceId);
 if(portrait){
  host.classList.add('evidence-portrait');
  const fit=mediaSettings(record);
  host.style.setProperty('--evidence-object-fit',fit.mode==='fill'?'cover':'contain');
  host.style.setProperty('--evidence-object-position',fit.x*100+'% '+fit.y*100+'%');
 }
 const label=portrait?'Portrait':source?.kind==='video'?'Video':source?.kind==='image'?'Image':'';
 if(label)host.dataset.evidencePreviewLabel=label;
 if(source){sourcePreviews.mount(host,source);return;}
 if(portrait){
  host.classList.add('evidence-initials');
  host.textContent=record.title.trim().split(/\s+/).slice(0,2).map(word=>Array.from(word)[0]||'').join('').toUpperCase()||'—';
  return;
 }
 host.textContent=record.text?.trim().slice(0,180)||record.type[0].toUpperCase()+record.type.slice(1);
}
async function finishEntityConnection(c){const p=project,from=resolvedCard(p,c.from),to=resolvedCard(p,c.to);if(from?.type!=='person'||to?.type!=='person'){mutate(()=>{p.connections.push(c);playDeskEvent('board.relationship.created');});select(c.id,'connection');return;}const r=await form('Connect entities',[{name:'type',label:'Relationship type (optional for board connection)',value:c.label||'Related to'},{name:'scope',label:'Save as',type:'select',options:[{value:'claim',label:'Shared relationship claim — available on every board'},{value:'board',label:'Board connection only'}]},{name:'certainty',label:'Certainty',type:'select',options:['unverified','confirmed','disputed']}],'Save connection');if(!r||project!==p)return;if(r.scope==='board'){c.label=r.type;mutate(()=>{p.connections.push(c);playDeskEvent('board.relationship.created');});select(c.id,'connection');return;}const claim=newClaim(from.evidenceId,to.evidenceId,{type:r.type,directed:true,certainty:r.certainty});const candidate=clone(p);addClaim(candidate,claim);const edge={...c,claimId:claim.id,label:'',notes:'',citations:[],arrow:false,hierarchy:/^reports[ -]to$/i.test(claim.type)};candidate.connections.push(edge);validateProject(candidate);mutate(()=>{addClaim(p,claim);p.connections.push(edge);playDeskEvent('board.relationship.created');});select(edge.id,'connection');}
function selected(){return selectedKind==='evidence'?project.evidence.find(e=>e.id===selection[0]):selectedKind==='claim'?project.relationshipClaims?.find(c=>c.id===selection[0]):selectedKind==='card'?resolvedCard(project,selection[0]):selectedKind==='connection'?project.connections.find(c=>c.id===selection[0]):selectedKind==='section'?project.sections.find(c=>c.id===selection[0]):selectedKind==='junction'?junctions(project).find(c=>c.id===selection[0]):project.sources.find(c=>c.id===selection[0]);}
function syncMediaViewer(){if(selectedKind==='card'&&selection.length===1&&mediaViewer.isOpen){const c=resolvedCard(project,selection[0]),source=project.sources.find(s=>s.id===(entityImageSourceId(c)||c?.sourceId));if(viewerKind(source)&&mediaViewer.currentSourceId!==source.id){pauseBoardYouTube();run(()=>mediaViewer.show(source,{focus:false}));}}}
let recentBranchSelection={};
function select(id,kind='card',multi=false){boardInspection?.close();if(kind==='connection'&&selectedKind!=='connection')recentBranchSelection={board:activeBoardId,project:project.id,ids:['card','board-items'].includes(selectedKind)&&selection.length>1?[...selection]:[]};bulkBranchIds=[];bulkClaimId='';if(multi&&['card','connection'].includes(kind)&&selectedKind===kind){selection=selection.includes(id)?selection.filter(x=>x!==id):[...selection,id];}else selection=id?[id]:[];selectedKind=kind;if(!rankedSelecting)rankedNavigation.syncSelection(selection.length===1?selection[0]:null);gumshoe.refreshContext();if(kind==='source')mediaViewer.hide();renderBoard();renderInspector();renderList();timelineUI.updateSelection();if(kind==='source')sourceLibrary.selectionChanged();syncMediaViewer();}
function filteredCards({scope=panel==='list'&&tagUI.filter.scope==='project'?'project':'board'}={}){
 tagUI.sync();
 syncClassificationFilter(tagUI.filter);
 const sources=panel==='list'&&search?new Map(project.sources.map(source=>[source.id,source.title])):null;
 return evidenceRows(project,activeBoardId,scope).filter(c=>{
  if((panel!=='list'&&c.attributes?.archived)||!tagUI.match(c,{placementScope:scope==='board'&&panel==='board'})||
    !matchesRecordFields(project,c,'evidence',tagUI.filter)||(scope!=='project'&&!peopleUI.matches(c)))return false;
  if(!search)return true;
  const references=sources?[sources.get(c.sourceId),...c.citations.flatMap(cite=>[sources.get(cite.sourceId),evidenceCitationLabel(cite)])]:[];
  return [c.title,c.text,c.attributes?.aliases,c.attributes?.role,entityKind(c),...evidenceTags(project,c).map(tag=>tag.name),
    ...(scope==='board'&&panel==='board'?cardTags(project,c).map(tag=>tag.name):[]),...references].join(' ').toLowerCase().includes(search);
 });
}

function visibleBoardCards(){
 return filteredCards({scope:'board'}).filter(card=>!project.sections.some(section=>section.id===card.sectionId&&section.collapsed));
}

function selectAllBoardCards(){
 if(deskOpen||mode!=='research'||panel!=='board')return;
 selection=visibleBoardCards().map(card=>card.id);
 selectedKind='card';
 bulkClaimId='';bulkBranchIds=[];recentBranchSelection=null;
 renderAll();
}

function boardFilterTotal(){
 return evidenceRows(project,activeBoardId,'board').filter(card=>!card.attributes?.archived&&!project.sections.some(section=>section.id===card.sectionId&&section.collapsed)).length;
}
function renderBoardEvidenceFilters(){
 const onBoard=mode==='research'&&panel==='board';
 const onEvidence=mode==='research'&&panel==='list'&&(!personEvidence.focused()||draftEvidenceLocation?.evidenceId===selection[0]);
 const evidencePopover=$('#evidence-filters-panel:popover-open');
 if(!onEvidence&&evidencePopover)evidencePopover.hidePopover();
 tagUI.filters(onBoard?visibleBoardCards():[],onBoard||onEvidence,{placementScope:onBoard,total:onBoard?boardFilterTotal():0});
}
function updateBoardToolbar(){
 const onBoard=mode==='research'&&panel==='board';
 const board=project.boards.find(board=>board.id===activeBoardId);
 boardToolbar.update(onBoard,onBoard?tagUI.entries({placementScope:true}).length:0,board?.arrangement?.mode||'freeform');
 $('#board-toggle-card-colors')?.setAttribute('aria-checked',String(board?.cardColorTheme==='index-tabs'));
}
function arrangeBoard(layout, root=safeSelectedCardId()){
 const board=project.boards.find(board=>board.id===activeBoardId);
 const plan=planBoardLayout(project,activeBoardId,layout,root);
 if(!plan||(!board.arrangement&&layout==='freeform'))return;
 const rearranged=plan.some(({item,x,y})=>item.x!==x||item.y!==y);
 mutate(()=>applyBoardLayout(project,board,layout,plan));
 if(rearranged)playDeskEvent('board.layout.rearranged');
 fitBoard({includeCollapsed:true});
}
function renderAll(){clearConnectedFit();boardInspection?.close();boardMotion?.cancel();gumshoe.refreshContext();
 if(connectionOptimizePreview&&(connectionOptimizePreview.project!==project||connectionOptimizePreview.boardId!==activeBoardId||mode!=='research'||panel!=='board'))closeOptimizer(false);
 if(!project.boards.some(board=>board.id===activeBoardId)){
  activeBoardId=project.boards[0].id;selection=[];
 }
 document.body.classList.toggle('evidence-workspace-open',mode==='research'&&panel==='list'&&!personEvidence.focused());
 workspaceLayout?.update();
 if(mode!=='research'||panel!=='board')pauseBoardYouTube();
 initializeTags(project);peopleUI.render(mode==='research'&&panel==='board');renderBoardEvidenceFilters();tagUI.render();
 updateBoardToolbar();
 $('#project-title').textContent=project.title;$('#source-count').textContent=project.sources.filter(s=>!s.privateNoteId&&!s.archived).length;updateSave();$('#undo').disabled=!history.past.length;$('#redo').disabled=!history.future.length;
 $('#research-nav').classList.toggle('hidden',mode==='story');$('#story-nav').classList.toggle('hidden',mode!=='story');$$('[data-mode]').forEach(b=>{const active=b.dataset.mode===mode;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
 $('#story-header-actions').classList.toggle('hidden',mode!=='story');
 const onBoard=mode==='research'&&panel==='board';
 $('#main').classList.toggle('board-workspace',onBoard);
 $('#board-header-navigation').hidden=!onBoard;
 $('#notebook-header-actions').hidden=mode!=='research'||panel!=='notebook';
 $('#board-cover').hidden=mode!=='research'||panel!=='board';
 $('#evidence-header-options').hidden=mode!=='research';
 if(['claims','relationships','timeline','research'].includes(panel))$('#analysis-navigation').open=true;
 $('#board-tools').classList.toggle('hidden',mode==='story');for(const id of ['connect','fit','select-all-board','optimize-connections','board-spacing','board-selection-actions','ranked-browse'])$('#'+id).classList.toggle('hidden',panel!=='board');
 if(panel!=='preview'){sourceAbort?.abort();sourceAbort=null;sourceCleanup?.();sourceCleanup=null;}
 renderBoards();researchUI.render();updateNavigationButtons();bookmarksUI.render();folderUI.render();
 const names={'watson-drafts':['Watson Drafts',''],claims:['Claims','Review assertions, citations and open questions.'],relationships:['Relationships','Manage shared claims, competing accounts and their evidence.'],research:['Research alerts','Review changes from board-linked watches.'],'research-hub':['Research',''],preview:['Inspect the source.','Read in context, then return to the evidence.'],timeline:['Timeline',''],board:[project.boards.find(board=>board.id===activeBoardId)?.title||'Evidence board',''],sources:['Sources','Keep original sources and precise citations together.'],notebook:['Notebook','Private observations, research questions, and next steps.'],list:['Evidence','A searchable, keyboard-accessible view of your investigation.']};
 $('#breadcrumb').textContent=mode==='story'?'STORY / CHAPTERS':'RESEARCH / '+panel.toUpperCase();
 $('#panel-title').textContent=mode==='story'?'Frame the story.':names[panel][0];$('#panel-subtitle').textContent=mode==='story'?'Guide your audience through the evidence, one view at a time.':names[panel][1];
 const focusedEntity=panel==='list'?personEvidence.focused():null;
 if(mode==='research'&&focusedEntity){$('#breadcrumb').textContent='RESEARCH / EVIDENCE / '+focusedEntity.title.toUpperCase();$('#panel-title').textContent='Associated evidence';$('#panel-subtitle').textContent='Explicitly linked to '+focusedEntity.title+' · include relationship evidence when needed.';}
 for(const key of ['board','sources','notebook','list','timeline','preview','story','research','research-hub','relationships','claims','watson-drafts'])$('#'+key+'-panel').classList.toggle('hidden',mode==='story'?key!=='story':key!==panel);
 document.body.classList.toggle('watson-drafts-open',!deskOpen&&mode==='research'&&panel==='watson-drafts');
 const inResearchHub=!deskOpen&&mode==='research'&&panel==='research-hub';
 const wasInResearchHub=document.body.classList.toggle('research-hub-open',inResearchHub);
 if(!wasInResearchHub&&resumeWatsonAfterJob){
  const resume=resumeWatsonAfterJob;resumeWatsonAfterJob=null;
  if(!deskOpen)resume();
 }
 if(webCompanion&&!sharedBrowserServices){
  if(inResearchHub&&!webResearchPaneOpen)webResearch?.open();
  else if(inResearchHub)webResearch?.refresh();
  webResearchPaneOpen=inResearchHub;
 }else gumshoeJobs.onWorkspaceRender();
 if(mode==='research'&&panel==='claims')investigations.render(selectedKind==='investigation-claim'?selection[0]:null);
 renderTimeline();
 $$('[data-panel]').forEach(b=>{const active=b.dataset.panel===panel;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 $('#section-nav').innerHTML=project.sections.filter(s=>s.boardId===activeBoardId).map(s=>'<button class="section-link" data-jump="'+s.id+'"><span>▱</span>'+esc(s.title)+'<small>'+project.cards.filter(c=>c.sectionId===s.id).length+'</small></button>').join('')||'<p class="nav-empty">Group related evidence into sections.</p>';
 notesWorkspace.render();notebookUI.render();
 renderBoard();renderSources();renderList();renderChapters();renderStory();renderInspector();hydrateBoardImages();
 investigationStarter.render();
 evidenceTray.render();
 connectionReuse.render();
 workspaceAlerts?.update();
}
let controlZoom=null,zoomControlsFrame=0;
function transformWorld(){if(controlZoom!==viewport.zoom&&!zoomControlsFrame)zoomControlsFrame=requestAnimationFrame(()=>{zoomControlsFrame=0;renderBoard();});boardNavigation?.schedule();$('#viewport').scrollLeft=0;$('#viewport').scrollTop=0;$('#world').style.transform='translate('+viewport.x+'px,'+viewport.y+'px) scale('+viewport.zoom+')';$('#zoom-label').textContent=(viewport.zoom<.0001?(viewport.zoom*100).toPrecision(2):viewport.zoom<.01?(viewport.zoom*100).toFixed(2):Math.round(viewport.zoom*100))+'%';}
function visibleGeometry(c){
 const section=project.sections.find(s=>s.id===c.sectionId&&s.collapsed&&s.id!==rankedNavigation.group);
 if(section)return {...section,width:Math.min(section.width,300),height:68};
 const position=connectionOptimizePreview?.boardId===activeBoardId&&connectionOptimizePreview.moves?.[c.id];
 return position?{...c,...position}:c;
}
let bulkSources=new Set(),bulkTargets=new Set(),bulkBranchIds=[],bulkClaimId='',selectionSidesCount=0;
const bulkMenu=document.createElement('div');
bulkMenu.id='bulk-selection-menu';
bulkMenu.setAttribute('popover','auto');
bulkMenu.innerHTML='<button type="button" data-bulk-action="connect">Connect… <kbd>C</kbd></button><button type="button" data-bulk-action="claim">Create claim…</button>';
document.body.append(bulkMenu);
bulkMenu.addEventListener('click',event=>{
 const action=event.target.closest('[data-bulk-action]')?.dataset.bulkAction;
 if(!action)return;
 if(bulkMenu.matches(':popover-open'))bulkMenu.hidePopover();
 run(()=>openBulkDialog(action==='claim'));
});
function openBulkMenu(x,y){
 bulkMenu.showPopover();
 bulkMenu.style.left=Math.max(0,Math.min(x,innerWidth-bulkMenu.offsetWidth))+'px';
 bulkMenu.style.top=Math.max(0,Math.min(y,innerHeight-bulkMenu.offsetHeight))+'px';
 bulkMenu.querySelector('button').focus();
}
function updateBulkSelection(){
 const active=mode==='research'&&panel==='board';
 selectionSidesCount=active?selectionSides(project,activeBoardId,selectedKind,selection).length:0;
 const hasClaims=active&&(project.bulkRelationshipClaims||[]).some(claim=>claim.boardId===activeBoardId);
 $('#board-bulk-claims').hidden=focusBulkClaims.hidden=!hasClaims;
}
function toggleBulkItem(item){
 const id=item.dataset.card||item.dataset.selectSection||item.dataset.jump;
 const sections=new Set(project.sections.map(section=>section.id));
 const current=['card','section','board-items'].includes(selectedKind)?selection:[];
 bulkBranchIds=[];bulkClaimId='';
 selection=current.includes(id)?current.filter(key=>key!==id):[...current,id];
 const count=selection.filter(key=>sections.has(key)).length;
 selectedKind=count?(selection.length===1?'section':'board-items'):'card';
 renderBoard();renderInspector();renderList();timelineUI.updateSelection();
 (item.dataset.jump?item:item.dataset.card?$('[data-card="'+id+'"]'):$('[data-select-section="'+id+'"]'))?.focus({preventScroll:true});
}
async function openBulkDialog(claimOnly,explicitSides){
 if(document.querySelector('dialog[open]'))return;
 const current=project, boardId=activeBoardId;
 const sides=explicitSides||selectionSides(current,boardId,selectedKind,selection);
 if(!sides.length)return;
 const opener=document.activeElement;
 const sectionId=opener?.dataset.selectSection;
 const options=await chooseBulkRelationships(current,boardId,{
   sides,claimOnly,title:id=>resolvedCard(current,id)?.title||'Untitled',
   mark:(from,to)=>{bulkSources=new Set(from);bulkTargets=new Set(to);renderBoard();}
 });
 if(current!==project||boardId!==activeBoardId)return;
 if(!options){
   const heading=sectionId&&$('[data-select-section="'+sectionId+'"]');
   (heading||opener)?.focus({preventScroll:true});
   return;
 }
 const candidate=clone(project);
 const added=saveBulkRelationships(candidate,boardId,options);
 validateProject(candidate);
 mutate(()=>{project=candidate;},{render:false});
 if(added.length)playDeskEvent('board.relationship.created');
 if(options.claim)showBulkClaims(candidate.bulkRelationshipClaims.at(-1).id);
 else if(added.length===1)select(added[0].id,'connection');
 else{bulkBranchIds=added.map(edge=>edge.id);bulkClaimId='';selectedKind='connection';selection=[];workspaceLayout.showRight();}
 renderAll();
 toast(options.claim?'Claim saved. Undo is available.':added.length+' connections saved. Undo is available.');
}
function renderBulkBranches(svg,make,appearanceProject,edges,cards){
 if(!edges.some(edge=>edge.bulkBatchId))return new Set();
 const boxes=new Map(cards.map(card=>[card.id,card]));
 const groups=bundledConnections(appearanceProject,edges.filter(edge=>boxes.has(edge.from)&&boxes.has(edge.to))
   .map(edge=>effectiveConnection(appearanceProject,edge)),id=>boxes.get(id));
 const bundled=new Set();
 for(const group of groups){
   const first=group[0];
   const branch=branchGeometry({...first,branches:{from:group.slice(1).map(edge=>edge.from),to:[]}},
     (end,id)=>anchor(boxes.get(id),first[end+'Anchor']));
   const trunk=make('g',{'data-bulk-trunk':first.id,role:'button',tabindex:0,'aria-label':group.length+' '+first.label+' connections'});
   trunk.append(make('path',{d:branch.path,class:'connection-hit',stroke:'transparent','stroke-width':16/viewport.zoom,fill:'none'}));
   const highlighted=group.every(edge=>bulkBranchIds.includes(edge.id));
   const dash=first.certainty==='confirmed'?'':first.certainty==='unverified'||first.style==='dashed'?'7 5':first.style==='dotted'?'1 6':'';
   trunk.append(make('path',{d:branch.path,class:'connection-line',stroke:highlighted?'var(--accent)':first.color,'stroke-width':first.width,
     'stroke-dasharray':dash,'stroke-linecap':'round',fill:'none'}));
   const point=branch.sides.to[0];
   const arrow=make('path',{d:'M 0 0 L -12 -5 L -12 5 Z',fill:highlighted?'var(--accent)':first.color,transform:'translate('+point.x+' '+point.y+') rotate('+(point.angle*180/Math.PI)+')',class:'connection-line'});
   trunk.append(arrow);
   svg.append(trunk);
   renderConnectionLabels(trunk,first,branchLabelPoint(first,branch.center),null,branch);
   trunk.dataset.bulkMembers=group.map(edge=>edge.id).join(' ');
   for(const [index,edge] of group.entries()){
     bundled.add(edge.id);
     const spoke=branch.sides.from[index];
     const item=make('g',{'data-connection':edge.id,'data-bulk-spoke':'',tabindex:0,role:'button','aria-label':boxes.get(edge.from).title+' '+edge.label+' '+boxes.get(edge.to).title});
     if(selection.includes(edge.id))item.append(make('path',{d:spoke.path,class:'connection-line',stroke:'var(--accent)','stroke-width':edge.width+2,fill:'none'}));
     item.dataset.connectionRoute=[spoke.pathFromSplit,branch.trunkPath,point.pathFromSplit].join(' ');
     item.append(make('path',{d:spoke.path,class:'connection-hit',stroke:'transparent','stroke-width':16/viewport.zoom,fill:'none'}));
     svg.append(item);
   }
 }
 return bundled;
}
function openBulkBranch(id){
 const trunk=$('[data-bulk-trunk="'+id+'"]');
 if(!trunk)return;
 bulkBranchIds=trunk.dataset.bulkMembers.split(' ');
 bulkClaimId='';selectedKind='connection';selection=[];
 workspaceLayout.showRight();renderBoard();renderInspector();
 $('#inspector [data-inspect-connection]')?.focus();
}
function openBulkClaimOnBoard(id,boardId){
 switchBoard(boardId);
 showBulkClaims(id);
}
function showBulkClaims(id){
 bulkClaimId=id;bulkBranchIds=[];selection=[];
 workspaceLayout.showRight();renderBoard();renderInspector();
 $('#inspector [data-bulk-claim-focus]')?.focus();
}
function appendSupportingClaims(host,ids){
 const edgeIds=[ids].flat();
 const claims=(project.bulkRelationshipClaims||[]).filter(claim=>claim.links.some(link=>edgeIds.includes(link.id)));
 if(!claims.length)return;
 const section=document.createElement('section');
 section.className='inspector-block';
 section.innerHTML='<h3>Supporting claims</h3>'+claims.map(claim=>'<button type="button" class="relationship-link" data-open-bulk-claim="'+claim.id+'">'+esc(claim.statement)+(claim.links.some(link=>edgeIds.includes(link.id)&&!claimLinkMatches(project,claim,link,project.connections.find(edge=>edge.id===link.id)))?' · Review connection':'')+'</button>').join('');
 section.onclick=event=>{const id=event.target.dataset.openBulkClaim;if(id)showBulkClaims(id);};
 host.append(section);
}
function renderBulkInspector(){
 if(mode!=='research'||panel!=='board')return false;
 const host=$('#inspector');
 if(bulkBranchIds.length){
   const edges=project.connections.filter(edge=>edge.boardId===activeBoardId&&bulkBranchIds.includes(edge.id));
   if(!edges.length){bulkBranchIds=[];return false;}
   host.innerHTML='<div class="inspector-title">'+edges.length+' connections</div>'+edges.map(edge=>
     '<button class="relationship-link" data-inspect-connection="'+edge.id+'">'+esc(resolvedCard(project,edge.from)?.title||'Free endpoint')+
     (effectiveConnection(project,edge).arrow?' → ':' ↔ ')+esc(resolvedCard(project,edge.to)?.title||'Free endpoint')+'</button>').join('');
   appendSupportingClaims(host,edges.map(edge=>edge.id));
   return true;
 }
 if(!bulkClaimId)return false;
 const claims=(project.bulkRelationshipClaims||[]).filter(claim=>claim.boardId===activeBoardId);
 const claim=claims.find(claim=>claim.id===bulkClaimId);
 if(!claim&&bulkClaimId!=='*'){bulkClaimId='';return false;}
 if(!claim){
   host.innerHTML='<div class="inspector-title" tabindex="-1" data-bulk-claim-focus>Bulk relationship claims</div>'+
     (claims.map(claim=>'<button class="relationship-link" data-open-bulk-claim="'+claim.id+'">'+esc(claim.statement)+'</button>').join('')||'<p>No claims on this board.</p>');
   for(const button of host.querySelectorAll('[data-open-bulk-claim]'))button.onclick=()=>showBulkClaims(button.dataset.openBulkClaim);
   return true;
 }
 const source=project.sources.find(source=>source.id===claim.sourceId);
 const linked=project.connections.filter(edge=>claim.links.some(link=>link.id===edge.id));
 const needsReview=claim.links.some(link=>!claimLinkMatches(project,claim,link,linked.find(edge=>edge.id===link.id)));
 host.innerHTML='<div class="inspector-title" tabindex="-1" data-bulk-claim-focus>Relationship claim</div>'+
   '<h3>'+esc(claim.label)+'</h3><p>'+esc(claim.statement)+'</p><p>'+esc(claim.subjects.join(', '))+'</p>'+
   '<p>'+esc(claim.certainty)+(claim.period?' · '+esc(claim.period):'')+'</p>'+
   (source?'<button class="relationship-link" data-open-citation="'+source.id+'" data-page="1">'+esc(source.title)+'</button><p>'+esc(claim.locator)+'</p>':'')+
   (needsReview?'<p role="status">Connections changed since this claim was saved. Review whether the source still supports them.</p>':'')+
   (claim.links.length?'<h3>'+claim.links.length+' saved pairings · '+linked.length+' linked connections</h3>':'')+linked.map(edge=>'<button class="relationship-link" data-inspect-connection="'+edge.id+'">'+
     esc((resolvedCard(project,edge.from)?.title||'Free endpoint')+' '+effectiveConnection(project,edge).label+' '+(resolvedCard(project,edge.to)?.title||'Free endpoint'))+'</button>').join('')+
   '<button type="button" data-all-bulk-claims>All bulk claims</button> <button type="button" data-edit-bulk-claim>Edit claim…</button> <button type="button" class="danger-text" data-remove-bulk-claim>Delete claim</button>';
 host.querySelector('[data-all-bulk-claims]').onclick=()=>showBulkClaims('*');
 host.querySelector('[data-edit-bulk-claim]').onclick=()=>run(async()=>{
   const current=project;
   const updated=await form('Edit bulk relationship claim',[
     {name:'statement',label:'Statement',value:claim.statement,type:'textarea'},
     {name:'certainty',label:'Certainty',value:claim.certainty,type:'select',options:CLAIM_CERTAINTIES},
     {name:'period',label:'Date or period',value:claim.period},
     {name:'sourceId',label:'Source',type:'select',value:claim.sourceId,
       options:[{value:'',label:'No source selected'},...current.sources.filter(source=>!source.privateNoteId).map(source=>({value:source.id,label:source.title}))]},
     {name:'locator',label:'Source locator',value:claim.locator,max:2000}
   ],'Save claim',result=>{if(!result.statement.trim())throw Error('Enter a claim statement.');});
   if(updated&&current===project)mutate(()=>Object.assign(claim,updated,{statement:updated.statement.trim()}));
 });
 host.querySelector('[data-remove-bulk-claim]').onclick=()=>{mutate(()=>{project.bulkRelationshipClaims=project.bulkRelationshipClaims.filter(record=>record.id!==claim.id);bulkClaimId='*';});};
 return true;
}

let connectionPreview=null,anchorHoverId='',connectionOptimizePreview=null;
const optimizerPanel=document.createElement('section');
optimizerPanel.id='connection-optimizer-preview';
optimizerPanel.popover='manual';
optimizerPanel.setAttribute('aria-label','Connection optimization preview');
optimizerPanel.innerHTML='<p role="status"></p><button type="button" data-optimizer-cancel>Cancel</button><button type="button" data-optimizer-apply class="primary">Apply optimization</button>';
document.body.append(optimizerPanel);

function closeOptimizer(redraw=true){
 if(!connectionOptimizePreview)return;
 connectionOptimizePreview=null;
 if(optimizerPanel.matches(':popover-open'))optimizerPanel.hidePopover();
 if(redraw)renderBoard();
}
optimizerPanel.querySelector('[data-optimizer-cancel]').onclick=()=>closeOptimizer();
optimizerPanel.querySelector('[data-optimizer-apply]').onclick=()=>{
 const plan=connectionOptimizePreview;
 if(!plan)return;
 if(plan.project!==project||plan.boardId!==activeBoardId||plan.signature!==optimizationSignature(project,activeBoardId)){
  closeOptimizer();toast('The board changed. Preview the optimization again.',true);return;
 }
 const board=project.boards.find(board=>board.id===activeBoardId);
 connectionOptimizePreview=null;
 optimizerPanel.hidePopover();
 mutate(()=>{
  for(const card of project.cards)if(plan.moves[card.id])Object.assign(card,plan.moves[card.id]);
  for(const edge of project.connections)if(plan.anchors[edge.id])Object.assign(edge,plan.anchors[edge.id]);
  board.connectionOptimization={signature:optimizationSignature(project,activeBoardId),routes:plan.routes};
 });
 toast('Connection optimization applied.');
};

async function changeBoardSpacing(){
 const original=project,board=project.boards.find(board=>board.id===activeBoardId);
 if(!board)return;
 const result=await form('Board spacing',[{name:'spacing',label:'Spacing for board layouts and connection optimization',type:'select',value:board.spacing||'comfortable',
  options:Object.entries(boardSpacing).map(([value,gap])=>({value,label:value[0].toUpperCase()+value.slice(1)+' · '+gap}))}],'Save spacing');
 if(result&&original===project&&board.id===activeBoardId)mutate(()=>board.spacing=result.spacing);
}

function measureConnectionGeometry(edges,visible,inScope){
 const rendered=[];
 for(const row of $$('#connections-layer > [data-connection]')){
  const edge=edges.get(row.dataset.connection);
  const path=row.querySelector('path.connection-line');
  if(!edge||!path)continue;
  const distance=path.getTotalLength();
  if(!distance)continue;
  const samples=Math.max(2,Math.min(64,Math.ceil(distance/16)));
  const points=Array.from({length:samples+1},(_,i)=>{
   const {x,y}=path.getPointAtLength(distance*i/samples);
   return {x,y};
  });
  const text=row.querySelector('[data-connection-label=center]');
  const labelBox=text?.getBBox(),background=text?.previousElementSibling?.matches('.connection-label-background')?text.previousElementSibling.getBBox():null;
  const label=labelBox?.width?{x:labelBox.x+labelBox.width/2,y:Number(text.getAttribute('y'))-(edge.labelSize||12)*.34,
   width:(background?.width??labelBox.width)+8,height:(background?.height??labelBox.height)+8}:null;
  const labels=[...row.querySelectorAll('[data-connection-label]')].flatMap(node=>{
   const pill=node.previousElementSibling?.matches('.connection-label-background')?node.previousElementSibling:node;
   const box=pill.getBBox();
   if(!box.width)return [];
   const transforms=node.parentNode===row?null:node.parentNode.transform.baseVal;
   const transform=transforms?.numberOfItems?transforms.getItem(0).matrix:null;
   return [{x:box.x+box.width/2+(transform?.e||0),y:box.y+box.height/2+(transform?.f||0),width:box.width+8,height:box.height+8}];
  });
  const selected=inScope(edge);
  rendered.push({id:edge.id,from:edge.from,to:edge.to,fromAnchor:edge.fromAnchor,toAnchor:edge.toAnchor,points,label,labels,selected,endpointIds:connectionIds(edge),pinRadius:connectionPinRadius(edge)/viewport.zoom,
   eligible:selected&&visible.has(edge.from)&&visible.has(edge.to)&&!isBranched(edge)&&!edge.fromDetail&&!edge.toDetail&&!edge.bend&&!edge.bends?.length&&!['manual','direct'].includes(edge.routing)});
 }
 return rendered;
}

async function optimizeBoardConnections(){
 closeOptimizer();
 const original=project,boardId=activeBoardId;
 const selectedIds=new Set(selection);
 const selectionKind=selectedKind;
 const canScope=selectedIds.size>0&&['card','board-items','connection'].includes(selectionKind);
 const scope=await form('Optimize connections',[{name:'scope',label:'Connections to optimize',type:'select',value:canScope?'selection':'board',options:[
  {value:'board',label:'Current board'},...(canScope?[{value:'selection',label:'Current selection'}]:[])
 ]}],'Preview optimization');
 if(!scope||project!==original||boardId!==activeBoardId||mode!=='research'||panel!=='board')return;
 const cards=visibleBoardCards();
 const obstacles=cards.concat(project.sections.filter(section=>section.boardId===boardId&&section.collapsed)
  .map(section=>({...section,width:Math.min(300,section.width),height:68})));
 const visible=new Set(cards.map(card=>card.id));
 const edges=new Map(project.connections.filter(edge=>edge.boardId===boardId).map(edge=>[edge.id,effectiveConnection(project,edge)]));
 const inScope=edge=>scope.scope==='board'||(selectionKind==='connection'?selectedIds.has(edge.id):connectionIds(edge).some(id=>selectedIds.has(id)));
 const rendered=measureConnectionGeometry(edges,visible,inScope);
 const initialClearance=measureConnectionClearance(obstacles,rendered);
 // The planner can reposition center labels. Validate every drawn label after preview rendering.
 for(const edge of rendered)edge.labels=null;
 const signature=optimizationSignature(project,boardId);
 const board=project.boards.find(board=>board.id===boardId);
 const eligible=new Set(rendered.filter(edge=>edge.eligible).map(edge=>edge.id));
 const fixed=new Set([...edges.values()].filter(edge=>!eligible.has(edge.id)).flatMap(connectionIds));
 const candidates=new Set(rendered.filter(edge=>edge.selected).flatMap(edge=>[edge.from,edge.to]));
 const movable=new Set(cards.filter(card=>!fixed.has(card.id)&&(scope.scope==='board'?rendered.length>0:candidates.has(card.id))&&
  (scope.scope==='board'||selectionKind==='connection'||selectedIds.has(card.id))).map(card=>card.id));
 const plan=planBoardConnections(obstacles,rendered,{movable,gap:boardSpacing[board.spacing],sections:project.sections});
 const cardCount=Object.keys(plan.moves).length,routeCount=Object.keys(plan.routes).length;
 if(!cardCount&&!routeCount){
  toast(plan.conflicts?'No improvement found. '+plan.conflicts+' clearance '+(plan.conflicts===1?'conflict remains.':'conflicts remain.'):
   'No clearer layout found within the optimization budget.');return;
 }
 const saved=board.connectionOptimization;
 const routes=saved?.signature===signature?{...saved.routes}:{};
 const anchors={};
 for(const [id,{anchors:pinSides,...route}] of Object.entries(plan.routes)){
  routes[id]={...routes[id],...route};
  const edge=edges.get(id);
  if(pinSides&&(pinSides.fromAnchor!==edge.fromAnchor||pinSides.toAnchor!==edge.toAnchor))anchors[id]=pinSides;
 }
 connectionOptimizePreview={project,boardId,signature,moves:plan.moves,routes,anchors};
 renderBoard();
 const clearance=measureConnectionClearance(obstacles.map(visibleGeometry),measureConnectionGeometry(edges,visible,inScope));
 if(clearance&&initialClearance&&(clearance.cardOverlaps>initialClearance.cardOverlaps||clearance.cardOverlaps===initialClearance.cardOverlaps&&clearance.conflicts>initialClearance.conflicts)){
  closeOptimizer();toast('No layout improved the drawn connections and labels without adding clearance conflicts.');return;
 }
 const conflicts=clearance?.conflicts??null;
 const pinCount=Object.keys(anchors).length;
 const summary='Previewing '+cardCount+' card '+(cardCount===1?'move':'moves')+', '+routeCount+' '+(routeCount===1?'route':'routes')+
  ', and '+pinCount+' '+(pinCount===1?'connection with moved pins.':'connections with moved pins.');
 optimizerPanel.querySelector('[role=status]').textContent=summary+(conflicts===null?' Clearance check reached its time limit.':
  conflicts?' '+conflicts+' clearance '+(conflicts===1?'conflict remains.':'conflicts remain.'):' No clearance conflicts detected.')+
  (clearance?.cardOverlaps?' '+clearance.cardOverlaps+' overlapping card '+(clearance.cardOverlaps===1?'pair.':'pairs.'):'');
 optimizerPanel.showPopover();
 optimizerPanel.querySelector('[data-optimizer-apply]').focus();
}

function applyBoardGroupColors(layer,colors){
 layer.toggleAttribute('data-custom-group-colors',Boolean(colors));
 for(const [property,value] of [['--board-group-fill',colors?.background],['--board-group-border',colors?.border]]){
  if(value)layer.style.setProperty(property,value);
  else layer.style.removeProperty(property);
 }
}
function renderBoard(){
 renderBoardBreadcrumb();
 renderGumshoePreview();
 if(zoomControlsFrame){cancelAnimationFrame(zoomControlsFrame);zoomControlsFrame=0;}controlZoom=viewport.zoom;
 const appearanceProject=connectionPreview||project;
 updateBulkSelection();
 renderConnectionLegend(appearanceProject);
 const previousCardIds=new Set([...document.querySelectorAll('[data-card]')].map(n=>n.dataset.card));
 const sectionsLayer=$('#sections-layer');
 const colors=project.boards.find(board=>board.id===activeBoardId)?.groupColors;
 applyBoardGroupColors(sectionsLayer,colors);
 const previousSections=new Map([...sectionsLayer.querySelectorAll(':scope > [data-section]')].map(n=>[n.dataset.section,{width:n.style.width,height:n.style.height}]));
 transformWorld();
 sectionsLayer.innerHTML=project.sections.filter(s=>s.boardId===activeBoardId).map(s=>'<div class="board-section '+(s.collapsed?'collapsed':'')+(selection.includes(s.id)?' selected':'')+'" data-section="'+s.id+'" style="left:'+s.x+'px;top:'+s.y+'px;width:'+(s.collapsed?Math.min(s.width,300):s.width)+'px;height:'+(s.collapsed?68:s.height)+'px"><div class="section-heading"><span class="section-grip" aria-hidden="true">&#x283f;</span><button data-toggle-section="'+s.id+'" aria-label="'+(s.collapsed?'Expand ':'Collapse ')+esc(s.title)+'">'+(s.collapsed?'▸':'▾')+'</button><button data-select-section="'+s.id+'">'+esc(s.title)+' <small>'+project.cards.filter(c=>c.sectionId===s.id).length+'</small></button><button type="button" draggable="true" data-section-connect="'+s.id+'" aria-label="Connect '+esc(s.title)+'">↗</button></div>'+(!s.collapsed?'<div class="section-resize" data-section-resize="'+s.id+'" title="Resize section"></div>':'')+'</div>').join('');
 const sectionCards=new Map();
 for(const placement of project.cards)if(placement.boardId===activeBoardId&&placement.sectionId){
   if(!sectionCards.has(placement.sectionId))sectionCards.set(placement.sectionId,[]);
   sectionCards.get(placement.sectionId).push(placement);
 }
 for(const node of document.querySelectorAll('#sections-layer > [data-section]')){
   const members=sectionCards.get(node.dataset.section)||[];
   const source=members.length&&members.every(card=>bulkSources.has(card.id));
   const target=members.length&&members.every(card=>bulkTargets.has(card.id));
   node.classList.toggle('bulk-source',!!source||!bulkSources.size&&selectionSidesCount>1&&selection.includes(node.dataset.section));
   node.classList.toggle('bulk-target',!!target);
   node.querySelector('[data-select-section]').setAttribute('aria-pressed',String(selection.includes(node.dataset.section)||!!source||!!target));
   const old=previousSections.get(node.dataset.section);if(old&&!reduced){const width=node.style.width,height=node.style.height;node.style.width=old.width;node.style.height=old.height;requestAnimationFrame(()=>requestAnimationFrame(()=>{node.style.width=width;node.style.height=height;}));}}
 const ranks=new Map(stackedCards(project,activeBoardId).map((c,index)=>[c.id,index+1]));
 const matchingCards=filteredCards({scope:'board'});
 const matchingIds=new Set(matchingCards.map(card=>card.id));
 const boardCardIds=new Set(project.cards.filter(card=>card.boardId===activeBoardId).map(card=>card.id));
 const cards=matchingCards.filter(card=>card.sectionId===rankedNavigation.group||!project.sections.some(section=>section.id===card.sectionId&&section.collapsed)).map(visibleGeometry);
 const pointCovered=(point,owner)=>{
  const ownerRank=ranks.get(owner)||0;
  return cards.some(other=>ranks.get(other.id)>ownerRank&&point.x>=other.x&&point.x<=other.x+other.width&&point.y>=other.y&&point.y<=other.y+other.height);
 };
 const sourcesById=new Map(project.sources.map(source=>[source.id,source]));
 const markup=cards.map(c=>{
 const source=sourcesById.get(c.sourceId);
 const webLink=c.type==='source'&&source?.kind==='url'&&!youtubeId(source.url)?safeLink(source.url):null;
 const thumbnail=webLink&&!c.attributes?.hideLinkThumbnail&&source.linkPreview?.url===source.url&&source.linkPreview.thumbnail;
 const title='<h3 title="'+esc(c.title)+'">'+esc(c.title)+'</h3>';
 const heading=webLink?'<div class="board-link-heading">'+(thumbnail?'<img data-link-thumbnail alt="" draggable="false">':'')+
  '<div>'+title+'<small class="board-link-host">'+esc(new URL(webLink).hostname)+'</small></div></div>':title;
 return '<article class="evidence-card '+c.type+(!previousCardIds.has(c.id)?' entering':'')+(selection.includes(c.id)?' selected':'')+(c.private?' private-card':'')+(c.attributes?.gumshoeAutoFit||c.attributes?.gumshoe?' gumshoe-fitted-card':'')+'" tabindex="0" role="button" aria-keyshortcuts="P M" aria-label="'+esc(c.title)+', '+esc(evidenceType(c))+(c.private?', private':'')+(c.markedEvidence?', marked evidence':'')+'" data-card="'+c.id+'" style="left:'+c.x+'px;top:'+c.y+'px;width:'+c.width+'px;height:'+c.height+'px;background:'+c.color+';z-index:'+ranks.get(c.id)+'"><button type="button" class="card-actions-trigger" data-card-menu="'+c.id+'" aria-label="Actions for '+esc(c.title)+'">⋯</button><div class="card-meta"><span class="card-kind">'+(c.attributes?.icon||categoryFor(project,c)?.icon?icon(c.attributes?.icon||categoryFor(project,c)?.icon):cardIcon(evidenceType(c)))+' '+esc(evidenceType(c))+'</span><span class="status-chip"'+(c.markedEvidence?' title="Marked evidence"':'')+'>'+esc(c.status)+(c.markedEvidence?' ✓':'')+'</span></div>'+
 (c.type==='person'?profileMarkup(project,c,assetCache):'')+

 heading+eventCardDetails(c)+mediaMarkup(c,project.sources)+(c.text?'<p>'+esc(c.text)+'</p>':'')+tagChips(project,c)+'<footer>'+ (c.private?'<span class="private-label">◈ Private</span>':'')+(c.citations.length?'<span class="board-citation" title="'+esc((sourcesById.get(c.citations[0].sourceId)?.title||'Source')+' · '+c.citations[0].locator)+'">▤ '+esc(sourcesById.get(c.citations[0].sourceId)?.title)+' · '+esc(c.citations[0].locator)+'</span>':!c.private?'<span class="uncited">No citation yet</span>':'')+'</footer>'+['top','right','bottom','left'].map(side=>'<button type="button" class="pin '+side+'" data-pin="'+side+'" data-pin-card="'+c.id+'" aria-label="Connect '+esc(c.title)+' from '+side+' pin"></button>').join('')+'<button type="button" class="resize-handle" data-resize="'+c.id+'" title="Drag to resize; use arrow keys when focused" aria-label="Resize '+esc(c.title)+'"></button></article>';
 }).join('');
 const layer=$('#cards-layer'),template=document.createElement('template');template.innerHTML=markup;
 for(const pins of layer.querySelectorAll(':scope > .card-pin-layer'))pins.remove();
 const current=new Map([...layer.children].map(node=>[node.dataset.card,node])),wanted=new Set(cards.map(c=>c.id)),index=new Map(cards.map(c=>[c.id,c]));
 for(const candidate of [...template.content.children]){
 const c=index.get(candidate.dataset.card),source=sourcesById.get(c.sourceId),key=JSON.stringify([c.type,c.title,c.text,c.status,c.private,c.color,c.citations,sourcesById.get(c.citations[0]?.sourceId)?.title,c.sourceId,source?.url,source?.previewRequested,source?.linkPreview?.fetchedAt,c.attributes,c.mediaAttachments,c.tagIds,c.cardTagIds,categoryFor(project,c),project.tags,project.cardTags,typeof assetCache.get(c.attributes?.portraitSourceId)==='string'?'portrait-loaded':'portrait-pending',c.type==='person'?supportingEvidence(project,c).length:0]);
 const previous=current.get(c.id);
 if(previous?.renderKey===key){previous.className=candidate.className;previous.style.cssText=candidate.style.cssText;}
 else{
  candidate.renderKey=key;
  const thumbnail=candidate.querySelector('[data-link-thumbnail]');
  if(thumbnail)thumbnail.src='data:image/jpeg;base64,'+source.linkPreview.thumbnail;
  if(previous){disposeMediaFits(previous);previous.replaceWith(candidate);}else layer.append(candidate);
 }
 }
 for(const [id,node]of current)if(!wanted.has(id)){disposeMediaFits(node);node.remove();}
 let next=layer.firstElementChild;for(const card of cards){const node=layer.querySelector('[data-card="'+card.id+'"]');if(node===next)next=node.nextElementSibling;else layer.insertBefore(node,next);}
 for(const node of layer.children){
   const id=node.dataset.card;
   node.classList.toggle('bulk-source',bulkSources.has(id)||!bulkSources.size&&selectionSidesCount>1&&selection.includes(id));
   node.classList.toggle('bulk-target',bulkTargets.has(id));
   node.setAttribute('aria-pressed',String(selection.includes(id)||bulkSources.has(id)||bulkTargets.has(id)));
 }
 voiceNotes.decorate(layer,cards);personEvidence.decorateCards(layer,cards);
 const colorTheme=project.boards.find(board=>board.id===activeBoardId)?.cardColorTheme;
 mountCardMedia(layer,cards,assetCache,project.sources,sourcePreviews);for(const c of cards){
  const node=layer.querySelector('[data-card="'+c.id+'"]'),appearance=effectiveCardAppearance(project,c);
  const accent=boardCardAccent(colorTheme,c);
  node.toggleAttribute('data-type-accent',Boolean(accent));
  if(accent){
   node.style.setProperty('--card-type-accent',accent[0]);
   node.style.setProperty('--card-type-accent-dark',accent[1]);
  }
  node.dataset.titleWrap=appearance.titleWrap;
  node.classList.toggle('narrow-link',c.width<240&&!!node.querySelector('[data-link-thumbnail]'));
  applyCardAppearance(node,appearance);applyWorkspaceCardTreatment(node,c,workspaceAppearance.settings);
 }
 // DOM measurements reflect the on-screen transform while the camera is easing.
 const renderedCamera=boardMotion?.getRenderedCamera()||viewport;
 const renderGeometry=c=>connectionGeometry(c,renderedCamera.zoom);
 for(const node of layer.querySelectorAll('.image-detail-pin'))node.remove();
 for(const connection of project.connections.filter(c=>c.boardId===activeBoardId))for(const end of ['from','to'])if(!isBranched(connection)&&connection[end+'Detail']){const item=resolvedCard(project,connection[end]),node=layer.querySelector('[data-card="'+connection[end]+'"]');if(!item||!node)continue;const point=endpointPosition(project,connection,end,renderGeometry),pin=document.createElement('button');pin.className='image-detail-pin';pin.type='button';pin.dataset.endpoint=end;pin.dataset.endpointConnection=connection.id;pin.setAttribute('aria-label','Move image detail pin for '+connection.label);pin.style.cssText='left:'+(point.x-item.x)+'px;top:'+(point.y-item.y)+'px;background:'+connection.color;node.append(pin);}

 $('#empty-state').classList.toggle('hidden',project.cards.some(c=>c.boardId===activeBoardId));
 $('#board-filter-empty').hidden=cards.length>0||boardFilterTotal()===0||tagUI.entries({placementScope:true}).length===0;
 const hiddenPoints=new Set(project.sections.filter(s=>s.collapsed&&s.boardId===activeBoardId&&s.id!==rankedNavigation.group).flatMap(s=>sectionJunctions(project,s.id).map(j=>j.id)));
 const routingContext=createRoutingContext(appearanceProject,activeBoardId,renderGeometry);
 const boardOptimization=connectionOptimizePreview?.boardId===activeBoardId?connectionOptimizePreview:project.boards.find(board=>board.id===activeBoardId)?.connectionOptimization;
 const optimized=boardOptimization?.routes&&boardOptimization.signature===optimizationSignature(project,activeBoardId)?boardOptimization.routes:null;

 const svg=$('#connections-layer'),controls=$('#connection-controls-layer');svg.replaceChildren();controls.replaceChildren();$('#viewport').dataset.pinStyle=boardConnectionDefaults(appearanceProject,activeBoardId).pinStyle;$('#viewport').dataset.pinVisibility=boardConnectionDefaults(appearanceProject,activeBoardId).pinVisibility;for(const pin of document.querySelectorAll('.pin.connected-anchor'))pin.classList.remove('connected-anchor');
 const ns='http://www.w3.org/2000/svg';const make=(tag,attrs)=>{const e=document.createElementNS(ns,tag);for(const[k,v]of Object.entries(attrs))e.setAttribute(k,v);return e;};
 const pinLayers=new Map();
 function pinLayer(owner){
  const rank=ranks.get(owner)||0;
  if(!pinLayers.has(rank)){
   const pins=make('svg',{class:'card-pin-layer',width:1,height:1,style:'z-index:'+rank});
   pinLayers.set(rank,pins);
  }
  return pinLayers.get(rank);
 }
 for(const c of cards.filter(c=>selectedKind==='card'&&selection.includes(c.id)))controls.append(make('rect',{x:c.x-4/viewport.zoom,y:c.y-4/viewport.zoom,width:c.width+8/viewport.zoom,height:c.height+8/viewport.zoom,rx:10,fill:'none',stroke:'var(--accent)','stroke-width':1.5/viewport.zoom,class:'card-selection-outline'}));
 for(const c of cards)for(const side of ['top','right','bottom','left']){const p=anchor(c,side);if(pointCovered(p,c.id))continue;const group=make('g',{'data-board-anchor':side,'data-anchor-card':c.id,class:'board-anchor-group'+(selectedKind==='card'&&selection.includes(c.id)?' selected':'')+(anchorHoverId===c.id?' hovered':''),'aria-hidden':'true'});group.append(make('circle',{cx:p.x,cy:p.y,r:3/viewport.zoom,fill:'var(--accent)',stroke:'var(--panel)','stroke-width':1/viewport.zoom,class:'anchor-dot'}),make('circle',{cx:p.x,cy:p.y,r:10/viewport.zoom,fill:'transparent',class:'board-anchor-hit'}));pinLayer(c.id).append(group);}
 for(const c of cards.filter(c=>selectedKind==='card'&&selection.includes(c.id))){const grip=layer.querySelector('[data-resize="'+c.id+'"]'),r=grip?.getBoundingClientRect(),v=$('#viewport').getBoundingClientRect();if(r){const x=(r.x-v.x-renderedCamera.x)/renderedCamera.zoom,y=(r.y-v.y-renderedCamera.y)/renderedCamera.zoom,w=r.width/renderedCamera.zoom,h=r.height/renderedCamera.zoom,g=make('g',{'data-board-resize':c.id,class:'board-resize-overlay','aria-hidden':'true'});g.append(make('rect',{x,y,width:w,height:h,fill:'transparent',stroke:'var(--accent)','stroke-width':1/viewport.zoom,rx:2}),make('path',{d:'M '+(x+w*.35)+' '+(y+h*.8)+' L '+(x+w*.8)+' '+(y+h*.35)+' M '+(x+w*.6)+' '+(y+h*.8)+' L '+(x+w*.8)+' '+(y+h*.6),stroke:'var(--accent)','stroke-width':1.5/viewport.zoom}));controls.append(g);}}
 const visibleEdges=project.connections.filter(c=>c.boardId===activeBoardId&&
  connectionIds(c).every(id=>!boardCardIds.has(id)||matchingIds.has(id))&&
  peopleUI.matchesConnection(effectiveConnection(appearanceProject,c))&&!hiddenPoints.has(c.from)&&!hiddenPoints.has(c.to))
  .sort((a,b)=>Number(selection.includes(a.id))-Number(selection.includes(b.id)));
 const bundled=renderBulkBranches(svg,make,appearanceProject,visibleEdges,cards);
 const focusedConnections=new Set(selection);
 const nearbyCards=new Set(selection);
 if(viewport.zoom<.48&&selection.length)for(const edge of visibleEdges){
  const ids=connectionIds(edge);
  if(focusedConnections.has(edge.id)||ids.some(id=>focusedConnections.has(id)))for(const id of ids)nearbyCards.add(id);
 }
 $('#viewport').classList.toggle('board-label-overview',viewport.zoom<.48);

 for(const raw of visibleEdges){if(bundled.has(raw.id))continue;
 const pinSides=connectionOptimizePreview?.boardId===activeBoardId&&connectionOptimizePreview.anchors[raw.id];
 const effective=effectiveConnection(appearanceProject,raw),c=pinSides?{...effective,...pinSides}:effective;
 const ca=endpointItem(project,c.from)||{title:'Free endpoint'},cb=endpointItem(project,c.to)||{title:'Free endpoint'};if(ca.attributes?.archived||cb.attributes?.archived)continue;if(peopleUI.active()&&((ca.evidenceId&&!peopleUI.matches(ca))||(cb.evidenceId&&!peopleUI.matches(cb))))continue;
 const ids=connectionIds(c), branched=isBranched(c);
 if(branched&&ids.some(id=>{const card=resolvedCard(project,id);return card.attributes?.archived||(peopleUI.active()&&!peopleUI.matches(card));}))continue;
 if(ca.sectionId&&ca.sectionId===cb.sectionId&&project.sections.some(s=>s.id===ca.sectionId&&s.collapsed&&s.id!==rankedNavigation.group)&&(!branched||ids.every(id=>resolvedCard(project,id).sectionId===ca.sectionId)))continue;
 const planned=optimized?.[c.id],points=planned?.points;
 const a=points?.[0]||endpointPosition(project,c,'from',renderGeometry),b=points?.at(-1)||endpointPosition(project,c,'to',renderGeometry),branch=branched?branchGeometry(c,(end,id,index)=>!index&&c[end+'Detail']?endpointPosition(project,c,end,renderGeometry):anchor(visibleGeometry(resolvedCard(project,id)),branchAnchor(c,end)),cards.filter(card=>!ids.includes(card.id))):null,
 d=branch?.path||(points?points.map(({x,y},index)=>(index?'L ':'M ')+x+' '+y).join(' '):routedPath(project,c,renderGeometry,routingContext)),g=make('g',{'data-connection':c.id,role:'button',tabindex:0,'aria-label':(c.label||'Connection')+' from '+(branched?endpointLabel(project,c,'from'):ca.title)+' to '+(branched?endpointLabel(project,c,'to'):cb.title)});
 const hit=make('path',{d,stroke:'transparent','stroke-width':18,fill:'none',class:'connection-hit'});g.append(hit);
 if(selection.includes(c.id))g.append(make('path',{d,stroke:'#90cbbd','stroke-width':c.width+8,fill:'none',opacity:.4,class:'connection-selection-halo'}));
 if(c.style==='yarn')g.append(make('path',{d,stroke:c.color,'stroke-width':c.width+3,fill:'none',opacity:.22}));
 g.append(make('path',{d,stroke:c.color,'stroke-width':c.width,fill:'none','stroke-linecap':'round','stroke-dasharray':c.certainty==='confirmed'?'':c.certainty==='unverified'||peopleUI.active()&&c.certainty===undefined?'7 5':c.style==='dashed'?'8 6':c.style==='dotted'?'1 6':'',class:'connection-line'}));
 if(c.style==='thread'||c.style==='yarn')g.append(make('path',{d,stroke:'#ffffff','stroke-width':.7,fill:'none',opacity:.45,'stroke-dasharray':'2 4',class:'connection-line'}));
 const guide=make('path',{d}),length=branch?0:guide.getTotalLength(),middle=branch?.center||guide.getPointAtLength(length/2);
 if(c.arrow){
 const near=branch?null:guide.getPointAtLength(Math.max(0,length-15));
 for(const point of branch?.sides.to||[{...b,angle:Math.atan2(b.y-near.y,b.x-near.x)}]){
 const {x,y,angle}=point,size=10;
 g.append(make('path',{d:'M '+(x-size*Math.cos(angle-.5))+' '+(y-size*Math.sin(angle-.5))+' L '+x+' '+y+' L '+(x-size*Math.cos(angle+.5))+' '+(y-size*Math.sin(angle+.5)),fill:'none',stroke:c.color,'stroke-width':c.width}));
 }}
 svg.append(g);
 const labelPoint=branch?branchLabelPoint(c,middle):planned?.label||middle;
 renderConnectionLabels(g,c,labelPoint,guide,branch,{statusFallback:peopleUI.active()});
 if(focusedConnections.has(c.id)||ids.some(id=>nearbyCards.has(id)))g.classList.add('nearby-connection');
 if(selection.includes(c.id)&&branchCandidates(raw).length){
   for(const [index,end] of connectionSides.entries()){
     if(sideIds(raw,end).length>=branchLimit)continue;
     const x=middle.x+(index===0?-15:15)/viewport.zoom,y=middle.y-22/viewport.zoom;
     const handle=make('g',{class:'branch-add-handle','data-add-branch':raw.id,'data-branch-end':end,
       'data-branch-x':middle.x,'data-branch-y':middle.y,role:'button',tabindex:0,'aria-label':'Add '+end+' branch'});
     const title=make('title',{});title.textContent='Drag to add a '+end+' branch';
     const size=5/viewport.zoom;
     handle.append(title,make('circle',{cx:x,cy:y,r:10/viewport.zoom,fill:'var(--accent)',stroke:'var(--panel)','stroke-width':2/viewport.zoom}),
       make('path',{d:'M '+(x-size)+' '+y+' h '+(size*2)+' M '+x+' '+(y-size)+' v '+(size*2),stroke:'var(--panel)','stroke-width':2/viewport.zoom}));
     controls.append(handle);
   }
 }
 if(branch){
   g.dataset.branchTrunk=branch.trunkPath;
   const selected=selection.includes(c.id),{x,y}=branch.center;
   for(const end of connectionSides)for(const point of branch.sides[end]){
     const name=endpointItem(project,point.id).title;
     const hit=make('path',{d:point.path,stroke:'transparent','stroke-width':16/viewport.zoom,fill:'none',class:'connection-hit','data-branch-card':point.id,'data-branch-path':point.pathFromSplit,role:'button',tabindex:selected?0:-1,'aria-label':'Edit '+name+' branch'});
     g.append(hit);
     if(!pointCovered(point,point.id))renderConnectionPin(pinLayer(point.id),c,point,{scale:1/viewport.zoom});
     document.querySelector('[data-card="'+point.id+'"] .pin[data-pin="'+branchAnchor(c,end)+'"]')?.classList.add('connected-anchor');
   }
   const dot=make('circle',{cx:x,cy:y,r:(selected?7:5)/viewport.zoom,fill:c.color,stroke:'var(--panel)','stroke-width':2/viewport.zoom});
   dot.setAttribute('data-branch-junction',c.id);
   dot.setAttribute('class','bend-handle');
   dot.setAttribute('role','button');
   dot.setAttribute('tabindex',selected?'0':'-1');
   dot.setAttribute('aria-label','Move shared junction');
   controls.append(dot);
   if(selected&&branchRouteKeys.some(key=>c[key]))for(const end of connectionSides){
       const point=branch.splits[end],size=6/viewport.zoom,key=end==='from'?'branchFromSplit':'branchToSplit';
       const handle=make('rect',{x:point.x-size,y:point.y-size,width:size*2,height:size*2,rx:2/viewport.zoom,
         fill:'var(--accent)',stroke:'var(--panel)','stroke-width':2/viewport.zoom,
         'data-branch-junction':c.id,'data-branch-handle':key,class:'bend-handle',role:'button',tabindex:0,'aria-label':'Move '+end+' split'});
       controls.append(handle);
   }
   continue;
 }
 for(const [end,p]of [['from',a],['to',b]]){
 const anchorNode=document.querySelector('[data-card="'+c[end]+'"] .pin[data-pin="'+c[end+'Anchor']+'"]');anchorNode?.classList.add('connected-anchor');
 if(pointCovered(p,c[end]))continue;
 const r=connectionPinRadius(c)/viewport.zoom;renderConnectionPin(pinLayer(c[end]),c,p,{scale:1/viewport.zoom});
 if(selection.includes(c.id))pinLayer(c[end]).append(make('circle',{cx:p.x,cy:p.y,r:r+5/viewport.zoom,fill:'none',stroke:'var(--accent)','stroke-width':2/viewport.zoom,class:'endpoint-selection-ring'}));
 const hit=make('circle',{cx:p.x,cy:p.y,r:Math.max(12/viewport.zoom,r+3/viewport.zoom),fill:'transparent',stroke:'none','data-endpoint':end,'data-endpoint-connection':c.id,class:'endpoint-handle',role:'button',tabindex:selection.includes(c.id)?0:-1,'aria-label':'Move '+end+' endpoint'});const title=make('title',{});title.textContent=c.claimId?'Drag to move this claim’s pin on the board':'Drag to reconnect';hit.append(title);if(selection.includes(c.id))controls.append(hit);
 }
 if(selection.includes(c.id)){const points=c.bends?.length?c.bends:c.bend?[c.bend]:[];points.forEach((point,index)=>controls.append(make('rect',{x:point.x-6/viewport.zoom,y:point.y-6/viewport.zoom,width:12/viewport.zoom,height:12/viewport.zoom,fill:c.color,stroke:'#fff','stroke-width':2/viewport.zoom,'data-bend-connection':c.id,'data-bend-index':index,class:'bend-handle',role:'button',tabindex:0,'aria-label':'Move bend '+(index+1)})));}

 }
 for(const node of layer.querySelectorAll('[data-card]')){const adjacent=project.connections.filter(c=>c.boardId===activeBoardId&&hasEndpoint(c,node.dataset.card)),chosen=adjacent.find(c=>selection.includes(c.id))||adjacent.find(c=>Object.hasOwn(c.appearanceOverrides||{},'pinVisibility'));node.dataset.pinVisibility=chosen?effectiveConnection(appearanceProject,chosen).pinVisibility:boardConnectionDefaults(appearanceProject,activeBoardId).pinVisibility;}
 layer.append(...pinLayers.values());
 for(const group of layer.querySelectorAll('.board-anchor-group')){const cardNode=layer.querySelector('[data-card="'+group.dataset.anchorCard+'"]');group.dataset.visibility=cardNode?.dataset.pinVisibility||'connected-hover';group.classList.toggle('occupied',!!cardNode?.querySelector('.pin.'+group.dataset.boardAnchor+'.connected-anchor'));}
 if(connectedFit)drawConnectedFit();
 boardActions?.refresh();boardNavigation?.schedule(true);
 let pointsLayer=$('#junctions-layer');if(!pointsLayer){pointsLayer=document.createElement('div');pointsLayer.id='junctions-layer';$('#world').append(pointsLayer);}pointsLayer.replaceChildren();
 for(const j of junctions(project).filter(j=>j.boardId===activeBoardId&&!hiddenPoints.has(j.id))){const button=document.createElement('button');button.type='button';button.className='junction-control'+(selection.includes(j.id)?' selected':'');button.dataset.junction=j.id;button.setAttribute('aria-label',j.title+', connection point');button.style.cssText='left:'+j.x+'px;top:'+j.y+'px';const dot=document.createElement('span');dot.className='junction-dot';const title=document.createElement('span');title.className='junction-title';title.textContent=j.title;button.append(dot,title);pointsLayer.append(button);}

 rankedNavigation.render();
}
function label(title,content){return '<label class="field">'+title+content+'</label>';}
function input(field,value,type='text',max=200){return '<input data-field="'+field+'" type="'+type+'" maxlength="'+max+'" value="'+esc(value)+'">';}
function area(field,value){return '<textarea data-field="'+field+'" maxlength="20000">'+esc(value)+'</textarea>';}
function options(field,value,items){return '<select data-field="'+field+'">'+items.map(o=>{const val=o.value??o,title=o.label??o;return '<option value="'+esc(val)+'" '+(val===value?'selected':'')+'>'+esc(title)+'</option>';}).join('')+'</select>';}
function citationTime(value){const seconds=(value%60).toFixed(Number.isInteger(value)?0:1);return Math.floor(value/60)+':'+seconds.padStart(Number.isInteger(value)?2:4,'0');}
function evidenceCitationLabel(citation){
 if(citation.start!==undefined)return citationTime(citation.start)+'–'+citationTime(citation.end);
 if(citation.page)return 'Page '+citation.page;
 return citation.locator;
}
function openEvidenceCitation(citation){
 return preview(citation.sourceId,{locator:citation.locator,quote:citation.captureVersion?citation.locator:undefined,captureVersion:citation.captureVersion,page:citation.page||1,range:citation.start!==undefined?{start:citation.start,end:citation.end}:null});
}
function eventDateButton(event){return '<button type="button" class="event-date-chip" data-edit-event="'+event.id+'" title="Edit event date and time">'+esc(event.attributes.dateStart?eventDateText(event):'＋ Add date')+'</button>';}
function eventCardDetails(event){
 if(event.type!=='event')return '';
 const cite=event.citations[0],source=cite&&project.sources.find(source=>source.id===cite.sourceId);
 return '<div class="event-card-details">'+eventDateButton(event)+(source?'<button type="button" class="event-card-citation" data-event-citation="'+event.id+'" title="Open citation">'+esc(source.title)+(cite.start!==undefined?' · '+citationTime(cite.start):cite.page?' · Page '+cite.page:'')+'</button>':'')+'</div>';
}
function openEventCitation(event){
 const cite=event?.citations[0];if(!cite)return;
 return preview(cite.sourceId,{locator:cite.locator,quote:cite.captureVersion?cite.locator:undefined,captureVersion:cite.captureVersion,page:cite.page||1,range:cite.start!==undefined&&cite.end>cite.start?{start:cite.start,end:cite.end}:null});
}
const linkSourceButton='<button type="button" class="secondary wide" data-action="link-source-card">Link a source…</button>';
function citationEditor(item){return '<div class="inspector-block"><h3>Source references <span>'+item.citations.length+'</span></h3>'+item.citations.map((c,i)=>'<div class="citation"><button class="citation-source" data-open-citation="'+c.sourceId+'" data-page="'+(c.page||1)+'"'+(c.start!==undefined?' data-start="'+c.start+'" data-end="'+c.end+'"':'')+'>'+esc(project.sources.find(s=>s.id===c.sourceId)?.title)+'</button><small>'+esc(c.locator)+(c.start!==undefined?' · '+citationTime(c.start)+'–'+citationTime(c.end):c.page&&!c.locator.toLowerCase().includes('page '+c.page)?' · Page '+c.page:'')+'</small><button data-remove-citation="'+i+'" aria-label="Remove citation">×</button></div>').join('')+'<button class="secondary wide" data-action="cite">＋ Attach citation</button></div>';}
function askWatsonAboutEvidence(ids){
 const records=project.evidence.filter(item=>ids.includes(item.id));
 if(!records.length)return;
 gumshoe.askContext({evidenceIds:records.map(item=>item.id),sourceIds:records.flatMap(item=>[item.sourceId,...item.citations.map(citation=>citation.sourceId)])});
}
function askWatsonAboutCards(ids){
 askWatsonAboutEvidence(project.cards.filter(card=>ids.includes(card.id)).map(card=>card.evidenceId));
}
function addWatsonContext(items){
 return run(async()=>{
  const added=await gumshoe.addContext(items);
  if(added>0)toast(added===1?'Added to Watson context.':'Added '+added+' items to Watson context.');
  return added;
 });
}
function addCardsToWatson(ids){
 addWatsonContext({evidenceIds:project.cards.filter(card=>ids.includes(card.id)).map(card=>card.evidenceId)});
}
function askWatsonAboutClaim(claim){
 const labels=[],evidenceIds=[],sourceIds=[];
 const roles={supports:'Supports',contradicts:'Contradicts',context:'Context'};
 for(const link of claim.evidence||[]){
  const item=project.evidence.find(record=>record.id===link.evidenceId&&!record.private);
  const source=project.sources.find(record=>record.id===link.citation?.sourceId&&!record.privateNoteId&&!record.gumshoeJobPrivate);
  const role=roles[link.role]||'Context';
  if(item){evidenceIds.push(item.id);labels.push([item.id,role+' · '+item.title]);}
  if(source){sourceIds.push(source.id);labels.push([source.id,role+' · '+source.title]);}
 }
 gumshoe.askContext({evidenceIds,sourceIds,labels,records:[{title:claim.title,
  text:[claim.title,claim.status,claim.rationale].filter(Boolean).join('\n'),private:true,references:'Claim'}]});
}
function watsonButton(label, open){
 const button=document.createElement('button');
 button.type='button';
 button.dataset.watsonAction='';
 button.textContent=label;
 button.onclick=open;
 return button;
}
function renderInspector(){
 if(renderBulkInspector()){workspaceLayout?.update();mediaFitUI.stop();return;}
 if(mode==='research'&&panel==='board'&&selectedKind==='board-items'&&selection.length){
  $('#inspector').innerHTML='<div class="inspector-title">'+selection.length+' board items selected<button data-action="deselect" aria-label="Clear selection">×</button></div>';
  const cards=project.cards.filter(card=>selection.includes(card.id));
  if(cards.length)$('#inspector').append(watsonButton('Ask Watson about '+cards.length+' '+(cards.length===1?'card':'cards'),()=>askWatsonAboutCards(cards.map(card=>card.id))),
   watsonButton('Add to Watson context',()=>addCardsToWatson(cards.map(card=>card.id))));
  return;
 }
 workspaceLayout?.update();
 mediaFitUI.stop();
 const el=$('#inspector'),s=selected();
 const subject=mode==='story'?'view:'+project.views[viewIndex]?.id:selectedKind+':'+selection.join(',');const sameSubject=el.dataset.subject===subject;if(!sameSubject){el.scrollTop=0;el.dataset.subject=subject;}
 if(mode==='research'&&selectedKind==='evidence'&&s){
  const focus=el.contains(document.activeElement)?document.activeElement.dataset.field:null;
  const scroll=el.scrollTop;
  const activeTab=el.contains(document.activeElement)?document.activeElement.dataset.evidenceDossierTab:null;
  const panels=researchWorkspaces.renderEvidenceInspector(el,s.id,sameSubject?el.dataset.evidenceDossierTab:null);
  dossier.decorate(el,'evidence',s);appendEvidenceOrganization(el,s);
  if(s.type==='source'&&!s.sourceId)panels.sources.prepend(document.createRange().createContextualFragment(linkSourceButton));
  panels.details.append(recordFields.render('evidence',s.id));
  appendProvidedMaterial(panels.details,s,s.id);
  el.querySelector('.evidence-dossier-identity')?.append(watsonButton('Ask Watson',()=>askWatsonAboutEvidence([s.id])),
   watsonButton('Add to Watson context',()=>addWatsonContext({evidenceIds:[s.id]})));
  entityImageUI?.decorate(el,s);
  appendCardAttachments(panels.details,s);
  const section=document.createElement('section');
  section.innerHTML='<h3>Linked notes</h3>'+evidenceNotesMarkup(s.id);
  const noteActions=document.createElement('div');
  noteActions.className='evidence-dossier-note-actions';
  noteActions.append(...section.querySelectorAll('[data-note-evidence],[data-record-evidence]'));
  if(!section.querySelector('[data-open-note]')){
   const empty=document.createElement('p');
   empty.className='muted';
   empty.textContent='No linked notes.';
   section.append(empty);
  }
  panels.notes.append(noteActions,section);
  if(s.type==='statement')investigations.renderStatement(panels.details,s);
  personEvidence.decorate(el,'evidence',s,{related:panels.related,notes:panels.notes});
  if(!panels.card.childElementCount)panels.card.textContent='No record-level card appearance settings. Select a placement on a board to edit its appearance.';
  el.scrollTop=scroll;
  if(activeTab)el.querySelector('[data-evidence-dossier-tab="'+CSS.escape(activeTab)+'"]')?.focus({preventScroll:true});
  if(focus)el.querySelector('[data-field="'+CSS.escape(focus)+'"]')?.focus({preventScroll:true});
  return;
 }
 if(mode==='research'&&(selectedKind==='claim'||selectedKind==='connection'&&s?.claimId)){
   researchWorkspaces?.renderClaimInspector(el,s?.claimId||selection[0]);
   const claim=project.relationshipClaims?.find(item=>item.id===(s?.claimId||selection[0]));
   if(claim)el.querySelector('h2')?.after(watsonButton('Ask Watson',()=>{
     const entities=project.evidence.filter(item=>[claim.fromEvidenceId,claim.toEvidenceId].includes(item.id));
     const title=entities.map(item=>item.title).join(' / ');
     gumshoe.askContext({evidenceIds:entities.filter(item=>!item.private).map(item=>item.id),
       sourceIds:claim.citations?.map(cite=>cite.sourceId),records:[{title:title||'Relationship claim',
         text:[title,claim.type,claim.certainty,claim.notes].filter(Boolean).join('\n'),private:true,references:'Relationship claim'}]});
   }));
   if(selectedKind==='connection'&&s?.claimId){
     appendSupportingClaims(el,s.id);
     decorateBranchEditor(el,s);
     decorateEndLabels(el,s);
     if(panel==='board'){
       const remove=document.createElement('button');remove.type='button';remove.className='danger-text';
       remove.textContent='Remove board connection…';
       remove.onclick=()=>run(()=>deleteBoardConnections(selection));
       el.querySelector('h2')?.after(remove);
     }
   }
   return;
 }
 if(mode==='story'){
 const v=project.views[viewIndex];
 if(v?.presenter){
  const layout=presenterLayouts.find(layout=>layout.value===v.presenter.layout);
  el.innerHTML='<div class="inspector-title">Presenter step</div><p>'+esc(layout.label)+'</p>'+
   label('Chapter',options('view-chapter',v.chapterId,project.chapters.map(c=>({value:c.id,label:c.title}))))+
   '<button class="secondary wide" data-action="view-up">↑ Move step earlier</button><button class="secondary wide" data-action="view-down">↓ Move step later</button>'+
   '<button class="secondary wide" data-action="export-audience" '+(exportingAudience?'disabled':'')+'>Export offline audience story…</button><button class="secondary wide" data-action="cancel-audience-export" '+(exportingAudience?'':'hidden')+'>Cancel audience export</button>'+
   '<button class="danger-text" data-action="delete-view">Delete step</button>';
  return;
 }
 el.innerHTML='<div class="inspector-title">View settings</div>'+(v?label('View title',input('view-title',v.title))+label('Chapter',options('view-chapter',v.chapterId,project.chapters.map(c=>({value:c.id,label:c.title}))))+viewControls(v)+'<label class="check-field"><input type="checkbox" data-field="view-reveal" '+(v.reveal?'checked':'')+'> Reveal evidence in steps</label><div class="inspector-block"><h3>Reveal order</h3>'+v.cardIds.map((id,i)=>'<div class="story-order-row"><span>'+esc(resolvedCard(project,id)?.title)+'</span><button data-story-order="'+id+'" data-direction="-1" '+(!i?'disabled':'')+' aria-label="Move evidence earlier">↑</button><button data-story-order="'+id+'" data-direction="1" '+(i===v.cardIds.length-1?'disabled':'')+' aria-label="Move evidence later">↓</button></div>').join('')+'<h3>Included evidence</h3>'+allCards(project).filter(c=>c.boardId===v.boardId).map(c=>'<label class="check-field"><input type="checkbox" data-view-card="'+c.id+'" '+(v.cardIds.includes(c.id)?'checked':'')+' '+(c.private?'disabled':'')+'>'+esc(c.title)+(c.private?' · Private':'')+'</label>').join('')+'</div><p class="inspector-help">Approved images, audio and video are rendered without source metadata. Private cards and original files are excluded.</p><button class="secondary wide" data-action="view-up">↑ Move view earlier</button><button class="secondary wide" data-action="view-down">↓ Move view later</button><button class="danger-text" data-action="delete-view">Delete view</button>':'<p class="inspector-help">Save a board view to begin your story.</p>');
 return;
 }
 if(!s){
  el.innerHTML='<div class="inspector-title">Investigation summary</div><div class="inspector-stats"><div><b>'+project.evidence.length+'</b>Evidence items</div><div><b>'+project.connections.length+'</b>Connections</div><div><b>'+project.sources.length+'</b>Sources</div></div><p class="inspector-help">Select a card, connection, or section to see its details.</p>';
  return;
 }
 if(selection.length>1&&selectedKind==='connection'){el.innerHTML='<div class="inspector-title">'+selection.length+' connections selected</div>';dossier.decorate(el,'connection',s);connectionUI.decorate(el,project.connections.filter(c=>selection.includes(c.id)));return;}
 if(selection.length>1&&selectedKind==='card'){el.innerHTML='<div class="inspector-title">'+selection.length+' cards selected</div>'+tagUI.inspector()+'<button class="secondary wide" data-action="duplicate">Duplicate selection</button><button class="secondary wide" data-action="group">Create section from selection</button><button class="danger-text" data-action="delete">Remove from board</button>';const ids=[...selection];el.querySelector('.inspector-title').after(watsonButton('Ask Watson about '+ids.length+' cards',()=>askWatsonAboutCards(ids)),watsonButton('Add to Watson context',()=>addCardsToWatson(ids)));return;}
 let body='<div class="inspector-title">'+(selectedKind==='card'?'Evidence':selectedKind==='source'?'Source':selectedKind==='connection'?'Connection':selectedKind==='junction'?'Connection point':'Section')+'<button data-action="deselect" aria-label="Clear selection">×</button></div>';
 if(selectedKind==='card'){
 body+='<section class="evidence-notes-section"><h3>Linked notes</h3>'+evidenceNotesMarkup(s.evidenceId,s.id)+'</section>';

 body+='<div class="card-size-fields">'+label('Width',input('card-width',s.width,'number'))+label('Height',input('card-height',s.height,'number'))+'</div>'+label('Title',input('title',s.title))+label('Type',options('type',evidenceType(s),CARD_TYPE_OPTIONS))+label('Content',area('text',s.text))+label('State',options('status',s.status,EVIDENCE_STATES))+tagUI.inspector()+label('Card color',input('color',s.color,'color'))+
 label('Section',options('sectionId',s.sectionId||'',[{value:'',label:'No section'},...project.sections.filter(section=>section.boardId===s.boardId).map(x=>({value:x.id,label:x.title}))]))+
 '<label class="check-field"><input type="checkbox" data-field="private" '+(s.attributes?.noteId||project.sources.find(source=>source.id===s.sourceId)?.privateNoteId?'disabled ':'')+(s.private||s.attributes?.noteId||project.sources.find(source=>source.id===s.sourceId)?.privateNoteId?'checked':'')+'> Private research only</label>'+citationEditor(s);
 if(s.type==='source'&&!s.sourceId)body+=linkSourceButton;
 else body+=label('Original source',options('sourceId',s.sourceId||'',[{value:'',label:'No original file'},...project.sources.filter(source=>!source.privateNoteId||source.id===s.sourceId).map(source=>({value:source.id,label:source.title}))]));
 if((s.type==='audio'||s.attributes?.mediaKind==='video')&&!project.sources.find(source=>source.id===s.sourceId)?.privateNoteId&&!s.attributes?.noteId)body+='<label class="check-field"><input type="checkbox" data-field="audienceMedia" '+(s.audienceMedia?'checked':'')+'> Approve rendered audio/video for audience delivery</label><p class="inspector-help">Review the entire selected clip. Audience delivery strips file metadata and includes up to five minutes; private sources are blocked.</p>';
 if(s.type==='image'||entityImageSourceId(s))body+='<label class="check-field"><input type="checkbox" data-field="audienceImage" '+(s.audienceImage?'checked':'')+'> Allow the whole rendered '+(s.type==='image'?'image':'portrait')+' in audience views</label><p class="inspector-help">Review the image for private details before approving it.</p>';
 if(s.type==='person')body+=label('Role',input('attr-role',s.attributes.role||''))+label('Aliases',input('attr-aliases',s.attributes.aliases||''))+personInspector(project,s);
 if(s.type==='event')body+='<div class="inspector-block event-inspector"><h3>Event date and time</h3>'+eventDateButton(s)+(s.attributes.location?'<p>'+esc(s.attributes.location)+'</p>':'')+
 (panel==='timeline'?'<button type="button" data-jump-card="'+s.id+'">Show on board</button>':'<button type="button" data-show-timeline="'+s.id+'">Show in Timeline</button>')+
 (s.citations.length?'<button type="button" data-event-citation="'+s.id+'">Open citation</button>':'')+'</div>';
 if(viewerKind(project.sources.find(source=>source.id===s.sourceId)))body+='<button class="secondary wide" data-view-media="'+s.sourceId+'">Open media viewer</button>';
 if(s.sourceId)body+='<button class="secondary wide" data-preview="'+s.sourceId+'">Preview original source</button>';
 body+='<div class="inspector-block"><h3>Connections</h3>'+project.connections.filter(c=>hasEndpoint(c,s.id)).map(c=>'<button class="relationship-link" data-inspect-connection="'+c.id+'">'+esc(c.label)+' → '+esc(endpointLabel(project,c,sideIds(c,'from').includes(s.id)?'to':'from'))+'</button>').join('')+'<button class="secondary wide" data-action="connect-card">＋ Connect to evidence</button></div><button class="secondary wide" data-action="duplicate">Duplicate card</button><button class="secondary wide" data-action="reuse">Reuse this evidence on a board…</button><button class="secondary wide" data-action="archive-evidence">'+icon(s.attributes?.archived?'undo':'archive')+(s.attributes?.archived?'Restore evidence':'Archive evidence')+'</button>';
 }else if(selectedKind==='connection'){
 body+=label('Relationship type',options('relationshipType',s.relationshipType||'',[{value:'',label:'Plain connection'},{value:'supports',label:'Supports'},{value:'contradicts',label:'Contradicts'},{value:'related',label:'Related'},{value:'reports',label:'Reports'},{value:'raises-question',label:'Raises question'}]));
 const targets=[...(s.from===null||s.to===null?[{value:'',label:'Reconnect endpoint'}]:[]),...allCards(project).filter(c=>c.boardId===activeBoardId).map(c=>({value:c.id,label:c.title})),...junctions(project).filter(j=>j.boardId===activeBoardId).map(j=>({value:j.id,label:j.title+' (point)'}))];
 body+=label('Relationship',input('label',s.label))+label('Relationship certainty',options('certainty',s.certainty||'unverified',['unverified','confirmed']))+'<label class="check-field"><input type="checkbox" data-field="hierarchy" '+(s.hierarchy!==false?'checked':'')+'> Use direction for hierarchy arrangement</label>'+label('From',options('from',s.from||'',targets))+label('From pin',options('fromAnchor',s.fromAnchor,['top','right','bottom','left']))+label('To',options('to',s.to||'',targets))+label('To pin',options('toAnchor',s.toAnchor,['top','right','bottom','left']))+label('Appearance',options('style',s.style,['clean','thread','yarn','dashed','dotted','elbow']))+label('Color',input('color',s.color,'color'))+label('Thickness',options('width',s.width,[1,2,3,4,5,6].map(n=>({value:n,label:n+' px'}))))+label('Routing',options('routing',s.routing==='direct'?'manual':s.routing||'auto',['auto','manual']))+['from','to'].map(end=>'<div class="inspector-block"><h3>'+end+' endpoint</h3><button class="secondary wide" data-action="endpoint-position" data-end="'+end+'">Set image / document detail pin</button><button class="secondary wide" data-action="endpoint-junction" data-end="'+end+'">Make shared connection point</button></div>').join('')+'<label class="check-field"><input data-field="arrow" type="checkbox" '+(s.arrow?'checked':'')+'> Direction arrow in label</label>'+label('Research note',area('notes',s.notes))+citationEditor(s)+'<button class="secondary wide" data-action="bend">＋ Add bend…</button><button class="secondary wide" data-action="clear-bend">Clear bends</button>';
 }else if(selectedKind==='junction'){body+=label('Point name',input('title',s.title))+label('Board X',input('junction-x',s.x,'number'))+label('Board Y',input('junction-y',s.y,'number'))+'<button class="secondary wide" data-action="connect-junction">Connect from this point</button><p class="inspector-help">Drag the point to move every attached line. Deleting it leaves free endpoints.</p>';
 }else if(selectedKind==='section'){
 body+=label('Section title',input('title',s.title))+'<p class="inspector-help">'+project.cards.filter(c=>c.sectionId===s.id).length+' cards · Collapse preserves relationships and saved card positions.</p><button class="secondary wide" data-toggle-section="'+s.id+'">'+(s.collapsed?'Expand section':'Collapse section')+'</button><button class="secondary wide" data-action="fit-section">Fit boundary to members</button><p class="inspector-help">Drag the grip or title to move the group. Resize at the bottom-right corner. Overlapping outlines do not assign cards.</p><div class="inspector-block"><h3>Section members</h3>'+allCards(project).filter(c=>c.boardId===activeBoardId).map(c=>'<label class="check-field"><input type="checkbox" data-section-member="'+c.id+'" '+(c.sectionId===s.id?'checked':'')+'>'+esc(c.title)+'</label>').join('')+'</div>';
 }else{
 if(s.url)body+='<button class="secondary wide" data-fetch-link-preview="'+s.id+'">Fetch link preview</button>';
 if(viewerKind(s))body+='<button class="secondary wide" data-view-media="'+s.id+'">Open media viewer</button>';
 body+=label('Title',input('title',s.title))+label('Author / publisher',input('author',s.author||''))+label('Publication date',input('date',s.date||''))+label('URL',input('url',s.url||'','url',4000))+label('Description',area('description',s.description||''))+'<p class="inspector-help">'+(s.asset?'Copied into project · '+esc(s.kind):s.linked?'Linked local file · '+esc(s.kind):'Reference metadata · '+esc(s.kind))+'</p>'+(s.youtubeTranscript?'<details class="saved-youtube-transcript"><summary>Saved transcript</summary><p>'+esc(s.youtubeTranscript)+'</p></details>':'')+'<button class="secondary wide" data-preview="'+s.id+'">Preview source</button><button class="secondary wide" data-open-source="'+s.id+'">Open original…</button>'+(s.linked?'<button class="secondary wide" data-relink="'+s.id+'">Locate / relink file…</button>':'')+(isYouTubePlaceholder(s)?'<button class="secondary wide" data-fetch-youtube-title="'+s.id+'">Fetch video title</button>':'')+'<button class="secondary wide" data-source-card="'+s.id+'">＋ Add source card</button>'+
  (!s.privateNoteId?'<button class="secondary wide" data-action="archive-source">'+icon(s.archived?'undo':'archive')+(s.archived?'Restore source':'Archive source')+'</button>':'')+
  '<div class="inspector-block"><h3>Used by</h3>'+sourceUsedByMarkup(s.id)+'</div>';
 }
 body+='<button class="danger-text" data-action="delete">Delete '+(selectedKind==='card'?'card':selectedKind)+'</button>';el.innerHTML=body;el.querySelector('[data-field=text]')?.setAttribute('placeholder','Optional details. A title can be enough.');dossier.decorate(el,selectedKind,s);if(selectedKind==='card')appendEvidenceOrganization(el,s);if(['card','source'].includes(selectedKind))personEvidence.decorate(el,selectedKind,s);if(selectedKind==='card'){appendCardAttachments(el.querySelector('#dossier-panel-details')||el,s);mediaFitUI.decorate(el,s);cardAppearanceUI.decorate(el,s);}else mediaFitUI.stop();if(selectedKind==='connection'){appendSupportingClaims(el,s.id);decorateBranchEditor(el,s);decorateEndLabels(el,s);connectionUI.decorate(el,project.connections.filter(c=>selection.includes(c.id)));researchWorkspaces?.decorateConnector(el,s);}boardActions?.decorateInspector(el);
 if(selectedKind==='card'){
  (el.querySelector('#dossier-panel-details')||el).append(recordFields.render('evidence',s.evidenceId));
  appendProvidedMaterial(el.querySelector('#dossier-panel-details')||el,s,s.evidenceId);
  entityImageUI?.decorate(el,s);
  el.querySelector('.inspector-title')?.after(watsonButton('Ask Watson',()=>askWatsonAboutCards([s.id])),
   watsonButton('Add to Watson context',()=>addCardsToWatson([s.id])));
 }
 if(selectedKind==='source'){
  const details=el.querySelector('#source-dossier-panel-details')||el;
  const section=document.createElement('div');section.innerHTML=tagUI.sourceInspector(s.id);
  details.append(...section.children,recordFields.render('source',s.id));
  appendAssessment(details,s,'source');
  if(!s.privateNoteId&&!s.gumshoeJobPrivate)el.querySelector('.inspector-title')?.after(
   watsonButton('Add to Watson context',()=>addWatsonContext({sourceIds:[s.id]})));
 }
 if(selectedKind==='source'&&publicLink(s.url)&&!s.privateNoteId&&!s.gumshoeJobPrivate)
  el.querySelector('.inspector-title')?.after(watsonButton('Ask Watson',()=>gumshoe.askContext({sourceIds:[s.id]})));
 if(selectedKind==='card'&&['person','statement'].includes(s.type)){
  const button=document.createElement('button');button.type='button';
  button.textContent=s.type==='statement'?'Open witness statement':'Add witness statement';
  button.onclick=()=>run(()=>s.type==='statement'?investigations.openEvidence(s.evidenceId):investigations.createStatement({personId:s.evidenceId}));
  (el.querySelector('#dossier-panel-details')||el).append(button);
 }

}
function decorateEndLabels(host,connection){
 const editor=document.createElement('section');
 editor.className='inspector-block';
 const mode=connection.labelMode||'center';
 editor.innerHTML='<h3>Connection labels</h3>'+label('Label placement',options('labelMode',mode,[
   {value:'center',label:'Center label'},{value:'ends',label:'End labels'},{value:'both',label:'Center and end labels'}
 ]))+(mode==='center'?'':label('From-side label',input('fromLabel',connection.fromLabel||''))+
   label('To-side label',input('toLabel',connection.toLabel||'')));
 editor.onchange=event=>{
   const {field}=event.target.dataset;
   if(!['labelMode','fromLabel','toLabel'].includes(field))return;
   event.stopPropagation();
   const value=event.target.value.trim();
   mutate(()=>{connection[field]=value;},{render:field==='labelMode'});
   if(field!=='labelMode'){renderBoard();renderStory();}
 };
 const heading=host.querySelector('.inspector-title, h2');
 if(heading)heading.after(editor);else host.prepend(editor);
}
function branchCandidates(connection){
 if(connection.needsReconnect||connectionIds(connection).some(id=>!project.cards.some(card=>card.id===id)))return [];
 const usedEvidence=new Set(connectionIds(connection).map(id=>resolvedCard(project,id)?.evidenceId));
 const shared=connectionClaimIds(connection).length>0;
 return allCards(project).filter(card=>card.boardId===connection.boardId&&!card.attributes?.archived&&!hasEndpoint(connection,card.id)&&
   (!shared||card.type==='person'&&!usedEvidence.has(card.evidenceId)));
}
function decorateBranchEditor(host,connection){
 const available=branchCandidates(connection);
 if(!isBranched(connection)&&!available.length)return;
 const shared=connectionClaimIds(connection);
 const editor=document.createElement('section');
 editor.className='inspector-block';
 editor.innerHTML='<h3>Branching connection</h3><p class="inspector-help">Every card on the From side has this relationship to every card on the To side.</p>';
 for(const end of connectionSides){
   const side=end==='from'?'From':'To',ids=sideIds(connection,end);
   const group=document.createElement('div');
   group.innerHTML='<h4>'+side+'</h4>';
   if(isBranched(connection))for(const id of ids){
     const cardName=endpointItem(project,id).title;
     const row=document.createElement('div');
     row.className='branch-endpoint';
     const label=document.createElement('span');label.textContent=cardName;row.append(label);
     if(available.length){
       const replace=document.createElement('button');replace.type='button';replace.textContent='Replace';replace.dataset.branchEdit=id;
       replace.setAttribute('aria-label','Replace '+cardName+' branch');
       replace.onclick=()=>run(()=>chooseBranchCard(connection,end,available,id));row.append(replace);
     }
     if(ids.length>1){
       const remove=document.createElement('button');remove.type='button';remove.textContent='Remove';remove.dataset.branchEdit=id;
       remove.setAttribute('aria-label','Remove '+cardName+' branch');
       remove.onclick=()=>run(()=>editBranchSide(connection,end,ids.filter(value=>value!==id),{remove:true}));row.append(remove);
     }
     group.append(row);
   }
   if(available.length&&ids.length<branchLimit){
     const add=document.createElement('button');add.type='button';add.textContent='Add '+side.toLowerCase()+' branch…';
     add.onclick=()=>run(()=>chooseBranchCard(connection,end,available));group.append(add);
   }
   editor.append(group);
 }
 if(isBranched(connection)){
   for(const selector of ['[data-field=from]','[data-field=to]','[data-field=routing]'])host.querySelector(selector)?.closest('label')?.remove();
   for(const button of host.querySelectorAll('[data-action=endpoint-junction]'))button.closest('.inspector-block').remove();
   for(const button of host.querySelectorAll('[data-action=bend],[data-action=clear-bend]'))button.remove();
   const routing=document.createElement('div');
   routing.innerHTML=label('Layout',options('branchLayout',connection.branchLayout||'trunk',[
     {value:'trunk',label:'Shared trunk'},{value:'tree',label:'Family tree'}
   ]))+label('Routing',options('branchMode',branchRouteKeys.some(key=>connection[key])?'manual':'automatic',[
     {value:'automatic',label:'Automatic'},{value:'manual',label:'Manual'}
   ]));
   routing.querySelector('[data-field=branchLayout]').onchange=event=>{
     const value=event.target.value;
     event.stopPropagation();
     mutate(()=>{for(const key of branchLayoutKeys)delete connection[key];connection.branchLayout=value;});
   };
   routing.querySelector('[data-field=branchMode]').onchange=event=>{
     event.stopPropagation();
     if(event.target.value==='automatic')mutate(()=>{for(const key of branchRouteKeys)delete connection[key];});
     else{
       const handle=$('[data-branch-junction="'+connection.id+'"]');
       const a=endpointPosition(project,connection,'from'),b=endpointPosition(project,connection,'to');
       const point=handle?{x:Number(handle.getAttribute('cx')),y:Number(handle.getAttribute('cy'))}:{x:(a.x+b.x)/2,y:(a.y+b.y)/2};
       mutate(()=>{connection.branchPoint=point;});
     }
   };
   editor.firstElementChild.after(routing);
   if(branchRouteKeys.some(key=>connection[key])){
     const reset=document.createElement('button');reset.type='button';reset.textContent='Reset to automatic';
     reset.onclick=()=>mutate(()=>{for(const key of branchRouteKeys)delete connection[key];});routing.append(reset);
   }
 }
 if(connection.branchClaims){
   const rename=document.createElement('button');rename.type='button';rename.textContent='Edit relationship label…';
   rename.onclick=()=>run(()=>renameBranchClaims(connection));editor.append(rename);
   const heading=document.createElement('h4');heading.textContent='Shared claims';editor.append(heading);
   for(const id of shared){
     const claim=project.relationshipClaims.find(claim=>claim.id===id);
     const from=project.evidence.find(item=>item.id===claim.fromEvidenceId),to=project.evidence.find(item=>item.id===claim.toEvidenceId);
     const button=document.createElement('button');button.type='button';button.className='relationship-link';
     button.textContent=from.title+' '+claim.type+' '+to.title+' · '+claim.certainty;
     button.onclick=()=>researchWorkspaces.openClaim(id);
     const status=document.createElement('label');status.className='field';status.textContent='Certainty';
     const field=document.createElement('select');
     field.setAttribute('aria-label','Certainty for '+from.title+' → '+to.title);
     for(const certainty of CLAIM_CERTAINTIES){
       const option=document.createElement('option');option.value=certainty;
       option.textContent=certainty[0].toUpperCase()+certainty.slice(1);
       field.append(option);
     }
     field.value=claim.certainty;
     field.onchange=()=>{
       const certainty=field.value;
       mutate(()=>updateClaim(project,id,{certainty}));
       $('#inspector [data-branch-certainty="'+id+'"]')?.focus();
     };
     field.dataset.branchCertainty=id;
     status.append(field);
     const row=document.createElement('div');row.append(button,status);editor.append(row);
   }
   for(const field of ['label','relationshipType','certainty','arrow'])host.querySelector('[data-field='+field+']')?.closest('label')?.remove();
 }else if(isBranched(connection)&&connectionIds(connection).every(id=>resolvedCard(project,id)?.type==='person')){
   const button=document.createElement('button');button.type='button';button.textContent='Link branches to shared claims…';
   button.onclick=()=>run(()=>editBranchSide(connection));editor.append(button);
 }
 const heading=host.querySelector('.inspector-title, h2');
 if(heading)heading.after(editor);else host.prepend(editor);
}
async function chooseBranchCard(connection,end,candidates,replacing){
 const result=await form(replacing?'Replace branch endpoint':'Add branch endpoint',[{name:'card',label:'Evidence card',type:'select',
   options:candidates.map(card=>({value:card.id,label:card.title}))}],replacing?'Replace endpoint':'Add endpoint');
 if(!result||!project.connections.includes(connection))return;
 const ids=sideIds(connection,end);
 await editBranchSide(connection,end,replacing?ids.map(id=>id===replacing?result.card:id):[...ids,result.card]);
}
async function renameBranchClaims(connection){
 const before=project;
 const value=effectiveConnection(project,connection).label;
 const fields=[{name:'type',label:'Relationship label',value,max:100,required:true}];
 if(connection.labelMode&&connection.labelMode!=='center'||connection.fromLabel||connection.toLabel)fields.push(
   {name:'fromLabel',label:'From-side label on this connection',value:connection.fromLabel},
   {name:'toLabel',label:'To-side label on this connection',value:connection.toLabel});
 const result=await form('Edit relationship label',fields,'Save label');
 if(!result||project!==before||!project.connections.includes(connection))return;
 const candidate=clone(project), edge=candidate.connections.find(edge=>edge.id===connection.id);
 for(const key of ['fromLabel','toLabel'])if(result[key]!==undefined)edge[key]=result[key].trim();
 if(result.type.trim()===value&&edge.fromLabel===connection.fromLabel&&edge.toLabel===connection.toLabel)return;
 renameConnectionClaims(candidate,edge,result.type);
 validateProject(candidate);
 mutate(()=>{project=candidate;});
}
async function editBranchSide(connection,end,ids,{remove=false}={}){
 const before=project;
 const shared=connectionClaimIds(connection);
 const previousIds=end?sideIds(connection,end):[];
 const adding=Boolean(end&&!remove&&ids.some(id=>!previousIds.includes(id)));
 const removing=Boolean(end&&remove&&previousIds.some(id=>!ids.includes(id)));
 if(!shared.length&&end){mutate(()=>{setBranchSide(connection,end,ids);if(adding)playDeskEvent('board.relationship.created');else if(removing)playDeskEvent('board.relationship.removed');});return;}
 const seed=project.relationshipClaims?.find(claim=>claim.id===shared[0]);
 let type=seed?.type||connection.label.trim().slice(0,100);
 if(!remove&&(!type||(!isBranched(connection)&&/^related to$/i.test(type)))){
   const result=await form('Name the branching relationship',[{name:'type',label:'Relationship label',value:type,max:100,required:true}],'Review claims');
   if(!result||project!==before||!project.connections.includes(connection))return;
   type=result.type.trim();
   if(!type)throw Error('Enter a relationship label.');
 }
 const candidate=clone(project), edge=candidate.connections.find(edge=>edge.id===connection.id);
 if(seed&&seed.type!==type)renameConnectionClaims(candidate,edge,type);
 const proposed=clone(edge);
 if(end)setBranchSide(proposed,end,ids);
 const plan=planClaimBranches(candidate,proposed,{type,directed:seed?.directed??effectiveConnection(project,connection).arrow});
 if(!remove){
   const name=id=>candidate.evidence.find(item=>item.id===id)?.title||'Entity';
   const preview=plan.ids.map(id=>{
     const added=plan.created.find(claim=>claim.id===id);
     const claim=added||candidate.relationshipClaims.find(claim=>claim.id===id);
     const action=added?'create':id===seed?.id&&seed.type!==type?'rename':'reuse';
     return name(claim.fromEvidenceId)+' '+claim.type+' '+name(claim.toEvidenceId)+' ('+action+' · '+claim.certainty+(claim.periodLabel?' · '+claim.periodLabel:'')+')';
   }).join('\n');
   const accepted=await form('Review shared claims',[{name:'pairs',label:'Claims shown by this connection',type:'textarea',value:preview,readOnly:true}],'Save branches');
   if(!accepted||project!==before||!project.connections.includes(connection))return;
 }
 const removed=remove?shared.filter(id=>!plan.ids.includes(id)):[];
 let scope;
 if(removed.length){
   scope=await chooseBoardDeletion('Remove branch');
   if(!scope||project!==before||!project.connections.includes(connection))return;
 }
 applyClaimBranches(candidate,edge,proposed,plan);
 if(scope?.scope==='everywhere')for(const id of removed)removeClaim(candidate,id);
 validateProject(candidate);
 mutate(()=>{project=candidate;if(adding)playDeskEvent('board.relationship.created');else if(removing)playDeskEvent('board.relationship.removed');});
}
function focusBranch(id,branch){
 select(id,'connection');
 workspaceLayout.showRight();
 const editor=$('#inspector .inspector-block:has([data-branch-edit])');
 (editor?.querySelector('[data-branch-edit="'+branch+'"]')||$('#inspector [data-field=label]'))?.focus();
}
function openSourceEvidence(id){
 const record=project.evidence.find(item=>item.id===id);
 if(!record)return;
 rememberLocation();
 if(personEvidence.focused())personEvidence.focus('');
 mode='research';panel='list';tagUI.reset();tagUI.filter.scope='project';
 researchWorkspaces.showRecord(!!record.attributes?.archived);
 mediaViewer.hide();select(id,'evidence');renderAll();workspaceLayout.showRight();finishLocation();
 $('#list-panel [data-select-evidence="'+CSS.escape(id)+'"]')?.focus();
}
function showSourceUsage(id){
 select(id,'source');workspaceLayout.showRight();
 $('#source-dossier-tab-used')?.click();
}
function sourceUsedByMarkup(id){
 const rows=sourceUse(project,id).map(record=>'<button class="relationship-link" data-open-source-evidence="'+record.id+'">'+esc(record.title)+'</button>');
 for(const connection of project.connections.filter(c=>c.citations.some(cite=>cite.sourceId===id)))rows.push('<button class="relationship-link" data-inspect-connection="'+connection.id+'">Relationship: '+esc(connection.label)+'</button>');
 return rows.join('')||'<p class="muted">No evidence references this source yet.</p>';
}
function renderSources(){sourceLibrary.render();}

function renderList(){
 if(researchWorkspaces){
  const reveal=mode==='research'&&panel==='list'&&selectedKind==='evidence'&&draftEvidenceLocation?.caseId===project.id&&draftEvidenceLocation.evidenceId===selection[0]
   ?evidenceRows(project,activeBoardId,'project').find(record=>record.evidenceId===selection[0]):null;
  if(mode==='research'&&panel==='list'&&(reveal||!personEvidence.render($('#list-panel'),()=>search,()=>{search=workspaceSearch.value='';}))){
   researchWorkspaces.evidence($('#list-panel'),filteredCards(),reveal);
   personEvidence.chooser($('#list-panel'));
   const add=document.createElement('button');add.type='button';add.textContent='Add witness statement';
   add.onclick=()=>run(()=>investigations.createStatement());$('#list-panel .workspace-actions')?.append(add);
  }else if(mode==='research'&&panel==='list'){
   const mark=document.createElement('button');mark.type='button';mark.textContent='Mark as evidence…';
   mark.setAttribute('aria-keyshortcuts','M');
   mark.disabled=selectedKind!=='evidence'||!selected();
   mark.onclick=()=>run(()=>markSelectedRecords({designation:'include'}));
   $('#list-panel .person-evidence-header')?.append(mark);
   const person=personEvidence.focused();
   if(person?.type==='person'){
    const add=document.createElement('button');add.type='button';add.textContent='Add witness statement';
    add.onclick=()=>run(()=>investigations.createStatement({personId:person.id}));
    $('#list-panel .person-evidence-header')?.append(add);
   }
  }
  researchWorkspaces.renderRelationships();
  return;
 }
 const rows=filteredCards();$('#list-panel').innerHTML='<h2>Evidence <span class="count">'+rows.length+'</span></h2>'+rows.map(c=>'<div class="list-row" data-evidence-row="'+c.evidenceId+'"><button '+(c.unplaced?'data-navigate-evidence="'+c.evidenceId+'"':'data-jump-card="'+c.id+'" data-navigate-evidence="'+c.evidenceId+'"')+'><span>'+cardIcon(evidenceType(c))+'</span><strong>'+esc(c.title)+'</strong><small>'+esc(c.status)+(c.private?' · Private':'')+(c.unplaced?' · No board appearance':tagUI.filter.scope==='project'?' · '+esc(project.boards.find(b=>b.id===c.boardId)?.title)+' · '+c.appearanceCount+' appearance'+(c.appearanceCount===1?'':'s'):'')+'</small></button>'+(c.unplaced?'<button data-place-evidence="'+c.evidenceId+'" aria-label="Place '+esc(c.title)+' on a board">Place on board…</button>':'<button data-select-card="'+c.id+'" aria-label="Edit '+esc(c.title)+'">Edit</button>')+'</div>').join('')+'<h2>Relationships</h2>'+project.connections.filter(c=>c.boardId===activeBoardId).map(c=>'<button class="list-relationship" data-inspect-connection="'+c.id+'">'+esc(endpointLabel(project,c,'from'))+' <strong>'+esc(c.label)+(c.certainty?' · '+relationshipCertainty(c):'')+' →</strong> '+esc(endpointLabel(project,c,'to'))+'</button>').join('');
}

function renderChapters(){
 $('#chapter-nav').innerHTML=project.chapters.map(ch=>'<div class="chapter"><button class="chapter-title" data-rename-chapter="'+ch.id+'">'+esc(ch.title)+' <span>✎</span></button>'+project.views.map((v,i)=>v.chapterId===ch.id?'<button class="view-nav '+(i===viewIndex?'active':'')+'" data-view="'+i+'"><span>▣</span>'+esc(v.title)+(v.needsReview?'<i title="Research changed. Review this view.">•</i>':'')+'</button>':'').join('')+'</div>').join('');
}
let storyCueReady=Promise.resolve(true);
function renderStory({syncEditor=true}={}){
 if(deskOpen)return;
 const token=++storyToken,v=project.views[viewIndex];
 if(syncEditor)syncStoryEditor(v);
 updatePresenterControls();
 $('#present').disabled=!project.views.length;
 if(!v){$('#story-stage').innerHTML='<div class="stage-empty"><h2>Your research has a story.</h2><p>Add a step or save a board view to start your Story.</p></div>';$('#presenter-notes').value='';$('#view-strip').innerHTML='';return;}
 const data=audienceProjection(project,v.id);
 if(webCompanion||mode!=='story'||data.presenter&&!data.cards[0]?.imageApproved)stageResize=buildStage($('#story-stage'),data,step);$('#view-position').textContent='View '+(viewIndex+1)+' of '+project.views.length+' · '+v.title;
 if(document.activeElement!==$('#presenter-notes'))$('#presenter-notes').value=v.notes;
 $('#view-strip').innerHTML=project.views.map((v,i)=>{
  const layout=v.presenter&&presenterLayouts.find(layout=>layout.value===v.presenter.layout).label;
  const timing=v.presenter&&(v.presenter.hold?'Hold':v.presenter.duration==null?'Manual':Number((v.presenter.duration/1000).toFixed(1))+' s');
  return '<button class="view-thumb '+(i===viewIndex?'active':'')+'" data-view="'+i+'" '+(i===viewIndex?'aria-current="step"':'')+'><span class="thumb-art">'+(layout?esc(layout)+'<small>'+esc(timing)+'</small>':'<i></i><i></i><i></i>')+'</span><strong>'+(i+1)+'. '+esc(v.title)+'</strong></button>';
 }).join('');
 $('#reveal-next').textContent=hasImageDetailCue(data)&&step===1?'Show image detail →':v.reveal&&step<revealGroups(data).length?'Reveal next →':'Next view →';
 const preview=mode==='story'&&(!webCompanion||!presenting)&&(!data.presenter||data.cards[0]?.imageApproved)
  ?window.desktop.prepareView({project:clone(project),viewId:v.id}).then(prepared=>{
   if(token===storyToken&&prepared)stageResize=buildStage($('#story-stage'),prepared,step);
   return !!prepared;
  }).catch(error=>{if(token===storyToken&&!error.message.includes('cancelled'))toast(error.message,true);return false;})
  :Promise.resolve(true);
 const cue=step;
 storyCueReady=presenting
  ?run(()=>window.desktop.present({project:clone(project),viewId:v.id,step:cue,reduced,cutout:storyCutout}))
  :preview;
}

const storyEditor=$('#presenter-step-editor');
let storyEditorView=null,storyEditorProject=null,storyRehearsal=false,storyCutout=false;
const storyFields=storyEditor.elements;
const storyAppearanceControl=$('#story-appearance');
storyAppearanceControl.addEventListener('change',event=>{
 const field=event.target;
 if(!Object.hasOwn(defaultStoryAppearance,field.name))return;
 const appearance=project.storyAppearance||defaultStoryAppearance;
 if(appearance[field.name]===field.value)return;
 mutate(()=>project.storyAppearance={...appearance,[field.name]:field.value});
});

function storyCardOptions(view){
 const used=storyFields.picker.value==='used';
 const usedIds=new Set(project.views.filter(candidate=>candidate!==view).flatMap(candidate=>candidate.cardIds));
 const query=storyFields.query.value.trim().toLocaleLowerCase();
 const candidates=allCards(project).filter(card=>!card.attributes?.archived&&(used?usedIds.has(card.id):card.boardId===view.boardId));
 const selectionView={id:'presenter-picker',cardIds:candidates.map(card=>card.id)};
 const visible=new Set(audienceProjection({...project,views:[selectionView]},selectionView.id).cards.map(card=>card.id));
 const options=candidates.filter(card=>visible.has(card.id)&&(card.id===view.cardIds[0]||card.title.toLocaleLowerCase().includes(query)));
 const selected=view.cardIds[0];
 if(selected&&!options.some(card=>card.id===selected)){
  const card=resolvedCard(project,selected);
  if(card)options.unshift(card);
 }
 storyFields.cardId.replaceChildren(new Option('Choose a card',''),...options.map(card=>new Option(card.title,card.id)));
 storyFields.cardId.value=selected||'';
}

function syncStoryEditor(view){
 if(storyEditorProject!==project){
  storyEditorProject=project;
  storyRehearsal=false;
  storyEditorView=null;
 }
 storyAppearanceControl.hidden=!view?.presenter;
 const appearance=project.storyAppearance||defaultStoryAppearance;
 for(const name of Object.keys(defaultStoryAppearance))storyAppearanceControl.querySelector('[name="'+name+'"]').value=appearance[name];
 storyEditor.hidden=!view?.presenter;
 if(!view?.presenter){storyEditorView=null;return;}
 if(storyEditorView!==view){
  storyFields.query.value='';
  storyFields.picker.value='board';
 }
 storyEditorView=view;
 const model=view.presenter;
 storyFields.chapterId.replaceChildren(...project.chapters.map(chapter=>new Option(chapter.title,chapter.id)));
 storyFields.chapterId.value=view.chapterId;
 const values={stepTitle:view.title,layout:model.layout,cameraSide:model.cameraSide,format:model.format,headline:model.headline,detail:model.detail,hold:model.hold?'hold':'auto',duration:model.duration==null?'':model.duration/1000,detailDuration:model.detailDuration==null?'':model.detailDuration/1000,imageShape:model.imageShape||'',imageZoom:model.imageDetail?.zoom??2,imageX:model.imageDetail?.x??50,imageY:model.imageDetail?.y??50};
 for(const [key,value] of Object.entries(values))if(storyFields[key]!==document.activeElement)storyFields[key].value=value;
 storyEditor.querySelector('.story-card-fields').hidden=model.layout==='presenter';
 storyFields.cameraSide.closest('label').hidden=model.layout!=='split';
 storyFields.detail.closest('label').hidden=model.format==='headline';
 $('#story-image-shape').hidden=model.format!=='image';
 $('#story-detail-duration').hidden=model.format!=='image'||!model.imageDetail;
 storyFields.detailDuration.disabled=model.hold;
 storyFields.duration.disabled=model.hold;
 $('#story-image-detail').hidden=model.format!=='image';
 storyFields.detailCue.checked=!!model.imageDetail;
 for(const key of ['imageZoom','imageX','imageY'])storyFields[key].disabled=!model.imageDetail;
 storyCardOptions(view);
}

function insertPresenterStep({camera=false,duplicate=false,asset=null,imageSize=null}={}){
 const previous=project.views[viewIndex];
 if(duplicate&&!previous?.presenter)return;
 const name=duplicate?previous.title.slice(0,193)+' (copy)':camera?'Camera beat':asset?.title||'New presenter step';
 const model={layout:camera?'presenter':'split',cameraSide:previous?.presenter?.cameraSide||'left',format:asset?.kind==='image'?'image':'quote',headline:'',detail:'',hold:camera,duration:null};
 const view=duplicate?{...clone(previous),id:uid(),title:name}:{id:uid(),title:name,boardId:previous?.boardId||activeBoardId,chapterId:previous?.chapterId||project.chapters[0].id,notes:'',cardIds:[],reveal:false,transition:'fade',presenter:model};
 if(!duplicate&&!asset)captureView(project,view);
 stopStoryClock();
 storyRehearsal=false;
 mutate(()=>{
  if(asset){
   const existing=project.evidence.find(record=>record.sourceId===asset.id&&!record.private&&
    !record.attributes?.archived&&record.citations.some(cite=>cite.sourceId===asset.id&&cite.locator==='Original source'));
   let placement=existing&&project.cards.find(item=>item.evidenceId===existing.id&&item.boardId===view.boardId);
   if(existing&&!placement)placement=fitNewMediaPlacement(reuseEvidence(project,existing.id,view.boardId,200,180),imageSize);
   if(!placement){placement=fitNewMediaPlacement(sourceCard(asset),imageSize);addEvidence(project,placement,view.boardId);}
   view.cardIds=[placement.id];
   captureView(project,view);
  }
  viewIndex=previous?viewIndex+1:0;
  project.views.splice(viewIndex,0,view);
  mode='story';step=1;
 });
 storyFields.stepTitle.focus();
 storyFields.stepTitle.select();
}

storyEditor.addEventListener('submit',event=>event.preventDefault());
let storyTextEdit=null;
storyEditor.addEventListener('focusout',()=>{storyTextEdit=null;});
storyEditor.addEventListener('input',event=>{
 const view=project.views[viewIndex],field=event.target;
 if(!view?.presenter||!['stepTitle','headline','detail'].includes(field.name))return;
 if(storyTextEdit!==field){history.record(project);storyTextEdit=field;}
 if(field.name==='stepTitle')view.title=field.value.trim()||'Untitled step';
 else view.presenter[field.name]=field.value;
 changed();
 renderStory({syncEditor:false});
 if(field.name==='stepTitle')renderChapters();
});
storyEditor.addEventListener('change',event=>{
 const view=project.views[viewIndex],field=event.target,key=field.name;
 if(!view?.presenter||!key||['stepTitle','headline','detail'].includes(key))return;
 if(key==='picker'){storyCardOptions(view);return;}
 if(key==='query')return;
 if(!field.checkValidity()){field.reportValidity();return;}
 const model=view.presenter;
 mutate(()=>{
  if(key==='layout'){
   model.layout=field.value;
   if(model.layout==='presenter'){view.cardIds=[];captureView(project,view);}
  }else if(key==='cardId'){
   const card=resolvedCard(project,field.value);
   view.cardIds=card?[card.id]:[];
   if(card)view.boardId=card.boardId;
   captureView(project,view);
  }else if(key==='hold')model.hold=field.value==='hold';
  else if(key==='chapterId')view.chapterId=field.value;
  else if(key==='detailCue'){
   model.imageDetail=field.checked?{zoom:2,x:50,y:50}:null;
   step=1;
  }else if(['imageZoom','imageX','imageY'].includes(key)){
   const coordinate={imageZoom:'zoom',imageX:'x',imageY:'y'}[key];
   if(model.imageDetail)model.imageDetail[coordinate]=Number(field.value);
  }
  else if(key==='duration'||key==='detailDuration')model[key]=field.value===''?null:Math.round(Number(field.value)*1000);
  else if(key==='imageShape')model.imageShape=field.value||null;
  else model[key]=field.value;
 });
});
storyFields.query.oninput=()=>{if(storyEditorView)storyCardOptions(storyEditorView);};

let storyClock=null;
function stopStoryClock(){
 clearTimeout(storyClock?.timer);
 storyClock=null;
 updatePresenterControls();
}
function updatePresenterControls(){
 if(storyClock?.project!==project){
  clearTimeout(storyClock?.timer);
  storyClock=null;
 }
 const view=project.views[viewIndex];
 $('#story-step-actions [data-action=inline-export-audience]').disabled=exportingAudience;
 $('#story-step-actions [data-action=inline-cancel-audience-export]').hidden=!exportingAudience;
 const editorMode=mode==='story'&&(!!view?.presenter||!view);
 document.body.classList.toggle('story-editor-open',editorMode);
 document.body.classList.toggle('story-preview-cutout',storyCutout);
 $('#story-step-fields').hidden=storyRehearsal;
 $('#story-rehearsal-monitor').hidden=!storyRehearsal;
 $('#toggle-story-rehearsal').setAttribute('aria-pressed',String(storyRehearsal));
 $('#toggle-story-rehearsal').textContent=storyRehearsal?'Back to editing':'Rehearsal view';
 $('#story-camera-cutout').setAttribute('aria-pressed',String(storyCutout));
 $('#duplicate-presenter-step').disabled=!view?.presenter;
 $('#story-current-step').textContent=view?.title||'No step selected';
 $('#story-talking-point').textContent=view?.notes||'No talking point for this step.';
 const approval=$('#presenter-image-approval');
 const item=view?.presenter?.format==='image'&&evidenceFor(project,view.cardIds[0]);
 const eligible=item&&audienceProjection(project,view.id).cards[0]?.imageAvailable;
 approval.hidden=!eligible;
 const checkbox=approval.querySelector('input');
 checkbox.checked=!!(eligible&&item.audienceImage);
 approval.querySelector('span').textContent=item?.type==='person'?'Allow this portrait in audience views':'Allow this image in audience views';
 $('#restart-presenter-step').disabled=!view;
 $('#rehearse-story').disabled=!view?.presenter&&storyClock?.kind!=='rehearse';
 $('#play-story-timing').disabled=!view&&storyClock?.kind!=='play';
 $('#rehearse-story').textContent=storyClock?.kind==='rehearse'?'Finish rehearsal':'Record rehearsal';
 $('#play-story-timing').textContent=storyClock?.kind==='play'?(storyClock.paused?'Resume timing':'Pause timing'):'Play rehearsal timing';
 const next=project.views[viewIndex+1];
 const imageDetail=view?.presenter?.imageDetail&&step===1&&hasImageDetailCue(audienceProjection(project,view.id));
 $('#story-next-clue').textContent=imageDetail?'Image detail':next?(next.presenter&&audienceProjection(project,next.id).presenter.headline||next.title):'End of rundown';
 const state=storyClock?.kind==='rehearse'?'Recording cue timing':storyClock?.kind==='play'?(storyClock.paused?'Timing paused':storyClock.timer?'Timed playback':storyClock.preparing?'Preparing the cue':'Waiting for your cue'):'Manual cues';
 $('#presenter-cue-status').textContent=state+(next?' · Next: '+next.title:' · Last step');
}

async function updateAudienceImage(id,checked,control){
 const original=project,item=evidenceFor(original,id),sourceId=entityImageSourceId(item);
 if(!item)return;
 if(!checked){mutate(()=>{item.audienceImage=false;delete item.audienceImageHash;});return;}
 if(!sourceId){toast('Attach an image before approving it.',true);control.checked=false;return;}
 control.disabled=true;
 try{
  if(!await persist())return;
  const approval=await window.desktop.approveImage(sourceId);
  if(project===original&&evidenceFor(project,id)===item&&entityImageSourceId(item)===sourceId){
   mutate(()=>{item.audienceImage=true;item.audienceImageHash=approval.hash;});
  }
 }finally{
  control.disabled=false;
  updatePresenterControls();
  renderInspector();
 }
}
function scheduleStoryCue(remaining){
 const clock=storyClock,view=project.views[viewIndex];
 if(!clock||clock.kind!=='play'||clock.paused)return;
 clearTimeout(clock.timer);
 clock.timer=null;
 const generation=clock.generation=(clock.generation||0)+1;
 const cue=step;
 const duration=remaining??(step>1?view?.presenter?.detailDuration:view?.presenter?.duration);
 clock.preparing=!!duration&&!view.presenter.hold;
 if(clock.preparing)storyCueReady.then(ready=>{
  const isCurrent=()=>storyClock===clock&&clock.project===project&&clock.generation===generation&&mode==='story'&&project.views[viewIndex]===view&&step===cue;
  if(!isCurrent()||clock.paused)return;
  clock.preparing=false;
  if(ready){
   clock.deadline=performance.now()+duration;
   clock.timer=setTimeout(()=>{if(isCurrent()&&!clock.paused)next();},duration);
  }
  updatePresenterControls();
 });
 updatePresenterControls();
}
function recordCurrentCue(){
 const clock=storyClock,view=project.views[viewIndex];
 if(clock?.kind==='rehearse'&&clock.project===project&&view?.presenter){
  const durations=clock.durations.get(view.id)||{};
  durations[step>1?'detailDuration':'duration']=Math.min(3600000,Math.max(300,Math.round(performance.now()-clock.started)));
  clock.durations.set(view.id,durations);
  clock.started=performance.now();
 }
}
function toggleRehearsal(){
 if(storyClock?.kind==='rehearse'){
  recordCurrentCue();
  const {durations,startId}=storyClock;
  stopStoryClock();
  if(durations.size)mutate(()=>{
   for(const view of project.views)if(view.presenter&&durations.has(view.id))Object.assign(view.presenter,durations.get(view.id));
  });
  const start=project.views.findIndex(view=>view.id===startId);
  if(start>=0)chooseView(start);
  return;
 }
 stopStoryClock();
 storyRehearsal=true;
 storyClock={kind:'rehearse',project,durations:new Map(),startId:project.views[viewIndex]?.id,started:performance.now()};
 updatePresenterControls();
}
function toggleTimedStory(){
 if(storyClock?.kind==='play'){
  const clock=storyClock;
  if(clock.paused){clock.paused=false;scheduleStoryCue(clock.remaining);}
  else{
   clock.remaining=clock.timer?Math.max(1,clock.deadline-performance.now()):undefined;
   clearTimeout(clock.timer);clock.timer=null;clock.preparing=false;clock.paused=true;updatePresenterControls();
  }
  return;
 }
 const chapterId=project.views[viewIndex]?.chapterId;
 const firstTimed=project.views.findIndex(view=>view.chapterId===chapterId&&view.presenter?.duration);
 if(firstTimed<0){toast('Record a rehearsal or enter a step duration to play timed cues.');return;}
 stopStoryClock();
 storyRehearsal=true;
 storyClock={kind:'play',project,paused:false};
 chooseView(firstTimed);
}

function fitBoard({includeCollapsed=false,transition=false,animate=true,audible=false}={}){
 const cards=[...allCards(project).filter(c=>c.boardId===activeBoardId&&!c.attributes?.archived&&!project.sections.some(s=>s.id===c.sectionId&&s.collapsed)).map(visibleGeometry),...junctions(project).filter(j=>j.boardId===activeBoardId).map(j=>({...j,width:24,height:24})),...project.connections.filter(c=>c.boardId===activeBoardId).flatMap(c=>[...['from','to'].filter(end=>c[end]===null).map(end=>c[end+'Point']),...branchRouteKeys.map(key=>c[key]).filter(Boolean)].map(point=>({...point,width:24,height:24})))];
 if(includeCollapsed)for(const section of project.sections)if(section.boardId===activeBoardId&&section.collapsed)cards.push({...section,width:Math.min(section.width,300),height:68});
 const rect=$('#viewport').getBoundingClientRect();if(!cards.length||rect.width<1)return;
 const minX=Math.min(...cards.map(c=>c.x))-55,minY=Math.min(...cards.map(c=>c.y))-70,maxX=Math.max(...cards.map(c=>c.x+c.width))+55,maxY=Math.max(...cards.map(c=>c.y+c.height))+50;
 const zoom=Math.max(.000001,Math.min(1.1,rect.width/(maxX-minX),rect.height/(maxY-minY)));
 const camera={zoom,x:(rect.width-(maxX-minX)*zoom)/2-minX*zoom,y:(rect.height-(maxY-minY)*zoom)/2-minY*zoom};
 if(audible&&(Math.abs(camera.x-viewport.x)>1e-6||Math.abs(camera.y-viewport.y)>1e-6||Math.abs(camera.zoom-viewport.zoom)>1e-8))playDeskEvent('board.view.adjusted');
 if(animate)boardMotion.move(camera,{crossBoard:transition,interpolate:true});
 else{boardMotion.cancel();viewport=camera;transformWorld();}
}
function zoom(factor,point,{animate=false}={}){
 if(!animate)boardMotion.cancel({retainPosition:true});
 const rect=$('#viewport').getBoundingClientRect(),x=point?.x??rect.width/2,y=point?.y??rect.height/2;
 const z=Math.max(.000001,Math.min(2,viewport.zoom*factor));
 const camera={x:x-(x-viewport.x)*z/viewport.zoom,y:y-(y-viewport.y)*z/viewport.zoom,zoom:z};
 if(animate)boardMotion.move(camera,{interpolate:true});
 else{viewport=camera;transformWorld();}
}
async function navigateEvidence(evidenceId,{preferredBoardId=activeBoardId,forcePlace=false,focusBoardCard=false}={}){
 const original=project,evidence=original.evidence.find(e=>e.id===evidenceId);if(!evidence){toast('This evidence is no longer available.',true);return;}
 const reveal=placement=>{rememberLocation();search='';workspaceSearch.value='';Object.assign(tagUI.filter,{include:[],exclude:[],cardInclude:[],cardExclude:[],match:'any',scope:'board',untagged:false,type:'',status:'',privacy:'',dateFrom:'',dateTo:'',...classificationDefaults()});peopleUI.filter.kind='';peopleUI.filter.certainty='';jumpCard(placement.id,{remember:false});if(focusBoardCard)boardCardNode(placement.id)?.focus({preventScroll:true});};
 const existing=original.cards.find(c=>c.evidenceId===evidenceId&&c.boardId===preferredBoardId)||original.cards.find(c=>c.evidenceId===evidenceId);if(existing&&!forcePlace){reveal(existing);return;}
 const r=await form('Place existing evidence on a board',[{name:'boardId',label:'Choose a board. Existing content, tags and sources are preserved.',type:'select',value:original.boards.some(b=>b.id===preferredBoardId)?preferredBoardId:activeBoardId,options:original.boards.map(b=>({value:b.id,label:b.title}))}],'Place evidence');if(!r||project!==original||!project.evidence.some(e=>e.id===evidenceId)||!project.boards.some(b=>b.id===r.boardId))return;
 let placement=project.cards.find(c=>c.evidenceId===evidenceId&&c.boardId===r.boardId);if(!placement){const owner=project,size=await mediaPlacementSize(project.evidence.find(item=>item.id===evidenceId));
 if(owner!==project||!project.boards.some(board=>board.id===r.boardId))return;
 const occupied=project.cards.filter(c=>c.boardId===r.boardId),x=occupied.length?Math.min(99000,Math.max(...occupied.map(c=>c.x+c.width))+60):100;mutate(()=>placement=fitNewMediaPlacement(reuseEvidence(project,evidenceId,r.boardId,x,150),size));connectionReuse.offer(project.id,r.boardId,[evidenceId]);}reveal(placement);
}
function jumpCard(id,{remember=true}={}){
 const c=resolvedCard(project,id);if(!c)return;if(c.attributes?.archived){panel='list';mode='research';tagUI.filter.scope='project';researchWorkspaces.showArchived();selection=[c.evidenceId];selectedKind='evidence';renderAll();return;}if(remember)rememberLocation();const crossBoard=mode!=='research'||panel!=='board'||activeBoardId!==c.boardId;activeBoardId=c.boardId;
 const section=project.sections.find(s=>s.id===c.sectionId);if(section?.collapsed)mutate(()=>section.collapsed=false,{render:false});
 mode='research';panel='board';selection=[id];selectedKind='card';renderAll();
 const r=$('#viewport').getBoundingClientRect(),box=visibleGeometry(c);
 boardMotion.move({...viewport,x:r.width/2-(box.x+box.width/2)*viewport.zoom,y:r.height/2-(box.y+box.height/2)*viewport.zoom},{crossBoard});
 markBoardDestination(id);finishLocation();
}

function focusNewBoardCards(ids,{boardId=activeBoardId,editTitle=false,remember=false}={}){
 if(!ids.length)return;
 if(remember)rememberLocation();
 activeBoardId=boardId;mode='research';panel='board';
 selection=ids;selectedKind='card';
 bulkBranchIds=[];bulkClaimId='';
 rankedNavigation.syncSelection(ids.length===1?ids[0]:null);
 const visibleIds=new Set(visibleBoardCards().map(card=>card.id));
 if(ids.some(id=>!visibleIds.has(id)))tagUI.reset({board:true});
 renderAll();
 if(editTitle&&!workspaceLayout.isFocused)workspaceLayout.showRight();
 const bounds=$('#viewport').getBoundingClientRect();
 const inspector=$('.inspector-shell').getBoundingClientRect();
 const availableWidth=inspector.width&&inspector.left>bounds.left&&inspector.left<bounds.right
  ?inspector.left-bounds.left:bounds.width;
 boardNavigation.fitSelection({availableWidth});
 if(editTitle){
  const title=$('#inspector [data-field="title"]');
  (title?.getClientRects().length?title:boardCardNode(ids[0]))?.focus({preventScroll:true});
 }
 if(remember){markBoardDestination(ids[0]);finishLocation();}
}

async function addEntity(kind){const r=await form('Add '+kind,[{name:'title',label:kind==='person'?'Full name':'Name',value:'',required:true},{name:'role',label:'Role / description',value:''},{name:'aliases',label:'Aliases / alternate names',value:''}],'Add '+kind);if(!r)return;const occupied=project.cards.filter(c=>c.boardId===activeBoardId),nextX=occupied.length?Math.max(...occupied.map(c=>c.x+c.width))+60:100;const c=card('person',Math.min(99000,nextX),160);c.title=r.title;c.height=280;c.width=280;c.attributes={...c.attributes,entityKind:kind,role:r.role,aliases:r.aliases,linkedEvidenceIds:[]};mutate(()=>addEvidence(project,c,activeBoardId),{render:false});focusNewBoardCards([c.id],{remember:true});}
async function attachPortrait(evidenceId=null){const p=project,e=evidenceId?p.evidence.find(e=>e.id===evidenceId):selectedKind==='evidence'?selected():evidenceFor(p,selection[0]);if(!e||e.type!=='person')return;const choice=await chooseEntityPortrait(p,e.id,{thumbnail:entityThumbnail});if(!choice||project!==p)return;if(choice.sourceId){const candidate=clone(p);useExistingImageAsPortrait(candidate,choice.sourceId,e.id);if(JSON.stringify(candidate)!==JSON.stringify(p))mutate(()=>useExistingImageAsPortrait(p,choice.sourceId,e.id));return;}const source=await pickSource({kind:'image'});if(!source||project!==p)return;mutate(()=>{p.sources.push(source);setEntityPortrait(p,e.id,source.id);},{render:false});await persist();renderAll();hydrateBoardImages();}
async function addCard(type,placement){
 const owner=project,boardId=activeBoardId;
 const placementIsCurrent=()=>project===owner&&activeBoardId===boardId&&!deskOpen&&(!placement||(placement.generation===loadGeneration&&placement.boardId===boardId));
 if(!placementIsCurrent())return;
 if(type==='event'){
  const rect=$('#viewport').getBoundingClientRect();
  const clamp=value=>Math.max(-100000,Math.min(100000,value));
  const center=rect.width?{x:clamp((rect.width/2-viewport.x)/viewport.zoom-130),y:clamp((rect.height/2-viewport.y)/viewport.zoom-90)}:{x:120,y:120};
  return addTimelineEvent(null,{board:true,placement:placement||center});
 }
 if(!Object.hasOwn(icons,type))return;
 const needsSource=['source','image','audio'].includes(type);
 const mediaSource=type==='source'?await chooseCardSource('Add source to board'):needsSource?await pickSource({kind:type}):null;
 if(needsSource&&!mediaSource)return;
 const c=mediaSource?sourceCard(mediaSource):createTypedCard(type);
 const size=mediaSource?await mediaPlacementSize(c,mediaSource):null;
 if(!placementIsCurrent())return;
 mode='research';panel='board';renderAll();
 const rect=$('#viewport').getBoundingClientRect();
 const x=placement?.x??Math.max(0,(rect.width/2-viewport.x)/viewport.zoom-130);
 const y=placement?.y??Math.max(0,(rect.height/2-viewport.y)/viewport.zoom-90);
 c.x=x;c.y=y;
 fitNewMediaPlacement(c,size);
 mutate(()=>{
  if(mediaSource&&!project.sources.some(source=>source.id===mediaSource.id))project.sources.push(mediaSource);
  addEvidence(project,c,boardId);
  playDeskEvent(c.type==='image'?'desk.photo.placed':'board.evidence.added-by-drop');
 },{render:false});
 if(mediaSource)await persist();
 if(!placementIsCurrent())return;
 focusNewBoardCards([c.id],{editTitle:true});
 if(type==='source')run(()=>fillYouTubeTitle(mediaSource.id));
}
function fitSection(s,{expandOnly=false}={}){
 const cards=project.cards.filter(c=>c.sectionId===s.id);if(!cards.length)return;
 const left=Math.min(...cards.map(c=>c.x))-25,top=Math.min(...cards.map(c=>c.y))-60;
 const right=Math.max(...cards.map(c=>c.x+c.width))+25,bottom=Math.max(...cards.map(c=>c.y+c.height))+25;
 const x=expandOnly?Math.min(s.x,left):left,y=expandOnly?Math.min(s.y,top):top;
 const width=(expandOnly?Math.max(s.x+s.width,right):right)-x;
 const height=(expandOnly?Math.max(s.y+s.height,bottom):bottom)-y;
 Object.assign(s,{x,y,width,height});
}
function expandSectionsForCards(cards){
 const sections=new Set();
 for(const card of cards){
  if(!card.sectionId)continue;
  const section=project.sections.find(s=>s.id===card.sectionId&&s.boardId===card.boardId);
  if(!section||section.collapsed)continue;
  if(card.x<section.x||card.y<section.y||card.x+card.width>section.x+section.width||card.y+card.height>section.y+section.height)sections.add(section);
 }
 for(const section of sections)fitSection(section,{expandOnly:true});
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
 const c=selected(),item=endpointItem(project,c[end]),point=endpointPosition(project,c,end),image=item?.type==='image'||!!entityImageSourceId(item)||project.sources.find(s=>s.id===item?.sourceId)?.kind==='document';if(!image){toast('Choose a card edge or junction in the endpoint selectors. Detail pins are available on images and document previews.',true);return;}
 const pendingForm=form(image?'Image detail pin':'Endpoint position',[{name:'x',label:image?'Horizontal position (%)':'Board X',type:'number',value:image?(c[end+'Detail']?.x??.5)*100:point.x},{name:'y',label:image?'Vertical position (%)':'Board Y',type:'number',value:image?(c[end+'Detail']?.y??.5)*100:point.y}]);
 if(image){const data=$('[data-card="'+item.id+'"] .source-image')?.src||assetCache.get(entityImageSourceId(item)||item.sourceId);if(typeof data==='string'){const preview=document.createElement('div');preview.className='detail-pin-preview';const img=document.createElement('img');img.src=data;img.alt='Click a detail in '+item.title+' or enter percentages below';const mark=document.createElement('span');mark.className='detail-pin-marker';preview.append(img,mark);$('#dialog-fields').prepend(preview);const update=()=>{mark.style.left=$('#dialog-fields input[name=x]').value+'%';mark.style.top=$('#dialog-fields input[name=y]').value+'%';};img.onclick=e=>{const r=img.getBoundingClientRect();$('#dialog-fields input[name=x]').value=Math.round((e.clientX-r.x)/r.width*10000)/100;$('#dialog-fields input[name=y]').value=Math.round((e.clientY-r.y)/r.height*10000)/100;update();};for(const input of $('#dialog-fields').querySelectorAll('input'))input.addEventListener('input',update);update();}}
 const r=await pendingForm;if(!r)return;
 const x=Number(r.x),y=Number(r.y);if(!Number.isFinite(x)||!Number.isFinite(y)||(image?x<0||x>100||y<0||y>100:Math.abs(x)>100000||Math.abs(y)>100000)){toast('Choose coordinates within '+(image?'0–100%.':'the board limits.'),true);return;}
 mutate(()=>{if(image)c[end+'Detail']={x:x/100,y:y/100};else{c[end]=null;c[end+'Point']={x,y};}});
}
async function connectJunction(){const j=selected(),targets=[...allCards(project),...junctions(project)].filter(c=>c.boardId===activeBoardId&&c.id!==j.id);if(!targets.length){toast('Add evidence or another connection point first.');return;}const r=await form('Connect from point',[{name:'to',label:'Target',type:'select',options:targets.map(c=>({value:c.id,label:c.title}))},{name:'label',label:'Relationship (optional)',value:''}]);if(!r)return;const c=inheritConnection(project,newConnection(activeBoardId,j.id,r.to,{label:r.label}));if(peopleUI.active()){overrideConnection(project,c,'arrow',true);c.certainty='unverified';}mutate(()=>{project.connections.push(c);playDeskEvent('board.relationship.created');});select(c.id,'connection');}
async function connectCard(){
 const from=resolvedCard(project,selection[0]);if(!from){toast('Select a card first, then choose Connect.');return;}
 const others=allCards(project).filter(c=>c.id!==from.id&&c.boardId===activeBoardId);if(!others.length){toast('Add another card to connect.');return;}
 const r=await form('Connect evidence',[{name:'to',label:'Connect '+from.title+' to',type:'select',options:others.map(c=>({value:c.id,label:c.title}))},{name:'label',label:'Relationship (optional)',value:''}],'Connect');
 if(!r)return;const c=inheritConnection(project,newConnection(activeBoardId,from.id,r.to,{label:r.label}));if(peopleUI.active()){overrideConnection(project,c,'arrow',true);c.certainty='unverified';}await finishEntityConnection(c);
}
async function cite(){
 let item=selected();if(item?.claimId)item=project.relationshipClaims.find(c=>c.id===item.claimId);if(!item||!item.citations)return;if(!project.sources.length){toast('Add a source in Sources first.');return;}
 const r=await form('Attach source citation',[{name:'sourceId',label:'Source',type:'select',options:project.sources.map(s=>({value:s.id,label:s.title}))},{name:'locator',label:'Page, paragraph, or timestamp',value:'',required:true,max:2000}],'Attach citation');
 if(r)mutate(()=>{const target=selectedKind==='card'?evidenceFor(project,item.id):item;const match=r.locator.match(/^page\s+(\d+)$/i);if(match)r.page=Number(match[1]);target.citations.push(r);});
}
async function addSource(){
 const r=await form('Add a source',[{name:'title',label:'Source title (optional for YouTube)'},{name:'url',label:'Web URL (optional)',type:'url',max:4000},{name:'author',label:'Author or publisher'},{name:'description',label:'Source context',type:'textarea'}],'Add source',values=>{
  if(!values.title.trim()&&!youtubeId(values.url))throw Error('Enter a source title.');
 });if(!r)return;
 const s={id:uid(),...r,title:r.title.trim()||linkSourceTitle(r.url),kind:r.url?'url':'reference',date:''};mutate(()=>project.sources.push(s));select(s.id,'source');run(()=>fillYouTubeTitle(s.id));
}
function fetchBoardLinkPreview(source,{refresh=false}={}){
 const original=project,url=source?.url;
 if(!safeLink(url)||!refresh&&source.linkPreview?.url===url)return;
 const pendingPreview=pendingLinkPreviews.get(source);
 if(pendingPreview?.url===url)return pendingPreview.task;
 const task=(async()=>{
  const result=await window.desktop.fetchLinkPreview(url);
  const fetchedThumbnail=await linkPreviewThumbnail(result.image);
  if(project!==original||!project.sources.includes(source)||source.url!==url)return;
  const previous=source.linkPreview?.url===url?source.linkPreview:null;
  const canUpdate=title=>title===linkSourceTitle(url)||!!previous?.title&&title===previous.title;
  const thumbnail=fetchedThumbnail||previous?.thumbnail;
  const apply=()=>{
   if(result.title){
    if(canUpdate(source.title))source.title=result.title;
    for(const card of project.evidence){
     if(card.type==='source'&&card.sourceId===source.id&&canUpdate(card.title))card.title=result.title;
    }
   }
   if(!source.description&&result.description)source.description=result.description;
   source.previewRequested=true;
   source.linkPreview={url,title:result.title||previous?.title||'',fetchedAt:new Date().toISOString(),...(thumbnail?{thumbnail}:{})};
  };
  if(refresh)mutate(apply);
  else {apply();changed();renderAll();}
 })().finally(()=>{if(pendingLinkPreviews.get(source)?.task===task)pendingLinkPreviews.delete(source);});
 pendingLinkPreviews.set(source,{url,task});
 return task;
}

function fitCardTitle(id){
 const card=project.cards.find(item=>item.id===id),node=$('#cards-layer [data-card="'+id+'"]');
 const title=node?.querySelector('h3');
 if(!card||!title)return;
 const heading=title.closest('.board-link-heading')||title;
 const previousWrap=node.dataset.titleWrap;
 const before=heading.getBoundingClientRect().height;
 let needed,extra;
 try{
  node.dataset.titleWrap='full';
  const bounds=heading.getBoundingClientRect();
  extra=(bounds.height-before)/viewport.zoom;
  needed=(bounds.bottom-node.getBoundingClientRect().top)/viewport.zoom+(node.querySelector('footer')?.offsetHeight||0)+8;
 }finally{node.dataset.titleWrap=previousWrap;}
 const preserveSpace=node.querySelector(':scope > .card-media, :scope > .board-attachment-list, :scope > p:not([hidden])');
 const height=Math.min(1200,Math.ceil(Math.max(card.height,needed,preserveSpace?card.height+extra:0)));
 if(extra<0.5&&height<=card.height)return;
 mutate(()=>{
  card.cardAppearance={...card.cardAppearance,titleWrap:'full'};
  card.height=height;
 });
 $('#cards-layer [data-card="'+id+'"]')?.focus({preventScroll:true});
}

$('#cards-layer').addEventListener('focusin',event=>{
 const card=event.target.closest('[data-card]');
 if(card!==event.target)return;
 const title=card.querySelector('h3');
 if(title&&title.scrollHeight>title.clientHeight+1)card.dataset.clippedTitle=title.textContent;
 else delete card.dataset.clippedTitle;
});

function queueDroppedLinkPreviews(items){
 const urls=new Set(items.filter(item=>item.kind==='url'&&!youtubeId(item.url)).map(item=>item.url));
 queueLinkPreviews(project.sources.filter(item=>urls.has(safeLink(item.url))));
}

function queueLinkPreviews(sources){
 if(!autoLinkPreviews)return;
 const original=project;
 for(const source of sources.filter(item=>item.kind==='url'&&!youtubeId(item.url))){
  const url=source.url;
  droppedLinkQueue=droppedLinkQueue.then(async()=>{
   const current=()=>autoLinkPreviews&&project===original&&project.sources.includes(source)&&source.url===url;
   if(!current())return;
   try{await fetchBoardLinkPreview(source);}
   catch(error){
    if(!error.message.includes('Source throttled;'))throw error;
    await new Promise(resolve=>setTimeout(resolve,1100));
    if(current())await fetchBoardLinkPreview(source);
   }
  }).catch(()=>{}); // The original card remains usable and its menu offers a retry.
 }
}

async function fillYouTubeTitle(sourceId,{retry=false}={}){
 const source=project.sources.find(item=>item.id===sourceId),id=youtubeId(source?.url);
 if(!id)return;
 const original=project,url=source.url;
 const hasPlaceholderCard=()=>project.evidence.some(item=>item.type==='source'&&item.sourceId===sourceId&&isYouTubePlaceholder(source,item.title));
 if(!isYouTubePlaceholder(source)&&!hasPlaceholderCard())return;
 const title=await window.desktop.fetchYouTubeTitle(id);
 if(project!==original||!project.sources.includes(source)||source.url!==url)return;
 if(!title||isYouTubePlaceholder(source,title)){if(retry)toast('YouTube could not supply a video title.');return;}
 let updated=false;
 if(isYouTubePlaceholder(source)){source.title=title;updated=true;}
 for(const item of project.evidence){
  if(item.type==='source'&&item.sourceId===sourceId&&isYouTubePlaceholder(source,item.title)){item.title=title;updated=true;}
 }
 if(updated){
  changed();
  renderBoard();renderSources();renderList();
  if(!$('#inspector').contains(document.activeElement))renderInspector();
 }
}
let importing=false;
function appendCardAttachments(host,record){
 const evidenceId=record.evidenceId||record.id,section=document.createElement('section');
 section.className='inspector-block card-attachment-settings';
 const heading=document.createElement('h3');heading.textContent='Media attachments';section.append(heading);
 const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>run(fn);return b;};
 for(const attachment of record.mediaAttachments||[]){
  const source=project.sources.find(s=>s.id===attachment.sourceId);if(!source)continue;
  const row=document.createElement('div'),title=document.createElement('strong');title.textContent=source.title;row.append(title);
  if(source.fileName&&source.fileName!==source.title){
   const original=document.createElement('small');original.textContent=source.fileName;row.append(original);
  }
  if(source.kind==='video'||youtubeId(source.url)){
   row.append(button(attachment.startTime?'Start at '+citationTime(attachment.startTime):'From beginning',async()=>{
    const edit=await form('Video start time',[{name:'seconds',label:'Seconds from beginning',value:String(attachment.startTime??0),type:'number',required:true}],'Save',data=>{
     if(!Number.isSafeInteger(Number(data.seconds))||Number(data.seconds)<0||Number(data.seconds)>86400)throw Error('Enter whole seconds between 0 and 86,400.');
    });
    if(edit&&project.sources.includes(source))await saveCardAttachment(evidenceId,source,{startTime:Number(edit.seconds)||undefined,replaceId:attachment.id});
   }));
  }
  row.append(button('Rename source…',async()=>{
   const edit=await form('Rename source',[{name:'title',label:'Source title',value:source.title,required:true}],'Rename');
   if(edit?.title.trim()&&project.sources.includes(source))mutate(()=>{source.title=edit.title.trim();});
  }),button('Replace…',()=>chooseCardAttachment(evidenceId,attachment.id)),button('Remove attachment',()=>{
   mutate(()=>removeCardAttachment(project,evidenceId,attachment.id));
  }));
  section.append(row);
 }
 section.append(button('Attach media…',()=>chooseCardAttachment(evidenceId)));
 host.append(section);
}

async function chooseCardAttachment(evidenceId,replaceId){
 const current=project;
 const sources=current.sources.filter(source=>attachmentSourceAllowed(source)&&source.kind!=='image'&&(source.kind!=='url'||videoLinkAttachment(source.url)));
 const choice=await form(replaceId?'Replace attachment':'Attach media',[{name:'action',label:'Choose or import media',type:'select',value:'image',searchLabel:'Search library by title or filename',options:[
  {value:'image',label:'Choose or import an image…'},{value:'video',label:'Import a video…'},{value:'link',label:'Enter a video link…'},
  ...sources.sort((a,b)=>a.title.localeCompare(b.title)).map(source=>({value:source.id,label:source.title+(source.fileName&&source.fileName!==source.title?' · '+source.fileName:'')}))
 ]}],'Continue');
 if(!choice||project!==current)return;
 if(choice.action==='link'){
  const input=await form('Attach video link',[{name:'url',label:'Video URL',max:4000,required:true}],'Attach',data=>{
   if(!videoLinkAttachment(data.url))throw Error('Enter a supported video link.');
  });
  if(input&&project===current)await attachVideoLink(evidenceId,videoLinkAttachment(input.url),replaceId);
  return;
 }
 let source;
 if(choice.action==='image'){
  const image=await chooseEntityPortrait(current,evidenceId,{thumbnail:entityThumbnail,attachment:true,allowSource:attachmentSourceAllowed});
  if(!image||project!==current)return;
  source=image.import?await pickSource({kind:'image'}):current.sources.find(item=>item.id===image.sourceId);
 }else if(choice.action==='video')source=await pickSource({kind:'video'});
 else source=sources.find(s=>s.id===choice.action);
 if(source?.kind==='url'){
  const link=videoLinkAttachment(source.url);
  if(link&&project===current)await attachVideoLink(evidenceId,{...link,title:source.title},replaceId,source);
  return;
 }
 if(source&&project===current)await saveCardAttachment(evidenceId,source,{replaceId});
}

async function saveCardAttachment(evidenceId,source,{startTime,replaceId}={}){
 const candidate=clone(project);
 if(!candidate.sources.some(item=>item.id===source.id))candidate.sources.push(source);
 replaceId??=candidate.evidence.find(item=>item.id===evidenceId)?.mediaAttachments?.at(-1)?.id;
 setCardAttachment(candidate,evidenceId,{sourceId:source.id,startTime,replaceId});
 validateProject(candidate);
 mutate(()=>{project=candidate;},{render:false});
 await persist();renderAll();
}

async function attachVideoLink(evidenceId,link,replaceId,existingSource){
 const current=project;
 let startTime=link.startTime;
 if(startTime){
  const choice=await form('Video start time',[{name:'start',label:'Playback',type:'select',value:'preserve',options:[
   {value:'preserve',label:'Start at '+citationTime(startTime)},{value:'omit',label:'Start from beginning'}
  ]}],'Attach');
  if(!choice||project!==current)return;
  if(choice.start==='omit')startTime=undefined;
 }
 const source=existingSource||current.sources.find(s=>s.kind==='url'&&s.url===link.url&&attachmentSourceAllowed(s))||
  {id:uid(),kind:'url',url:link.url,title:link.title||linkSourceTitle(link.url),description:'',author:'',date:''};
 await saveCardAttachment(evidenceId,source,{startTime,replaceId});
 run(()=>fillYouTubeTitle(source.id));
}

async function receiveCardAttachment({cardId,attachmentId,primaryMedia,file,imageUrl,pageUrl,url,title,startTime}){
 const target=resolvedCard(project,cardId);
 if(!target)return;
 const generation=loadGeneration;
 intakeBusy=true;
 try{
  if(url&&!file&&!imageUrl){
   await attachVideoLink(target.evidenceId,{url,title,startTime},attachmentId);
   return;
  }
  await pending;
  const image=!!imageUrl||file?.type?.startsWith('image/')||/\.(png|jpe?g|webp|gif)$/i.test(file?.name||'');
  const result=image?await window.desktop.importAttachmentImage(clone(project),{file,imageUrl,pageUrl,title}):
   await window.desktop.importEvidence(clone(project),[file]);
  if(loadGeneration!==generation)throw Error('Investigation changed before the attachment finished.');
  projectPath=result.projectPath;isDraftProject=!!result.isDraft;
  const imported=result.results[0],source=imported?.source;
  if(!source)throw Error(imported?.error||'The media could not be imported.');
  const replacePrimaryImage=source.kind==='image'&&entityImageSourceId(target);
  const replacePrimaryVideo=source.kind==='video'&&target.attributes?.mediaKind==='video';
  if(primaryMedia&&(replacePrimaryImage||replacePrimaryVideo)){
   if(!attachmentSourceAllowed(source))throw Error('This source is unavailable for replacement.');
   if(source.id===(replacePrimaryImage?entityImageSourceId(target):target.sourceId))return;
   const candidate=clone(project);
   if(target.type==='person'&&replacePrimaryImage){
    if(!candidate.sources.some(s=>s.id===source.id))candidate.sources.push(source);
    useExistingImageAsPortrait(candidate,source.id,target.evidenceId);
   }else replaceEvidenceMedia(candidate,cardId,source,{reuseSource:true});
   if(privateAttachmentSourceIds(candidate).has(source.id))candidate.evidence.find(e=>e.id===target.evidenceId).private=true;
   validateProject(candidate);mutate(()=>{project=candidate;},{render:false});
   await persist();renderAll();toast('Media replaced. Undo is available.');
  }else{
   await saveCardAttachment(target.evidenceId,source,{replaceId:attachmentId});
   toast(attachmentId?'Attachment replaced. Undo is available.':'Media attached.');
  }
 }finally{intakeBusy=false;}
}

async function pickSource({linked=false,kind,forReplacement=false}={}){
 if(importing||intakeBusy)return null;importing=true;
 try{
  await pending;
  const options={project:clone(project),...(kind?{kind}:{}),...(forReplacement?{forReplacement:true}:{})};
  const r=linked?await window.desktop.linkSource(options):await window.desktop.importSource(options);if(!r)return null;
  projectPath=r.projectPath;isDraftProject=!!r.isDraft;updateSave();
  const source={id:r.id||uid(),title:r.name,fileName:r.name,...(r.asset?{asset:r.asset}:{}),...(r.linked?{linked:true}:{}),kind:r.kind,description:'',author:'',date:'',url:''};
  if(r.imageSize)importedImageSizes.set(source,r.imageSize);
  return source;
 }finally{importing=false;}
}
async function chooseCardSource(title){
 const owner=project;
 const existing=owner.sources.filter(source=>!source.privateNoteId&&!source.archived);
 const methods=[{value:'file',label:'Import a file'},{value:'url',label:'Enter a web URL'}];
 if(existing.length)methods.unshift({value:'existing',label:'Choose an existing source'});
 const result=await form(title,[{name:'method',label:'Source',type:'select',options:methods}]);
 if(!result||project!==owner)return null;
 if(result.method==='file')return pickSource();
 if(result.method==='existing'){
  const selected=await form('Choose an existing source',[{name:'id',label:'Source',type:'select',searchLabel:'Search sources',options:existing.map(source=>({value:source.id,label:source.title+' · '+source.kind}))}],'Use source');
  return project===owner&&selected?owner.sources.find(source=>source.id===selected.id&&!source.privateNoteId)||null:null;
 }
 const link=await form('Add a web source',[
  {name:'url',label:'Web URL',type:'url',required:true,max:4000},
  {name:'title',label:'Source title (optional)'}
 ],'Use source',({url})=>{if(!safeLink(url.trim()))throw Error('Enter a valid HTTP or HTTPS URL.');});
 if(!link||project!==owner)return null;
 const url=safeLink(link.url.trim());
 return owner.sources.find(source=>!source.privateNoteId&&!source.gumshoeJobPrivate&&safeLink(source.url)===url)||
  {id:uid(),kind:'url',url,title:link.title.trim()||linkSourceTitle(url),description:'',author:'',date:''};
}
async function linkUnattachedSource(evidenceId){
 const owner=project;
 const source=await chooseCardSource('Link a source');
 if(!source||project!==owner)return;
 const record=owner.evidence.find(item=>item.id===evidenceId);
 if(record?.type!=='source'||record.sourceId)return;
 mutate(()=>{
  if(!owner.sources.some(item=>item.id===source.id))owner.sources.push(source);
  record.sourceId=source.id;
  if(source.gumshoeJobPrivate)record.private=true;
  if(source.kind==='video')record.attributes.mediaKind='video';
  if(!record.citations.some(citation=>citation.sourceId===source.id))record.citations.push({sourceId:source.id,locator:'Original source'});
 });
 await persist();
}
async function importSource(linked=false){
 const source=await pickSource({linked});if(!source)return;
 mutate(()=>project.sources.push(source));await persist();select(source.id,'source');await preview(source.id);
 toast(webCompanion?'Source saved in this browser.':linked?'Source linked. The original file stays in its current location.':isDraftProject?'Source imported into a local draft. Save project to choose a folder.':'Source copied into the project.');
}
async function attachMedia(placementId){
 const existing=resolvedCard(project,placementId);if(!existing||!['image','audio'].includes(existing.type)&&existing.attributes?.mediaKind!=='video')return;
 const source=await pickSource({kind:existing.attributes?.mediaKind==='video'?'video':existing.type});if(!source)return;
 mutate(()=>{project.sources.push(source);const evidence=evidenceFor(project,placementId);evidence.sourceId=source.id;delete evidence.attributes.audioStart;delete evidence.attributes.audioEnd;evidence.audienceImage=false;delete evidence.audienceImageHash;evidence.audienceMedia=false;delete evidence.audienceMediaHash;evidence.citations.push({sourceId:source.id,locator:'Original source'});},{render:false});
 await persist();select(placementId);hydrateBoardImages();
}

async function replaceMedia(placementId){
 if(resolvedCard(project,placementId)?.type==='person'){select(placementId,'card');return attachPortrait();}
 const original=project,impact=mediaReplacementImpact(project,placementId);if(!impact)return;
 const choice=await form('Replace media for this evidence',[
  {name:'method',label:'Used on '+impact.boards+' board'+(impact.boards===1?'':'s')+' · '+impact.placements.length+' appearance(s). Original source stays saved. Affected timestamps, crops, detail pins and audience approval require review.',type:'select',options:[{value:'file',label:'Choose a replacement local file'},{value:'url',label:'Use a YouTube video link'}]},
  {name:'url',label:'YouTube URL (for a video link)',value:'',max:4000}
 ],'Choose replacement');if(!choice||project!==original)return;
 let source;if(choice.method==='url'){let url;try{url=new URL(choice.url);}catch{toast('Enter a valid HTTPS or HTTP URL.',true);return;}if(!['http:','https:'].includes(url.protocol)||url.username||url.password){toast('Use a public HTTP or HTTPS media URL.',true);return;}if(!youtubeId(url.href)){toast('Use a YouTube video URL, or choose a local media file.',true);return;}source={id:uid(),title:linkSourceTitle(url.href),kind:'url',url:url.href,author:'',date:'',description:''};}
 else source=await pickSource({forReplacement:true});if(!source||project!==original)return;
 // Verify the complete candidate before recording the single undoable replacement.
 const candidate=clone(project);replaceEvidenceMedia(candidate,placementId,source);validateProject(candidate);
 mutate(()=>replaceEvidenceMedia(project,placementId,source),{render:false});await persist();sourcePreviews.reset(source.id);assetCache.delete(source.id);select(placementId);hydrateBoardImages();run(()=>fillYouTubeTitle(source.id));toast('Media replaced. Original source retained; review affected media references in Details.');
}

function refreshAudioHistory(){if(panel==='preview'&&selectedKind==='source'&&project.sources.find(s=>s.id===selection[0])?.kind==='audio')run(()=>preview(selection[0],{remember:false}));}
const mediaViewer=mountMediaViewer({desktop:window.desktop,getSources:()=>project.sources,
 onMarkEvidence:sourceId=>run(()=>markSelectedRecords({designation:'include',sourceId}))});
workspaceLayout=mountWorkspaceLayout({getContext:()=>({available:hasWorkspace&&!deskOpen&&mode==='research'&&['board','list'].includes(panel),board:mode==='research'&&panel==='board',details:detailsAvailable(),page:mode+':'+panel,hasSelection:selection.length>0,label:panel==='board'?project.boards.find(b=>b.id===activeBoardId)?.title:$('#panel-subtitle').textContent}),getCamera:()=>({...viewport}),setCamera:value=>{boardMotion?.cancel();viewport={...value};transformWorld();},fitSelection:()=>boardNavigation?.fitSelection(),canFitSelection:()=>mode==='research'&&panel==='board'&&selectedKind==='card'&&filteredCards({scope:'board'}).some(c=>selection.includes(c.id)&&!project.sections.some(s=>s.id===c.sectionId&&s.collapsed)),connect:()=>$('#connect').click(),inspect:()=>{mediaViewer.hide();workspaceLayout.showRight();renderInspector();},onOriginShift:(dx,dy)=>boardNavigation?.shiftOrigin(dx,dy)});
async function preview(id,{remember=true,page=1,range=null,viewer=false,locator='',quote='',capturedAt,captureVersion}={}){
 mediaFitUI.stop();
 const source=project.sources.find(s=>s.id===id);if(!source)return;
 if(viewer&&viewerKind(source)){if((source.asset||source.linked)&&(!projectPath||dirty)&&!await persist())return;workspaceLayout?.showMedia();pauseBoardYouTube();await mediaViewer.show(source);return;}
 mediaViewer.hide();
 if(remember)rememberLocation();
 sourceLocation={locator,page,range};
 mode='research';panel='preview';selection=[id];selectedKind='source';renderAll();finishLocation();
 const identity=project.id;const target=$('#asset-preview');sourceAbort?.abort();sourceCleanup?.();sourceCleanup=null;const controller=new AbortController();sourceAbort=controller;
 const current=()=>!controller.signal.aborted&&sourceAbort===controller&&project.id===identity&&mode==='research'&&panel==='preview'&&selectedKind==='source'&&selection[0]===id&&project.sources.find(s=>s.id===id)===source;
 if((source.asset||source.linked)&&(!projectPath||dirty)){if(!await persist()){controller.abort();return;}}
 if(!current())return;
 const cleanup=await mountSourcePreview(target,source,window.desktop,async excerpt=>{
   if(!current())return;
   const c=card(excerpt.type||'quote',200,180);c.title=('Excerpt · '+source.title).slice(0,200);c.text=excerpt.text||'';c.sourceId=source.id;
   if(source.gumshoeJobPrivate||source.privateNoteId)c.private=true;
   const citation={sourceId:source.id,locator:excerpt.locator};
   for(const k of ['page','start','end','captureVersion'])if(excerpt[k]!==undefined)citation[k]=excerpt[k];
   c.citations=[citation];
   if(excerpt.type==='audio')c.attributes={...c.attributes,audioStart:excerpt.start,audioEnd:excerpt.end};
   if(excerpt.mediaKind==='video'){c.attributes.mediaKind='video';c.width=360;c.height=330;}
   if(excerpt.type==='image'||excerpt.mediaKind==='video')fitNewMediaPlacement(c,await mediaPlacementSize(c,source));
   if(!current())return;
   mutate(()=>addEvidence(project,c,activeBoardId),{render:false});focusNewBoardCards([c.id],{remember:true});
   const cue=excerpt.type==='image'?'desk.photo.placed':excerpt.mediaKind==='video'?'board.evidence.added-by-drop':'source.excerpt.saved';
   playDeskEvent(cue);
 },page,range,controller.signal,{onMarkEvidence:source.privateNoteId?null:()=>current()&&run(()=>markSelectedRecords({designation:'include',sourceId:id})),onAsk:publicLink(source.url)&&!source.gumshoeJobPrivate&&!source.privateNoteId?()=>gumshoe.askContext({sourceIds:[source.id]}):null,onAddToWatson:source.gumshoeJobPrivate||source.privateNoteId?null:passage=>{
  if(!current()||source.gumshoeJobPrivate||source.privateNoteId)return;
  if(!passage){addWatsonContext({sourceIds:[source.id]});return;}
  const {text,page,start,end,locator,captureVersion,capturedAt}=passage;
  addWatsonContext({records:[{id:uid(),title:source.title,text,private:true,references:locator,sourceId:source.id,page,start,end,captureVersion,capturedAt}]});
 },citationLocator:locator,highlightQuote:quote,capturedAt,captureVersion,onCreateStatement:source.gumshoeJobPrivate||source.privateNoteId?null:passage=>investigations.createStatement({passage}),onCreateEvent:source.gumshoeJobPrivate||source.privateNoteId?null:context=>run(()=>addTimelineEvent(context)),onTakeNote:context=>notesWorkspace.takeNote(context,source.title),onExtract:snapshot=>{
   const liveSource=project.sources.find(item=>item.id===id);
   if(controller.signal.aborted||sourceAbort!==controller||project.id!==identity||panel!=='preview'||selection[0]!==id||!gumshoe.enabled()||!snapshot?.text.trim())return;
   if(!liveSource||JSON.stringify(liveSource)!==JSON.stringify(source))throw Error('The source changed. Reopen its preview before extracting.');
   const text=snapshot.text.slice(0,10000);
   watsonExtraction.show({...snapshot,text,truncated:snapshot.text.length>text.length,
    title:source.title,sourceId:source.id,private:Boolean(snapshot.private||source.gumshoeJobPrivate||source.privateNoteId),
    caseId:project.id,generation:loadGeneration,boardId:activeBoardId,sourceState:JSON.stringify(source),publicationDate:source.date});
 },onShowInSources:()=>{
   if(!current())return;
   rememberLocation();panel='sources';search=workspaceSearch.value='';Object.assign(sourceClassifications,classificationDefaults());renderAll();finishLocation();sourceLibrary.showSelected();
 },onMediaViewer:viewerKind(source)?()=>preview(source.id,{viewer:true}):null,onAudioUpdate:value=>{if(project.id!==identity||project.sources.find(s=>s.id===id)!==source)return;const target=source;if(target)mutate(()=>target.audioResearch=value,{render:false});}});
 if(current()){sourceCleanup=cleanup;mountSourceBacklinks(target,project,id,{onClaim:id=>researchWorkspaces.openClaim(id),onBulkClaim:openBulkClaimOnBoard,onCanonicalEvidence:openSourceEvidence,onEvidence:id=>{if(current())jumpCard(id);},onConnection:id=>{if(current())jumpConnection(id);}});}else cleanup();
}

function jumpConnection(id){bulkBranchIds=[];bulkClaimId='';const c=project.connections.find(c=>c.id===id);if(!c)return;rememberLocation();activeBoardId=c.boardId;mode='research';panel='board';selection=[id];selectedKind='connection';renderAll();fitBoard();finishLocation();}
async function chooseExistingAsset({story=false}={}){
 const owner=project,boardId=activeBoardId;
 const assets=owner.sources.filter(source=>!source.privateNoteId&&(source.asset||source.linked));
 if(!assets.length){toast('Import a file in Sources to reuse it here.');return;}
 const picked=await form('Choose existing asset',[{name:'id',label:'Project file',type:'select',
  options:assets.map(item=>({value:item.id,label:item.title+' · '+item.kind}))}],story?'Add to story':'Add to board');
 if(!picked||project!==owner||activeBoardId!==boardId)return;
 if(story){const asset=assets.find(item=>item.id===picked.id);if(asset){const imageSize=asset.kind==='image'?await mediaPlacementSize({type:'image',sourceId:asset.id}):null;if(project===owner)insertPresenterStep({asset,imageSize});}return;}
 const existing=owner.evidence.find(item=>!item.attributes?.archived&&item.sourceId===picked.id&&
  ['image','audio','source'].includes(item.type)&&item.citations.some(cite=>cite.locator==='Original source'&&cite.sourceId===picked.id));
 if(existing)await navigateEvidence(existing.id,{preferredBoardId:boardId,forcePlace:true});
 else await addSourceCard(picked.id,boardId);
}
function sourceCard(source){
 const c=card(['image','audio'].includes(source.kind)?source.kind:'source',200,180);
 if(viewerKind(source)==='youtube'){c.width=360;c.height=330;}
 if(source.kind==='video'){c.attributes.mediaKind='video';c.width=360;c.height=330;}
 if(c.type==='image'){c.width=300;c.height=320;}
 if(c.type==='audio'){c.width=340;c.height=230;}
 c.title=source.title;c.text=source.description||'';c.sourceId=source.id;
 if(source.gumshoeJobPrivate||source.privateNoteId)c.private=true;
 c.citations=[{sourceId:source.id,locator:'Original source'}];
 return c;
}
async function addSourceCard(id,boardId=activeBoardId,importedSource=null){
 const owner=project;
 const source=importedSource||project.sources.find(source=>source.id===id);
 if(!source)return;
 const c=sourceCard(source);
 fitNewMediaPlacement(c,await mediaPlacementSize(c,source));
 if(owner!==project||!project.boards.some(board=>board.id===boardId))return;
 mutate(()=>{if(importedSource)project.sources.push(importedSource);addEvidence(project,c,boardId);playDeskEvent(source.kind==='image'?'desk.photo.placed':'board.evidence.added-by-drop');},{render:false});
 focusNewBoardCards([c.id],{boardId,remember:true});
 run(()=>fillYouTubeTitle(id));
}
async function saveView(){
 const r=await form('Save a story view',[{name:'title',label:'View title',value:'New view',required:true},{name:'chapterId',label:'Chapter',type:'select',options:project.chapters.map(c=>({value:c.id,label:c.title}))}],'Save view');if(!r)return;
 const ids=selection.length&&selectedKind==='card'?selection:filteredCards({scope:'board'}).map(c=>c.id);
 mutate(()=>{const v={id:uid(),boardId:activeBoardId,...r,cardIds:ids.filter(id=>!resolvedCard(project,id)?.private),notes:'',reveal:false,transition:'fade'};captureView(project,v);project.views.push(v);});
 viewIndex=project.views.length-1;step=1;mode='story';renderAll();
}
function chooseView(index){
 narrationUI.stop();
 viewIndex=Math.max(0,Math.min(project.views.length-1,index));step=1;
 if(storyClock?.kind==='rehearse')storyClock.started=performance.now();
 if(storyClock?.kind==='play')storyClock.remaining=undefined;
 renderChapters();renderStory();renderInspector();scheduleStoryCue();
}
function previousStep(){
 if(step>1){
  step--;
  if(storyClock?.kind==='rehearse')storyClock.started=performance.now();
  if(storyClock?.kind==='play')storyClock.remaining=undefined;
  renderStory();scheduleStoryCue();
 }else chooseView(viewIndex-1);
}
function hasImageDetailCue(data){return !!data.presenter?.imageDetail&&!!data.cards[0]?.imageApproved;}
function advanceStoryView(){
 if(viewIndex<project.views.length-1){recordCurrentCue();chooseView(viewIndex+1);return;}
 if(storyClock?.kind==='rehearse')toggleRehearsal();else stopStoryClock();
 toast('End of story.');
}
function next(){
 const v=project.views[viewIndex];if(!v)return;
 const d=audienceProjection(project,v.id);
 if(hasImageDetailCue(d)&&step===1){
  recordCurrentCue();
  step++;
  if(storyClock?.kind==='play')storyClock.remaining=undefined;
  renderStory();scheduleStoryCue();
  return;
 }
 if(v.reveal&&step<revealGroups(d).length){step++;renderStory();return;}
 advanceStoryView();
}
function chooseBoardDeletion(title){
 return form(title,[{name:'scope',label:'What should be removed?',type:'select',options:[
   {value:'board',label:'Only the selected lines on this board · keep shared claims'},
   {value:'everywhere',label:'Selected lines and their shared claims everywhere'}
 ]}],'Remove');
}
async function deleteBoardConnections(ids,{confirmPlain=false}={}){
 const before=project, selectedEdges=project.connections.filter(edge=>ids.includes(edge.id));
 if(!selectedEdges.length)return;
 const claims=new Set(selectedEdges.flatMap(connectionClaimIds));
 let deleteClaims=false;
 if(claims.size){
   const result=await chooseBoardDeletion('Remove board connection');
   if(!result||project!==before)return;
   deleteClaims=result.scope==='everywhere';
 }else if(confirmPlain&&!await confirmRemoval('Remove connections','Remove the selected connection'+(selectedEdges.length===1?'':'s')+'? This can be undone.'))return;
 if(project!==before)return;
 mutate(()=>{
   project.connections=project.connections.filter(edge=>!ids.includes(edge.id));
   for(const view of project.views)if(view.connectionLayout?.some(edge=>ids.includes(edge.id))){
     view.connectionLayout=view.connectionLayout.filter(edge=>!ids.includes(edge.id));
     view.needsReview=true;
   }
   if(deleteClaims)for(const id of claims)removeClaim(project,id);
   selection=[];
   playDeskEvent('board.relationship.removed');
 });
}
async function deleteSharedClaim(id){
 const before=project, hasDisplays=project.connections.some(edge=>connectionClaimIds(edge).includes(id));
 let keepBoardConnections=false;
 if(hasDisplays){
   const result=await form('Delete shared claim',[{name:'scope',label:'What should happen to its board connections?',type:'select',options:[
     {value:'keep',label:'Keep as board-only connections'},
     {value:'everywhere',label:'Remove from every board'}
   ]}],'Delete claim');
   if(!result||project!==before)return;
   keepBoardConnections=result.scope==='keep';
 }else if(!await confirmRemoval('Remove shared claim','Remove this shared claim? This can be undone.'))return;
 if(project!==before)return;
 mutate(()=>{removeClaim(project,id,{keepBoardConnections});selection=[];playDeskEvent(hasDisplays&&!keepBoardConnections?'board.relationship.removed':'items.delete.succeeded');});
}
function commitPermanentDeletion(remove){
 const next=clone(project);
 remove(next);validateProject(next);
 project=next;history=new History();selection=[];
 changed();renderAll();
 playDeskEvent('items.delete.succeeded');
}
function setSourcesArchived(ids,archived){
 const chosen=new Set(ids);
 const sources=project.sources.filter(source=>chosen.has(source.id)&&!source.privateNoteId&&!!source.archived!==archived);
 if(!sources.length)return;
 const updated=new Set(sources.map(source=>source.id));
 sourceLibrary.clearArchiveSelection();
 mutate(()=>{
  for(const source of sources)if(archived)source.archived=true;else delete source.archived;
  if(selectedKind==='source')selection=selection.filter(id=>!updated.has(id));
  playDeskEvent(archived?'items.archive.succeeded':'items.restore.succeeded');
 });
 toast((archived?'Archived ':'Restored ')+sources.length+(sources.length===1?' source.':' sources.'));
}
const permanentWarning='This cannot be undone and clears Undo history.';
function summarizeItems(items){
 return items.slice(0,5).join('\n')+(items.length>5?'\nAnd '+(items.length-5)+' more.':'');
}
function confirmRemoval(title,message,submit=title){
 if($('#input-dialog').open)return null;
 return form(title,[],submit,undefined,message);
}
async function deleteSources(ids){
 const owner=project,chosen=new Set(ids);
 const candidates=owner.sources.filter(source=>chosen.has(source.id)&&!source.privateNoteId);
 if(!candidates.length)return;
 const protectedSources=[],eligible=[];
 for(const source of candidates){
  const reasons=sourceUsage(owner,source.id);
  if(reasons.length)protectedSources.push(source.title+' · '+reasons.join(', '));
  else eligible.push(source);
 }
 const blocked=protectedSources.length?'\n\nProtected sources\n'+summarizeItems(protectedSources):'';
 if(!eligible.length){
  await confirmRemoval('Sources are in use','Remove these references before deleting the sources.'+blocked,'Close');
  return;
 }
 const names=summarizeItems(eligible.map(source=>source.title));
 const result=await confirmRemoval('Delete permanently','Delete '+eligible.length+(eligible.length===1?' source':' sources')+
  ' from this investigation.\n'+names+'\n\nOriginal files are retained. '+permanentWarning+blocked);
 if(!result||project!==owner)return;
 if(eligible.some(source=>!owner.sources.includes(source)||sourceUsage(owner,source.id).length)){
  toast('Source references changed. Review the selection again.',true);return;
 }
 const deleting=new Set(eligible.map(source=>source.id));
 sourceLibrary.clearArchiveSelection();
 commitPermanentDeletion(target=>{target.sources=target.sources.filter(source=>!deleting.has(source.id));});
}
async function removeBoardCards(ids){
 const before=project, targets=new Set(ids);
 const cards=allCards(before).filter(card=>targets.has(card.id));
 if(!cards.length||$('#input-dialog').open)return;
 const affected=[];
 const touchesSelection=edge=>connectionIds(edge).some(id=>targets.has(id));
 if(before.connections.some(touchesSelection))affected.push('Board connections may change or be removed.');
 if(before.bookmarks?.some(bookmark=>targets.has(bookmark.cardId)))affected.push('Affected bookmarks will lose their card target.');
 if(before.views.some(view=>view.cardIds.some(id=>targets.has(id))||view.connectionLayout?.some(touchesSelection)))affected.push('Affected saved views may change.');
 const subject=cards.length===1?'“'+cards[0].title+'”':cards.length+' cards';
 const board=before.boards.find(item=>item.id===cards[0].boardId);
 const location=board?.title?' from “'+board.title+'”':' from the board';
 const message=['Remove '+subject+location+'?',...affected,'The evidence stays in the investigation. You can undo this removal.'].join(' ');
 const result=await confirmRemoval('Remove from board',message);
 if(!result||project!==before||!cards.every(card=>project.cards.some(item=>item.id===card.id)))return;
 mutate(()=>{
  for(const card of cards)removeCard(project,card.id);
  if(selectedKind==='card')selection=selection.filter(id=>!targets.has(id));
  playDeskEvent('items.delete.succeeded');
 });
}
async function deleteSelection(){
 const s=selected();if(!s)return;
 if(selectedKind==='source'){setSourcesArchived([s.id],true);return;}
 if(selectedKind==='evidence'){if(!s.attributes?.archived)mutate(()=>{setEvidenceArchived(project,s.id,true);playDeskEvent('items.archive.succeeded');});return;}
 if(selectedKind==='claim'){await deleteSharedClaim(s.id);return;}
 if(selectedKind==='connection'){await deleteBoardConnections(selection,{confirmPlain:true});return;}
 if(selectedKind==='card'){await removeBoardCards(selection);return;}
 const message=selectedKind==='junction'?'Delete '+s.title+'? Attached lines will need reconnection. This can be undone.':'Delete '+(s.title||s.label)+'? This can be undone.';const before=project,kind=selectedKind;
 if(!await confirmRemoval('Remove from board',message)||project!==before||selectedKind!==kind||selected()!==s)return;
 mutate(()=>{if(selectedKind==='junction')removeJunction(project,s.id);else if(selectedKind==='section'){project.cards.forEach(c=>{if(c.sectionId===s.id)c.sectionId=null;});removeRankedGroup(project.boards.find(board=>board.id===s.boardId)?.rankedNavigation,s.id);project.sections=project.sections.filter(x=>x.id!==s.id);}selection=[];playDeskEvent('items.delete.succeeded');});
}
function toggleSection(id){const s=project.sections.find(s=>s.id===id);if(s)mutate(()=>s.collapsed=!s.collapsed);}
$('#inspector').addEventListener('change',e=>{
 const v=project.views[viewIndex],field=e.target.dataset.field;
 if(selectedKind==='connection'&&CONNECTION_FIELDS.includes(field)){const value=e.target.type==='checkbox'?e.target.checked:field==='width'?Number(e.target.value):e.target.value;mutate(()=>project.connections.filter(c=>selection.includes(c.id)).forEach(c=>overrideConnection(project,c,field,value)));return;}
 if(selectedKind==='connection'&&field==='relationshipType'){mutate(()=>{if(e.target.value)selected().relationshipType=e.target.value;else delete selected().relationshipType;});return;}
 if(selectedKind==='connection'&&['from','to'].includes(field)&&!e.target.value){toast('Attach the endpoint to a card or junction.',true);renderInspector();return;}
 if(['card-width','card-height'].includes(field)&&selectedKind==='card'){const dimension=field.slice(5),value=Number(e.target.value),min=dimension==='width'?160:120;if(!Number.isFinite(value)||value<min||value>1200){toast('Card '+dimension+' must be between '+min+' and 1200.',true);renderInspector();return;}mutate(()=>project.cards.find(c=>c.id===selection[0])[dimension]=value,{render:false});renderBoard();return;}
 if(e.target.dataset.viewCard&&v){mutate(()=>{const id=e.target.dataset.viewCard;v.cardIds=e.target.checked?[...new Set([...v.cardIds,id])]:v.cardIds.filter(x=>x!==id);if(e.target.checked){const c=project.cards.find(c=>c.id===id);v.layout.push({id:c.id,x:c.x,y:c.y,width:c.width,height:c.height,stackOrder:stackedCards(project,v.boardId).findIndex(x=>x.id===c.id)});}else{v.layout=v.layout.filter(c=>c.id!==id);if(v.highlightId===id)v.highlightId=null;}v.needsReview=false;});return;}
 if(!field)return;
 const s=selected();
 let value=e.target.type==='checkbox'?e.target.checked:e.target.value;
 if(selectedKind==='junction'&&field.startsWith('junction-')){const n=Number(value);if(!Number.isFinite(n)||Math.abs(n)>100000){renderInspector();return;}mutate(()=>s[field.slice(9)]=n);return;}
 if(selectedKind==='connection'&&['from','to'].includes(field)){if(value===s[field==='from'?'to':'from']){toast('Choose a different endpoint.',true);renderInspector();return;}mutate(()=>{if(!value)detachEndpoint(project,s,field);else{s[field]=value;delete s[field+'Point'];delete s[field+'Detail'];if(s.from&&s.to&&s.from!==s.to)delete s.needsReconnect;}});return;}
 if(selectedKind==='connection'&&['fromAnchor','toAnchor'].includes(field)){mutate(()=>{s[field]=value;delete s[field.replace('Anchor','Detail')];});return;}
 if(field.startsWith('attr-')){const item=selectedKind==='evidence'?selected():evidenceFor(project,selection[0]);if(!item)return;const key=field.slice(5);let next={...item.attributes,[key]:value};try{if(item.type==='event')next={...next,...eventAttributes(next)};}catch(error){toast(error.message,true);renderInspector();return;}if(next.dateStart&&next.dateEnd&&next.dateStart>next.dateEnd){toast('End date must not precede start date.',true);renderInspector();return;}mutate(()=>item.attributes=next);return;}
 if(field.startsWith('frame-')&&v){const key=field.slice(6),n=Number(value);if(!Number.isFinite(n)||(key==='width'||key==='height'?n<100||n>200000:Math.abs(n)>100000)){toast('Choose a frame value within the board limits.',true);renderInspector();return;}mutate(()=>{v.frame={...viewBounds(v),...v.frame,[key]:n};});return;}
 if(field==='view-duration'&&v){const n=Number(value);if(!Number.isInteger(n)||n<0||n>2000){toast('Choose 0–2000 milliseconds.',true);renderInspector();return;}mutate(()=>v.transitionDuration=n);return;}
 if(field==='view-reveal-mode'&&v){mutate(()=>v.revealMode=value);step=1;return;}
 if(field==='view-transition'&&v){mutate(()=>v.transition=value);return;}
 if(field==='view-highlight'&&v){mutate(()=>v.highlightId=value||null);return;}
 if(field==='audienceMedia'){const id=safeSelectedCardId();if(!id)return;const item=evidenceFor(project,id);if(!value){mutate(()=>{item.audienceMedia=false;delete item.audienceMediaHash;});return;}if(!item.sourceId){toast('Attach a source first.',true);renderInspector();return;}const identity=project.id,sourceId=item.sourceId;run(async()=>{try{if(!await persist())return;const approval=await window.desktop.approveMedia(sourceId);const current=evidenceFor(project,id);if(project.id===identity&&current?.sourceId===sourceId)mutate(()=>{current.audienceMedia=true;current.audienceMediaHash=approval.hash;});}finally{renderInspector();}});return;}
 if(field==='audienceImage'){const id=safeSelectedCardId();if(id)run(()=>updateAudienceImage(id,value,e.target));return;}
 if(field.startsWith('view-')&&v){mutate(()=>{v[field==='view-title'?'title':field==='view-chapter'?'chapterId':'reveal']=value;v.needsReview=false;});return;}
 if(!s)return;
 if(s.type==='statement'&&['type','private'].includes(field)){renderInspector();return;}
 const newEntityKind=field==='type'&&['card','evidence'].includes(selectedKind)&&ENTITY_KINDS.includes(value)?value:null;
 if(newEntityKind&&s.type==='person'){
  if(newEntityKind===entityKind(s))return;
  const evidenceId=selectedKind==='evidence'?s.id:s.evidenceId;
  if(newEntityKind!=='person'&&entityKind(s)==='person'&&(project.materialProviders?.some(link=>link.personId===evidenceId)||project.evidence.some(e=>e.attributes.statement?.personId===evidenceId))){
   toast('Unlink this person’s statements and provided material before changing their type.',true);renderInspector();return;
  }
  mutate(()=>{const record=selectedKind==='evidence'?s:evidenceFor(project,s.id);record.attributes.entityKind=newEntityKind;});
  return;
 }
 if(newEntityKind)value='person';
 if(field==='type'&&value!=='person'){const evidenceId=selectedKind==='evidence'?s.id:s.evidenceId;if((project.relationshipClaims||[]).some(c=>c.fromEvidenceId===evidenceId||c.toEvidenceId===evidenceId)||project.evidence.some(e=>e.attributes.associatedEntityIds?.includes(evidenceId)||e.attributes.statement?.personId===evidenceId)){toast('This entity is used by shared claims. Remove those claims and entity associations before changing its type.',true);renderInspector();return;}}
 if(selectedKind==='connection'&&((field==='from'&&value===s.to)||(field==='to'&&value===s.from))){toast('Choose two different cards.');renderInspector();return;}
 const keepInspector=['title','text','notes','label','author','date','description'].includes(field);
 mutate(()=>{const target=(selectedKind==='card'||selectedKind==='evidence')&&CONTENT_FIELDS.includes(field)||field==='audienceImage'?(selectedKind==='evidence'?s:evidenceFor(project,s.id)):selectedKind==='card'?project.cards.find(c=>c.id===s.id):s;if(['card','evidence'].includes(selectedKind)&&(field==='sourceId'||field==='type')){if(field==='sourceId'&&target.sourceId!==value){delete target.attributes.audioStart;delete target.attributes.audioEnd;}target.audienceImage=false;delete target.audienceImageHash;target.audienceMedia=false;delete target.audienceMediaHash;if((field==='type'?value:target.type)==='source'&&project.sources.find(s=>s.id===(field==='sourceId'?value:target.sourceId))?.kind==='video')target.attributes.mediaKind='video';else delete target.attributes.mediaKind;}if(field==='sourceId'&&selectedKind==='card'&&s.sourceId!==value&&project.sources.find(source=>source.id===value)?.kind!=='audio')for(const e of project.evidence)for(const key of ['attachedAudioEvidenceIds','pinnedAudioEvidenceIds'])if(e.attributes[key])e.attributes[key]=e.attributes[key].filter(id=>id!==target.id);target[field]=field==='private'&&target.attributes?.noteId?true:field==='width'?Number(value):field==='sectionId'?value||null:value;if(field==='status'&&['card','evidence'].includes(selectedKind))markEvidence(target,{status:value});if(field==='type'&&['card','evidence'].includes(selectedKind)){if(newEntityKind)target.attributes.entityKind=newEntityKind;else delete target.attributes.entityKind;if(!['statement','quote'].includes(value))delete target.assessment;if(project.materialProviders)project.materialProviders=project.materialProviders.filter(link=>(link.personId!==target.id||value==='person')&&(link.kind!=='statement'||link.materialId!==target.id||['statement','quote'].includes(value)));}if(['sourceId','type'].includes(field)&&['card','evidence'].includes(selectedKind)&&!audioRecord(project,target))for(const e of project.evidence)for(const key of ['attachedAudioEvidenceIds','pinnedAudioEvidenceIds'])if(e.attributes[key])e.attributes[key]=e.attributes[key].filter(id=>id!==target.id);if(field==='sectionId'&&value)fitSection(project.sections.find(s=>s.id===value));},{render:!keepInspector});if(keepInspector){renderBoard();renderSources();renderList();renderTimeline();}
});
function bindNotes(selector,assign,isDraft=()=>false){
 const node=$(selector);let editing=false;
 node.addEventListener('input',()=>{if(node.readOnly)return;if(isDraft()){assign(node.value);return;}if(!editing){history.record(project);editing=true;}assign(node.value);changed();});
 node.addEventListener('blur',()=>{editing=false;});
}
bindNotes('#notebook',text=>{notesWorkspace.write(text);if(!notesWorkspace.hasPendingEdit())notesWorkspace.refreshList();},()=>notesWorkspace.hasPendingEdit());
const notebookUI=mountNotebook({textarea:$('#notebook'),getProject:()=>({...project,notebook:$('#notebook').value}),onChange:text=>{if(text.length>500000){toast('Notebook limit is 500,000 characters.',true);return false;}if(!notesWorkspace.canEdit())return false;if(notesWorkspace.hasPendingEdit())notesWorkspace.write(text);else mutate(()=>notesWorkspace.write(text),{render:false});},onNavigate:id=>run(()=>navigateEvidence(id)),onLink:insert=>run(async()=>{if(!project.evidence.length){toast('Add evidence before inserting a link.');return;}const r=await form('Link notebook to evidence',[{name:'evidenceId',label:'Evidence',type:'select',options:project.evidence.map(e=>({value:e.id,label:e.title}))}],'Insert link');if(r)insert(r.evidenceId);})});
const notesWorkspace=mountNoteWorkspace({getDraftCaseKey:()=>JSON.stringify([project.id,projectPath]),onContextSelectionChange:()=>gumshoe.refreshContext(),onAddToWatson:(note,text,range)=>{
 if(!text.trim())return;
 const id=note.id&&range?note.id+(range.formatted?':preview:':':')+range.start+':'+range.end:note.id;
 addWatsonContext({records:[{id,title:note.title||'Notebook',text,private:true,references:range?'Selected note passage':'Notebook note'}]});
},onAsk:(note,text,isSelection)=>{
 if(!text.trim())return;
 gumshoe.askContext({records:[{title:note.title||'Notebook',text,private:true,references:isSelection?'Selected passage':'Note'}]});
},panel:$('#notebook-panel'),textarea:$('#notebook'),linkButton:notebookUI.linkButton,getProject:()=>project,getBoard:()=>activeBoardId,saveStatus:$('#save-status'),mutate,desktop:window.desktop,onRender:()=>notebookUI.writeMode(),onAssociate:note=>personEvidence.associations('note',note.id),onDelete:note=>run(()=>deleteArchivedNote(note)),onContext:link=>run(async()=>{if(link.sourceId&&project.sources.some(s=>s.id===link.sourceId))await preview(link.sourceId,{page:link.page||1,range:link.start!==undefined?{start:link.start,end:link.end??link.start+.1}:null});else if(link.evidenceId)await navigateEvidence(link.evidenceId);}),onRecord:note=>{const identity=project.id,noteId=note.id;openAudioRecorder({desktop:window.desktop,getProject:()=>clone(project),purpose:'note',autoSaveOnStop:true,onSaved:async result=>{if(project.id!==identity||!project.notes.some(n=>n.id===noteId))throw Error('The note is no longer available.');projectPath=result.projectPath;isDraftProject=!!result.isDraft;const source={id:uid(),title:result.name,kind:'audio',asset:result.asset,privateNoteId:noteId,recordedAt:new Date().toISOString(),description:'Private voice note',url:'',date:new Date().toISOString().slice(0,10),audioResearch:{duration:result.duration,markers:[]}};mutate(()=>{project.sources.push(source);const owner=project.notes.find(n=>n.id===noteId);owner.audioSourceIds.push(source.id);owner.updatedAt=new Date().toISOString();},{render:false});await persist();renderAll();voiceNotes.saved(project.notes.find(n=>n.id===noteId));}});},onExcerpt:(note,text)=>run(()=>{let c;mutate(()=>c=noteExcerpt(project,note.id,text,activeBoardId));jumpCard(c.id);})});
const voiceNotes=mountVoiceNotes({getProject:()=>project,desktop:window.desktop,mutate,openNote:id=>notesWorkspace.open(id),record:evidenceId=>{const placement=project.cards.find(c=>c.evidenceId===evidenceId);if(placement){noteForEvidence(placement.id);document.querySelector('#record-note').click();}}});
const personEvidence=mountPersonEvidence({getProject:()=>project,apply:fn=>{const next=clone(project);fn(next);validateProject(next);let result;mutate(()=>result=fn(project));return result;},refresh:renderAll,focusPage:()=>{mode='research';panel='list';tagUI.filter.scope='project';selection=[];selectedKind='evidence';},getSelectedId:()=>selectedKind==='evidence'?selection[0]:null,selectEvidence:id=>select(id,'evidence'),openClaim:id=>researchWorkspaces.openClaim(id),openNote:id=>notesWorkspace.open(id),playVoice:(entityId,noteId,sourceId)=>voiceNotes.show(entityId,{noteId,sourceId,play:true}),preview:id=>run(()=>preview(id,{viewer:true})),showEvidence:id=>run(()=>navigateEvidence(id)),pickAudio:()=>pickSource({kind:'audio'}),readAsset:id=>window.desktop.readAsset(id),thumbnail:(host,record)=>{const id=entityImageSourceId(record)||record?.sourceId||(record?.kind?record.id:null),source=project.sources.find(s=>s.id===id);if(source)sourcePreviews.mount(host,source);},toast});
const lifecycle=mountLifecycle({getProject:()=>project,removeEvidence:ids=>deleteEvidenceRecords(ids,{unusedOnly:true}),flush:async()=>{document.activeElement?.blur();await pending;if(dirty)await persist();},desktop:window.desktop,toast,onCleaned:result=>load({project:result.project,path:projectPath,isDraft:isDraftProject,workspace:result.workspace})});
function evidenceNotesMarkup(evidenceId,placementId=null){const notes=notesWorkspace.related({evidenceId});return '<button class="secondary wide" '+(placementId?'data-take-note="'+placementId+'"':'data-note-evidence="'+evidenceId+'"')+'>Take note</button><button class="secondary wide" data-record-evidence="'+evidenceId+'">● Record voice note</button>'+notes.map(n=>'<button class="relationship-link" data-open-note="'+n.id+'">'+esc(n.title)+(n.archived?' · Archived':'')+' · '+n.audioSourceIds.length+' voice clip(s)</button>').join('')+(notes.some(n=>!n.archived&&n.audioSourceIds.length)?'<button data-play-evidence="'+evidenceId+'">Play linked recordings</button>':'');}
function takeCanonicalNote(evidenceId){const e=project.evidence.find(e=>e.id===evidenceId);if(!e)return;const placement=project.cards.find(c=>c.evidenceId===evidenceId);if(placement)noteForEvidence(placement.id);else notesWorkspace.takeNote({evidenceId},e.title);}
async function deleteEvidenceRecords(ids,{unusedOnly=false}={}){
 const owner=project,chosen=new Set(ids);
 const available=()=>unusedOnly?new Set(unusedEvidence(owner).filter(record=>record.unused).map(record=>record.id)):
  new Set(owner.evidence.filter(record=>record.attributes?.archived).map(record=>record.id));
 const eligible=available();
 const records=owner.evidence.filter(record=>chosen.has(record.id)&&eligible.has(record.id));
 if(!records.length)return false;
 const skipped=owner.evidence.filter(record=>chosen.has(record.id)&&!eligible.has(record.id));
 const message=records.length===1&&!unusedOnly?deletionSummary(owner,records[0].id):
  'Delete '+records.length+(records.length===1?' evidence record':' evidence records')+' from this investigation.\n'+
  summarizeItems(records.map(record=>record.title))+
  '\n\nAny board placements and linked references to these records will be removed or detached. Source files are retained. '+permanentWarning;
 const result=await confirmRemoval('Delete permanently',message+(skipped.length?'\n\nActive records will stay in the investigation.\n'+summarizeItems(skipped.map(record=>record.title)):''));
 if(!result||project!==owner)return false;
 const current=available();
 if(records.some(record=>!owner.evidence.includes(record)||!current.has(record.id))){
  toast('Evidence eligibility changed. Review the selection again.',true);return false;
 }
 voiceNotes.close();
 commitPermanentDeletion(next=>records.forEach(record=>deleteEvidence(next,record.id)));
 return true;
}
async function deleteArchivedNote(note){
 const owner=project;
 if(!note.archived||!await confirmRemoval('Delete permanently','Delete “'+note.title+'”? Existing excerpts and recordings stay private. '+permanentWarning))return;
 if(project!==owner||!owner.notes.some(item=>item===note&&item.archived))return;
 voiceNotes.close();commitPermanentDeletion(next=>deleteNote(next,note.id));notesWorkspace.render();
}
function placementNoteContext(id){
 const card=resolvedCard(project,id);
 if(!card)return null;
 const source=project.sources.find(item=>item.id===card.sourceId);
 const citation=source&&card.citations.find(item=>item.sourceId===source.id);
 const player=$('[data-card="'+CSS.escape(id)+'"] :is(audio,video)');
 const link={evidenceId:card.evidenceId};
 if(source)link.sourceId=source.id;
 if(citation?.page)link.page=citation.page;
 if(Number.isFinite(player?.currentTime))link.start=player.currentTime;
 else if(Number.isFinite(citation?.start)){link.start=citation.start;link.end=citation.end;}
 return {link,title:card.title,boardId:card.boardId};
}
function noteForEvidence(id){const context=placementNoteContext(id);if(context)notesWorkspace.takeNote(context.link,context.title,context.boardId);}
const bookmarkHost=document.createElement('div');bookmarkHost.id='bookmark-nav';$('#section-nav').after(bookmarkHost);
function renderBoardBreadcrumb(){
 const nav=$('#board-breadcrumb');
 const onBoard=!deskOpen&&mode==='research'&&panel==='board';
 const id=onBoard&&selection.length===1?selection[0]:null;
 const card=id&&selectedKind==='card'?resolvedCard(project,id):null;
 const sectionId=card?.sectionId||(selectedKind==='section'?id:null);
 const section=project.sections.find(item=>item.id===sectionId&&item.boardId===activeBoardId);
 const board=project.boards.find(item=>item.id===activeBoardId);
 const current=card?.boardId===activeBoardId?card:section;
 nav.hidden=!current||!board;
 if(nav.hidden){nav.replaceChildren();delete nav.dataset.path;return;}
 const key=JSON.stringify([board.id,board.title,section?.id,section?.title,current.id,current.title]);
 if(nav.dataset.path===key)return;
 nav.dataset.path=key;
 const boardButton=document.createElement('button');
 boardButton.type='button';boardButton.textContent=board.title;boardButton.title='Fit board · '+board.title;
 boardButton.onclick=()=>{rememberLocation();fitBoard({includeCollapsed:true,audible:true});finishLocation();};
 const parts=[boardButton];
 if(section&&section!==current){
  const button=document.createElement('button');
  button.type='button';button.textContent=section.title;button.title='Go to section · '+section.title;
  button.onclick=()=>jumpSection(section.id,{focusHeading:true});
  parts.push(button);
 }
 const label=document.createElement('span');
 label.textContent=current.title||'Untitled card';label.title=label.textContent;
 label.setAttribute('aria-current','location');
 parts.push(label);
 nav.replaceChildren(...parts.flatMap((node,index)=>{
  if(index===0)return [node];
  const separator=document.createElement('span');
  separator.className='breadcrumb-separator';separator.textContent='›';separator.setAttribute('aria-hidden','true');
  return [separator,node];
 }));
}
function jumpSection(id,{focusHeading=false}={}){
 const section=project.sections.find(item=>item.id===id);
 if(!section)return;
 rememberLocation();
 const crossBoard=mode!=='research'||panel!=='board'||activeBoardId!==section.boardId;
 activeBoardId=section.boardId;mode='research';panel='board';
 bulkBranchIds=[];bulkClaimId='';selection=[id];selectedKind='section';
 renderAll();
 const bounds=section.collapsed?{...section,width:Math.min(section.width,300),height:68}:section;
 const host=$('#viewport'),next=fitCamera([bounds],host.clientWidth,host.clientHeight);
 if(next){
  boardMotion.move(next,{crossBoard});
  if(zoomControlsFrame)renderBoard();
 }
 markBoardDestination(id);
 if(focusHeading)$('[data-select-section="'+CSS.escape(id)+'"]')?.focus({preventScroll:true});
 finishLocation();
}
function jumpBookmark(b){
 rememberLocation();
 const crossBoard=mode!=='research'||panel!=='board'||activeBoardId!==b.boardId;
 activeBoardId=b.boardId;mode='research';panel='board';selection=b.cardId?[b.cardId]:[];selectedKind='card';
 const c=project.cards.find(c=>c.id===b.cardId),section=project.sections.find(s=>s.id===c?.sectionId);
 if(section?.collapsed)mutate(()=>section.collapsed=false,{render:false});
 renderAll();boardMotion.move(b.viewport,{crossBoard});markBoardDestination(b.cardId);finishLocation(b.id);
}
const bookmarksUI=mountBookmarks({host:bookmarkHost,getProject:()=>project,getLocation:()=>({boardId:activeBoardId,viewport:{...viewport},cardId:selectedKind==='card'?selection[0]||null:null}),onChange:fn=>mutate(fn),onNavigate:jumpBookmark,ask:(title,value,done)=>run(async()=>{const r=await form(title,[{name:'title',label:'Bookmark name',value,required:true}]);if(r?.title.trim())done(r.title);})});
const folderHost=$('#folder-nav');
const boardPicker=mountBoardPicker({switchBoard});
const folderUI=mountFolderNavigation({host:folderHost,getProject:()=>project,getBoardId:()=>activeBoardId,onBoard:id=>{$('#board-picker').hidePopover();switchBoard(id);$('#board-picker-trigger').focus();},onEdit:id=>run(async()=>{$('#board-picker').hidePopover();const folder=project.folders.find(f=>f.id===id);if(!folder)return;const r=await form('Edit folder',[{name:'title',label:'Folder name',value:folder.title,required:true},{name:'parentId',label:'Parent folder',type:'select',value:folder.parentId||'',options:[{value:'',label:'Top level'},...project.folders.filter(f=>!folderDescendsFrom(project,f.id,id)).map(f=>({value:f.id,label:folderPath(f.id)}))]},{name:'operation',label:'Action',type:'select',options:[{value:'save',label:'Save folder'},{value:'delete',label:'Remove folder; keep boards and subfolders'}]}]);if(r)mutate(()=>{if(r.operation==='delete')removeFolder(project,id);else{folder.title=r.title;folder.parentId=r.parentId||null;}});})});
bindNotes('#presenter-notes',text=>{const v=project.views[viewIndex];if(v)v.notes=text;});
document.addEventListener('click',e=>run(async()=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.dataset.takeNote){noteForEvidence(b.dataset.takeNote);return;}
 if(b.dataset.noteEvidence){takeCanonicalNote(b.dataset.noteEvidence);return;}
 if(b.dataset.recordEvidence){takeCanonicalNote(b.dataset.recordEvidence);$('#record-note').click();return;}
 if(b.dataset.playEvidence){voiceNotes.show(b.dataset.playEvidence);return;}
 if(b.dataset.openNote){notesWorkspace.open(b.dataset.openNote);return;}
 if(b.dataset.replaceMedia){await replaceMedia(b.dataset.replaceMedia);return;}
 if(b.dataset.attachMedia){await attachMedia(b.dataset.attachMedia);return;}
 if(b.dataset.editEvent){await editEvent(b.dataset.editEvent);return;}
 if(b.dataset.editCanonicalEvent){await editEvent(b.dataset.editCanonicalEvent,true);return;}
 if(b.dataset.eventCitation){await openEventCitation(resolvedCard(project,b.dataset.eventCitation));return;}
 if(b.dataset.showTimeline){showInTimeline(b.dataset.showTimeline);return;}
 if(b.dataset.openCitation){const start=Number(b.dataset.start),end=Number(b.dataset.end),range=Number.isFinite(start)&&Number.isFinite(end)&&end>start?{start,end}:null;await preview(b.dataset.openCitation,{locator:b.closest('.citation')?.querySelector('small')?.textContent||'',page:Number(b.dataset.page)||1,range});return;}
 if(b.hasAttribute('data-record-audio')){recordAudio();return;}
 if(b.hasAttribute('data-record-narration')){recordAudio('narration');return;}
 if(b.dataset.mode){if(b.dataset.mode==='research'){stopStoryClock();run(()=>window.desktop.cancelViewPreparation());}if(b.dataset.mode==='story')document.querySelectorAll('audio,video').forEach(audio=>audio.pause());mode=b.dataset.mode;renderAll();if(mode==='research')fitBoard();return;}
 if(b.dataset.panel){openWorkspacePanel(b.dataset.panel);return;}
 if(b.dataset.view!==undefined){
  const index=Number(b.dataset.view);
  if(index>viewIndex)recordCurrentCue();
  chooseView(index);
  return;
 }
 if(b.dataset.toggleSection){toggleSection(b.dataset.toggleSection);return;}
 if(b.dataset.selectSection){select(b.dataset.selectSection,'section');return;}
 if(b.dataset.inspectSource){select(b.dataset.inspectSource,'source');return;}
 if(b.dataset.inspectConnection){mediaViewer.hide();workspaceLayout.showRight();select(b.dataset.inspectConnection,'connection');return;}
 if(b.dataset.openSourceEvidence){openSourceEvidence(b.dataset.openSourceEvidence);return;}
 if(b.dataset.navigateEvidence||b.dataset.placeEvidence){await navigateEvidence(b.dataset.navigateEvidence||b.dataset.placeEvidence,{forcePlace:!!b.dataset.placeEvidence});return;}
 if(b.dataset.selectCard){mediaViewer.hide();workspaceLayout.showRight();const c=project.cards.find(c=>c.id===b.dataset.selectCard);if(c&&c.boardId!==activeBoardId)await navigateEvidence(c.evidenceId,{preferredBoardId:c.boardId});else select(b.dataset.selectCard);return;}
 if(b.dataset.jumpCard){jumpCard(b.dataset.jumpCard);return;}
 if(b.dataset.enableLinkPreview){mutate(()=>{project.sources.find(s=>s.id===b.dataset.enableLinkPreview).previewRequested=true;if(b.dataset.previewCard)evidenceFor(project,b.dataset.previewCard).attributes.linkPreviewRequested=true;});return;}
 if(b.dataset.fetchYouTubeTitle){await fillYouTubeTitle(b.dataset.fetchYouTubeTitle,{retry:true});return;}
 if(b.dataset.fetchLinkPreview){toast('Fetching link preview…');await fetchBoardLinkPreview(project.sources.find(s=>s.id===b.dataset.fetchLinkPreview),{refresh:true});return;}
 if(b.dataset.viewMedia){await preview(b.dataset.viewMedia,{viewer:true});return;}
 if(b.dataset.preview){const c=selectedKind==='card'?selected():null,citation=c?.citations.find(ci=>ci.sourceId===b.dataset.preview&&Number.isFinite(ci.start)&&Number.isFinite(ci.end)&&ci.end>ci.start),range=c?.type==='audio'&&Number.isFinite(c.attributes.audioStart)?{start:c.attributes.audioStart,end:c.attributes.audioEnd}:citation?{start:citation.start,end:citation.end}:null;await preview(b.dataset.preview,{range});return;}
 if(b.dataset.linkedEvidence){await navigateEvidence(b.dataset.linkedEvidence);return;}
 if(b.dataset.removeSupporting){const e=selectedKind==='evidence'?selected():evidenceFor(project,selection[0]);if(e)mutate(()=>e.attributes.linkedEvidenceIds=(e.attributes.linkedEvidenceIds||[]).filter(id=>id!==b.dataset.removeSupporting));return;}
 if(b.dataset.relink){await persist();const r=await window.desktop.relinkSource(b.dataset.relink);if(r){assetCache.delete(b.dataset.relink);sourceLibrary.refresh(b.dataset.relink);renderInspector();toast('Linked source updated.');}return;}
 if(b.dataset.openSource){await persist();await window.desktop.openSource(b.dataset.openSource);return;}
 if(b.dataset.sourceCard){await addSourceCard(b.dataset.sourceCard,$('#source-board-destination')?.value||activeBoardId);return;}
 if(b.dataset.jump){
  if((e.ctrlKey||e.metaKey)&&panel==='board'&&mode==='research')toggleBulkItem(b);
  else jumpSection(b.dataset.jump);
  return;
 }
 if(b.dataset.renameChapter){const ch=project.chapters.find(c=>c.id===b.dataset.renameChapter);const r=await form('Rename chapter',[{name:'title',label:'Chapter title',value:ch.title,required:true}]);if(r)mutate(()=>ch.title=r.title);return;}
 if(b.dataset.removeCitation!==undefined){const s=selected();mutate(()=>s.citations.splice(Number(b.dataset.removeCitation),1));return;}
 const action=b.dataset.action?.replace(/^inline-/,'');
 if(action==='refresh-layout'){const v=project.views[viewIndex];if(v)mutate(()=>captureView(project,v));return;}
 if(action==='frame-auto'){const v=project.views[viewIndex];if(v)mutate(()=>v.frame=null);return;}
 if(action==='frame-layout'){const v=project.views[viewIndex];if(v)mutate(()=>v.frame=viewBounds(v));return;}
 if(action==='story-reset'){stageResize?.reset?.();return;}
 if(action==='reuse'){await reuseItem();return;}
 if(action==='archive-source'){const s=selected();if(s)setSourcesArchived([s.id],!s.archived);return;}
 if(action==='archive-evidence'){const s=selected(),id=s.evidenceId||s.id,archived=!s.attributes?.archived;mutate(()=>{setEvidenceArchived(project,id,archived);playDeskEvent(archived?'items.archive.succeeded':'items.restore.succeeded');});return;}
 if(action==='bend'){await addBend();return;}
 if(action==='clear-bend'){const s=selected();if(s)mutate(()=>{delete s.bend;delete s.bends;});return;}
 if(action==='deselect'){select(null);return;}
 if(action==='cite'){await cite();return;}
 if(action==='link-source-card'){const item=selected();await linkUnattachedSource(item?.evidenceId||item?.id);return;}
 if(action==='duplicate'){mutate(()=>selection=duplicateCards(project,selection));return;}
 if(action==='portrait'){await attachPortrait();return;}
 if(action==='remove-portrait'){const e=evidenceFor(project,selection[0]);mutate(()=>setEntityPortrait(project,e.id,null));return;}
 if(action==='link-supporting'){const id=$('[data-supporting-choice]')?.value,e=evidenceFor(project,selection[0]);if(id&&e)mutate(()=>e.attributes.linkedEvidenceIds=[...new Set([...(e.attributes.linkedEvidenceIds||[]),id])]);return;}
 if(action==='cancel-audience-export'){await window.desktop.cancelAudienceExport();toast('Cancelling audience export…');return;}
 if(action==='export-audience'){await exportAudienceStory();return;}
 if(action==='fit-section'){mutate(()=>fitSection(selected()));return;}
 if(action==='endpoint-position'){await editEndpoint(b.dataset.end);return;}
 if(action==='endpoint-junction'){const c=selected();if(!c.from||!c.to){toast('Reconnect both ends before creating a shared point.',true);return;}mutate(()=>{createJunction(project,c,b.dataset.end);initializeConnectionSettings(project);});return;}
 if(action==='connect-junction'){await connectJunction();return;}
 if(action==='group'){await addSection();return;}
 if(action==='delete'){await deleteSelection();return;}
 if(action==='connect-card'){await connectCard();return;}
 if(action==='add-question'){await addCard('question');return;}
 if(action==='delete-view'){const v=project.views[viewIndex];if(v&&confirm('Delete this story view?')){stopStoryClock();mutate(()=>{project.views.splice(viewIndex,1);viewIndex=Math.max(0,viewIndex-1);});}return;}
 if(action==='view-up'||action==='view-down'){const nextIndex=viewIndex+(action==='view-up'?-1:1);if(nextIndex>=0&&nextIndex<project.views.length)mutate(()=>{const[v]=project.views.splice(viewIndex,1);project.views.splice(nextIndex,0,v);viewIndex=nextIndex;});return;}
 switch(b.id){
 case'save-location':if(isDraftProject||!projectPath)await saveProject();else await window.desktop.showProjectFolder();break;
 case'project-title':{const r=await form('Rename investigation',[{name:'title',label:'Project name',value:project.title,required:true}]);if(r)mutate(()=>project.title=r.title);break;}
 case'new-board':await newBoard();break;
 case'board-settings':await editBoard();break;
 case'board-card-colors':cardAppearanceUI.showColors();break;
 case'board-group-colors':await editBoardGroupColors();break;
 case'board-toggle-card-colors':{
  const board=project.boards.find(item=>item.id===activeBoardId);
  if(board)mutate(()=>{
   if(board.cardColorTheme==='index-tabs')delete board.cardColorTheme;
   else board.cardColorTheme='index-tabs';
  },{reviewViews:false});
  break;
 }
 case'duplicate-board':case'duplicate-board-picker':await duplicateActiveBoard();break;
 case'new-folder':await newFolder();break;
 case'reuse-evidence':await reuseItem();break;
 case'board-take-note':takeWorkspaceNote();break;
 case'reuse-asset':await chooseExistingAsset();break;
 case'note-to-card':selectedNotebookCard();break;
 case'history-back':restoreLocation(-1);break;
 case'history-forward':restoreLocation(1);break;
 case'add-evidence':case'empty-add':break; // Handled by the accessible card picker.
 case'add-section':await addSection();break;
 case'add-source':await addSource();break;
 case'import-source':await importSource();break;
 case'link-source':await importSource(true);break;
 case'connect':await connectCard();break;
 case'undo':undoWorkspace();break;
 case'redo':project=history.redo(project);changed();renderAll();refreshAudioHistory();break;
 case'fit':fitBoard({audible:true});break;
 case'select-all-board':selectAllBoardCards();break;
 case'optimize-connections':await optimizeBoardConnections();break;
 case'board-spacing':await changeBoardSpacing();break;
 case'zoom-in':zoom(1.15,undefined,{animate:true});break;
 case'zoom-out':zoom(1/1.15,undefined,{animate:true});break;
 case'appearance-settings':workspaceAppearance.show();break;
 case'theme':workspaceAppearance.toggleMode();break;
 case'motion':setReducedMotion(!reduced);toast(reduced?'Reduced motion enabled.':'Subtle motion enabled.');break;
 case'story-save-board':
 case'save-view':await saveView();break;
 case'story-reuse-asset':await chooseExistingAsset({story:true});break;
 case'add-presenter-step':insertPresenterStep();break;
 case'duplicate-presenter-step':insertPresenterStep({duplicate:true});break;
 case'add-camera-beat':insertPresenterStep({camera:true});break;
 case'toggle-story-rehearsal':storyRehearsal=!storyRehearsal;updatePresenterControls();break;
 case'story-reset-appearance':if(project.storyAppearance)mutate(()=>delete project.storyAppearance);break;
 case'story-camera-cutout':storyCutout=!storyCutout;renderStory();break;
 case'restart-presenter-step':chooseView(viewIndex);break;
 case'rehearse-story':toggleRehearsal();break;
 case'play-story-timing':toggleTimedStory();break;
 case'story-add-chapter':
 case'add-chapter':{const r=await form('New chapter',[{name:'title',label:'Chapter name',required:true}]);if(r)mutate(()=>project.chapters.push({id:uid(),title:r.title}));break;}
 case'present':if(mode!=='story'||!project.views.length)break;narrationUI.stop();document.querySelectorAll('audio,video').forEach(audio=>audio.pause());if(webCompanion)window.desktop.openAudienceWindow(project);presenting=true;renderAll();break;
 case'previous-view':previousStep();break;
 case'next-view':advanceStoryView();break;
 case'reveal-next':next();break;
 }
}));
document.addEventListener('load',e=>{if(e.target.matches?.('.source-image')&&panel==='board')renderBoard();},true);
document.addEventListener('play',event=>{if(event.target instanceof HTMLMediaElement)document.querySelectorAll('audio,video').forEach(audio=>{if(audio!==event.target)audio.pause();});},true);
$('#presenter-image-approval input').onchange=event=>{
 const view=project.views[viewIndex];
 if(view?.presenter?.format==='image'&&view.cardIds[0])run(()=>updateAudienceImage(view.cardIds[0],event.target.checked,event.target));
};
$('#board-select').onchange=e=>switchBoard(e.target.value);
function applyWorkspaceSearch(){
 search=workspaceSearch.value.trim().toLowerCase();
 renderBoardEvidenceFilters();updateBoardToolbar();renderBoard();renderSources();renderList();
}
workspaceSearch.oninput=event=>{if(!event.isComposing)applyWorkspaceSearch();};
workspaceSearch.onkeydown=event=>{
 if(event.key!=='Enter'||event.isComposing)return;
 event.preventDefault();
 applyWorkspaceSearch();
};
$('#viewport').addEventListener('pointerover',e=>{const node=e.target.closest('[data-card],[data-anchor-card]'),id=node?.dataset.card||node?.dataset.anchorCard||'';if(id===anchorHoverId)return;anchorHoverId=id;for(const group of document.querySelectorAll('.board-anchor-group'))group.classList.toggle('hovered',group.dataset.anchorCard===id);});
$('#viewport').addEventListener('pointerleave',()=>{anchorHoverId='';for(const group of document.querySelectorAll('.board-anchor-group.hovered'))group.classList.remove('hovered');});
const isEmptyCanvas=target=>target.matches('#viewport,#world,#cards-layer,#sections-layer,#connections-layer,#connection-controls-layer,#junctions-layer,#empty-state');
const isCanvasContent=target=>isEmptyCanvas(target)||!!target.closest('[data-card],[data-section],[data-junction],[data-connection]');
const marquee=document.createElement('div');
marquee.id='board-marquee';marquee.hidden=true;marquee.setAttribute('aria-hidden','true');$('#viewport').append(marquee);
function marqueeBounds(event,client=false){
 const start=client?drag.start:drag.boardStart;
 const end=client?{x:event.clientX,y:event.clientY}:boardPoint(event);
 return {left:Math.min(start.x,end.x),top:Math.min(start.y,end.y),right:Math.max(start.x,end.x),bottom:Math.max(start.y,end.y)};
}
function finishMarquee(event){
 const bounds=marqueeBounds(event);
 const cards=filteredCards({scope:'board'}).filter(c=>visibleGeometry(c).id===c.id);
 const sections=project.sections.filter(s=>s.boardId===activeBoardId&&s.collapsed).map(s=>({...s,width:Math.min(s.width,300),height:68}));
 const existing=new Set(['card','section','board-items'].includes(selectedKind)?selection:[]);
 const hit=item=>item.x<=bounds.right&&item.x+item.width>=bounds.left&&item.y<=bounds.bottom&&item.y+item.height>=bounds.top;
 const selectedCards=cards.filter(item=>existing.has(item.id)||hit(item));
 const selectedSections=sections.filter(item=>existing.has(item.id)||hit(item));
 const hits=new Set([...selectedCards,...selectedSections].map(item=>item.id));
 if(!hits.size)return;
 selection=[...selection.filter(id=>hits.has(id)),...[...hits].filter(id=>!existing.has(id))];
 selectedKind=selectedSections.length?(selectedCards.length||selectedSections.length>1?'board-items':'section'):'card';
 renderBoard();renderInspector();renderList();renderTimeline();syncMediaViewer();
}
let draggedSection='';
$('#viewport').addEventListener('dragstart',event=>{
 const handle=event.target.closest('[data-section-connect]');
 if(!handle)return;
 draggedSection=handle.dataset.sectionConnect;
 event.dataTransfer.setData('application/x-holmes-section',draggedSection);
 event.dataTransfer.effectAllowed='link';
});
$('#viewport').addEventListener('dragend',()=>{draggedSection='';});
function bulkDropSides(event){
 const target=event.target.closest('[data-card],[data-section]');
 if(!draggedSection||!target)return [];
 return selectionSides(project,activeBoardId,'board-items',[...new Set([draggedSection,target.dataset.card||target.dataset.section])]);
}
$('#viewport').addEventListener('dragover',event=>{
 if(bulkDropSides(event).length!==2)return;
 event.preventDefault();event.dataTransfer.dropEffect='link';
});
$('#viewport').addEventListener('drop',event=>{
 if(!draggedSection)return;
 const sides=bulkDropSides(event);
 if(sides.length!==2)return;
 event.preventDefault();event.stopImmediatePropagation();draggedSection='';
 run(()=>openBulkDialog(false,sides));
});
$('#viewport').addEventListener('click',event=>{
 const handle=event.target.closest('[data-section-connect]');
 if(handle)run(()=>openBulkDialog(false,selectionSides(project,activeBoardId,'section',[handle.dataset.sectionConnect])));
 const heading=event.target.closest('[data-select-section]');
 if(heading&&event.detail===0)select(heading.dataset.selectSection,'section');
});
$('#viewport').addEventListener('contextmenu',e=>{
 const item=e.target.closest('[data-select-section]');
 if(!drag&&item&&selection.includes(item.dataset.selectSection)&&selectionSidesCount){
   e.preventDefault();openBulkMenu(e.clientX,e.clientY);return;
 }
 if(drag||!isEmptyCanvas(e.target))return;
 e.preventDefault();
 const {x,y}=boardPoint(e),clamp=value=>Math.max(-100000,Math.min(100000,value));
 cardMenu.openAt($('#viewport'),{clientX:e.clientX,clientY:e.clientY,placement:{generation:loadGeneration,boardId:activeBoardId,x:clamp(x),y:clamp(y)}});
});
$('#viewport').addEventListener('auxclick',e=>{
 if(e.button!==1||drag||!isCanvasContent(e.target)||e.target.closest('button,a,iframe,audio,video'))return;
 e.preventDefault();boardNavigation.toggleSelection();
});
$('#viewport').addEventListener('dblclick',event=>{
 if(event.button!==0||event.ctrlKey||event.metaKey||event.altKey||event.shiftKey||drag)return;
 // Pointer capture can retarget the event to the viewport even when a card was clicked.
 const hit=document.elementFromPoint(event.clientX,event.clientY);
 if(!hit||!isEmptyCanvas(hit))return;
 event.preventDefault();
 const rect=$('#viewport').getBoundingClientRect();
 zoom(1.35,{x:event.clientX-rect.left,y:event.clientY-rect.top},{animate:true});
});
$('#viewport').addEventListener('pointerdown',e=>{
 if(e.button===1&&isCanvasContent(e.target)){e.preventDefault();return;}
 if(e.button!==0||e.target.closest('.zoom-controls,.board-inspection,#board-breadcrumb,#ranked-navigation'))return;
 const bulkTrunk=e.target.closest('[data-bulk-trunk]');
 if(bulkTrunk){openBulkBranch(bulkTrunk.dataset.bulkTrunk);return;}
 const multiItem=e.target.closest('[data-select-section],[data-card]');
 if((e.ctrlKey||e.metaKey)&&multiItem&&(multiItem.hasAttribute('data-select-section')||!e.target.closest('button,a,.card-media'))){
   e.preventDefault();toggleBulkItem(multiItem);return;
 }
 if(e.shiftKey&&isEmptyCanvas(e.target)){
  $('#viewport').focus({preventScroll:true});
  drag={kind:'marquee',pointerId:e.pointerId,start:{x:e.clientX,y:e.clientY},boardStart:boardPoint(e),moved:false};
  $('#viewport').setPointerCapture(e.pointerId);e.preventDefault();return;
 }
 const branchHandle=e.target.closest('[data-add-branch]');
 if(branchHandle){
  const {addBranch,branchEnd,branchX,branchY}=branchHandle.dataset;
  const targetSelection=recentBranchSelection.board===activeBoardId&&recentBranchSelection.project===project.id?recentBranchSelection.ids:[];
  drag={kind:'add-branch',id:addBranch,end:branchEnd,targetSelection,start:{x:Number(branchX),y:Number(branchY)},moved:false};
  $('#viewport').setPointerCapture(e.pointerId);
  e.preventDefault();return;
 }
 const branchJunction=e.target.closest('[data-branch-junction]');
 if(branchJunction){
   const bounds=branchJunction.getBBox();
   drag={kind:'branch-junction',id:branchJunction.dataset.branchJunction,field:branchJunction.dataset.branchHandle||'branchPoint',
     before:clone(project),items:[],start:{x:e.clientX,y:e.clientY},original:{x:bounds.x+bounds.width/2,y:bounds.y+bounds.height/2}};
   if(selectedKind!=='connection'||selection.length!==1||selection[0]!==drag.id)select(drag.id,'connection');
   $('#viewport').setPointerCapture(e.pointerId);e.preventDefault();return;
 }
 const bend=e.target.closest('[data-bend-connection]');if(bend){drag={kind:'bend',id:bend.dataset.bendConnection,index:Number(bend.dataset.bendIndex),before:clone(project),start:{x:e.clientX,y:e.clientY},items:[],moved:false};$('#viewport').setPointerCapture(e.pointerId);e.preventDefault();return;}
 const endpoint=e.target.closest('[data-endpoint]');if(endpoint){const c=project.connections.find(c=>c.id===endpoint.dataset.endpointConnection);if(!selection.includes(c.id)){selectedKind='connection';selection=[c.id];renderInspector();renderBoard();}drag={kind:'endpoint',id:c.id,end:endpoint.dataset.endpoint,before:clone(project),start:boardPoint(e),moved:false};$('#viewport').classList.add('connecting');$('#viewport').setPointerCapture(e.pointerId);e.preventDefault();return;}
 const junction=e.target.closest('[data-junction]');if(junction){const j=junctions(project).find(j=>j.id===junction.dataset.junction);select(j.id,'junction');drag={kind:'junction',id:j.id,start:{x:e.clientX,y:e.clientY},original:{x:j.x,y:j.y},items:[],before:clone(project),moved:false};$('#viewport').setPointerCapture(e.pointerId);e.preventDefault();return;}
 const pin=e.target.closest('[data-pin],[data-board-anchor]');if(pin){const c=resolvedCard(project,pin.dataset.pinCard||pin.dataset.anchorCard),side=pin.dataset.pin||pin.dataset.boardAnchor;drag={kind:'connection',from:c.id,side,start:anchor(c,side)};$('#viewport').classList.add('connecting');$('#viewport').setPointerCapture(e.pointerId);e.preventDefault();return;}
 if(!e.target.closest('[data-resize]')&&e.target.closest('button,audio,video,.card-media')&&!e.target.closest('[data-select-section]')){const mediaCard=e.target.closest('.card-media')?.closest('[data-card]');if(mediaCard){if(!selection.includes(mediaCard.dataset.card))select(mediaCard.dataset.card);else syncMediaViewer();}return;}
 $('#viewport').focus({preventScroll:true});
 bulkBranchIds=[];bulkClaimId='';
 const resizeOverlay=e.target.closest('[data-board-resize]'),cardNode=e.target.closest('[data-card]')||(resizeOverlay?$('#cards-layer [data-card="'+resizeOverlay.dataset.boardResize+'"]'):null),connection=e.target.closest('[data-connection]'),sec=e.target.closest('[data-section]');
 if(connection){if(connection.hasAttribute('data-bulk-spoke'))workspaceLayout.showRight();const branch=e.target.closest('[data-branch-card]');if(branch&&!e.shiftKey)focusBranch(connection.dataset.connection,branch.dataset.branchCard);else select(connection.dataset.connection,'connection',e.shiftKey);return;}
 if(cardNode){const id=cardNode.dataset.card;if(selectedKind!=='card'||!selection.includes(id)||e.shiftKey)select(id,'card',e.shiftKey);else syncMediaViewer();if(e.shiftKey)return;
 const resize=!!e.target.closest('[data-resize],[data-board-resize]');
 drag={kind:resize?'resize':'cards',start:{x:e.clientX,y:e.clientY},items:project.cards.filter(c=>selection.includes(c.id)).map(c=>({id:c.id,x:c.x,y:c.y,width:c.width,height:c.height})),before:clone(project),moved:false};}
 else if(sec&&e.target.closest('[data-section-resize]')){const s=project.sections.find(s=>s.id===sec.dataset.section);select(s.id,'section');drag={kind:'section-resize',id:s.id,start:{x:e.clientX,y:e.clientY},original:{width:s.width,height:s.height},items:[],before:clone(project),moved:false};}
 else if(sec&&e.target.closest('.section-heading')){const s=project.sections.find(s=>s.id===sec.dataset.section);select(s.id,'section');drag={kind:'section',junctionItems:sectionJunctions(project,s.id).map(j=>({id:j.id,x:j.x,y:j.y})),id:s.id,start:{x:e.clientX,y:e.clientY},original:{x:s.x,y:s.y},items:project.cards.filter(c=>c.sectionId===s.id).map(c=>({id:c.id,x:c.x,y:c.y})),before:clone(project),moved:false};}
 else{selection=[];renderInspector();renderBoard();drag={kind:'pan',start:{x:e.clientX,y:e.clientY},original:{...viewport},moved:false};}
 $('#viewport').setPointerCapture(e.pointerId);e.preventDefault();
});
$('#viewport').addEventListener('pointermove',e=>{
 if(!drag)return;
 if(drag.kind==='marquee'&&drag.pointerId!==e.pointerId)return;
 if(['endpoint','connection','add-branch'].includes(drag.kind)){updateConnectionGesture(e);return;}
 if(drag.kind==='bend'){const c=project.connections.find(c=>c.id===drag.id),points=c.bends?.length?c.bends.map(p=>({...p})):c.bend?[{...c.bend}]:[];const point=boardPoint(e);points[drag.index]={x:Math.max(-100000,Math.min(100000,point.x)),y:Math.max(-100000,Math.min(100000,point.y))};c.bends=points;c.bend={...points[0]};overrideConnection(project,c,'routing','manual');drag.moved=true;renderBoard();return;}
 const dx=e.clientX-drag.start.x,dy=e.clientY-drag.start.y;if(Math.abs(dx)+Math.abs(dy)<3&&!drag.moved)return;lastTitlePointer=null;drag.moved=true;
 if(drag.kind==='marquee'){
  const {left,top,right,bottom}=marqueeBounds(e,true),viewportRect=$('#viewport').getBoundingClientRect();
  Object.assign(marquee.style,{left:(left-viewportRect.left)+'px',top:(top-viewportRect.top)+'px',width:(right-left)+'px',height:(bottom-top)+'px'});
  marquee.hidden=false;return;
 }
 if(drag.kind==='branch-junction'){
 const c=project.connections.find(c=>c.id===drag.id),clamp=value=>Math.max(-100000,Math.min(100000,value));
 c[drag.field]={x:clamp(drag.original.x+dx/viewport.zoom),y:clamp(drag.original.y+dy/viewport.zoom)};
 renderBoard();return;
 }
 if(drag.kind==='pan'){viewport.x=drag.original.x+dx;viewport.y=drag.original.y+dy;transformWorld();return;}
 for(const original of drag.items){const c=project.cards.find(c=>c.id===original.id);if(drag.kind==='resize'){c.width=Math.min(1200,Math.max(160,original.width+dx/viewport.zoom));c.height=Math.min(1200,Math.max(120,original.height+dy/viewport.zoom));}else{c.x=original.x+dx/viewport.zoom;c.y=original.y+dy/viewport.zoom;}}
 if(drag.kind==='junction'){const j=junctions(project).find(j=>j.id===drag.id);j.x=drag.original.x+dx/viewport.zoom;j.y=drag.original.y+dy/viewport.zoom;}
 if(drag.kind==='section-resize'){const s=project.sections.find(s=>s.id===drag.id);s.width=Math.max(240,drag.original.width+dx/viewport.zoom);s.height=Math.max(150,drag.original.height+dy/viewport.zoom);}
 if(drag.kind==='section'){for(const item of drag.junctionItems||[]){const j=junctions(project).find(j=>j.id===item.id);j.x=item.x+dx/viewport.zoom;j.y=item.y+dy/viewport.zoom;}const s=project.sections.find(s=>s.id===drag.id);s.x=drag.original.x+dx/viewport.zoom;s.y=drag.original.y+dy/viewport.zoom;}
 renderBoard();
});
function boardPoint(e){const r=$('#viewport').getBoundingClientRect();return {x:(e.clientX-r.left-viewport.x)/viewport.zoom,y:(e.clientY-r.top-viewport.y)/viewport.zoom};}
function connectionCandidates(event,excluded=[]){const candidates=[];for(const node of $$('#cards-layer > [data-card]')){const id=node.dataset.card;if(excluded.includes(id))continue;const r=node.getBoundingClientRect();for(const side of ['top','right','bottom','left']){const p=side==='top'?{x:r.x+r.width/2,y:r.y}:side==='right'?{x:r.right,y:r.y+r.height/2}:side==='bottom'?{x:r.x+r.width/2,y:r.bottom}:{x:r.x,y:r.y+r.height/2};const hits=document.elementsFromPoint(p.x,p.y),covering=hits.map(n=>n.closest?.('[data-card]')).find(card=>card&&!excluded.includes(card.dataset.card)),topAnchor=hits.some(n=>{const a=n.closest?.('[data-board-anchor]');return a?.dataset.anchorCard===id&&a?.dataset.boardAnchor===side;});if(topAnchor||!covering||covering.dataset.card===id)candidates.push({id,side,...p});}}for(const node of document.querySelectorAll('[data-junction]')){const item=project.junctions.find(j=>j.id===node.dataset.junction);if(!item||item.boardId!==activeBoardId)continue;const r=node.getBoundingClientRect();candidates.push({id:item.id,side:'left',x:r.x+r.width/2,y:r.y+r.height/2});}return candidates;}
function branchDropTarget(event){
 const edge=project.connections.find(c=>c.id===drag.id);
 if(!edge)return null;
 const elements=document.elementsFromPoint(event.clientX,event.clientY);
 const cardNode=elements.map(node=>node.closest?.('[data-card]')).find(Boolean);
 const sectionNode=elements.map(node=>node.closest?.('[data-section]')).find(Boolean);
 const cardId=cardNode?.dataset.card,sectionId=sectionNode?.dataset.section;
 if(!cardId&&!sectionId)return null;
 const candidates=branchCandidates(edge);
 const ids=candidates.filter(card=>cardId?
   (drag.targetSelection.includes(cardId)?drag.targetSelection.includes(card.id):card.id===cardId):
   card.sectionId===sectionId).map(card=>card.id);
 if(!ids.length||ids.length+sideIds(edge,drag.end).length>branchLimit)return null;
 return {id:cardId||sectionId,ids,point:boardPoint(event)};
}
function dropTarget(event){
 if(drag?.kind==='add-branch')return branchDropTarget(event);

 const connection=drag?.kind==='endpoint'?project.connections.find(c=>c.id===drag.id):null;
 const excluded=[drag?.from,connection?.[drag.end==='from'?'to':'from']].filter(Boolean);
 const claim=connection?.claimId&&project.relationshipClaims.find(claim=>claim.id===connection.claimId);
 if(claim){
   const evidenceId=claim[drag.end+'EvidenceId'];
   // A board pin can move between appearances of the same entity.
   for(const card of project.cards)if(card.boardId===activeBoardId&&card.evidenceId!==evidenceId)excluded.push(card.id);
   for(const point of junctions(project))if(point.boardId===activeBoardId)excluded.push(point.id);
 }
 const elements=document.elementsFromPoint(event.clientX,event.clientY),
   pin=elements.map(n=>n.closest?.('[data-pin],[data-board-anchor]')).find(Boolean),
   exact=pin?{id:pin.dataset.pinCard||pin.dataset.anchorCard,side:pin.dataset.pin||pin.dataset.boardAnchor}:null;
 if(connection?.[drag.end+'Detail']){const image=elements.find(n=>n.matches?.('#cards-layer :is(.source-image,.entity-portrait)')),node=image?.closest('[data-card]');if(node&&!excluded.includes(node.dataset.card)){const item=resolvedCard(project,node.dataset.card),bounds=imageBounds(item,image,viewport.zoom),point=boardPoint(event);if(bounds&&point.x>=bounds.x&&point.x<=bounds.x+bounds.width&&point.y>=bounds.y&&point.y<=bounds.y+bounds.height)return {id:item.id,side:connection[drag.end+'Anchor'],detail:{x:(point.x-bounds.x)/bounds.width,y:(point.y-bounds.y)/bounds.height},point};}}
 const picked=pickConnectionTarget({x:event.clientX,y:event.clientY},connectionCandidates(event,excluded),{excluded,exact,radius:22});if(!picked)return null;const item=endpointItem(project,picked.id);return {...picked,point:item&&'width'in item?anchor(item,picked.side):{x:item.x,y:item.y}};}
function clearConnectionGesture(){document.querySelector('#connection-draft')?.remove();document.querySelector('#connection-drop-target')?.remove();$('#branch-drop-caption')?.remove();$('#viewport').classList.remove('connecting');}
function cancelGesture(){if(drag?.kind==='marquee'){const host=$('#viewport');if(host.hasPointerCapture(drag.pointerId))host.releasePointerCapture(drag.pointerId);marquee.hidden=true;}if(drag?.before&&['bend','branch-junction','resize'].includes(drag.kind))project=drag.before;drag=null;clearConnectionGesture();renderAll();}
function updateConnectionGesture(event){drag.moved=true;drag.target=dropTarget(event);const point=drag.target?.point||boardPoint(event),c=drag.kind==='endpoint'?project.connections.find(c=>c.id===drag.id):null,start=c?endpointPosition(project,c,drag.end==='from'?'to':'from',connectionGeometry):drag.start;let path=$('#connection-draft');if(!path){path=document.createElementNS('http://www.w3.org/2000/svg','path');path.id='connection-draft';path.setAttribute('fill','none');path.setAttribute('stroke','#7ed4b1');path.setAttribute('stroke-width',2/viewport.zoom);path.setAttribute('stroke-dasharray','6 4');path.style.pointerEvents='none';$('#connection-controls-layer').append(path);}path.setAttribute('d',connectionPath(start,point,'thread'));$('#connection-drop-target')?.remove();$('#branch-drop-caption')?.remove();if(drag.target){const circle=document.createElementNS('http://www.w3.org/2000/svg','circle');circle.id='connection-drop-target';circle.dataset.targetCard=drag.target.id;circle.dataset.targetSide=drag.target.side;circle.setAttribute('cx',point.x);circle.setAttribute('cy',point.y);circle.setAttribute('r',13/viewport.zoom);circle.setAttribute('stroke','#9cffe0');circle.setAttribute('stroke-width',3/viewport.zoom);circle.setAttribute('fill','none');circle.style.pointerEvents='none';$('#connection-controls-layer').append(circle);}
 if(drag.kind==='add-branch'&&drag.target){
  const bounds=$('#viewport').getBoundingClientRect(),label=document.createElement('div');
  const count=drag.target.ids.length;
  label.id='branch-drop-caption';label.className='branch-drop-caption';
  label.textContent='Add '+count+' '+drag.end+' '+(count===1?'branch':'branches');
  label.style.left=Math.max(6,Math.min(bounds.width-155,event.clientX-bounds.left+14))+'px';
  label.style.top=Math.max(6,Math.min(bounds.height-35,event.clientY-bounds.top+14))+'px';
  $('#viewport').append(label);
 }
}
function endDrag(event){
 if(drag?.kind==='marquee'){
  if(drag.pointerId!==event.pointerId)return;
  marquee.hidden=true;if(drag.moved)finishMarquee(event);drag=null;return;
 }
 if(drag?.kind==='add-branch'){
  const gesture=drag,target=event&&dropTarget(event);
  drag=null;clearConnectionGesture();
  if(!gesture.moved||!target||target.id!==gesture.target?.id)return;
  const edge=project.connections.find(c=>c.id===gesture.id);
  if(!edge)return;
  run(async()=>{
   if(target.ids.length>1){
    const names=target.ids.map(id=>resolvedCard(project,id).title).join('\n');
    const accepted=await form('Add '+target.ids.length+' branch endpoints',
     [{name:'targets',label:'Cards to connect',type:'textarea',value:names,readOnly:true}],'Add branches');
    if(!accepted||!project.connections.includes(edge))return;
   }
   await editBranchSide(edge,gesture.end,[...sideIds(edge,gesture.end),...target.ids]);
  });
  return;
 }
 if(drag?.kind==='connection'||drag?.kind==='endpoint'){const gesture=drag,target=event?dropTarget(event):null;drag=null;clearConnectionGesture();if(!event||!gesture.moved||!target||gesture.target&&(target.id!==gesture.target.id||target.side!==gesture.target.side))return;if(gesture.kind==='connection'){if(target.id===gesture.from)return;const c=inheritConnection(project,newConnection(activeBoardId,gesture.from,target.id,{fromAnchor:gesture.side,toAnchor:target.side,...(target.detail?{toDetail:target.detail}:{})}));if(peopleUI.active()){overrideConnection(project,c,'arrow',true);c.certainty='unverified';}run(()=>finishEntityConnection(c));}else{const c=project.connections.find(c=>c.id===gesture.id),other=c[gesture.end==='from'?'to':'from'];if(target.id===other)return;mutate(()=>{c[gesture.end]=target.id;c[gesture.end+'Anchor']=target.side;delete c[gesture.end+'Point'];delete c[gesture.end+'Detail'];if(target.detail)c[gesture.end+'Detail']=target.detail;delete c.needsReconnect;});}return;}
 if(drag?.moved&&drag.kind!=='pan'){
  if(drag.kind==='cards'){
   const previous=new Map(drag.items.map(item=>[item.id,item]));
   expandSectionsForCards(project.cards.filter(card=>{
    const old=previous.get(card.id);
    return old&&(old.x!==card.x||old.y!==card.y);
   }));
  }
  history.record(drag.before);changed();renderAll();
 }drag=null;
}
function renderConnectionLegend(displayProject=project){let host=$('#connection-legend');if(!host){host=document.createElement('div');host.id='connection-legend';$('#viewport').append(host);}host.replaceChildren();for(const item of displayProject.boards.find(b=>b.id===activeBoardId)?.connectionLegend||[]){const row=document.createElement('div'),line=document.createElement('span');line.className='legend-style '+(item.style||'clean');line.style.color=item.color;row.append(line,document.createTextNode(item.name));host.append(row);}host.hidden=!host.childElementCount;}
$('#viewport').addEventListener('pointerup',endDrag);$('#viewport').addEventListener('pointercancel',cancelGesture);
$('#viewport').addEventListener('wheel',event=>{
 if(event.target.closest('#ranked-navigation'))return;
 if(event.target.closest('audio,video,.card-media,.board-inspection'))return;
 const body=event.target.closest('.gumshoe-fitted-card > p, .board-attachment-list');
 if(body&&!event.ctrlKey&&!event.metaKey&&body.scrollHeight>body.clientHeight)return;
 event.preventDefault();
 const rect=$('#viewport').getBoundingClientRect();
 const unit=event.deltaMode===1?16:event.deltaMode===2?rect.height:1;
 if(event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)){
  viewport.x-=event.deltaX*unit;
  viewport.y-=event.deltaY*unit;
  transformWorld();
 }else if(event.deltaY){
  const delta=Math.max(-500,Math.min(500,event.deltaY*unit));
  zoom(Math.exp(-delta*.002),{x:event.clientX-rect.left,y:event.clientY-rect.top});
 }
},{passive:false});
document.addEventListener('keydown',e=>{
 if(matchesShortcut(e,bindings.muteDeskAudio)){
  e.preventDefault();if(!e.repeat)toggleDeskAudioMute();return;
 }
 if(e.key==='Escape'&&connectionOptimizePreview){e.preventDefault();closeOptimizer();return;}
 if(e.key==='Escape'&&document.querySelector('.board-tool-popover:popover-open,.workspace-filter-popover:popover-open,#bulk-selection-menu:popover-open'))return;
 if(!webCompanion&&document.querySelector('.project-files-dialog[open],#workspace-appearance-dialog[open],#connection-defaults-dialog[open],.association-dialog[open],.application-dialog[open],.watson-extraction-dialog[open],.record-fields-dialog[open],[data-gumshoe-settings][open]')&&matchesShortcut(e,bindings.save)){e.preventDefault();return;}
 if(e.key==='Escape'&&drag){e.preventDefault();cancelGesture();return;}
 if(e.target.closest('#media-viewer,.card-media,.board-media-attachment'))return;
 const branchHandle=e.target.closest('[data-add-branch]');
 if(branchHandle&&['Enter',' '].includes(e.key)){
  e.preventDefault();
  const edge=project.connections.find(c=>c.id===branchHandle.dataset.addBranch);
  if(edge)run(()=>chooseBranchCard(edge,branchHandle.dataset.branchEnd,branchCandidates(edge)));
  return;
 }
 const bendHandle=e.target.closest('[data-bend-connection]');if(bendHandle&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Delete'].includes(e.key)){e.preventDefault();const id=bendHandle.dataset.bendConnection,index=Number(bendHandle.dataset.bendIndex);mutate(()=>{const c=project.connections.find(c=>c.id===id),points=(c.bends?.length?c.bends:c.bend?[c.bend]:[]).map(p=>({...p}));if(e.key==='Delete')points.splice(index,1);else{const axis=['ArrowLeft','ArrowRight'].includes(e.key)?'x':'y',delta=(['ArrowLeft','ArrowUp'].includes(e.key)?-1:1)*(e.shiftKey?20:10);points[index][axis]=Math.max(-100000,Math.min(100000,points[index][axis]+delta));}c.bends=points;if(points.length)c.bend={...points[0]};else delete c.bend;overrideConnection(project,c,'routing','manual');});document.querySelector('[data-bend-connection="'+id+'"][data-bend-index="'+index+'"]')?.focus();return;}
 const grip=e.target.closest('[data-resize]');if(grip&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();const id=grip.dataset.resize,dimension=['ArrowLeft','ArrowRight'].includes(e.key)?'width':'height',delta=(e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1)*(e.shiftKey?20:10);mutate(()=>{const c=project.cards.find(c=>c.id===id);c[dimension]=Math.min(1200,Math.max(dimension==='width'?160:120,c[dimension]+delta));});$('[data-resize="'+id+'"]')?.focus();return;}
 if(!document.querySelector('dialog[open],:popover-open,.board-context-menu')&&rankedNavigation.keydown(e))return;
 if(deskOpen){if(!webCompanion&&(e.ctrlKey||e.metaKey)&&['s','d','z'].includes(e.key.toLowerCase()))e.preventDefault();return;}
 if(!webCompanion&&matchesShortcut(e,bindings.find)&&!document.querySelector('dialog[open]')){
  e.preventDefault();findInvestigation();return;
 }
 if(!webCompanion&&e.altKey&&!e.ctrlKey&&!e.metaKey&&['ArrowLeft','ArrowRight'].includes(e.key)&&!document.querySelector('dialog[open]')){
  e.preventDefault();restoreLocation(e.key==='ArrowLeft'?-1:1);return;
 }
 if(matchesShortcut(e,bindings.save)&&!$('#input-dialog').open){e.preventDefault();document.activeElement?.blur();run(saveProject);return;}
 if(!document.querySelector('dialog[open]')&&mode==='research'&&panel==='board'){
   const sectionNav=e.target.closest('#section-nav [data-jump]');
   if(sectionNav&&['ArrowUp','ArrowDown'].includes(e.key)){
     e.preventDefault();
     const rows=$$('#section-nav [data-jump]');
     const index=rows.indexOf(sectionNav)+(e.key==='ArrowUp'?-1:1);
     rows[(index+rows.length)%rows.length]?.focus();
     return;
   }
   const target=sectionNav||e.target.closest('[data-card],[data-select-section]');
   const trunk=e.target.closest('[data-bulk-trunk]');
   if((e.key==='Enter'||e.key===' ')&&trunk){e.preventDefault();openBulkBranch(trunk.dataset.bulkTrunk);return;}
   if(e.key===' '&&target===e.target){e.preventDefault();toggleBulkItem(target);return;}
   if(e.key==='F10'&&e.shiftKey&&(target?.dataset.selectSection||sectionNav)&&selectionSidesCount){
     e.preventDefault();const rect=e.target.getBoundingClientRect();openBulkMenu(rect.left,rect.bottom);return;
   }
 }
 const editing=e.target.matches('input,textarea,select')||e.target.isContentEditable||!!e.target.closest('audio,video')||!!document.querySelector('dialog[open]');if(editing)return;
 if(matchesShortcut(e,bindings.save)){e.preventDefault();run(saveProject);return;}
 if(matchesShortcut(e,bindings.selectAll)&&(!webCompanion||focusedBoard(e))&&mode==='research'&&panel==='board'&&!e.target.closest('[contenteditable]:not([contenteditable=false]),#gumshoe-panel,#gumshoe-jobs')){
  e.preventDefault();selectAllBoardCards();return;
 }
 if((matchesShortcut(e,bindings.undo)||matchesShortcut(e,bindings.redo))&&(!webCompanion||!shortcutOverlay())){e.preventDefault();if(e.shiftKey){project=history.redo(project);changed();renderAll();refreshAudioHistory();}else undoWorkspace();return;}
 if(!webCompanion&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='d'&&selectedKind==='card'){e.preventDefault();mutate(()=>selection=duplicateCards(project,selection));return;}
 if(e.key.toLowerCase()==='c'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&mode==='research'&&panel==='board'&&selectionSidesCount&&(!webCompanion||focusedBoard(e))){e.preventDefault();run(()=>openBulkDialog(false));return;}
 const boardShortcut=(!webCompanion||focusedBoard(e))&&mode==='research'&&panel==='board'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.defaultPrevented&&
  !document.querySelector(':popover-open,.board-context-menu,.workspace-command-menu[open]');
 const boardKey=boardShortcut&&!e.target.closest('button,a,summary,iframe,.card-media,.board-inspection');
 if(boardShortcut&&matchesShortcut(e,bindings.returnView)&&(boardKey||e.target.closest('.zoom-controls button'))&&boardNavigation.canReturn()){
  e.preventDefault();if(!e.repeat)boardNavigation.returnView();return;
 }
 if(boardKey&&(matchesShortcut(e,bindings.fit)||matchesShortcut(e,bindings.fitBoard))){
  e.preventDefault();if(!e.repeat){if(e.shiftKey)fitBoard({audible:true});else boardNavigation.fitSelection();}return;
 }
 if(matchesShortcut(e,bindings.details)&&detailsAvailable()){
  const onPage=mode==='research'&&panel==='board'?focusedBoard(e):
   !shortcutOverlay()&&(e.target===document.body||!!e.target.closest('#main,.sidebar,.inspector-shell,#restore-inspector'));
  if(onPage){e.preventDefault();if(!e.repeat)workspaceLayout.toggleDetails({keepFocus:true});return;}
 }
 if(boardKey&&matchesShortcut(e,bindings.preview)&&e.target.matches('#cards-layer [data-card]')){
  e.preventDefault();if(!e.repeat)boardInspection.open(e.target.dataset.card,'preview');return;
 }
 if(matchesShortcut(e,bindings.focus)){e.preventDefault();if(workspaceLayout.isFocused)workspaceLayout.exit();else workspaceLayout.enter();return;}
 if(e.key==='Escape'&&workspaceLayout.isFocused){e.preventDefault();workspaceLayout.exit();return;}
 if(e.key==='Escape'){bulkClaimId='';bulkBranchIds=[];selection=[];renderAll();}
 if(e.key==='Delete')run(deleteSelection);
 if(e.key==='Enter'){const j=e.target.closest('[data-junction]');if(j)select(j.dataset.junction,'junction');const c=e.target.closest('[data-card]'),con=e.target.closest('[data-connection]');if(c&&c===e.target){select(c.dataset.card,'card',e.shiftKey);if(!e.shiftKey){workspaceLayout.showRight();$('[data-field="title"]')?.focus();}}else if(con){if(con.hasAttribute('data-bulk-spoke'))workspaceLayout.showRight();const branch=e.target.closest('[data-branch-card]');if(branch&&!e.shiftKey){e.preventDefault();focusBranch(con.dataset.connection,branch.dataset.branchCard);}else select(con.dataset.connection,'connection',e.shiftKey);}}
 if(mode==='story'&&(!webCompanion||(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!shortcutOverlay()&&!e.target.closest('button,a,summary,iframe')))){
  if(e.key==='ArrowRight')next();
  if(e.key==='ArrowLeft')previousStep();
 }
 if(mode==='research'&&!rankedNavigation.active&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)&&selection.length&&selectedKind==='card'){e.preventDefault();mutate(()=>{
  const cards=project.cards.filter(c=>selection.includes(c.id));
  const step=e.shiftKey?20:5;
  for(const card of cards){
   card.x+=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*step;
   card.y+=(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)*step;
  }
  expandSectionsForCards(cards);
 });}
});

for(const [target,name]of [['[data-panel="board"]','board'],['[data-panel="sources"]','source'],['[data-panel="notebook"]','notebook'],['[data-panel="list"]','list'],['[data-panel="claims"]','source'],['[data-panel="relationships"]','relationships'],['[data-panel="timeline"]','clock'],['[data-panel="research"]','clock'],['[data-panel="research-hub"]','search'],['[data-tag-manage]','tag']]){
 const node=$(target);node.firstChild.replaceWith(document.createRange().createContextualFragment(icon(name)));
}
$('#add-evidence').firstChild.replaceWith(document.createRange().createContextualFragment(icon('plus')+'<span>Add to board</span>'));
window.desktop.onAudienceClosed(()=>{presenting=false;stopStoryClock();});
window.desktop.onAudienceCommand(command=>{
 if(command==='cutout'){storyCutout=!storyCutout;updatePresenterControls();}
 else if(command==='next')next();
 else if(command==='previous')previousStep();
});
window.addEventListener('resize',()=>stageResize?.());
const connectionUI=connectionControls({getProject:()=>project,getBoard:()=>activeBoardId,mutate,refresh:renderAll,preview:draft=>{connectionPreview=draft;renderBoard();}});
const connectionDefaultsButton=document.createElement('button');
connectionDefaultsButton.id='connection-defaults';
connectionDefaultsButton.type='button';
connectionDefaultsButton.title='Board connection defaults';
connectionDefaultsButton.setAttribute('aria-label','Connection defaults…');
connectionDefaultsButton.setAttribute('aria-haspopup','dialog');
for(const [className,label] of [['full-label','Connection defaults…'],['compact-label','Defaults…']]){
 const text=document.createElement('span');
 text.className=className;
 text.textContent=label;
 connectionDefaultsButton.append(text);
}
connectionDefaultsButton.onclick=connectionUI.showDefaults;
const timelineUI=mountTimeline({host:$('#timeline-panel'),getEvents:timelineEntries,getSelected:safeSelectedCardId,
 onSelect:id=>{select(id,'card');if(!workspaceLayout.isFocused)workspaceLayout.showRight();},
 onAdd:()=>run(()=>addTimelineEvent()),onCitation:event=>run(()=>openEventCitation(event))});
const boardToolbar=mountBoardToolbar(connectionDefaultsButton,layout=>run(()=>arrangeBoard(layout)));
const boardOptions=document.createElement('details');
boardOptions.id='board-options';
boardOptions.innerHTML='<summary aria-label="Board options" title="Board options"><span>Board options</span><span aria-hidden="true">⋯</span></summary><div><button id="board-take-note" type="button">Take note</button><button id="board-settings" type="button">Board settings</button><button id="board-card-colors" type="button">Card colors…</button><button id="board-group-colors" type="button">Group colors…</button><button id="duplicate-board" type="button">Duplicate board…</button><button id="board-bulk-claims" type="button" hidden>Bulk claims</button></div>';
boardOptions.querySelector('#board-bulk-claims').onclick=()=>showBulkClaims('*');
const colorToggle=document.createElement('button');
colorToggle.id='board-toggle-card-colors';
colorToggle.type='button';
colorToggle.setAttribute('role','switch');
colorToggle.setAttribute('aria-label','Color by card type');
colorToggle.setAttribute('aria-checked','false');
colorToggle.textContent='Color by card type';
boardOptions.querySelector('#board-card-colors').before(colorToggle);
boardOptions.querySelector('#board-take-note').setAttribute('aria-keyshortcuts',bindings.note.replace('Ctrl','Control'));
const focusBulkClaims=boardOptions.querySelector('#board-bulk-claims').cloneNode(true);
focusBulkClaims.id='focus-bulk-claims';
focusBulkClaims.onclick=()=>showBulkClaims('*');
$('.focus-save-status').before(focusBulkClaims);
boardOptions.lastElementChild.append($('#select-all-board'),$('#board-spacing'),$('#optimize-connections'));
boardOptions.lastElementChild.append(connectionDefaultsButton);
const coverButton=document.createElement('button');
coverButton.id='board-cover';
coverButton.type='button';
coverButton.textContent='Use current view for cover…';
coverButton.onclick=()=>run(()=>openCoverEditor([],true));
boardOptions.lastElementChild.append(coverButton);
boardOptions.lastElementChild.addEventListener('click',event=>{
 if(!colorToggle.contains(event.target))boardOptions.open=false;
});
document.addEventListener('pointerdown',event=>{
 if(boardOptions.open&&!boardOptions.contains(event.target))boardOptions.open=false;
});
boardOptions.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&boardOptions.open){
  event.preventDefault();event.stopPropagation();boardOptions.open=false;boardOptions.firstElementChild.focus();
 }
});
$('#board-tools').append($('.focus-entry'),boardOptions);
const addMenuReuse=document.createElement('button');
addMenuReuse.id='reuse-evidence';
addMenuReuse.type='button';
addMenuReuse.textContent='Place existing evidence…';

for(const [id,name,label] of [
 ['theme','theme','Dark mode'],['appearance-settings','settings','Appearance…'],['motion','motion','Reduce motion'],
 ['history-back','back'],['history-forward','forward'],['undo','undo'],['redo','redo'],
 ['zoom-in','plus'],['zoom-out','minus'],['rail-add-evidence','plus'],['add-section','plus'],['add-chapter','plus'],
 ['board-add','plus','Add to board'],['empty-add','plus','Add to board'],['connect','link','Connect'],
 ['fit','fit','Fit board'],['present','play','Present'],
]){
 const node=$('#'+id);
 node.innerHTML=icon(name)+(label?'<span>'+label+'</span>':'');
 if(node.hasAttribute('aria-label'))node.title=node.getAttribute('aria-label');
}
const historyMenu=$('#history-menu'),historyMenuButton=$('#history-menu-button');
historyMenu.addEventListener('beforetoggle',event=>{
 if(event.newState!=='open')return;
 const start=Math.max(0,navigationIndex-6),end=Math.min(navigation.length,navigationIndex+7);
 const boards=new Map(project.boards.map(board=>[board.id,board.title]));
 const entries=navigation.slice(start,end).flatMap((saved,offset)=>{
  const index=start+offset,current=index===navigationIndex;
  const state=current?{...context(),bookmarkId:saved?.bookmarkId}:saved;
  if(!state||!boards.has(state.boardId))return [];
  const button=document.createElement('button');
  button.type='button';
  const title=document.createElement('span');title.textContent=historyTitle(state);
  const detail=document.createElement('small');
  detail.textContent=boards.get(state.boardId)+(current?' · Current location':'');
  if(current)button.setAttribute('aria-current','location');
  button.append(title,detail);
  button.onclick=()=>{
   historyMenu.hidePopover();
   if(!current)restoreLocation(index-navigationIndex);
   historyMenuButton.focus({preventScroll:true});
  };
  return [button];
 });
 historyMenu.replaceChildren(...entries.reverse());
 const anchor=historyMenuButton.getBoundingClientRect();
 historyMenu.style.top=anchor.bottom+4+'px';
 historyMenu.style.left=Math.max(8,Math.min(anchor.left,innerWidth-288))+'px';
 entries.find(button=>button.hasAttribute('aria-current'))?.setAttribute('autofocus','');
});
historyMenu.addEventListener('keydown',event=>{
 if(event.key==='Escape'){
  event.preventDefault();event.stopPropagation();historyMenu.hidePopover();historyMenuButton.focus();return;
 }
 if(!['ArrowUp','ArrowDown','Home','End'].includes(event.key))return;
 event.preventDefault();event.stopPropagation();
 const buttons=[...historyMenu.querySelectorAll('button')],index=buttons.indexOf(document.activeElement);
 const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:
  (index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
 buttons[next]?.focus();
});
workspaceLayout.addButton.innerHTML=icon('plus')+'<span>Add to board</span>';
const cardMenu=setupCardMenu({triggers:[$('#add-evidence'),$('#empty-add'),workspaceLayout.addButton,workspaceLayout.railAddButton,boardToolbar.addButton],onChoose:(type,placement)=>run(()=>addCard(type,placement)),reuse:addMenuReuse});
const investigations=mountInvestigationClaims({askWatson:askWatsonAboutClaim,
 host:$('#claims-panel'),project:()=>project,mutate,form,run,
 openRelationship:id=>{rememberLocation();researchWorkspaces.openClaim(id);workspaceLayout.showRight();finishLocation();},
 openSource:(citation,quote)=>preview(citation.sourceId,{page:citation.page,range:citation.start===undefined?null:{start:citation.start,end:citation.end},locator:citation.locator,captureVersion:citation.captureVersion,quote:quote|| (citation.captureVersion?citation.locator:undefined)}),
 openEvidence:id=>{
  rememberLocation();if(personEvidence.focused())personEvidence.focus('');mode='research';panel='list';tagUI.filter.scope='project';
  selection=[id];selectedKind='evidence';workspaceLayout.showRight();renderAll();finishLocation();
 },
 openClaim:id=>{rememberLocation();mode='research';panel='claims';selection=[id];selectedKind='investigation-claim';renderAll();finishLocation();}
});
function saveSourceCapture(run, pages){
 const root=project.sources.find(item=>item.id===run.id);
 if(project.id!==run.caseId||!root||publicLink(root.url)!==run.url)throw Error('The starting source changed. Start a new capture.');
 const next=clone(project);
 for(const page of pages){
  const capture=page.capture;
  let source=next.sources.find(item=>page.root ? item.id===root.id : !item.privateNoteId&&Boolean(item.gumshoeJobPrivate)===Boolean(root.gumshoeJobPrivate)&&publicLink(item.url)===publicLink(capture.url));
  if(!source){
   source={id:uid(),kind:'url',title:capture.title,url:capture.url,description:'',author:'',date:'',...(root.gumshoeJobPrivate?{gumshoeJobPrivate:true}:{})};
   next.sources.push(source);
  }
  const hostname=new URL(source.url).hostname;
  const previousCapture=source.webCaptures?.at(-1);
  const placeholderTitle=publicLink(source.title)===publicLink(source.url)
   || source.title.toLowerCase().replace(/^www\./,'')===hostname.replace(/^www\./,'')
   || source.title===previousCapture?.title;
  if(placeholderTitle&&capture.title!==new URL(capture.url).hostname)source.title=capture.title;
  if(!capture.thumbnail&&previousCapture?.thumbnail&&previousCapture.url===capture.url)capture.thumbnail=previousCapture.thumbnail;
  source.webCaptures=[...(source.webCaptures||[]).filter(item=>item.version!==capture.version),capture].slice(-8);
 }
 validateProject(next);
 mutate(()=>{project=next;});
}
const sourceLibrary=mountSourceLibrary({onMarkEvidence:()=>run(()=>markSelectedRecords({designation:'include'})),onAddToWatson:sourceIds=>addWatsonContext({sourceIds}),onContextSelectionChange:()=>gumshoe.refreshContext(),onAsk:source=>gumshoe.askContext({sourceIds:[source.id]}),saveCapture:saveSourceCapture,host:$('#sources-panel'),getProject:()=>project,getSelected:()=>selectedKind==='source'?selection[0]:null,getGlobalSearch:()=>search,onSelect:id=>select(id,'source'),onPreview:source=>run(()=>preview(source.id,{viewer:!!viewerKind(source)})),onAdd:source=>run(()=>addSourceCard(source.id)),
 clearSharedFilters:kind=>{search=workspaceSearch.value='';if(kind!=='search')Object.assign(sourceClassifications,classificationDefaults());},
 renderRecordFilters:()=>classificationFilters('source'),matchRecordFields:source=>matchesRecordFields(project,source,'source',sourceClassifications),
 onBatch:files=>run(()=>importSourcesIntoIntake({files})),onReview:source=>mutate(()=>{delete source.needsIntake;}),onDelete:source=>run(()=>deleteSources([source.id])),onDeleteSelected:ids=>run(()=>deleteSources(ids)),onArchive:setSourcesArchived,onShowUsage:showSourceUsage,
 onRelink:source=>run(async()=>{await window.desktop.relinkSource(source.id);sourceLibrary.refresh(source.id);assetCache.delete(source.id);renderAll();}),onOpen:source=>run(()=>window.desktop.openSource(source.id)),previews:sourcePreviews,desktop:window.desktop});
async function importSourcesIntoIntake({files,text=[]}){
 if(intakeBusy)return;
 intakeBusy=true;
 try{
  await pending;
  const started=performance.now();
  const result=await window.desktop.importEvidence(clone(project),files);
  projectPath=result.projectPath;isDraftProject=!!result.isDraft;
  const additions=[];
  for(const item of [...result.results.filter(r=>r.source),...text]){
   let source=item.source;
   if(item.url)source=project.sources.find(s=>s.url===item.url)||additions.find(s=>s.url===item.url)||
    {id:uid(),title:linkSourceTitle(item.url),kind:'url',url:item.url,description:'',date:'',author:''};
   if(!source&&item.text)source={id:uid(),title:item.text.split('\n')[0].slice(0,200),kind:'reference',
    description:item.text,url:'',date:'',author:''};
   if(source&&!project.sources.some(s=>s.id===source.id)&&!additions.some(s=>s.id===source.id))additions.push(source);
  }
  if(additions.length){
   mutate(()=>project.sources.push(...additions.map(source=>({...source,needsIntake:true}))),{render:false});
   await persist();
   selectedKind='source';selection=[additions[0].id];
   if(panel==='sources')sourceLibrary.showIntake();
  }
  renderAll();
  for(const source of additions)run(()=>fillYouTubeTitle(source.id));
  if(additions.length)playTransferComplete({processingMs:performance.now()-started});
  const errors=result.results.filter(r=>r.error);
  toast('Added '+additions.length+' sources to intake.'+(errors.length?' Could not import: '+errors.map(r=>r.name+': '+r.error).join('; '):''),!!errors.length);
 }finally{intakeBusy=false;}
}
const connectionReuse=mountConnectionReuse({host:$('#viewport'),
 context:()=>({project,boardId:activeBoardId,available:!deskOpen&&mode==='research'&&panel==='board'}),
 apply:edges=>{
  const candidate=clone(project);
  candidate.connections.push(...edges);
  try{validateProject(candidate);}catch(error){toast(error.message,true);return false;}
  mutate(()=>{project=candidate;if(edges.length)playDeskEvent('board.relationship.created');});
  toast('Added '+edges.length+(edges.length===1?' connection.':' connections.'));
  return true;
 }});
const evidenceTray=mountEvidenceTray({board:$('#board-panel'),viewport:$('#viewport'),
 getContext:()=>({project,boardId:activeBoardId,zoom:viewport.zoom,available:!deskOpen&&mode==='research'&&panel==='board'&&!workspaceLayout.isFocused}),
 preview:evidencePreview,place:(ids,boardId,event)=>run(()=>placeTrayEvidence(ids,boardId,event)),show:id=>run(()=>navigateEvidence(evidenceFor(project,id)?.id)),chooseBoard:ids=>run(()=>chooseTrayBoard(ids))});
mountBoardIntake({host:$('#sources-panel'),enabled:()=>!deskOpen&&mode==='research'&&panel==='sources'&&!intakeBusy,
 onError:message=>toast(message,true),onReceive:importSourcesIntoIntake});
mountBoardIntake({host:$('#viewport'),onAttachment:receiveCardAttachment,enabled:()=>!deskOpen&&hasWorkspace&&mode==='research'&&panel==='board'&&!intakeBusy,onError:message=>toast(message,true),onReceive:async({files,text,point})=>{
 if(intakeBusy)return;intakeBusy=true;$('#viewport').setAttribute('aria-busy','true');toast('Adding evidence…');const identity=project.id,boardId=activeBoardId,generation=loadGeneration,rect=$('#viewport').getBoundingClientRect(),location=point?{x:(point.x-rect.left-viewport.x)/viewport.zoom,y:(point.y-rect.top-viewport.y)/viewport.zoom}:{x:(rect.width/2-viewport.x)/viewport.zoom-175,y:(rect.height/2-viewport.y)/viewport.zoom-160};
 try{await pending;const result=await window.desktop.importEvidence(clone(project),files);if(project.id!==identity||loadGeneration!==generation)throw Error('Investigation changed before the import finished.');projectPath=result.projectPath;isDraftProject=!!result.isDraft;const failures=result.results.filter(r=>r.error),items=[...result.results.filter(r=>r.source).map(r=>({source:r.source,imageSize:r.imageSize})),...text];if(items.length){const candidate=clone(project);addIntakeBatch(candidate,boardId,location,items,{compactWebLinks:!!point});validateProject(candidate);let added;mutate(()=>{added=addIntakeBatch(project,boardId,location,items,{compactWebLinks:!!point});selection=added;selectedKind='card';activeBoardId=boardId;},{render:false});if(added.length)playDeskEvent('board.evidence.added-by-drop');for(const item of items)if(item.source)assetCache.delete(item.source.id);focusNewBoardCards(added,{boardId});await persist();const sourceIds=new Set(added.map(id=>evidenceFor(project,id)?.sourceId).filter(Boolean));for(const sourceId of sourceIds)run(()=>fillYouTubeTitle(sourceId));if(point)queueDroppedLinkPreviews(items);}toast((items.length?'Added '+items.length+' evidence card'+(items.length===1?'':'s')+'. ':'')+(failures.length?'Could not import: '+failures.map(r=>r.name+': '+r.error).join('; '):''),!!failures.length);
 }finally{intakeBusy=false;$('#viewport').setAttribute('aria-busy','false');}
}});
$('#viewport').tabIndex=0;$('#viewport').setAttribute('aria-label','Evidence board. Drop files or links here; paste when the board has focus.');
let rankedSelecting=false;
function rankedModel(){
 if(deskOpen||mode!=='research'||panel!=='board')return null;
 return {...rankedBoard(project,activeBoardId,filteredCards({scope:'board'})),projectId:project.id};
}
function rankedEdges(model){
 const boardCards=new Set(project.cards.filter(card=>card.boardId===activeBoardId).map(card=>card.id));
 return project.connections.filter(edge=>edge.boardId===activeBoardId&&
  connectionIds(edge).every(id=>!boardCards.has(id)||model.cards.has(id))&&
  peopleUI.matchesConnection(effectiveConnection(project,edge)));
}
function rankedConnections(id){
 const model=rankedModel(),edges=rankedEdges(model);
 const points=new Set(junctions(project).filter(point=>point.boardId===activeBoardId).map(point=>point.id));
 const byEndpoint=new Map();
 for(const edge of edges)for(const endpoint of connectionIds(edge)){
  if(!byEndpoint.has(endpoint))byEndpoint.set(endpoint,[]);
  byEndpoint.get(endpoint).push(edge);
 }
 const result=[],pending=[{id}],seen=new Set([id]),offered=new Set();
 while(pending.length){
  const step=pending.shift();
  for(const edge of byEndpoint.get(step.id)||[]){
   const labelEdge=step.edge||edge,connection=effectiveConnection(project,labelEdge);
   const label=connection.label||connection.relationshipType?.replaceAll('-',' ')||'Connected';
   for(const side of connectionSides.filter(side=>!sideIds(edge,side).includes(step.id))){
    for(const target of sideIds(edge,side)){
     if(target===id)continue;
     if(points.has(target)&&!seen.has(target)){seen.add(target);pending.push({id:target,edge:labelEdge});}
     const card=model.cards.get(target),key=labelEdge.id+'/'+target;
     if(card&&!offered.has(key)){offered.add(key);result.push({target,title:card.title,label});}
    }
   }
  }
 }
 return result;
}
function rankedReports(id,direction){
 if(!id)return new Set();
 const model=rankedModel(),origin=direction<0?'from':'to',destination=direction<0?'to':'from';
 return new Set(rankedEdges(model).filter(edge=>{
  if(!sideIds(edge,origin).includes(id)||edge.hierarchy===false)return false;
  const connection=effectiveConnection(project,edge);
  return edge.hierarchy===true||/^reports[ -]to$/i.test(connection.relationshipType||connection.label||'');
 }).flatMap(edge=>sideIds(edge,destination)));
}
const rankedNavigation=mountRankedNavigation({
 host:$('#ranked-navigation'),toggle:$('#ranked-browse'),getModel:rankedModel,
 getSelection:()=>({id:selection.length===1?selection[0]:null}),
 form,mutate,connections:rankedConnections,reports:rankedReports,
 show(id,kind){
  rankedSelecting=true;
  try{if(id)select(id,kind);else renderBoard();}finally{rankedSelecting=false;}
  if(!id)return;
  const host=$('#viewport'),bounds=host.getBoundingClientRect();
  const node=kind==='card'?boardCardNode(id):$('#sections-layer [data-section="'+CSS.escape(id)+'"] .section-heading');
  const rect=node?.getBoundingClientRect(),rail=$('#ranked-navigation').getBoundingClientRect();
  if(!rect)return;
  const right=rail.width?rail.left-12:bounds.right;
  if(rect.right>right||rect.left<bounds.left||rect.bottom>bounds.bottom||rect.top<bounds.top){
   boardMotion.move({...viewport,x:viewport.x+(bounds.left+right-rect.left-rect.right)/2,
    y:viewport.y+(bounds.top+bounds.bottom-rect.top-rect.bottom)/2});
  }
 }
});
const boardCardNode=id=>$('#cards-layer [data-card="'+CSS.escape(id)+'"]');
let destinationTimer, destinationMarker;
function markBoardDestination(id){
 clearTimeout(destinationTimer);
 destinationMarker?.remove();
 $$('.board-destination').forEach(node=>node.classList.remove('board-destination'));
 const node=id?(boardCardNode(id)||$('#sections-layer [data-section="'+CSS.escape(id)+'"]')):null;
 if(node)node.classList.add('board-destination');
 else{
  destinationMarker=document.createElement('span');
  destinationMarker.className='board-center-destination';
  destinationMarker.setAttribute('aria-hidden','true');
  $('#viewport').append(destinationMarker);
 }
 destinationTimer=setTimeout(()=>{
  node?.classList.remove('board-destination');destinationMarker?.remove();
 },850);
}
function inspectionConnections(id){
 return project.connections.filter(edge=>edge.boardId===activeBoardId&&hasEndpoint(edge,id)).flatMap(edge=>{
  if(!$('#connections-layer [data-connection="'+CSS.escape(edge.id)+'"]'))return [];
  const connection=effectiveConnection(project,edge);
  const destinations=connectionSides.filter(side=>!sideIds(edge,side).includes(id)).flatMap(side=>sideIds(edge,side));
  return [...new Set(destinations)].filter(target=>target&&target!==id&&boardCardNode(target)).map(target=>({
   edgeId:edge.id,origin:id,target,title:resolvedCard(project,target).title,label:connection.label||connection.relationshipType?.replaceAll('-',' ')||'Connected'
  }));
 });
}
function drawConnectionOutline(row,className){
 const group=$('#connections-layer [data-connection="'+CSS.escape(row.edgeId)+'"]');
 if(!group)return;
 const paths=[row.origin,row.target].map(id=>group.querySelector('[data-branch-card="'+CSS.escape(id)+'"]')?.dataset.branchPath).filter(Boolean);
 const route=paths.length?[group.dataset.branchTrunk,...paths].join(' '):
  group.dataset.connectionRoute||group.querySelector('.connection-hit,.connection-line')?.getAttribute('d');
 if(route){
  const outline=document.createElementNS(group.namespaceURI,'path');
  outline.setAttribute('d',route);outline.setAttribute('class',className);
  group.append(outline);
  return outline;
 }
}
function highlightInspectionConnection(row){
 $$('.board-destination-path').forEach(node=>node.remove());
 $$('.board-connection-target').forEach(node=>node.classList.remove('board-connection-target'));
 if(!row)return;
 drawConnectionOutline(row,'board-destination-path');
 boardCardNode(row.target)?.classList.add('board-connection-target');
}
function clearConnectedFit(){
 if(!connectedFit)return;
 clearTimeout(connectedFitTimer);
 connectedFit=null;
 $$('.board-fit-path').forEach(node=>node.remove());
 $$('.board-fit-card').forEach(node=>node.classList.remove('board-fit-card'));
}
function drawConnectedFit(){
 for(const id of connectedFit.ids)boardCardNode(id)?.classList.add('board-fit-card');
 return connectedFit.rows.flatMap(row=>{
  const outline=drawConnectionOutline(row,'board-fit-path');
  return outline?[outline]:[];
 });
}
function fitConnectedCards(id){
 const rows=inspectionConnections(id);
 if(!boardCardNode(id)||!rows.length)return;
 clearConnectedFit();
 connectedFit={ids:new Set([id,...rows.map(row=>row.target)]),rows};
 const extraBounds=drawConnectedFit().map(path=>path.getBBox());
 boardNavigation.fitItems(connectedFit.ids,{extraBounds});
 connectedFitTimer=setTimeout(clearConnectedFit,1400);
}
boardMotion=mountBoardMotion({host:$('#viewport'),world:$('#world'),getCamera:()=>({...viewport}),
 setCamera:value=>{viewport={...value};transformWorld();},
 isReduced:()=>document.body.classList.contains('reduced')||matchMedia('(prefers-reduced-motion: reduce)').matches});
boardInspection=mountBoardInspection({host:$('#viewport'),getCard:id=>{
 const card=resolvedCard(project,id);
 if(!card)return null;
 const source=project.sources.find(source=>source.id===(card.sourceId||card.citations?.[0]?.sourceId));
 const text=card.text?.trim()||'';
 return {title:card.title||'Untitled card',excerpt:text.length>320?text.slice(0,319)+'…':text,source:source?.title||source?.fileName};
},getConnections:inspectionConnections,highlight:highlightInspectionConnection,follow:row=>{
 jumpCard(row.target);boardCardNode(row.target)?.focus({preventScroll:true});
}});
$('#fit').title='Fit board (Shift+F)';
$('#fit').setAttribute('aria-keyshortcuts',bindings.fitBoard);
boardNavigation=mountBoardNavigation({host:$('#viewport'),onReturn:clearConnectedFit,onJump:next=>{boardMotion.move(next);markBoardDestination();},moveCamera:next=>boardMotion.move(next,{interpolate:true}),getItems:()=>[
 ...filteredCards({scope:'board'}).filter(c=>visibleGeometry(c).id===c.id),
 ...project.sections.filter(s=>s.boardId===activeBoardId&&s.collapsed).map(s=>({...s,width:Math.min(s.width,300),height:68})),
 ...junctions(project).filter(j=>j.boardId===activeBoardId).map(j=>({...j,width:20,height:20}))
],getSelection:()=>selection,getCamera:()=>({...viewport}),setCamera:value=>{boardMotion.cancel();viewport={...value};transformWorld();},getContext:()=>project.id+':'+activeBoardId});
entityImageUI=mountEntityImageActions({getProject:()=>project,mutate,form,refresh:renderAll,toast,thumbnail:entityThumbnail,choosePortrait:attachPortrait});
boardActions=mountBoardActions({fitConnected:fitConnectedCards,canFitConnected:id=>inspectionConnections(id).length>0,previewCard:id=>boardInspection.open(id,'preview'),browseConnections:id=>boardInspection.open(id,'connections'),onOpenMenu:()=>closeContextMenus(),askWatson:askWatsonAboutCards,addToWatson:addCardsToWatson,watchYouTube:source=>gumshoeJobs.watchYouTube(source),researchLead:canResearchLeads()?record=>startResearchLead('card',record):null,connectWithGumshoe:(id,existing=false)=>{if(!selection.includes(id)||!['card','board-items','connection'].includes(selectedKind))select(id,existing?'connection':'card');gumshoe.openConnections(existing);},useForCover:ids=>openCoverEditor(ids),showInTimeline,fitCardTitle,fetchLinkPreview:source=>fetchBoardLinkPreview(source,{refresh:true}),openOriginalLink:url=>window.desktop.openResearchURL(url),fetchYouTubeTitle:id=>fillYouTubeTitle(id,{retry:true}),centerRadial:id=>arrangeBoard('radial',id),convertImage:(id,kind)=>entityImageUI.convert(project.cards.find(c=>c.id===id)?.evidenceId,kind),usePortrait:id=>entityImageUI.portrait(project.cards.find(c=>c.id===id)?.evidenceId),focusEntity:id=>personEvidence.focus(id),attachAudio:id=>personEvidence.audio(id),attachCardMedia:id=>chooseCardAttachment(id),openSharedClaim:id=>researchWorkspaces.openClaim(id),editBranchLabel:connection=>run(()=>renameBranchClaims(connection)),markSelection:()=>run(()=>markSelectedRecords({designation:'include'})),canMarkSelection:()=>panel==='board'&&getMarkTargets().length>0,branchActions:connection=>{
 const candidates=branchCandidates(connection);
 return candidates.length?connectionSides.filter(end=>sideIds(connection,end).length<branchLimit).map(end=>({
   label:'Add '+end+' branch…',action:()=>run(()=>chooseBranchCard(connection,end,candidates))
 })):[];
 },bulkAction:claimOnly=>openBulkDialog(claimOnly),host:$('#viewport'),getProject:()=>project,getBoard:()=>activeBoardId,getSelection:()=>({kind:selectedKind,ids:[...selection]}),select,mutate,toast,fitSelection:()=>boardNavigation.fitSelection(),focusSelection:()=>workspaceLayout.enter({selection:true}),openMedia:async id=>{const c=resolvedCard(project,id);const sourceId=entityImageSourceId(c)||c?.sourceId;if(sourceId)await preview(sourceId,{viewer:!!viewerKind(project.sources.find(s=>s.id===sourceId))});},replaceMedia,attachMedia,locateOriginal:async id=>{await persist();const result=await window.desktop.relinkSource(id);if(result){assetCache.delete(id);sourceLibrary.refresh(id);renderAll();}},inspect:tab=>{mediaViewer.hide();workspaceLayout.showRight({animate:true});renderInspector();$('#inspector [data-dossier-tab='+tab+']')?.click();},duplicate:ids=>mutate(()=>{selection=duplicateCards(project,ids);selectedKind='card';}),remove:(ids,kind)=>run(()=>kind==='connection'?deleteBoardConnections(ids):removeBoardCards(ids)),addBendHere:(id,point)=>{const c=project.connections.find(c=>c.id===id);const r=$('#viewport').getBoundingClientRect(),p={x:(point.x-r.left-viewport.x)/viewport.zoom,y:(point.y-r.top-viewport.y)/viewport.zoom};if((c.bends?.length||0)>=20){toast('Connection limit: 20 bends.',true);return;}mutate(()=>{const points=c.bends?.length?[...c.bends]:c.bend?[{...c.bend}]:[];points.push(p);c.bends=points;c.bend={...points[0]};overrideConnection(project,c,'routing','manual');});}});
researchWorkspaces=mountResearchWorkspaces({
 evidenceHost:$('#list-panel'),relationshipsHost:$('#relationships-panel'),openBulkClaim:openBulkClaimOnBoard,mediaPlacementSize,
 showEvidenceOnBoard:id=>navigateEvidence(id,{focusBoardCard:true}),
 markSelection:()=>run(()=>markSelectedRecords({designation:'include'})),
 addToWatson:evidenceIds=>addWatsonContext({evidenceIds}),onContextSelectionChange:()=>gumshoe.refreshContext(),
 getProject:()=>project,getBoard:()=>activeBoardId,thumbnail:entityThumbnail,recordPreview:evidencePreview,
 citationLabel:evidenceCitationLabel,openRecordCitation:openEvidenceCitation,
 searchInput:workspaceSearch,
 filterControls:$('#tag-filters'),getFilterEntries:()=>tagUI.entries(),clearFilters:()=>{tagUI.reset();applyWorkspaceSearch();},
 getEvidenceTotal:archive=>new Set(evidenceRows(project,activeBoardId,tagUI.filter.scope).filter(record=>archive==='all'||!!record.attributes?.archived===(archive==='archived')).map(record=>record.evidenceId)).size,
 getScope:()=>tagUI.filter.scope,setScope:scope=>{tagUI.filter.scope=scope;renderAll();},
 getSelection:()=>({kind:selectedKind,ids:selection}),
 select:(id,kind)=>{
  if(kind==='evidence'&&id!==draftEvidenceLocation?.evidenceId)draftEvidenceLocation=null;
  if(kind==='claim'||kind==='evidence')panel=kind==='claim'?'relationships':'list';
  if(kind==='evidence'&&id){mediaViewer.hide();workspaceLayout?.showRight();}
  select(id,kind);renderAll();
 },
 mutate,refresh:renderAll,form,toast,createRecord:createWorkspaceRecord,placeRecord:placeWorkspaceRecord,showCard:jumpCard,removeBoardCards:ids=>run(()=>removeBoardCards(ids)),
 deleteRecord:id=>deleteEvidenceRecords([id]),deleteRecords:deleteEvidenceRecords,deleteClaim:id=>run(()=>deleteSharedClaim(id)),
 reviewUnused:()=>lifecycle.reviewEvidence(),reviewMedia:()=>lifecycle.reviewMedia(),
 assignCategory:evidenceIds=>assignEvidenceCategory(evidenceIds),manageCategories:manageEvidenceCategories,
 tagMarkup:()=>tagUI.inspector(),citationMarkup:citationEditor,cite,preview
});
const investigationStarter=mountInvestigationStarter({
 anchor:$('#inspector'),toggle:$('#investigation-starter-toggle'),onOpen:()=>workspaceLayout.showRight(),onNavigate:()=>switchBoard(activeBoardId),
 context:()=>{
  const cards=allCards(project).filter(c=>c.boardId===activeBoardId);
  const question=cards.find(c=>c.type==='question');
  return {id:project.id,available:hasWorkspace&&!deskOpen&&mode==='research'&&panel==='board',
   empty:!cards.length,automatic:activeBoardId===project.boards[0]?.id,question,evidence:cards.some(c=>c.type!=='question'),
   connected:question&&project.connections.some(c=>c.from===question.id||c.to===question.id)};
 },
 addCard:type=>run(async()=>{
  const source=type==='source',question=type==='question';
  const result=await form(question?'Add a question':source?'Paste a link':'Write a note',
   [{name:'title',label:question?'Investigation question':source?'Source title':'Note title',required:true},
    ...(source?[{name:'url',label:'Source URL',type:'url',required:true}]:question?[]:[{name:'text',label:'Note',type:'textarea'}])],
   'Add to board');
  if(!result)return;
  const c=card(type,question?100:420,120);
  c.title=result.title;c.text=result.text||'';
  mutate(()=>{
   if(source){
    const id=uid();
    project.sources.push({id,title:c.title,url:result.url,kind:'url',description:'',author:'',date:''});
    c.sourceId=id;c.citations=[{sourceId:id,locator:'Original source'}];
   }
   addEvidence(project,c,activeBoardId);
  },{render:false});
  focusNewBoardCards([c.id]);
 }),
 importFile:()=>run(async()=>{
  const source=await pickSource();
  if(!source)return;
  await addSourceCard(source.id,activeBoardId,source);
  await persist();
 }),
 addContext:()=>run(async()=>{
  const owner=project,boardId=activeBoardId;
  const answer=await form('Who, when, and where?',[
   {name:'who',label:'Who is involved? (optional)'},
   {name:'what',label:'What happened? (optional)'},
   {name:'when',label:'When did it happen? (optional)',type:'date'},
   {name:'where',label:'Where did it happen? (optional)'}
  ],'Add people and events to board');
  if(!answer||owner!==project||boardId!==activeBoardId)return;
  const next=[];
  if(answer.who.trim()){
   const person=card('person',420,375);person.title=answer.who.trim();next.push(person);
  }
  if(answer.what.trim()||answer.when||answer.where.trim()){
   const event=card('event',735,375);
   event.title=answer.what.trim()||answer.where.trim()||'Event on '+answer.when;
   event.attributes={...event.attributes,location:answer.where.trim(),
    ...(answer.when?{dateStart:answer.when,dateEnd:answer.when,datePrecision:'exact'}:{})};
   next.push(event);
  }
  if(next.length){mutate(()=>next.forEach(item=>addEvidence(project,item,boardId)),{render:false});focusNewBoardCards(next.map(item=>item.id),{boardId});}
 }),
 addNextStep:()=>run(async()=>{
  const owner=project;
  const result=await form('What would help you answer your question?',[
   {name:'next',label:'Next step',type:'textarea',required:true,max:2000}
  ],'Save to private Notebook');
  if(!result?.next.trim()||owner!==project)return;
  let note;
  mutate(()=>{note=createNote(project,{title:'Investigation next step'});note.text=result.next.trim();});
  notesWorkspace.open(note.id);
 }),
 connect:()=>run(async()=>{
  const cards=allCards(project).filter(c=>c.boardId===activeBoardId);
  const question=cards.find(c=>c.type==='question');
  const evidence=cards.filter(c=>c.type!=='question');
  if(!question||!evidence.length){toast('Add a question and a piece of evidence first.');return;}
  const result=await form('Connect evidence',[{name:'card',label:'Evidence',type:'select',options:evidence.map(c=>({value:c.id,label:c.title}))},
   {name:'label',label:'How does it relate?',type:'select',options:['Gives context','Supports','Challenges']}],'Connect');
  if(!result)return;
  const connection=inheritConnection(project,newConnection(activeBoardId,result.card,question.id,{label:result.label}));
  mutate(()=>project.connections.push(connection));
 })
});
function appendEvidenceOrganization(host,record){
 const details=host.querySelector('#dossier-panel-details,#evidence-dossier-panel-details');
 const id=record.evidenceId||record.id;
 if(!details||!project.evidence.some(item=>item.id===id))return;
 const group=document.createElement('div');
 group.className='evidence-organization-controls';
 const category=document.createElement('button'),iconButton=document.createElement('button');
 category.type=iconButton.type='button';
 category.textContent=categoryFor(project,record)?.title||'Assign category…';
 category.setAttribute('aria-label','Assign evidence category');
 category.onclick=()=>run(()=>assignEvidenceCategory([id]));
 iconButton.textContent='Choose card icon…';
 iconButton.dataset.recordIcon=record.attributes?.icon||'';
 iconButton.onclick=()=>run(async()=>{
  const owner=project;
  const choice=await chooseLibraryIcon({recommended:record.attributes?.icon||categoryFor(owner,record)?.icon||record.type});
  const item=owner.evidence.find(item=>item.id===id);
  if(choice===undefined||owner!==project||!item)return;
  mutate(()=>{if(choice)item.attributes.icon=choice;else delete item.attributes.icon;});
 });
 group.append(category,iconButton);details.append(group);
}
async function assignEvidenceCategory(ids){
 const owner=project,categories=evidenceCategories(owner);
 if(!ids.length)return;
 if(!categories.length){await editEvidenceCategory(null,ids);return;}
 const items=owner.evidence.filter(item=>ids.includes(item.id));
 const initial=items.every(item=>item.attributes?.categoryId===items[0]?.attributes?.categoryId)?items[0]?.attributes?.categoryId:'';
 const result=await form('Assign category',[{name:'category',label:'Evidence category',type:'select',value:initial||'',
  options:[{value:'',label:'Uncategorized'},...categories.map(item=>({value:item.id,label:item.title})),
   {value:'new',label:'Create a category…'}]}],'Apply category');
 if(!result||owner!==project)return;
 if(result.category==='new'){await editEvidenceCategory(null,ids);return;}
 if(result.category&&!categories.some(item=>item.id===result.category))return;
 mutate(()=>updateEvidenceCategory(owner,ids,result.category));
}
function updateEvidenceCategory(owner,ids,categoryId){
 for(const record of owner.evidence.filter(item=>ids.includes(item.id))){
  if(categoryId)record.attributes.categoryId=categoryId;
  else delete record.attributes.categoryId;
 }
}
async function editEvidenceCategory(category,ids=[]){
 const owner=project;
 const result=await form(category?'Rename category':'New evidence category',
  [{name:'title',label:'Category name',max:80,required:true,value:category?.title||''}],'Save category',values=>{
   if(!values.title.trim())throw Error('Enter a category name.');
   if(evidenceCategories(owner).some(item=>item!==category&&item.title.toLowerCase()===values.title.trim().toLowerCase()))throw Error('A category already uses that name.');
   if(!category&&evidenceCategories(owner).length>=100)throw Error('The investigation has reached the category limit.');
  });
 if(!result||owner!==project)return;
 mutate(()=>{
  if(category){category.title=result.title.trim();return;}
  const item={id:uid(),title:result.title.trim()};
  (owner.evidenceCategories??=[]).push(item);
  updateEvidenceCategory(owner,ids,item.id);
 });
}
async function manageEvidenceCategories(){
 const owner=project,categories=evidenceCategories(owner);
 if(!categories.length){await editEvidenceCategory();return;}
 const result=await form('Manage categories',[{name:'id',label:'Category',type:'select',
  options:[{value:'new',label:'Create a category…'},...categories.map(item=>({value:item.id,label:item.title+
   ' ('+owner.evidence.filter(record=>record.attributes?.categoryId===item.id).length+')'}))]},
  {name:'action',label:'Action for an existing category',type:'select',options:['Rename','Choose icon','Merge or remove']}],'Continue');
 if(!result||owner!==project)return;
 if(result.id==='new'){await editEvidenceCategory();return;}
 const category=categories.find(item=>item.id===result.id);
 if(!category)return;
 if(result.action==='Rename'){await editEvidenceCategory(category);return;}
 if(result.action==='Choose icon'){
  const choice=await chooseLibraryIcon({recommended:category.icon||'folder'});
  if(choice!==undefined&&owner===project)mutate(()=>{if(choice)category.icon=choice;else delete category.icon;});
  return;
 }
 const picked=await form('Merge or remove category',[{name:'to',label:'Move its evidence to',type:'select',
  options:[{value:'',label:'Uncategorized'},...categories.filter(item=>item!==category).map(item=>({value:item.id,label:item.title}))]}],'Apply and remove category');
 if(!picked||owner!==project)return;
 mutate(()=>{
  updateEvidenceCategory(owner,owner.evidence.filter(item=>item.attributes?.categoryId===category.id).map(item=>item.id),picked.to);
  owner.evidenceCategories=categories.filter(item=>item!==category);
 });
}
function findInvestigation(){
 if(deskOpen)return;
 const boardNames=new Map(project.boards.map(board=>[board.id,board.title]));
 const appearances=new Map();
 for(const placement of project.cards){
  if(!appearances.has(placement.evidenceId))appearances.set(placement.evidenceId,new Set());
  appearances.get(placement.evidenceId).add(boardNames.get(placement.boardId));
 }
 openInvestigationSearch([
  ['Boards',project.boards.map(board=>({title:board.title,open:()=>switchBoard(board.id)}))],
  ['Evidence',project.evidence.map(item=>({title:item.title,text:item.text,
   context:[...(appearances.get(item.id)||[])].join(', ')||'No board placement',
   onBoard:appearances.has(item.id)&&!item.attributes?.archived?()=>run(()=>navigateEvidence(item.id,{focusBoardCard:true})):null,
   open:()=>{
    rememberLocation();mode='research';panel='list';tagUI.filter.scope='project';
    select(item.id,'evidence');workspaceLayout.showRight();renderAll();finishLocation();
   }}))],
  ['Sources',project.sources.filter(source=>!source.privateNoteId).map(source=>({title:source.title,text:source.fileName,
   context:source.kind,open:()=>run(()=>preview(source.id))}))],
  ['Notebook',(project.notes||[]).filter(note=>!note.archived).map(note=>({title:note.title,text:note.text,
   open:()=>{rememberLocation();mode='research';panel='notebook';renderAll();notesWorkspace.open(note.id,{dock:false});finishLocation();}}))]
 ]);
}
async function openCoverEditor(ids=[],fromBoard=false){
 const owner=project, layers=[];
 if(fromBoard){
  const rect=$('#viewport').getBoundingClientRect();
  const data=boardThumbnail(owner,activeBoardId,{viewport,width:rect.width,height:rect.height});
  if(data)layers.push(await coverLayer(data,'Current board view'));
 }
 if(ids.length>3){
  const options=ids.map(id=>({value:id,label:resolvedCard(owner,id)?.title||'Evidence card'}));
  const picked=await form('Choose cards for the cover',[
   {name:'first',label:'First card',type:'select',options},
   ...['second','third'].map(name=>({name,label:name==='second'?'Second card':'Third card',type:'select',options:[{value:'',label:'None'},...options]}))
  ],'Preview cover');
  if(!picked||owner!==project)return;
  ids=[...new Set(Object.values(picked).filter(Boolean))];
 }
 for(const id of ids){
  const item=resolvedCard(owner,id);
  if(!item)continue;
  const image=owner.sources.find(s=>s.id===(entityImageSourceId(item)||item.sourceId)&&s.kind==='image');
  const layer=image?await window.desktop.readAsset(image.id).then(data=>coverLayer(data,item.title)).catch(()=>coverClipping(item)):await coverClipping(item);
  layers.push(layer);
 }
 if(owner.id!==project.id)return;
 await editProjectCover({current:project.cover,incoming:layers,sources:project.sources.filter(s=>s.kind==='image'),
  readSource:id=>window.desktop.readAsset(id),onSave:async cover=>{
   if(owner.id!==project.id)throw Error('The investigation changed.');
   mutate(()=>{if(cover)project.cover=cover;else delete project.cover;});
   if(!await persist())throw Error('The cover could not be saved.');
  }});
}
const viewMenu=$('#workspace-view-menu');
function setReducedMotion(value){
 reduced=value;
 if(reduced)boardMotion.cancel();
 document.body.classList.toggle('reduced',reduced);
 localStorage.setItem('th-motion',reduced?'reduced':'full');
 $('#motion').setAttribute('aria-pressed',String(reduced));
}
$('#motion').setAttribute('aria-pressed',String(reduced));
for(const id of ['theme','motion']){
 const state=document.createElement('span');
 state.className='view-toggle-state';
 state.setAttribute('aria-hidden','true');
 state.innerHTML='<span>On</span><span>Off</span>';
 $('#'+id).append(state);
}
const interfaceZoom=mountInterfaceZoom({
 keyboard:!webCompanion,
 async apply(percent){
  const board=$('#viewport'),before=board.getBoundingClientRect(),boardId=activeBoardId;
  await window.desktop.setInterfaceZoom(percent);
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const after=board.getBoundingClientRect();
  if(activeBoardId===boardId&&before.width&&before.height&&after.width&&after.height){
   const dx=(after.width-before.width)/2,dy=(after.height-before.height)/2;
   viewport.x+=dx;viewport.y+=dy;
   boardNavigation.shiftOrigin(dx,dy);
   transformWorld();
  }
 },
 onError:error=>toast(error.message,true)
});
const command=(name,action,unavailable,shortcut)=>({name,action,unavailable,shortcut});
async function runCaseAction(action){
 if(action==='case-desk'){await showCaseDesk();return;}
 if(action==='cover'){await openCoverEditor();return;}
 if(action==='save'){await saveProject();return;}
 if(action==='export'){const type=(await filesUI.options()).legacyAutomation?'research':await filesUI.share(project);if(!type)return;if(type==='audience'){await exportAudienceStory();return;}if(webCompanion){document.activeElement?.blur();await pending;}else if(!await persist())return;const r=await window.desktop.exportProject(clone(project));if(r){toast('Research bundle exported, including private research and original sources.');playTransferComplete(r);}return;}
 if(!await maySwitch())return;
 if(action==='open')await load(await filesUI.open());
 if(action==='recover')await load(await window.desktop.recover());
 if(action==='import'){const result=await window.desktop.importProject();await load(result);playTransferComplete(result);}
 if(action==='new'||action==='sample'){if((await filesUI.options()).legacyAutomation){const p=action==='sample'?sampleProject():blankProject();await load(await window.desktop.newProject(p));}else await caseDeskAction(action);}
}
const clickCommand=selector=>()=>$(selector)?.click();
const boardRequired=()=>mode==='research'&&panel==='board'?'':'Open a board first.';
const workspaceRequired=()=>mode==='story'?'Open a research workspace first.':'';
const investigationRequired=()=>hasWorkspace&&!deskOpen?'':'Open an investigation first.';
const watsonRequired=()=>investigationRequired()||(webCompanion&&!sharedBrowserServices?(!webWatson?'Watson is unavailable on this host.':''):(!gumshoe.enabled()?'Enable Watson in Settings.':''));
const researchPanels=mountResearchPanels({focusNote:()=>notesWorkspace.focusQuickNote(),focusWatson:()=>gumshoe.focusChat()});
$('#gumshoe-toggle').setAttribute('aria-keyshortcuts',bindings.watson.replace('Ctrl','Control'));
function workspaceWatsonContext(){
 if(!hasWorkspace||deskOpen||mode!=='research')return null;
 if(mediaViewer.isOpen){
  const source=project.sources.find(item=>item.id===mediaViewer.currentSourceId&&!item.privateNoteId&&!item.gumshoeJobPrivate);
  return source?{sourceIds:[source.id]}:null;
 }
 if(panel==='board'&&['card','section','board-items'].includes(selectedKind)){
  const ids=new Set(selection);
  const evidenceIds=[...new Set(project.cards.filter(card=>card.boardId===activeBoardId&&
   (ids.has(card.id)||selectedKind!=='card'&&ids.has(card.sectionId))).map(card=>card.evidenceId))];
  return evidenceIds.length?{evidenceIds}:null;
 }
 if(panel==='list'){
  const checked=personEvidence.focused()?[]:researchWorkspaces.checkedEvidence();
  const evidenceIds=checked.length?checked:selectedKind==='evidence'?selection:[];
  return evidenceIds.length?{evidenceIds}:null;
 }
 if(panel==='sources'||panel==='preview'){
  const sourceIds=panel==='sources'?sourceLibrary.contextSelection():project.sources.filter(source=>
   selectedKind==='source'&&selection.includes(source.id)&&!source.privateNoteId&&!source.gumshoeJobPrivate).map(source=>source.id);
  return sourceIds.length?{sourceIds}:null;
 }
 if(panel==='notebook'&&!notesWorkspace.hasPendingEdit()&&!$('#note-dock').contains($('#notebook'))&&$('#notebook').value.trim()){
  const note=notesWorkspace.current(),passage=notesWorkspace.selectedPassage();
  return {records:[{id:passage?note.id+(passage.formatted?':preview:':':')+passage.start+':'+passage.end:note.id,
   title:note.title,text:passage?.text||note.text,private:true,references:passage?'Selected note passage':'Notebook note'}]};
 }
 return null;
}
function takeWorkspaceNote(){
 let context;
 if(mediaViewer.isOpen){
  const source=project.sources.find(item=>item.id===mediaViewer.currentSourceId);
  const player=$('#media-viewer video');
  if(source){
   const link={sourceId:source.id};
   if(Number.isFinite(player?.currentTime))link.start=player.currentTime;
   context={link,title:source.title,boardId:null};
  }
 }else if(mode==='research'){
  if(panel==='board'&&selectedKind==='card'&&selection.length===1)context=placementNoteContext(selection[0]);
  if(panel==='list'){
   const ids=personEvidence.focused()?[]:researchWorkspaces.checkedEvidence();
   const record=ids.length>1?null:project.evidence.find(item=>item.id===(ids[0]||(selectedKind==='evidence'?selection[0]:null)));
   if(record)context={link:{evidenceId:record.id},title:record.title,boardId:null};
  }
  if(panel==='sources'||panel==='preview'){
   const ids=panel==='sources'?sourceLibrary.contextSelection():selectedKind==='source'?selection:[];
   const source=ids.length===1&&project.sources.find(item=>item.id===ids[0]);
   if(source){
    const reader=panel==='preview'&&sourcePreviewNoteContext($('#asset-preview'));
    const link=reader?.sourceId===source.id?reader:{sourceId:source.id};
    context={link,title:source.title,boardId:null};
   }
  }
 }
 return researchPanels.activate('note',()=>notesWorkspace.focusQuickNote(context?.link,context?.title,context?.boardId));
}
function focusWatson(returnFocus){return webCompanion&&!sharedBrowserServices?webWatson?.open():researchPanels.activate('watson',()=>gumshoe.focusChat({returnFocus}));}
function toggleWatson(){
 if(webWatson?.isOpen)return webWatson.close();
 const panel=$('#gumshoe-panel');
 if(!panel.hidden&&!panel.inert)return gumshoe.dismissChat();
 return focusWatson(document.activeElement);
}
async function askWatsonAboutSelection(){
 const context=workspaceWatsonContext();
 if(!context)return;
 await addWatsonContext(context);
 focusWatson();
}
function shortcutOverlay(){
 return document.querySelector('dialog[open],:popover-open,.board-context-menu,.workspace-command-menu[open],#board-inline-editor,#media-viewer[aria-modal=true]');
}
function detailsAvailable(){
 if(!hasWorkspace||deskOpen)return false;
 if(mode==='story')return !!project.views[viewIndex]&&!project.views[viewIndex].presenter;
 if(['claims','research-hub','watson-drafts'].includes(panel))return false;
 return panel!=='list'||!document.body.classList.contains('evidence-workspace-open')||
  (selectedKind==='evidence'&&!!selected());
}
function focusedBoard(event){
 return mode==='research'&&panel==='board'&&event.target.matches('#viewport,#cards-layer [data-card]')&&!shortcutOverlay();
}
document.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.isComposing||event.repeat||investigationRequired())return;
 if(matchesShortcut(event,bindings.watson)&&!watsonRequired()&&
    (webWatson?.isOpen||!document.querySelector('dialog[open], #media-viewer[aria-modal=true]'))){
  event.preventDefault();event.stopImmediatePropagation();toggleWatson();return;
 }
 if(event.altKey||document.querySelector('dialog[open], #media-viewer[aria-modal=true]'))return;
 const board=focusedBoard(event);
 const markSurface=panel==='board'?'#board-panel,#board-tools,#focus-toolbar,#inspector':
  panel==='list'?'#list-panel,#inspector':panel==='sources'?'#sources-panel,#inspector':panel==='preview'?'#preview-panel,#inspector':null;
 if(mode==='research'&&markSurface&&(event.target===document.body||event.target.closest(markSurface))&&matchesShortcut(event,bindings.mark)&&!shortcutOverlay()&&
  !event.target.closest('textarea,select,audio,video,[contenteditable]:not([contenteditable=false]),input:not([type=checkbox])')&&getMarkTargets().length){
  event.preventDefault();event.stopImmediatePropagation();run(()=>markSelectedRecords({designation:panel==='sources'||panel==='preview'?'include':'keep'}));return;
 }
 let action;
 if((!webCompanion||board)&&matchesShortcut(event,bindings.note))action=takeWorkspaceNote;
 else if(matchesKeyboardHelp(event,bindings.help)&&!shortcutOverlay()&&
    !event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox],audio,video'))action=showKeyboardShortcuts;
 else if(webCompanion&&board&&matchesShortcut(event,bindings.find))action=findInvestigation;
 else if((!webCompanion||board)&&matchesShortcut(event,bindings.palette))action=()=>workspaceCommands.openPalette();
 if(!action)return;
 event.preventDefault();event.stopImmediatePropagation();action();
},true);
const selectedBoardCards=()=>project.cards.filter(card=>card.boardId===activeBoardId&&selection.includes(card.id));
function getMarkTargets(){
 if(deskOpen||mode!=='research')return [];
 if(panel==='board')return selectedKind==='card'?selectedBoardCards().map(card=>card.evidenceId):[];
 if(panel==='sources')return sourceLibrary.markSelection();
 if(panel==='preview')return selectedKind==='source'?selection.filter(id=>project.sources.some(source=>source.id===id&&!source.privateNoteId)):[];
 if(panel!=='list')return [];
 const checked=personEvidence.focused()?[]:researchWorkspaces.checkedEvidence();
 return checked.length?checked:selectedKind==='evidence'?selection:[];
}
async function markSelectedRecords({designation='keep',sourceId}={}){
 if($('#input-dialog').open)return;
 const owner=project,boardId=activeBoardId,origin=panel;
 const sourceMode=Boolean(sourceId)||origin==='sources'||origin==='preview';
 const ids=new Set(sourceId?[sourceId]:getMarkTargets());
 const targets=sourceMode?owner.sources.filter(source=>ids.has(source.id)&&!source.privateNoteId).map(source=>{
  const record=owner.evidence.find(item=>item.sourceId===source.id&&!item.attributes?.archived&&
   ['source','image','audio'].includes(item.type)&&item.citations.some(citation=>citation.sourceId===source.id&&citation.locator==='Original source'));
  return {record:record||sourceCard(source),newSource:record?null:source};
 }):owner.evidence.filter(record=>ids.has(record.id)).map(record=>({record,newSource:null}));
 const records=targets.map(({record})=>record);
 if(!records.length)return;
 const [first]=records;
 const commonState=records.every(record=>record.status===first.status)&&EVIDENCE_STATES.includes(first.status)?first.status:'';
 const marked=records.filter(record=>record.markedEvidence).length;
 const summary=records.length===1?first.title:records.length+' records selected';
 const focusedCard=document.activeElement?.closest('[data-card]')?.dataset.card;
 const result=await form(sourceMode?(records.length===1?'Mark source':'Mark sources'):(records.length===1?'Mark card':'Mark cards'),[
  {name:'status',label:'State',type:'select',value:commonState,options:[{value:'',label:'Keep current state'},...EVIDENCE_STATES]},
  {name:'designation',label:'Count as evidence',type:'select',value:designation,options:[
   {value:'keep',label:marked===0?'Keep unmarked':marked===records.length?'Keep marked':'Keep current designations'},
   {value:'include',label:'Yes'},
   {value:'exclude',label:'No'}
  ]}
 ],'Apply',values=>{
  if(values.designation==='include'&&records.some(record=>(values.status||record.status)==='Unreviewed'))
   throw Error('Choose a state other than Unreviewed to count these records as evidence.');
 },summary+'. '+(targets.some(({newSource})=>newSource)?'New evidence records will be linked to their original sources. ':'')+
  'Setting a record to Unreviewed clears its evidence designation.',{enterSubmits:true});
 if(!result||project!==owner||activeBoardId!==boardId||panel!==origin||
  targets.some(({record,newSource})=>newSource?!owner.sources.includes(newSource):!owner.evidence.includes(record)))return;
 const updates=targets.map(({record,newSource})=>{
  const next={...record};
  markEvidence(next,{status:result.status||record.status,designation:result.designation});
  return {record,newSource,next};
 }).filter(({record,next})=>record.status!==next.status||record.markedEvidence!==next.markedEvidence);
 if(!updates.length)return;
 mutate(()=>{
  for(const {record,newSource,next} of updates){
   const target=newSource?addEvidenceRecord(owner,record):record;
   markEvidence(target,{status:next.status,designation:next.markedEvidence?'include':'exclude'});
  }
 });
 if(updates.some(({newSource})=>newSource))toast('Evidence saved with a link to the original source.');
 if(origin==='board'&&focusedCard)(boardCardNode(focusedCard)||$('#viewport')).focus({preventScroll:true});
}
const needsCard=()=>boardRequired()||(selectedBoardCards().length?'':'Select at least one card on this board.');
const needsTwoCards=()=>boardRequired()||(selectedBoardCards().length===2?'':'Select two cards on this board.');
const needsStory=()=>project.views.length?'':'Create a Story step first.';
const researchBusy=()=>!gumshoe.enabled()?'Enable Watson in Settings.':gumshoe.busy()?'Wait for the current Watson run.':'';
const hasSavedWebSource=()=>selectedKind==='source'&&project.sources.some(source=>source.id===selection[0]&&!source.privateNoteId&&!source.gumshoeJobPrivate&&/^https?:\/\//i.test(source.url||''));
const needsResearchEvidence=()=>researchBusy()||(hasSavedWebSource()||['card','board-items'].includes(selectedKind)&&selectedBoardCards().length||gumshoe.hasEvidence()?'':'Select a card or saved web link, or attach evidence in Watson.');
const showHelp=(title,message,className='')=>{
 const dialog=document.createElement('dialog');
 dialog.className=className;
 const heading=document.createElement('h2');heading.textContent=title;
 const content=typeof message==='string'?document.createElement('p'):message;
 if(typeof message==='string'){content.textContent=message;content.style.whiteSpace='pre-line';}
 const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dialog.close();
 dialog.setAttribute('aria-label',title);dialog.append(heading,content,close);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
};
function showKeyboardShortcuts(){
 const boardScope=webCompanion?'Board canvas or card focus':'';
 const groups=[
  ['Investigate',[
   ['Mark as evidence',bindings.mark,'Board, Evidence, Sources · Requires an eligible selection'],
   ['Take note',bindings.note,boardScope],
   ['Find in investigation',bindings.find,boardScope],
   ['Toggle Watson',bindings.watson]
  ]],
  ['Board',[
   ['Select all board cards',bindings.selectAll],
   ['Preview selected card',bindings.preview,'Focus a board card'],
   ['Toggle Details',bindings.details,'Also works on other pages with Details'],
   ['Fit selection',bindings.fit],
   ['Fit board',bindings.fitBoard],
   ['Return view',bindings.returnView]
  ]],
  ['Project',[
   ['Save project',bindings.save],
   ['Undo',bindings.undo],
   ['Redo',bindings.redo]
  ]],
  ['Interface',[
   ['Keyboard shortcuts',bindings.help],
   ['Open command palette',bindings.palette,boardScope],
   ['Toggle Focus mode',bindings.focus,'Board and Evidence'],
   ['Reset interface zoom to 100%',bindings.zoom],
   ['Toggle desk audio mute',bindings.muteDeskAudio]
  ]]
 ];
 const list=document.createElement('div');list.className='shortcut-list';list.tabIndex=0;
 list.setAttribute('role','region');list.setAttribute('aria-label','Shortcut list');
 const rows=groups.map(([group,items])=>'<tbody><tr><th scope="rowgroup" colspan="2">'+esc(group)+'</th></tr>'+
  items.filter(([,binding])=>binding).map(([action,binding,scope])=>'<tr><td>'+esc(action)+
   (scope?'<small>'+esc(scope)+'</small>':'')+'</td><td><span class="shortcut-keys">'+
   binding.split('+').map(key=>'<kbd>'+esc(key)+'</kbd>').join('<span class="shortcut-plus">+</span>')+
   '</span></td></tr>').join('')+'</tbody>').join('');
 list.innerHTML='<table><thead><tr><th scope="col">Action</th><th scope="col">Shortcut</th></tr></thead>'+rows+'</table>';
 showHelp('Keyboard shortcuts',list,'keyboard-shortcuts-dialog');
}
const connectSelection=()=>{
 const [from,to]=selectedBoardCards();
 run(()=>finishEntityConnection(inheritConnection(project,newConnection(activeBoardId,from.id,to.id))));
};
async function visitTourWorkspace(destination){
 if(deskOpen&&!await caseDeskAction(hasWorkspace?'current':'sample'))return false;
 if(destination==='watson'){
  gumshoe.openWorkflow('chat');
 }else if(destination==='story'){
  $('[data-mode=story]').click();
  $('#story-add-chapter').focus();
 }else{
  const target=$('[data-panel="'+destination+'"]');
  if(mode!=='research'||panel!==destination)target.click();
  const heading=$('#main h1');
  if(heading){heading.tabIndex=-1;heading.focus();}
 }
 return true;
}
const applicationGuide=mountApplicationGuide({
 web: webCompanion,
 browserProviderSettings:sharedBrowserServices,
 openBrowserServiceSettings:Object.hasOwn(window.desktop,'openBrowserServiceSettings')?window.desktop.openBrowserServiceSettings:undefined,
 needsSample:()=>deskOpen&&!hasWorkspace,
 visit:visitTourWorkspace,
 openAppearance:()=>workspaceAppearance.show(),
 openWatsonSettings:gumshoe.openSettings,
 openResearchSettings:gumshoe.openResearchSettings,
 getWatsonEnabled:gumshoe.enabled,
 setWatsonEnabled:value=>{gumshoe.setEnabled(value);if(!value)watsonExtraction.close();gumshoeJobs.onWatsonPreferenceChanged();renderAll();},
 getPreferences:()=>({reopenLast:caseDeskUI.reopenLast,hideCovers:localStorage.getItem('th-case-cover-images')==='off',reduced,autoLinkPreviews}),
 setAutoLinkPreviews:value=>{autoLinkPreviews=value;localStorage.setItem('th-auto-link-previews',value?'on':'off');},
 setReopenLast:value=>caseDeskUI.setReopenLast(value),
 setHideCovers:value=>caseDeskUI.setHideCovers(value),
 setReduced:setReducedMotion,
 resetLayout:()=>workspaceLayout.resetLayout(),
 hasWorkspace:()=>hasWorkspace&&!deskOpen
});
$('#watson-guide-button').onclick=applicationGuide.showWatsonGuide;
let workspaceCommands;
const caseCommand=(fileAction,name,shortcut)=>({...command(name,()=>run(()=>runCaseAction(fileAction)),null,shortcut),fileAction});
const muteDeskAudioCommand=command('Toggle desk audio mute',toggleDeskAudioMute,null,bindings.muteDeskAudio);
const commandGroups={
 Case:[
  caseCommand('case-desk','Case Desk'),
  caseCommand('new','New investigation…'),
  caseCommand('open','Open investigation…'),
  caseCommand('save','Save project',bindings.save),
  caseCommand('cover','Customize cover…'),
  caseCommand('export','Backup & share…'),
  caseCommand('import','Import research bundle…'),
  caseCommand('recover','Restore previous save…'),
  command('Manage custom fields…',()=>recordFields.openManager()),
  command('Settings…',applicationGuide.showSettings)
 ],
 Edit:[
  command('Take note',takeWorkspaceNote,investigationRequired,bindings.note),
  command('Undo',clickCommand('#undo'),()=>history.past.length?'':'No changes to undo.',bindings.undo),
  command('Redo',clickCommand('#redo'),()=>history.future.length?'':'No changes to redo.',bindings.redo),
  command('Find in investigation…',()=>findInvestigation(),null,bindings.find),
  command('Select all board cards',selectAllBoardCards,boardRequired,bindings.selectAll),
  command('Clear selection',()=>select(null),()=>selection.length?'':'Nothing is selected.')
 ],
 View:[
  command('Show alerts',()=>workspaceAlerts.open(),investigationRequired),
  command('Toggle navigation',clickCommand('#toggle-navigation'),workspaceRequired),
  command('Toggle Details',()=>workspaceLayout.toggleDetails(),()=>detailsAvailable()?'':'Details is unavailable here.',bindings.details),
  command('Toggle Evidence tray',clickCommand('[aria-controls=evidence-tray]'),boardRequired),
  command('Toggle minimap',clickCommand('#board-minimap > button'),boardRequired),
  command('Reset workspace layout',()=>workspaceLayout.resetLayout(),workspaceRequired),
  command('Reset interface zoom to 100%',()=>interfaceZoom.choose(100),null,bindings.zoom),
  command('Toggle Focus mode',()=>workspaceLayout.isFocused?workspaceLayout.exit():workspaceLayout.enter(),()=>mode==='research'&&['board','list'].includes(panel)?'':'Open Boards or Evidence first.',bindings.focus)
 ],
 Board:[
  command('New board…',()=>run(newBoard)),
  command('Duplicate current board…',()=>run(duplicateActiveBoard),boardRequired),
  command('Add to board…',()=>boardToolbar.addButton.click(),boardRequired),
  command('Connect selected cards',connectSelection,needsTwoCards),
  command('Arrange board…',clickCommand('#board-layout'),boardRequired),
  command('Optimize connections…',()=>run(optimizeBoardConnections),boardRequired),
  command('Card colors…',cardAppearanceUI.showColors,boardRequired),
  command('Board spacing…',()=>run(changeBoardSpacing),boardRequired),
  command('Fit board',()=>fitBoard({audible:true}),boardRequired,bindings.fitBoard),
  command('Fit selection',()=>boardNavigation.fitSelection(),needsCard,bindings.fit),
  command('Return view',()=>boardNavigation.returnView(),()=>boardRequired()||(boardNavigation.canReturn()?'':'No previous board view to restore.'),bindings.returnView),
  command('Preview selected card',()=>boardInspection.open(selection[0],'preview'),needsCard,bindings.preview),
  command('Browse card connections',()=>boardInspection.open(selection[0],'connections'),needsCard),
  command('Fit connected cards',()=>fitConnectedCards(selection[0]),()=>boardRequired()||
   (selectedKind!=='card'||selection.length!==1||!boardCardNode(selection[0])?'Select one visible card.':
    inspectionConnections(selection[0]).length?'':'This card has no visible linked cards.'))
 ],
 Research:[
  command('Mark as evidence…',()=>markSelectedRecords({designation:'include'}),()=>getMarkTargets().length?'':'Select records on Boards, Evidence, or Sources.',bindings.mark),
  command('Toggle Watson',toggleWatson,watsonRequired,bindings.watson),
  command('Ask Watson about selection',askWatsonAboutSelection,()=>watsonRequired()||researchBusy()||(workspaceWatsonContext()?'':'Select a card, evidence record, source, or note.')),
  command('Ask Watson about this source',()=>gumshoe.askContext({sourceIds:[selection[0]]}),()=>researchBusy()||(hasSavedWebSource()?'':'Select a saved public web link.')),
  command('Draft board',()=>gumshoe.openWorkflow('generate'),needsResearchEvidence),
  command('Review connections',()=>gumshoe.openConnections(true),()=>needsCard()||researchBusy()),
  command('Draft claims',()=>gumshoe.openWorkflow('claims'),researchBusy),
  command('Open Research search',()=>gumshoeJobs.openSection('search')),
  command('Open Jobs',()=>gumshoeJobs.openSection('jobs')),
  command('Open Research review',()=>gumshoeJobs.openSection('review')),
  command('Review last Watson run',()=>gumshoe.openWorkflow('review'),()=>researchBusy()||(gumshoe.hasReview()?'':'No Watson draft or claim proposals are waiting.'))
 ],
 Story:[
  command('Open Story editor',clickCommand('[data-mode=story]')),
  command('Rehearse Story',()=>{if(mode!=='story')$('[data-mode=story]').click();if(!storyRehearsal)$('#toggle-story-rehearsal').click();},needsStory),
  command('Present Story',clickCommand('#present'),()=>mode==='story'?needsStory():'Open the Story editor first.'),
  command('Export audience story…',()=>run(exportAudienceStory),needsStory)
 ],
 Help:[
  command('Feature tour',applicationGuide.showTour),
  command('Use cases',applicationGuide.showUseCases),
  command('Command palette…',()=>workspaceCommands.openPalette(),null,bindings.palette),
  command('Keyboard shortcuts',showKeyboardShortcuts,null,bindings.help),
  command('About Lazarus PI',()=>showHelp('About Lazarus PI','Visual investigations and storytelling · '+$('.sidebar-footer span:last-child').textContent)),
  command('Watson guide',applicationGuide.showWatsonGuide)
 ]
};
if(webCompanion){
 commandGroups.Case.splice(3,0,command('Open investigation folder…',()=>run(async()=>{
  if(await maySwitch())await load(await window.desktop.openFolder());
 })));
 commandGroups.Case.splice(5,0,command('Save a copy…',()=>run(async()=>{
  if(!await maySwitch())return;
  const copy=await form('Save a copy',[{name:'title',label:'Investigation name',value:project.title.slice(0,193)+' (copy)',required:true}],'Save copy');
  if(copy)await load(await window.desktop.saveCopy(clone(project),copy.title));
 }),investigationRequired));
 if(!sharedBrowserServices)commandGroups.Research=[
  command('Open Research',()=>openWorkspacePanel('research-hub'),investigationRequired),
  command('Toggle Watson',toggleWatson,watsonRequired,bindings.watson),
 ];
 commandGroups.Research.push(command('Set up Watson and Research…',()=>window.open('./web-service-setup.html','_blank','noopener')));

 if(!sharedBrowserServices)commandGroups.Help=commandGroups.Help.filter(item=>item.name!=='Watson guide');
}
workspaceCommands=mountWorkspaceCommands({groups:commandGroups,paletteItems:()=>{
 const boards=new Map(project.boards.map(board=>[board.id,board.title]));
 return [
 {...caseCommand('sample','Open sample investigation'),group:'Case'},
 {...muteDeskAudioCommand,group:'Audio'},
 ...project.boards.map(board=>({...command(board.title,()=>switchBoard(board.id)),group:'Boards'})),
 ...(project.bookmarks||[]).map(bookmark=>({...command(bookmark.title,()=>jumpBookmark(bookmark)),group:'Bookmarks'})),
 ...project.sections.map(section=>({
  ...command(section.title+' · '+boards.get(section.boardId),()=>jumpSection(section.id,{focusHeading:true})),group:'Sections'
 }))
 ];
 },viewMenu,helpMenu:$('#help-menu'),helpButton:$('#help-menu-button'),available:()=>hasWorkspace&&!deskOpen});

const compactZoom=matchMedia('(max-width: 800px)');
const zoomMenu=interfaceZoom.menu;
function placeZoomMenu(){
 const hadFocus=zoomMenu.contains(document.activeElement);
 zoomMenu.open=false;
 if(compactZoom.matches)viewMenu.lastElementChild.prepend(zoomMenu);
 else $('.topbar .modes').before(zoomMenu);
 if(hadFocus)(compactZoom.matches?viewMenu:zoomMenu).firstElementChild.focus();
}
compactZoom.addEventListener('change',placeZoomMenu);
placeZoomMenu();
document.addEventListener('click',event=>{
 if(zoomMenu.open&&!zoomMenu.contains(event.target))zoomMenu.open=false;
 if(viewMenu.open&&(!viewMenu.contains(event.target)||(event.target.closest('button')&&!zoomMenu.contains(event.target))))viewMenu.open=false;
});
for(const menu of [zoomMenu,viewMenu])menu.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&menu.open){
  event.preventDefault();event.stopPropagation();menu.open=false;menu.firstElementChild.focus();
 }
});
$('#workspace-settings-button').addEventListener('click', applicationGuide.showSettings);
workspaceAlerts=mountWorkspaceAlerts({
 getProject:()=>project,
 getCaseKey:()=>JSON.stringify([project.id,projectPath]),
 isAvailable:()=>hasWorkspace&&!deskOpen,
 capabilities:()=>({jobs:!webCompanion||sharedBrowserServices,watches:!webCompanion||sharedBrowserServices,monitors:webCompanion&&!sharedBrowserServices}),
 openWatsonSettings:()=>gumshoe.openSettings(),
 openAlert:group=>{
  if(group.kind==='job')gumshoeJobs.openAlert(group.ids);
  else if(group.kind==='watch')researchUI.openWatch(group.ids[0]);
  else {openWorkspacePanel('research-hub');webResearch?.openMonitor(group.ids[0]);}
 }
});
caseDeskUI=mountCaseDesk({host:$('#case-desk'),desktop:window.desktop,onAction:caseDeskAction,getCurrent:()=>hasWorkspace?{title:project.title,path:projectPath}:null,sampleThumbnail:boardThumbnail(project,project.boards[0].id),onTour:applicationGuide.showTour,onUseCases:applicationGuide.showUseCases,onSettings:applicationGuide.showSettings});
if(webCompanion&&!sharedBrowserServices){
 const host=document.createElement('div');
 host.id='web-research';
 $('#research-hub-panel').append(host);
 webResearch=mountWebResearch({
  host,
  getProject:()=>project,
  getCaseId:()=>projectPath||project.id,
  isCaseOpen:()=>hasWorkspace&&!deskOpen,
  onChange:change=>{
   const next=clone(project),result=change(next);
   validateProject(next);
   mutate(()=>{project=next;},{render:false,reviewViews:false});
   return result;
  },
  async saveSource(result,findingId){
   if(!hasWorkspace||deskOpen)throw Error('Open an investigation before saving a source.');
   const next=clone(project),{source}=saveResearchSource(next,result,{capture:result.capture});
   if(findingId)reviewResearchFinding(next,findingId,'saved');
   validateProject(next);
   mutate(()=>{project=next;},{reviewViews:false});
   await persist();
   return source.id;
  },
  onOpenSource:id=>run(()=>preview(id)),
 });
 window.addEventListener('pagehide',()=>webResearch.reset());
 void (async()=>{
  try {
   const status=await fetch('/api/watson/status',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
   if(!status.ok||!(await status.json()).available)return;
   const {mountWebWatson}=await import('./web-watson-ui.mjs');
   webWatson=mountWebWatson({
    getContext:()=>{
     const reader=$('#asset-preview'),selected=window.getSelection(),context=workspaceWatsonContext();
     const selectedText=selected&&reader.contains(selected.anchorNode)&&reader.contains(selected.focusNode)?selected.toString():'';
     const sourcePassage=panel==='preview'?(selectedText||reader.querySelector('.document-text')?.textContent||''):'';
     if(context?.records&&panel==='notebook')context.records.forEach(record=>{record.id=notesWorkspace.current()?.id||record.id;});
     return webWatsonContext(project,context,{sourcePassage,passageSourceId:selection[0]});
    },
    onOpenSource:key=>{
     const split=key.indexOf(':'),kind=key.slice(0,split),id=key.slice(split+1);
     if(kind==='source')return run(()=>preview(id));
     if(kind==='evidence')return run(()=>navigateEvidence(id));
     if(kind==='note'){openWorkspacePanel('notebook');return notesWorkspace.open(id,{dock:false});}
    },
   });
   window.addEventListener('pagehide',()=>webWatson.reset());
   const button=document.createElement('button');
   button.type='button';button.id='web-watson-toggle';button.textContent='Watson';
   button.setAttribute('aria-keyshortcuts',bindings.watson.replace('Ctrl','Control'));
   button.onpointerdown=event=>event.preventDefault();
   button.onclick=focusWatson;
   $('#gumshoe-toggle').after(button);
  } catch {}
 })();
}
renderAll();
(async()=>{try{await window.desktop.setCaseDeskMode(true);const state=await window.desktop.caseDeskState();await caseDeskUI.show(state);if(state.reopenLast&&state.lastId)await caseDeskAction('resume',{id:state.lastId,automatic:true});}catch(e){await caseDeskUI.show({recents:[],drafts:[],reopenLast:false},'Case Desk could not read its local history. New, Open and Sample remain available. '+e.message);}finally{document.documentElement.dataset.startupState='ready';}})();
