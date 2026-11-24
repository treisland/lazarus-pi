import { transcriptLimit, youtubeWatchURL } from './youtube-transcripts.mjs';
import {validateJobs} from './gumshoe-jobs-model.mjs';
import {validateWatsonChats} from './watson-chats.mjs';
import {validateBriefings} from './gumshoe-briefings-model.mjs';
import {validateEvidenceOrganization} from './evidence-organization.mjs';
import {validCover} from './project-cover.mjs';
import {branchLayouts, branchRouteKeys, branchLimit, connectionIds, connectionSides, isBranched, setBranchSide, sideIds} from './branching-connections.mjs';
import {validateEvidenceAssociations} from './person-evidence-model.mjs';
import {compareEvents,eventAttributes} from './timeline-events.mjs';
import {validateBoardLayout} from './board-layouts.mjs';
import {validateBoardOptimization} from './connection-optimizer.mjs';
import {photoEntity,entityImageSourceId} from './entity-images.mjs';
import {validateBulkClaims} from './bulk-relationships.mjs';
import {validateClaims,removeClaim,pruneClaimBranch} from './relationship-claims.mjs';
import {detachInvestigationEvidence,statementSourceIds,validateInvestigativeRecords} from './investigation-claims.mjs';
import {stackedCards} from './board-actions-model.mjs';
import {validateBoardCardColors} from './board-card-colors.mjs';
import {validateCardAppearances,effectiveCardAppearance} from './card-appearance.mjs';
import {validateMediaFit} from './media-fit.mjs';
import {validAttachmentURL,validateCardAttachments} from './card-attachments.mjs';
import {validateConnectionSettings} from './connection-settings.mjs';
import {validateNotes} from './notes-model.mjs';
import {captureConnections,compositionConnections,validateConnectionLayout} from './story-layout.mjs';
import {validateAudioResearch} from './audio-model.mjs';
import {validateRankedNavigation} from './ranked-board.mjs';
import {validatePeople} from './people.mjs';
import {presentationSettings,validatePresentation} from './presentation-model.mjs';
import {presenterProjection,validatePresenterStep,validateStoryAppearance} from './presenter-card.mjs';
import {validateBookmarks} from './bookmarks.mjs';
import {initializeTags,validateTags} from './tags.mjs';
import {validateRecordFields} from './record-fields.mjs';
import {validateSourceAssessments} from './source-assessment.mjs';
import {duplicateConnectorNetwork,projectConnections} from './connectors.mjs';
import {validateResearch,researchState} from './research-watches.mjs';
import {validateWebResearch} from './web-research-model.mjs';
export const VERSION = 3;
export const COLORS = ['#247665','#b65343','#5966b6','#a77825','#737d88'];
const id = () => globalThis.crypto.randomUUID();
export const clone = value => structuredClone(value);
export const CONTENT_FIELDS=['type','title','text','color','status','tags','private','citations','sourceId','attributes','tagIds'];
export function blankProject(title='Untitled investigation') {
 return {schemaVersion:VERSION,id:id(),title,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),notebook:'',tags:[],bookmarks:[],junctions:[],relationshipClaims:[],research:{version:1,watches:[],findings:[],runs:[],digestSeenAt:null},evidence:[],boards:[{id:id(),title:'Overview board',folderId:null}],folders:[],cards:[],sources:[],connections:[],sections:[],chapters:[{id:id(),title:'Chapter 1'}],views:[]};
}
export function card(type='note',x=100,y=100) {
 return {id:id(),type,title:type==='question'?'Open question':'New '+type,text:'',x,y,width:260,height:210,color:'#ffffff',status:'Unreviewed',tags:'',private:false,citations:[],sourceId:null,sectionId:null,attributes:{dateStart:'',dateEnd:'',datePrecision:'unknown',location:'',aliases:'',role:''}};
}
export function allCards(p){const index=new Map(p.evidence.map(e=>[e.id,e]));return p.cards.map(c=>({...index.get(c.evidenceId),...c}));}
export function resolvedCard(p,placementId){const c=p.cards.find(c=>c.id===placementId);return c?{...p.evidence.find(e=>e.id===c.evidenceId),...c}:null;}
export function evidenceFor(p,placementId){return p.evidence.find(e=>e.id===p.cards.find(c=>c.id===placementId)?.evidenceId);}
export function addEvidenceRecord(p,c){
 const evidence={id:id()};
 for(const key of CONTENT_FIELDS)evidence[key]=clone(c[key]??(key==='attributes'?{}:key==='tagIds'?[]:null));
 for(const key of ['fieldValues','reviewStatus','assessment'])if(c[key]!==undefined)evidence[key]=clone(c[key]);
 if(c.mediaAttachments?.length)evidence.mediaAttachments=c.mediaAttachments.map(attachment=>({...attachment,id:id()}));
 p.evidence.push(evidence);
 return evidence;
}
export function addEvidence(p,c,boardId=p.boards[0].id){
 const evidence=addEvidenceRecord(p,c);
 const placement={id:c.id,evidenceId:evidence.id,boardId,x:c.x,y:c.y,width:c.width,height:c.height,sectionId:c.sectionId||null,...(c.mediaFit?{mediaFit:clone(c.mediaFit)}:{}),...(c.cardAppearance?{cardAppearance:clone(c.cardAppearance)}:{}),...(c.boardColorAccent?{boardColorAccent:c.boardColorAccent}:{}),...(c.cardTagIds?{cardTagIds:[...c.cardTagIds]}:{})};
 if(c.attachmentMediaFit&&evidence.mediaAttachments){
  const fits=evidence.mediaAttachments.flatMap((attachment,index)=>{
   const previousId=c.mediaAttachments[index].id;
   return Object.hasOwn(c.attachmentMediaFit,previousId)?[[attachment.id,clone(c.attachmentMediaFit[previousId])]]:[];
  });
  if(fits.length)placement.attachmentMediaFit=Object.fromEntries(fits);
 }
 p.cards.push(placement);return placement;
}
export function reuseEvidence(p,evidenceId,boardId,x=100,y=100){
 if(!p.evidence.some(e=>e.id===evidenceId)||!p.boards.some(b=>b.id===boardId))throw Error('Missing evidence or board.');
 const placement={id:id(),evidenceId,boardId,x,y,width:260,height:210,sectionId:null};p.cards.push(placement);return placement;
}
export function sampleProject() {
 const p=blankProject('The Harbor Archive'),boardId=p.boards[0].id;
 const source1={id:id(),title:'Harbor oral history',kind:'reference',url:'',author:'Fictional archive',date:'1908-10-14',description:'Fictional demonstration source. No historical claim is implied.'};
 const source2={id:id(),title:'Station log',kind:'reference',url:'',author:'Fictional station records',date:'1908-10-14',description:'Invented for this sample investigation.'};p.sources=[source1,source2];
 const a={...card('person',100,130),title:'Eleanor Hayes',text:'Harbor attendant and witness. What did Eleanor see that evening?',status:'Reported',citations:[{sourceId:source1.id,locator:'Interview, paragraph 1'}]};
 const b={...card('quote',430,130),title:'Witness statement',text:'“The gate was still open at 9:45.”',status:'Reported',citations:[{sourceId:source1.id,locator:'Interview, paragraph 3'}]};
 const c={...card('source',760,130),title:'Station log',text:'The evening entry records the gate as closed at 9:32 PM.',status:'Documented',citations:[{sourceId:source2.id,locator:'Page 5'}]};
 const d={...card('question',430,430),title:'Who returned to the pier?',text:'Compare the original account with the station record. Could the times refer to different gates?',status:'Open question',color:'#fff4d8'};
 const e={...card('note',760,430),title:'Research next steps',text:'Locate the original log. Check whether the interview date is accurate. Keep interpretation separate from source material.',private:true};
 const sec={id:id(),boardId,title:'Witness accounts',x:65,y:75,width:635,height:300,collapsed:false};a.sectionId=sec.id;b.sectionId=sec.id;p.sections=[sec];
 for(const item of [a,b,c,d,e])addEvidence(p,item,boardId);
 p.connections=[{id:id(),boardId,from:a.id,to:b.id,fromAnchor:'right',toAnchor:'left',label:'reports',color:COLORS[0],style:'thread',width:3,arrow:false,notes:'',citations:[]},
 {id:id(),boardId,from:b.id,to:c.id,fromAnchor:'right',toAnchor:'left',label:'contradicts',color:COLORS[1],style:'thread',width:3,arrow:true,notes:'The witness places the gate open after the recorded closing time. This discrepancy needs investigation.',citations:[{sourceId:source1.id,locator:'Paragraph 3'},{sourceId:source2.id,locator:'Page 5'}]},
 {id:id(),boardId,from:b.id,to:d.id,fromAnchor:'bottom',toAnchor:'top',label:'raises question',color:COLORS[2],style:'clean',width:2,arrow:true,notes:'',citations:[]}];
 p.notebook='Investigation brief\n\nThis is a fictional demonstration project.\n\nQuestions\n• Are the two accounts referring to the same gate?\n• Is either time approximate?\n\nResearch decisions\nKeep reported recollections separate from documented records.';
 p.views=[{id:id(),boardId,chapterId:p.chapters[0].id,title:'The accounts',cardIds:[a.id,b.id,c.id],notes:'Introduce the witness and the discrepancy. Explain that this example is fictional.',reveal:true},
 {id:id(),boardId,chapterId:p.chapters[0].id,title:'An open question',cardIds:[b.id,c.id,d.id],notes:'Invite alternative explanations. Do not treat a sourced statement as automatically verified.',reveal:true}];
 p.views.forEach(v=>captureView(p,v));return p;
}
function assert(v,msg){if(!v)throw Error(msg);}
function str(v,max=20000){return typeof v==='string'&&v.length<=max;}
const number=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
export function migrateProject(input){
 const p=clone(input);if(p?.schemaVersion===VERSION){
  for(const c of p.connections||[])if(c.from&&c.from===c.to)c.needsReconnect=true;
  validateProject(p);
  const urls=new Set(p.sources.filter(source=>source.kind==='url'&&source.url&&source.gumshoeVersion).map(source=>source.id));
  for(const evidence of p.evidence){
   if(evidence.private&&evidence.type==='source'&&!evidence.sourceId&&evidence.attributes?.gumshoe){
    const citation=evidence.citations.find(item=>urls.has(item.sourceId));
    if(citation)evidence.sourceId=citation.sourceId;
   }
  }
  return p;
 }if(![1,2].includes(p?.schemaVersion))throw Error('Unsupported project format.');
 if(p.schemaVersion===2)return upgradeCollections(p);
 // Validate legacy data using the same rules by translating without discarding invalid values.
 const boardId='board_'+p.id;
 p.evidence=[];p.boards=[{id:boardId,title:'Overview board',folderId:null}];p.folders=[];
 if(!Array.isArray(p.cards))throw Error('Invalid legacy cards.');
 p.cards=p.cards.map(c=>{
 const evidence={id:'evidence_'+c.id};for(const key of CONTENT_FIELDS)evidence[key]=clone(c[key]??(key==='attributes'?{}:key==='tagIds'?[]:null));p.evidence.push(evidence);
 return {id:c.id,evidenceId:evidence.id,boardId,x:c.x,y:c.y,width:c.width,height:c.height,sectionId:c.sectionId||null,...(c.mediaFit?{mediaFit:clone(c.mediaFit)}:{}),...(c.cardAppearance?{cardAppearance:clone(c.cardAppearance)}:{}),...(c.boardColorAccent?{boardColorAccent:c.boardColorAccent}:{})};
 });
 for(const s of p.sections||[])s.boardId=boardId;
 for(const c of p.connections||[])c.boardId=boardId;
 for(const v of p.views||[]){v.boardId=boardId;captureView(p,v);}
 for(const e of p.evidence)delete e.tagIds;return upgradeCollections(p);
}
function upgradeCollections(p){
 p.schemaVersion=VERSION;validateProject(p,{legacy:true});initializeTags(p);if(p.bookmarks===undefined)p.bookmarks=[];if(p.junctions===undefined)p.junctions=[];researchState(p);for(const v of p.views)if(v.connectionLayout===undefined&&v.junctionLayout===undefined)captureConnections(p,v);return validateProject(p);
}
export function validateProject(p,{legacy=false}={}) {
 if(p?.cover!==undefined)assert(validCover(p.cover),'Invalid investigation cover.');
 if(Array.isArray(p?.sources))assert(p.sources.every(source=>(source?.needsIntake===undefined||typeof source.needsIntake==='boolean')&&(source?.archived===undefined||typeof source.archived==='boolean')),'Invalid source archive or intake status.');
 validateResearch(p);
 if(p)validateWebResearch(p);
 validateJobs(p);
 assert(p&&typeof p==='object'&&p.schemaVersion===VERSION,'Unsupported project format.');
 assert(str(p.id,160)&&/^[a-zA-Z0-9_-]+$/.test(p.id)&&str(p.title,200)&&str(p.notebook,500000),'Invalid project details.');
 for(const k of ['evidence','boards','folders','cards','sources','connections','sections','chapters','views'])assert(Array.isArray(p[k])&&p[k].length<=5000,'Invalid '+k);
 assert(p.boards.length>0&&p.chapters.length>0,'A project needs a board and chapter.');
 if(!legacy){for(const name of ['tags','bookmarks','junctions'])assert(Array.isArray(p[name]),'Missing '+name+' registry.');assert(p.research&&p.research.version===1,'Missing research state.');for(const e of p.evidence)assert(Array.isArray(e.tagIds),'Missing tag assignments.');}
 assert(p.junctions===undefined||Array.isArray(p.junctions)&&p.junctions.length<=5000,'Invalid connection points.');
 const all=new Set();
 for(const k of ['evidence','boards','folders','cards','sources','connections','sections','chapters','views'])for(const o of p[k]){
 assert(o&&str(o.id,200)&&/^[a-zA-Z0-9_-]+$/.test(o.id)&&!all.has(o.id),'Invalid or duplicated identity.');all.add(o.id);
 }
 for(const j of p.junctions||[]){assert(j&&str(j.id,200)&&/^[a-zA-Z0-9_-]+$/.test(j.id)&&!all.has(j.id),'Invalid connection point identity.');all.add(j.id);assert(p.boards.some(b=>b.id===j.boardId)&&str(j.title,200)&&number(j.x,-100000,100000)&&number(j.y,-100000,100000),'Invalid connection point.');}
 validateClaims(p,all);validateBulkClaims(p,all);validateCardAppearances(p);validateBoardCardColors(p);validateConnectionSettings(p);validateNotes(p,all);validateBriefings(p,all);validateEvidenceAssociations(p);validateTags(p,all);validateAudioResearch(p);validateEvidenceOrganization(p);
 for(const item of [...(p.tags||[]),...(p.cardTags||[]),...(p.bookmarks||[]),...(p.research?.watches||[]),...(p.research?.findings||[])]){assert(item&&str(item.id,200)&&/^[a-zA-Z0-9_-]+$/.test(item.id)&&!all.has(item.id),'Invalid or duplicated registry identity.');all.add(item.id);}
 validateWatsonChats(p,all);validateRecordFields(p,all);validateSourceAssessments(p);
 const cs=new Map(p.cards.map(x=>[x.id,x])),ss=new Set(p.sources.map(x=>x.id)),sections=new Map(p.sections.map(x=>[x.id,x])),chs=new Set(p.chapters.map(x=>x.id)),boards=new Set(p.boards.map(x=>x.id)),evs=new Set(p.evidence.map(e=>e.id)),folders=new Map(p.folders.map(x=>[x.id,x]));
 const cites=arr=>{assert(Array.isArray(arr)&&arr.length<=100,'Invalid citations.');for(const c of arr){assert(c&&ss.has(c.sourceId)&&str(c.locator,2000),'Invalid citation.');if(c.captureVersion!==undefined)assert(typeof c.captureVersion==='string'&&/^[a-f0-9]{64}$/.test(c.captureVersion),'Invalid citation capture version.');if(c.page!==undefined)assert(Number.isInteger(c.page)&&c.page>0&&c.page<=10000,'Invalid citation page.');if(c.start!==undefined)assert(number(c.start,0,1e7)&&number(c.end,c.start,1e7),'Invalid citation time range.');}};
 for(const b of p.boards){assert(str(b.title,200)&&(!b.folderId||folders.has(b.folderId)),'Invalid board.');validateBoardLayout(b);validateBoardOptimization(b);validateRankedNavigation(b.rankedNavigation);
  if(b.groupColors!==undefined){
   const colors=b.groupColors;
   assert(colors&&typeof colors==='object'&&!Array.isArray(colors)&&Object.keys(colors).length===2&&[colors.background,colors.border].every(color=>typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color)),'Invalid board group colors.');
  }}
 for(const f of p.folders){assert(str(f.title,200)&&(!f.parentId||folders.has(f.parentId)),'Invalid folder.');const seen=new Set([f.id]);let parent=f.parentId;while(parent){assert(!seen.has(parent),'Folder cycle.');seen.add(parent);parent=folders.get(parent)?.parentId;}}
 for(const e of p.evidence){
 assert(['note','person','event','quote','source','question','image','audio','statement'].includes(e.type),'Invalid card type.');
 assert(str(e.title,200)&&str(e.text)&&str(e.tags,2000)&&str(e.status,100),'Invalid card text.');
 assert(e.markedEvidence===undefined||typeof e.markedEvidence==='boolean'&&(!e.markedEvidence||e.status!=='Unreviewed'),'Invalid evidence designation.');
 assert(/^#[a-fA-F0-9]{6}$/.test(e.color)&&typeof e.private==='boolean','Invalid card appearance.');
 assert(!e.sourceId||ss.has(e.sourceId),'Missing source.');cites(e.citations);
 assert(e.attributes&&typeof e.attributes==='object'&&!Array.isArray(e.attributes),'Invalid attributes.');
 for(const key of ['dateStart','dateEnd','datePrecision','location','aliases','role'])if(e.attributes[key]!==undefined)assert(str(e.attributes[key],2000),'Invalid attribute.');
 for(const key of ['dateStart','dateEnd'])if(e.attributes[key])assert(/^\d{4}-\d{2}-\d{2}$/.test(e.attributes[key])&&!Number.isNaN(Date.parse(e.attributes[key])),'Invalid date.');
 if(e.attributes.dateStart&&e.attributes.dateEnd)assert(e.attributes.dateStart<=e.attributes.dateEnd,'Date range ends before it starts.');
 if(e.type==='event'&&['timeStart','timeEnd','timeZone'].some(key=>e.attributes[key]!==undefined))eventAttributes(e.attributes);
 if(e.attributes.audioStart!==undefined)assert(number(e.attributes.audioStart,0,1e7)&&number(e.attributes.audioEnd,e.attributes.audioStart,1e7),'Invalid audio range.');
 if(e.audienceImage!==undefined)assert(typeof e.audienceImage==='boolean','Invalid image permission.');
 if(e.audienceImageHash!==undefined)assert(/^[a-f0-9]{64}$/.test(e.audienceImageHash),'Invalid image approval.');
 }
 for(const c of p.cards){
 validateMediaFit(c.mediaFit);
 if(c.stackOrder!==undefined)assert(Number.isInteger(c.stackOrder)&&number(c.stackOrder,0,5000),'Invalid card stacking order.');
 assert(Object.keys(c).every(k=>['id','evidenceId','boardId','x','y','width','height','sectionId','mediaFit','attachmentMediaFit','cardAppearance','boardColorAccent','stackOrder','cardTagIds'].includes(k)),'Placement contains evidence content.');
 assert(evs.has(c.evidenceId)&&boards.has(c.boardId),'Missing evidence or board.');
 assert(number(c.x,-100000,100000)&&number(c.y,-100000,100000)&&number(c.width,160,1200)&&number(c.height,120,1200),'Invalid card geometry.');
 assert(!c.sectionId||(sections.has(c.sectionId)&&sections.get(c.sectionId).boardId===c.boardId),'Missing section.');
 }
 for(const s of p.sources){
  if(s.webCaptures!==undefined)assert(s.kind==='url'&&Array.isArray(s.webCaptures)&&s.webCaptures.length<=8&&s.webCaptures.every(c=>c&&str(c.url,3000)&&/^https?:\/\//i.test(c.url)&&(c.requestedUrl===undefined||str(c.requestedUrl,3000)&&/^https?:\/\//i.test(c.requestedUrl))&&str(c.title,200)&&str(c.text,10000)&&c.text.trim()&&str(c.capturedAt,40)&&Number.isFinite(Date.parse(c.capturedAt))&&/^[a-f0-9]{64}$/.test(c.version)&&(c.thumbnail===undefined||str(c.thumbnail,43000)&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(c.thumbnail))),'Invalid source capture.');
  assert(str(s.title,200)&&['reference','url','image','audio','video','document'].includes(s.kind)&&(!s.asset||/^assets\/[a-zA-Z0-9_.-]+$/.test(s.asset))&&(!s.url||str(s.url,4000))&&(!s.description||str(s.description)),'Invalid source.');
  if(s.imagePageURL!==undefined)assert(s.kind==='image'&&validAttachmentURL(s.imagePageURL),'Invalid image referring page.');
  assert(s.gumshoeCaptureKind===undefined||['article','excerpt','headline'].includes(s.gumshoeCaptureKind),'Invalid research capture kind.');
  assert(s.gumshoeCaptureText===undefined||str(s.gumshoeCaptureText,10000),'Invalid research capture text.');
  if(s.youtubeTranscript!==undefined)assert(s.kind==='url'&&youtubeWatchURL(s.url)&&str(s.youtubeTranscript,transcriptLimit),'Invalid YouTube transcript.');
  if(s.linkPreview!==undefined){const preview=s.linkPreview;assert(preview&&str(preview.url,4000)&&str(preview.title,200)&&str(preview.fetchedAt,40)&&
   (preview.thumbnail===undefined||str(preview.thumbnail,131072)&&/^[A-Za-z0-9+/]+={0,2}$/.test(preview.thumbnail)),'Invalid link preview.');}
 if(s.asset)assert(/\.(png|jpe?g|webp|gif|mp3|wav|ogg|m4a|mp4|webm|mov|pdf|txt)$/i.test(s.asset),'Unsupported asset file type.');
 }
 validateCardAttachments(p,all);
 const anchors=['top','right','bottom','left'];
 for(const c of p.connections){
 if(c.labelMode!==undefined)assert(['center','ends','both'].includes(c.labelMode),'Invalid connection label placement.');
 for(const field of ['fromLabel','toLabel'])if(c[field]!==undefined)assert(str(c[field],200),'Invalid connection end label.');
 if(c.relationshipType!==undefined)assert(['supports','contradicts','related','reports','raises-question'].includes(c.relationshipType),'Invalid relationship type.');
 assert(boards.has(c.boardId)&&(!c.from||!c.to||c.from!==c.to||c.needsReconnect===true),'Invalid connection board or self link.');
 for(const end of ['from','to']){const target=cs.get(c[end])||(p.junctions||[]).find(j=>j.id===c[end]);if(c[end])assert(target&&target.boardId===c.boardId,'Missing connection target or cross-board link.');else assert(c[end]===null&&c[end+'Point']&&number(c[end+'Point'].x,-100000,100000)&&number(c[end+'Point'].y,-100000,100000),'Invalid free endpoint.');const free=c[end+'Point'];if(free!==undefined)assert(free&&number(free.x,-100000,100000)&&number(free.y,-100000,100000),'Invalid free endpoint.');const detail=c[end+'Detail'];if(detail)assert(target&&(p.evidence.find(e=>e.id===target.evidenceId)?.type==='image'||!!entityImageSourceId(p.evidence.find(e=>e.id===target.evidenceId))||p.sources.find(s=>s.id===p.evidence.find(e=>e.id===target.evidenceId)?.sourceId)?.kind==='document')&&number(detail.x,0,1)&&number(detail.y,0,1),'Invalid image detail pin.');}
 if(isBranched(c)){
   assert(c.branches&&connectionSides.every(end=>Array.isArray(c.branches[end])&&c.branches[end].length<branchLimit)&&connectionSides.some(end=>c.branches[end].length)&&!c.claimId,'Invalid connection branches.');
   const ids=connectionIds(c);
   assert(ids.length===new Set(ids).size&&ids.every(id=>cs.get(id)?.boardId===c.boardId),'Invalid branch endpoint.');
 }
 if(c.branchLayout!==undefined)assert(isBranched(c)&&branchLayouts.includes(c.branchLayout),'Invalid branch layout.');
 for(const key of branchRouteKeys)if(c[key]!==undefined)assert(isBranched(c)&&c[key]&&number(c[key].x,-100000,100000)&&number(c[key].y,-100000,100000),'Invalid branch junction.');
 if(c.routing!==undefined)assert(['auto','manual','direct'].includes(c.routing),'Invalid routing.');
 assert(anchors.includes(c.fromAnchor)&&anchors.includes(c.toAnchor),'Invalid anchor.');
 assert(str(c.label,200)&&str(c.notes)&&['clean','thread','yarn','dashed','dotted','elbow'].includes(c.style)&&/^#[a-fA-F0-9]{6}$/.test(c.color)&&number(c.width,1,10)&&typeof c.arrow==='boolean','Invalid connection.');cites(c.citations);
 if(c.bend)assert(number(c.bend.x,-100000,100000)&&number(c.bend.y,-100000,100000),'Invalid bend.');
 }
 for(const s of p.sections)assert(boards.has(s.boardId)&&str(s.title,200)&&number(s.x,-100000,100000)&&number(s.y,-100000,100000)&&number(s.width,200,100000)&&number(s.height,150,100000)&&typeof s.collapsed==='boolean','Invalid section.');
 for(const c of p.chapters)assert(str(c.title,200),'Invalid chapter.');
 for(const v of p.views){
 validateConnectionLayout(v,{legacy});
 assert(chs.has(v.chapterId)&&boards.has(v.boardId)&&str(v.title,200)&&str(v.notes)&&typeof v.reveal==='boolean'&&Array.isArray(v.cardIds)&&v.cardIds.length<=5000&&new Set(v.cardIds).size===v.cardIds.length&&v.cardIds.every(x=>cs.has(x)&&cs.get(x).boardId===v.boardId),'Invalid story view.');
 assert(Array.isArray(v.layout),'Missing saved view layout.');
 if(v.layout){assert(Array.isArray(v.layout)&&v.layout.length===v.cardIds.length&&v.layout.length<=5000&&new Set(v.layout.map(x=>x.id)).size===v.layout.length,'Invalid view layout.');for(const c of v.layout)assert(v.cardIds.includes(c.id)&&number(c.x,-100000,100000)&&number(c.y,-100000,100000)&&number(c.width,160,1200)&&number(c.height,120,1200)&&(c.stackOrder===undefined||Number.isInteger(c.stackOrder)&&number(c.stackOrder,0,5000)),'Invalid view geometry.');}
 if(v.frame)assert(number(v.frame.x,-100000,100000)&&number(v.frame.y,-100000,100000)&&number(v.frame.width,100,200000)&&number(v.frame.height,100,200000),'Invalid frame.');
 if(v.highlightId)assert(v.cardIds.includes(v.highlightId),'Invalid highlight target.');
 if(v.transition!==undefined)assert(['cut','fade','slide','zoom'].includes(v.transition),'Invalid transition.');
 }
 validateInvestigativeRecords(p,all,cites);validateBookmarks(p);validatePeople(p);validatePresentation(p);validateStoryAppearance(p.storyAppearance);p.views.forEach(validatePresenterStep);return p;
}
export function removeCard(p,cardId){
 const boardId=p.cards.find(card=>card.id===cardId)?.boardId;
 const ranks=p.boards.find(board=>board.id===boardId)?.rankedNavigation?.ranks;
 if(ranks)delete ranks[cardId];
 for(const b of p.bookmarks||[])if(b.cardId===cardId)b.cardId=null;
 const removedEdges=new Set();
 for(const c of [...p.connections]){
   const end=connectionSides.find(end=>sideIds(c,end).includes(cardId));
   if(!end)continue;
   const remaining=sideIds(c,end).filter(id=>id!==cardId);
   if(c.branchClaims&&remaining.length)pruneClaimBranch(p,c,cardId);
   else if(remaining.length)setBranchSide(c,end,remaining);
   else removedEdges.add(c.id);
 }
 p.cards=p.cards.filter(c=>c.id!==cardId);p.connections=p.connections.filter(c=>!removedEdges.has(c.id));for(const v of p.views)if(v.connectionLayout)v.connectionLayout=v.connectionLayout.filter(c=>!removedEdges.has(c.id));
 p.views.forEach(v=>{if(v.cardIds.includes(cardId)){v.cardIds=v.cardIds.filter(x=>x!==cardId);if(v.highlightId===cardId)v.highlightId=null;if(v.layout)v.layout=v.layout.filter(x=>x.id!==cardId);v.needsReview=true;}});
}
export function deleteEvidence(p,evidenceId){
 if(p.materialProviders)p.materialProviders=p.materialProviders.filter(link=>link.personId!==evidenceId&&(link.kind!=='statement'||link.materialId!==evidenceId));
 detachInvestigationEvidence(p,evidenceId);
 for(const c of p.cards.filter(c=>c.evidenceId===evidenceId))removeCard(p,c.id);
 for(const c of [...(p.relationshipClaims||[])]){if(c.fromEvidenceId===evidenceId||c.toEvidenceId===evidenceId)removeClaim(p,c.id);else{c.supportingEvidenceIds=c.supportingEvidenceIds.filter(id=>id!==evidenceId);c.contradictingEvidenceIds=c.contradictingEvidenceIds.filter(id=>id!==evidenceId);}}
 p.evidence=p.evidence.filter(e=>e.id!==evidenceId);for(const e of p.evidence)for(const key of ['associatedEntityIds','attachedAudioEvidenceIds','pinnedAudioEvidenceIds'])if(e.attributes?.[key])e.attributes[key]=e.attributes[key].filter(id=>id!==evidenceId);for(const e of p.evidence)if(e.attributes?.linkedEvidenceIds)e.attributes.linkedEvidenceIds=e.attributes.linkedEvidenceIds.filter(id=>id!==evidenceId);
 for(const w of p.research?.watches||[])if(w.evidenceId===evidenceId)w.evidenceId=null;
 for(const f of p.research?.findings||[])if(f.evidenceId===evidenceId){f.evidenceId=null;if(f.state==='approved')f.state='new';}
 for(const n of p.notes||[]){n.links=n.links.flatMap(l=>{if(l.evidenceId!==evidenceId)return [l];if(l.sourceId){const {evidenceId:deleted,...context}=l;return [context];}return [];});if(n.pinnedEvidenceIds)n.pinnedEvidenceIds=n.pinnedEvidenceIds.filter(id=>id!==evidenceId);}
 const detach=text=>typeof text==='string'?text.replace(/\[\[([-\w]+)(?:\|([^\]]*))?\]\]/g,(whole,id,label)=>id===evidenceId?(label||'Deleted evidence')+' (evidence deleted)':whole):text;
 for(const n of p.notes||[])n.text=detach(n.text);p.notebook=detach(p.notebook);

}
export function duplicateCards(p,ids){
 const map=new Map(),added=[];
 for(const c of allCards(p).filter(c=>ids.includes(c.id))){const n=clone(c);n.id=id();n.x+=35;n.y+=35;n.title=n.title.slice(0,190)+' (copy)';if(n.type==='person'&&n.attributes.pinnedAudioEvidenceIds?.length)n.attributes.attachedAudioEvidenceIds=[...new Set([...n.attributes.pinnedAudioEvidenceIds,...(n.attributes.attachedAudioEvidenceIds||[])])];map.set(c.id,n.id);added.push(addEvidence(p,n,c.boardId));}
 duplicateConnectorNetwork(p,ids,map);return added.map(c=>c.id);
}
export function captureView(p,v){
 captureConnections(p,v);
 const ranks=new Map(stackedCards(p,v.boardId).map((c,index)=>[c.id,index]));
 v.layout=v.cardIds.map(id=>p.cards.find(c=>c.id===id)).filter(Boolean).map(c=>({id:c.id,x:c.x,y:c.y,width:c.width,height:c.height,stackOrder:ranks.get(c.id)}));
 v.needsReview=false;
}
export function audienceProjection(p,viewId){
 const v=p.views.find(v=>v.id===viewId);if(!v)throw Error('Select a story view first.');
 const order=new Map(v.cardIds.map((id,i)=>[id,i]));
 const restricted=statementSourceIds(p);
 const privateSources=new Set(p.sources.filter(s=>s.privateNoteId||s.gumshoeJobPrivate).map(s=>s.id));
 const visible=allCards(p).filter(c=>order.has(c.id)&&!c.private&&!c.attributes?.noteId&&!restricted.has(c.sourceId)&&!privateSources.has(c.sourceId)).sort((a,b)=>order.get(a.id)-order.get(b.id));
 const ids=new Set(visible.map(c=>c.id));
 const output=presenterProjection(v,visible[0],p.storyAppearance);
 return {title:p.title,viewId:v.id,viewTitle:v.presenter?(output.presenter.headline||(v.presenter.layout==='presenter'?'Presenter':visible.length?'Evidence image':'Evidence unavailable')):v.title,highlightId:ids.has(v.highlightId)?v.highlightId:null,reveal:!v.presenter&&v.reveal,transition:v.transition||'fade',frame:v.frame?clone(v.frame):null,
 ...presentationSettings(p,v,restricted),...output,cards:visible.map(c=>{const position=v.layout?.find(x=>x.id===c.id)||c;
 const sourceId=entityImageSourceId(c),source=sourceId&&p.sources.find(s=>s.id===sourceId);
 const imageAvailable=source?.kind==='image'&&!privateSources.has(sourceId)&&!restricted.has(sourceId);
 return {id:c.id,type:c.type,title:c.title,text:v.presenter?'':c.text,cardAppearance:effectiveCardAppearance(p,c),stackOrder:position.stackOrder??v.cardIds.indexOf(c.id),x:position.x,y:position.y,width:position.width,height:position.height,color:c.color,status:c.status,
 mediaKind:v.presenter?null:c.type==='audio'?'audio':c.attributes?.mediaKind==='video'?'video':null,mediaApproved:!v.presenter&&!!c.audienceMedia,mediaStart:Number(c.attributes?.audioStart)||0,mediaEnd:Number(c.attributes?.audioEnd)||300,
 ...(v.presenter?{imageAvailable}:{}),
 imageApproved:(v.presenter?v.presenter.format==='image'&&imageAvailable:c.type==='image')&&c.audienceImage===true,
 citations:c.citations.filter(ci=>!restricted.has(ci.sourceId)&&!privateSources.has(ci.sourceId)).map(ci=>({title:p.sources.find(s=>s.id===ci.sourceId)?.title||'Source',locator:ci.locator}))};}),
 ...(v.presenter?{connections:[],junctions:[]}:projectConnections(compositionConnections(p,v,{allowOptimization:!!v.optimizationCardIds?.every(id=>ids.has(id))}),ids))};
}
export function timeline(p,boardId){return allCards(p).filter(c=>(!boardId||c.boardId===boardId)&&!c.attributes?.archived&&c.type==='event').sort(compareEvents);}
export class History {
 constructor(){this.past=[];this.future=[];}
 snapshot({watsonChats,...project}){return clone(project);}
 restore(previous,current){if(current.watsonChats!==undefined)previous.watsonChats=current.watsonChats;return previous;}
 record(p){this.past.push(this.snapshot(p));if(this.past.length>80)this.past.shift();this.future=[];}
 undo(p){if(!this.past.length)return p;this.future.push(this.snapshot(p));return this.restore(this.past.pop(),p);}
 redo(p){if(!this.future.length)return p;this.past.push(this.snapshot(p));return this.restore(this.future.pop(),p);}
}
export function anchor(c,side){return side==='top'?{x:c.x+c.width/2,y:c.y}:side==='bottom'?{x:c.x+c.width/2,y:c.y+c.height}:side==='left'?{x:c.x,y:c.y+c.height/2}:{x:c.x+c.width,y:c.y+c.height/2};}
export function connectionPath(a,b,style='clean',bend=null){
 if(Array.isArray(bend)&&bend.length){const points=[a,...bend,b];return points.map((p,i)=>i?(style==='elbow'?' L '+p.x+' '+points[i-1].y:'')+' L '+p.x+' '+p.y:'M '+p.x+' '+p.y).join('');}
 if(bend)return 'M '+a.x+' '+a.y+' L '+bend.x+' '+bend.y+' L '+b.x+' '+b.y;
 if(style==='elbow'){const x=(a.x+b.x)/2;return 'M '+a.x+' '+a.y+' H '+x+' V '+b.y+' H '+b.x;}
 if(style==='clean'||style==='dashed'||style==='dotted')return 'M '+a.x+' '+a.y+' L '+b.x+' '+b.y;
 const offset=Math.max(45,Math.min(160,Math.abs(b.x-a.x)*.4));return 'M '+a.x+' '+a.y+' C '+(a.x+offset)+' '+a.y+', '+(b.x-offset)+' '+b.y+', '+b.x+' '+b.y;
}
