const {app,BrowserWindow,ipcMain,dialog,shell,Menu,nativeTheme,screen,nativeImage}=require('electron');
const {protocol}=require('electron');
const {VIDEO_LIMIT,mediaResponse}=require('./local-media.cjs');
protocol.registerSchemesAsPrivileged([{scheme:'holmes-media',privileges:{standard:true,secure:true,stream:true,supportFetchAPI:true,corsEnabled:true}}]);
const localMediaTokens=new Map();
const path=require('node:path'),fs=require('node:fs/promises'),{pathToFileURL}=require('node:url');
const {Store,atomicWrite}=require('./storage.cjs');
const {Drafts}=require('./drafts.cjs');
const {ProjectLocations,suggestedName}=require('./project-locations.cjs');const projectLocations=new ProjectLocations();
const legacyFileAutomation=()=>!!process.env.TH_TEST_DIR&&!process.env.TH_TEST_GUIDED_FILES;
const {CaseDeskCatalog,cleanThumbnail}=require('./case-desk.cjs');
const {runWatch}=require('./research-fetch.cjs');
const {youtubeTitles}=require('./youtube-titles.cjs');
handle('source:youtube-title',youtubeTitles());
const {importEvidenceFiles}=require('./evidence-import.cjs');
const {prepareAttachmentImage}=require('./attachment-image.cjs');
async function imageSize(file){
 try{
  if((await fs.stat(file)).size>50*1024*1024)return null;
  const image=nativeImage.createFromPath(file);
  if(!image.isEmpty())return image.getSize();
  const thumbnail=await nativeImage.createThumbnailFromPath(file,{width:360,height:360});
  return thumbnail.isEmpty()?null:thumbnail.getSize();
 }catch{return null;}
}

let evidenceImportBusy=false;
async function handleEvidenceImport(project,prepare){
 if(evidenceImportBusy)throw Error('An evidence import is already running.');evidenceImportBusy=true;
 try{(await core()).validateProject(project);const {items,imageOrigin}=await prepare();await drafts.ensure(project);current=project;const results=await importEvidenceFiles(store,project,items,{imageOrigin});const measured=new Map();
 for(const result of results)if(result.source?.kind==='image'){
  const id=result.source.id;
  if(!measured.has(id))measured.set(id,await store.assetPath(result.source).then(imageSize).catch(()=>null));
  result.imageSize=measured.get(id);
 }
 return {results,projectPath:store.dir,isDraft:drafts.isManaged()};}finally{evidenceImportBusy=false;}
}
handle('evidence:import',({project,items})=>handleEvidenceImport(project,()=>({items})));
handle('evidence:import-attachment-image',({project,...image})=>caseOperation(()=>handleEvidenceImport(project,async()=>{
 if(current?.id&&current.id!==project.id)throw Error('The investigation changed before the image import.');
 const {item,imageOrigin}=await prepareAttachmentImage(image);
 return {items:[item],imageOrigin};
})));
const {linkPreview}=require('./link-preview.cjs');
handle('evidence:link-preview',url=>linkPreview(url));
const {captureSourcePage}=require('./source-capture.cjs');
let sourceCapture;
handle('source:capture', async ({token,url,discover,origin,textOnly=false})=>{
 if(sourceCapture)throw Error('Another source page is being fetched.');
 if(typeof token!=='string'||token.length!==36||typeof url!=='string'||url.length>3000||
    typeof discover!=='boolean'||typeof textOnly!=='boolean'||(textOnly&&(discover||origin===undefined))||
    (origin!==undefined&&(typeof origin!=='string'||new URL(origin).origin!==origin)))throw Error('Invalid source capture.');
 const controller=new AbortController();
 sourceCapture={token,controller};
 try {
  return await captureSourcePage(url,{signal:controller.signal,discover,origin,textOnly,onExtract:()=>{if(editor&&!editor.isDestroyed())editor.webContents.send('source:capture-progress',{token});},decodeThumbnail:bytes=>{
   const image=nativeImage.createFromBuffer(bytes);
   if(image.isEmpty())return;
   const {width,height}=image.getSize();
   const scale=Math.min(1,320/Math.max(width,height));
   const resized=image.resize({width:Math.max(1,Math.round(width*scale)),height:Math.max(1,Math.round(height*scale)),quality:'good'});
   for(const quality of [80,65,50,35]){
    const data=resized.toJPEG(quality);
    if(data.length&&data.length<=32000)return 'data:image/jpeg;base64,'+data.toString('base64');
   }
  }});
 } finally {sourceCapture=null;}
});
handle('source:cancel-capture',token=>{if(sourceCapture?.token===token)sourceCapture.controller.abort();});
const {prepareMedia}=require('./prepared-media.cjs');
const {boundedRead,shutdownMediaRendering}=require('./presentation-media.cjs');
const {audienceHTML,writeAudienceFile}=require('./audience-export.cjs');
let researchBusy=false;const presentationOperations=new Set();
handle('research:open-url',async value=>{const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Invalid source URL.');const r=await dialog.showMessageBox(editor,{type:'question',message:'Open this research source in your browser?',detail:u.href,buttons:['Cancel','Open source'],defaultId:0,cancelId:0});if(r.response===1)await shell.openExternal(u.href);});
handle('research:run',async watch=>{if(researchBusy)throw Error('Another research check is running.');researchBusy=true;try{return await runWatch(watch);}finally{researchBusy=false;}});
const crypto=require('node:crypto');
const {validateRecording,mayCapture}=require('./audio-security.cjs');
let recordingGrant=null;
let linkGrants={};
function grantKey(id){return store.dir+'|'+id;}
async function writeGrants(){await atomicWrite(path.join(app.getPath('userData'),'linked-sources.json'),JSON.stringify(linkGrants));}
async function sourcePath(s){if(s.linked){const file=linkGrants[grantKey(s.id)];if(!file)throw Error('Linked file needs permission. Use Locate / relink file.');try{await fs.stat(file);}catch{throw Error('Linked file is missing. Use Locate / relink file.');}return file;}return store.assetPath(s);}

const store=new Store();let editor,audience,current,lastAudience,quitting=false,closePending=false,audienceRequest=0;
// Keep existing Case Desk data, drafts and linked-source permissions after the rename.
const profile=process.env.TH_TEST_USERDATA||path.join(app.getPath('appData'),'True Holmes');
app.setPath('userData',profile);
const watsonSoundtrack=require('./watson-soundtrack.cjs').watsonSoundtrack(profile);
handle('watson:soundtrack-get',()=>watsonSoundtrack.get());
handle('watson:soundtrack-choose',async()=>{
 const result=await dialog.showOpenDialog(editor,{title:'Choose a briefing soundtrack',properties:['openFile'],filters:[{name:'MP3 audio',extensions:['mp3']}]});
 return result.canceled||!result.filePaths[0]?null:watsonSoundtrack.set(result.filePaths[0]);
});
handle('watson:soundtrack-remove',()=>watsonSoundtrack.remove());
const gumshoeConnections=require('./gumshoe-connections.cjs').gumshoeConnections(profile,require('electron').safeStorage);
let gumshoeJob,gumshoeJobKind;
let sourceExtractionRequestId;
const gumshoeClips=new Map();
const gumshoeBriefingClips=new Map();
let briefingClipBytes=0,briefingExport=null,briefingExportEpoch=0;
function clearBriefingClips(){gumshoeBriefingClips.clear();briefingClipBytes=0;}
let gumshoeVoiceRequest;
handle('gumshoe:voice-list',async()=>{
 const {key}=await gumshoeConnections.get('elevenlabs');
 return (await import('./gumshoe-voice.mjs')).listGumshoeVoices(key);
});
handle('gumshoe:voice-generate',async input=>{
 if(gumshoeVoiceRequest)throw Error('Wait for the current voice request.');
 const caseId=current?.id;
 const caseDirectory=store.dir,caseEpoch=briefingExportEpoch;
 if(!caseId||input?.caseId!==caseId)throw Error('Open the investigation first.');
 const controller=new AbortController();
 const request={id:input.requestId,controller};
 gumshoeVoiceRequest=request;
 try{
  const {key}=await gumshoeConnections.get('elevenlabs');
  controller.signal.throwIfAborted();
  const {bytes,text}=await (await import('./gumshoe-voice.mjs')).generateGumshoeSpeech(key,input,controller.signal);
  controller.signal.throwIfAborted();
  if(current?.id!==caseId)throw Error('The investigation changed.');
  let token=null;
  if(!input.preview&&input.transient&&input.briefing===true){
   if(caseDirectory!==store.dir||caseEpoch!==briefingExportEpoch)throw Error('The investigation changed.');
   const {maxBriefingClips,maxBriefingClipBytes}=await import('./watson-briefing-export.mjs');
   controller.signal.throwIfAborted();
   if(current?.id!==caseId||caseDirectory!==store.dir||caseEpoch!==briefingExportEpoch)throw Error('The investigation changed.');
   for(const [id,clip] of gumshoeBriefingClips){
    if(clip.caseId!==caseId||clip.caseDirectory!==caseDirectory||clip.caseEpoch!==caseEpoch){
     briefingClipBytes-=clip.bytes.length;gumshoeBriefingClips.delete(id);
    }
   }
   while(gumshoeBriefingClips.size&&(gumshoeBriefingClips.size>=maxBriefingClips||briefingClipBytes+bytes.length>maxBriefingClipBytes)){
    const id=gumshoeBriefingClips.keys().next().value;
    briefingClipBytes-=gumshoeBriefingClips.get(id).bytes.length;gumshoeBriefingClips.delete(id);
   }
   token=crypto.randomUUID();
   gumshoeBriefingClips.set(token,{caseId,caseDirectory,caseEpoch,voice:input.voice,bytes,text});
   briefingClipBytes+=bytes.length;
  }else if(!input.preview&&!input.transient){
   token=crypto.randomUUID();
   for(const [id,clip] of gumshoeClips)if(clip.caseId!==caseId)gumshoeClips.delete(id);
   if(gumshoeClips.size>=8)gumshoeClips.delete(gumshoeClips.keys().next().value);
   gumshoeClips.set(token,{caseId,bytes,text});
  }
  return {token,audio:bytes.toString('base64'),text};
 }finally{if(gumshoeVoiceRequest===request)gumshoeVoiceRequest=null;}
});
handle('gumshoe:voice-cancel',id=>{
 if(typeof id==='string'&&gumshoeVoiceRequest?.id===id){
  gumshoeVoiceRequest.controller.abort();
  gumshoeVoiceRequest=null;
 }
});
function gumshoeClip(token){
 const clip=gumshoeClips.get(token);
 if(!clip||!current||clip.caseId!==current.id)throw Error('This clip is no longer available. Play the answer again.');
 return clip;
}
handle('gumshoe:voice-export',async token=>{
 const clip=gumshoeClip(token);
 const result=await dialog.showSaveDialog(editor,{title:'Export Watson audio',defaultPath:'Watson briefing.mp3',filters:[{name:'MP3 audio',extensions:['mp3']}]});
 if(result.canceled||!result.filePath)return false;
 if(gumshoeClip(token)!==clip)throw Error('The investigation changed.');
 await atomicWrite(result.filePath,clip.bytes);
 return true;
});
handle('watson:briefing-export',async raw=>{
 if(briefingExport)throw Error('Wait for the current briefing download.');
 const controller=new AbortController();
 briefingExport=controller;
 let signal=controller.signal;
 const caseEpoch=briefingExportEpoch,caseDirectory=store.dir;
 try{
  const {readBriefingExportRequest,briefingSaveOptions,requireBriefingExtension,verifyNarrationClips,
   prepareBriefingAudio,offlineBriefingHTML}=await import('./watson-briefing-export.mjs');
  const input=readBriefingExportRequest(raw);
  const assertCase=()=>{
   signal.throwIfAborted();
   if(current?.id!==input.caseId||store.dir!==caseDirectory||briefingExportEpoch!==caseEpoch)throw Error('The investigation changed.');
  };
  assertCase();
  const clips=input.voiceTokens?.map(token=>{
   const clip=gumshoeBriefingClips.get(token);
   if(!clip||clip.caseId!==input.caseId||clip.caseDirectory!==caseDirectory||clip.caseEpoch!==caseEpoch){
    throw Error('Narration is no longer ready. Play the complete briefing again.');
   }
   return clip;
  });
  if(clips)verifyNarrationClips(input.briefing,clips);
  let soundtrackURL;
  if(input.includeSoundtrack){
   const music=await watsonSoundtrack.get();
   assertCase();
   if(!music)throw Error('Choose a soundtrack in Watson settings before including it.');
   const consent=await dialog.showMessageBox(editor,{type:'question',message:'Include the shared soundtrack in this private HTML file?',
    detail:music.name,buttons:['Cancel','Include soundtrack'],defaultId:0,cancelId:0});
   if(consent.response!==1)return null;
   soundtrackURL=music.url;
   assertCase();
  }
  const target=await dialog.showSaveDialog(editor,briefingSaveOptions(input.briefing,input.format));
  if(target.canceled||!target.filePath)return null;
  assertCase();
  signal=AbortSignal.any([controller.signal,AbortSignal.timeout(90000)]);
  const destination=requireBriefingExtension(target.filePath,input.format);
  const narration=clips?await prepareBriefingAudio(input.briefing,clips,{signal,mp3:input.format!=='vtt'}):null;
  const soundtrack=soundtrackURL?await watsonSoundtrack.readForExport(soundtrackURL):null;
  const bytes=input.format==='vtt'?narration.captions:input.format==='mp3'?narration.audio:offlineBriefingHTML(input.briefing,narration,soundtrack);
  assertCase();
  await writeAudienceFile(destination,bytes,signal,0o600);
  return {path:destination};
 }catch(error){
  if(signal.aborted)throw Error('Briefing download cancelled.');
  throw error;
 }finally{
  if(briefingExport===controller)briefingExport=null;
 }
});
handle('gumshoe:voice-save',async ({token,project})=>{
 const clip=gumshoeClip(token);
 if(project?.id!==clip.caseId)throw Error('Return to the clip’s investigation.');
 (await core()).validateProject(project);
 const temporary=path.join(app.getPath('userData'),'gumshoe-'+crypto.randomUUID()+'.mp3');
 try{
  await fs.writeFile(temporary,clip.bytes,{flag:'wx'});
  await drafts.ensure(project);
  if(current?.id!==clip.caseId)throw Error('The investigation changed.');
  const result=await store.importFile(temporary);
  return {...result,text:clip.text,projectPath:store.dir,isDraft:drafts.isManaged()};
 }finally{await fs.unlink(temporary).catch(()=>{});}
});
handle('gumshoe:connections',()=>gumshoeConnections.list());
handle('gumshoe:save',input=>gumshoeConnections.save(input));
handle('gumshoe:models',async port=>{
 try{return await (await import('./gumshoe-model.mjs')).localModels(port);}
 catch{throw Error('Could not list local Ollama models. Check that Ollama is running.');}
});
handle('gumshoe:test',async provider=>{
 try{
  const {settings,key}=await gumshoeConnections.get(provider);
  const {z}=await import('zod');
  const result=await (await import('./gumshoe-model.mjs')).runModel(settings,key,{
   system:'Return a structured response.',prompt:'Set the value of ready to true.',schema:z.object({ready:z.boolean()}),signal:AbortSignal.timeout(20000),
  });
  if(!result.ready)throw Error();
  return true;
 }catch{throw Error('Connection test failed. Check your key, model access, and provider availability.');}
});
handle('gumshoe:cancel',()=>{if(gumshoeJobKind==='assistant')gumshoeJob?.abort();});
handle('gumshoe:briefing-cancel',requestId=>{
 if(gumshoeJobKind==='briefing:'+requestId)gumshoeJob?.abort();
});
handle('gumshoe:briefing-generate',async (input,id)=>{
 const caseId=current?.id;
 if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid briefing request.');
 if(gumshoeJob)throw Error('Wait for the current Watson or Research run to finish.');
 const controller=new AbortController();gumshoeJob=controller;gumshoeJobKind='briefing:'+id;
 try{
  const {generateBriefing}=await import('./gumshoe-briefing.mjs');
  const result=await generateBriefing(input,gumshoeConnections,controller.signal);
  controller.signal.throwIfAborted();
  if(current?.id!==caseId)throw Error('The investigation changed.');
  return result;
 }finally{gumshoeJob=gumshoeJobKind=null;}
});
handle('gumshoe:jobs-cancel',()=>{if(gumshoeJobKind==='research')gumshoeJob?.abort();});
handle('gumshoe:extract-source-cancel',requestId=>{
 if(gumshoeJobKind==='source-extraction'&&sourceExtractionRequestId===requestId)gumshoeJob?.abort();
});
handle('gumshoe:extract-source',async (input,requestId)=>{
 const caseId=current?.id;
 if(!caseId)throw Error('Open an investigation before extracting source items.');
 if(typeof requestId!=='string'||!/^[a-f0-9-]{36}$/.test(requestId))throw Error('Invalid source extraction request.');
 if(gumshoeJob)throw Error('Wait for the current Watson or Research run to finish.');
 const controller=new AbortController();gumshoeJob=controller;gumshoeJobKind='source-extraction';
 sourceExtractionRequestId=requestId;
 try{
  const {extractSourceItems}=await import('./gumshoe-source-extraction.mjs');
  const result=await extractSourceItems(input,gumshoeConnections,controller.signal);
  if(current?.id!==caseId)throw Error('The investigation changed.');
  return result;
 }catch(error){
  if(controller.signal.aborted)throw Error('Source extraction cancelled.');
  if(current?.id!==caseId)throw Error('The investigation changed.');
  const {GumshoeModelError}=await import('./gumshoe-model.mjs');
  if(error instanceof GumshoeModelError)throw Error(error.message);
  throw Error('Watson could not extract items. Check the selected model and source text, then try again.');
 }finally{gumshoeJob=gumshoeJobKind=sourceExtractionRequestId=null;}
});
handle('gumshoe:search-preview',async input=>{
 try {
  return await (await import('./gumshoe-search.mjs')).searchWatson(input,gumshoeConnections,AbortSignal.timeout(20000));
 } catch { throw Error('Search failed. Check the search settings and provider connection.'); }
});
handle('gumshoe:jobs-run',async input=>{
 if(gumshoeJob)throw Error('Watson is already working.');
 const jobProject=current;
 const jobDirectory=store.dir;
 const jobCaseEpoch=briefingExportEpoch;
 const bound=Boolean(input?.jobId||input?.sourceRules||(Array.isArray(input?.resources)&&input.resources.some(entry=>entry?.kind==='source')));
 if(bound){
  const saved=jobProject?.gumshoeJobs?.jobs.find(job=>job.id===input.jobId);
  const resources=Array.isArray(input.resources)&&input.resources;
  if(!saved||input.caseId!==jobProject.id||!resources||resources.length!==saved.resources.length||
     resources.some((entry,index)=>['id','kind','value','capture','title'].some(key=>entry?.[key]!==saved.resources[index][key]))||
     JSON.stringify(input.sourceRules??null)!==JSON.stringify(saved.sourceRules??null)||
     JSON.stringify(input.discovery??null)!==JSON.stringify(saved.discovery??null)){
   throw Error('Save the current job before applying its source rules.');
  }
 }
 const controller=new AbortController();gumshoeJob=controller;gumshoeJobKind='research';
 const sender=editor.webContents;
 try{
  const {runGumshoeJob}=await import('./gumshoe-jobs.mjs');
  controller.signal.throwIfAborted();
  const result=await runGumshoeJob(input,gumshoeConnections,controller.signal,status=>{
   if(!sender.isDestroyed()&&!controller.signal.aborted)sender.send('gumshoe:jobs-progress',status);
  },{project:jobProject});
  if(bound&&(current?.id!==jobProject.id||store.dir!==jobDirectory||briefingExportEpoch!==jobCaseEpoch||controller.signal.aborted))throw Error('The investigation changed.');
  return result;
 }catch{throw Error(controller.signal.aborted?'The job was cancelled.':'The job could not run. Check its configuration and try again.');}
 finally{gumshoeJob=gumshoeJobKind=null;}
});
handle('gumshoe:run',async input=>{
 if(gumshoeJob)throw Error('An investigation is already running.');
 const controller=new AbortController();gumshoeJob=controller;gumshoeJobKind='assistant';
 const sender=editor.webContents;
 let phase;
 try{
  return await (await import('./gumshoe-run.mjs')).investigate(input,gumshoeConnections,controller.signal,(stage,detail)=>{
   if(stage!=='answer'&&stage!=='usage')phase=stage;
   if(!sender.isDestroyed()&&!controller.signal.aborted)sender.send('gumshoe:progress',{stage,...detail});
  });
 }catch(error){
  if(controller.signal.aborted)throw Error('Investigation cancelled.');
  const {GumshoeModelError}=await import('./gumshoe-model.mjs');
  if(error instanceof GumshoeModelError){
   const stage=input?.mode!=='chat'&&{draft:'Draft findings',check:'Check citations',organize:'Organize board'}[phase];
   throw Error(stage?stage+' · '+error.message:error.message);
  }
  throw Error('Watson could not complete the run. Check the connection and whether your sources contain readable text.');
 }finally{gumshoeJob=gumshoeJobKind=null;}
});
const drafts=new Drafts(store,profile),caseDesk=new CaseDeskCatalog(profile,{thumbnail:safeCaseThumbnail});
function safeCaseThumbnail(value){const checked=cleanThumbnail(value);if(!checked)return null;try{let image=nativeImage.createFromDataURL(checked);if(image.isEmpty())return null;const size=image.getSize();if(size.width>800||size.height>450)return null;let result='data:image/png;base64,'+image.toPNG().toString('base64');if(result.length>500000){image=image.resize({width:360,height:190,quality:'good'});result='data:image/png;base64,'+image.toPNG().toString('base64');}return cleanThumbnail(result);}catch{return null;}}
const core=()=>import(pathToFileURL(path.join(__dirname,'../src/core.mjs')).href);
function secureWindow(file,preload,options={}){
 const w=new BrowserWindow({width:1500,height:960,minWidth:1050,minHeight:700,backgroundColor:'#f5f4ef',show:false,...options,webPreferences:{preload:path.join(__dirname,preload),contextIsolation:true,nodeIntegration:false,sandbox:true,webSecurity:true}});
 w.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 w.webContents.on('will-navigate',e=>e.preventDefault());
 w.once('ready-to-show',()=>w.show());w.loadFile(path.join(__dirname,'../src',file));return w;
}
function handle(name,fn){ipcMain.handle(name,async(event,...args)=>{
 if(cleanupBusy&&!['media:cleanup-purge','source:read','source:info'].includes(name))throw Error('Finish media cleanup before changing the project.');
 if(!editor||event.sender.id!==editor.webContents.id||event.senderFrame!==editor.webContents.mainFrame)throw Error('Operation not permitted.');
 let operation;try{operation=Promise.resolve().then(()=>fn(...args));if(['audience:prepare','audience:show','audience:export','watson:briefing-export'].includes(name))presentationOperations.add(operation);return await operation;}catch(e){throw Error(e.message||'Operation failed.');}finally{if(operation)presentationOperations.delete(operation);}
});}
async function chooseDirectory(title){if(legacyFileAutomation())return process.env.TH_TEST_DIR;const r=await dialog.showOpenDialog(editor,{title,properties:['openDirectory','createDirectory']});return r.canceled?null:r.filePaths[0];}
async function setupProject(p,dir){
 const existing=await fs.stat(path.join(dir,'project.json')).catch(()=>null);if(existing)throw Error('This folder already contains a project. Use Open project.');
 (await core()).validateProject(p);await store.attach(dir,p.id);await store.save(p);current=p;await drafts.clear();await rememberDesk(p,dir,{opened:true});return {project:p,path:dir};
}
handle('project:new',async p=>{const dir=await chooseDirectory('Choose an empty project folder');if(!dir)return null;return setupProject(p,dir);});
async function rememberDesk(project,dir,options={}){try{return await caseDesk.remember(project,dir,{...options,isDraft:path.dirname(dir)===drafts.root});}catch(e){caseDesk.problem='Case Desk could not update its local history. '+e.message;return null;}}
async function adoptStore(next){if(next===store)return;await store.release();Object.assign(store,{dir:next.dir,lock:next.lock,projectId:next.projectId,fingerprint:next.fingerprint,queue:next.queue});next.lock=null;}
async function readCaseProject(dir,recovery=false,signal){const bytes=await boundedRead(path.join(dir,recovery?'recovery.json':'project.json'),20*1024*1024,signal);if(signal?.aborted)throw Error('Project read cancelled.');const result=(await core()).migrateProject(JSON.parse(bytes.toString('utf8')));if(signal?.aborted)throw Error('Project read cancelled.');return result;}
async function readDeskProject(dir,signal){try{return await readCaseProject(dir,false,signal);}catch(e){if(signal?.aborted)throw e;const recovered=await readCaseProject(dir,true,signal);Object.defineProperty(recovered,'_draftRecovered',{value:true});return recovered;}}
async function openProjectDirectory(dir,{expectedProjectId=null,automatic=false,bounded=false}={}){
 dir=path.resolve(dir);const read=recovery=>bounded?caseDesk.nativeRead('project-read:'+dir+':'+recovery,signal=>readCaseProject(dir,recovery,signal),{milliseconds:3000,foreground:true}):store.load(dir,recovery);let project,recovered=false;try{project=await read(false);}catch(e){if(automatic)throw Error('The last investigation could not be reopened. Use Locate folder, Resume, or Open project. '+e.message);if(e.message.includes('taking too long'))throw e;if(process.env.TH_TEST_DIR)project=await read(true);else{const result=await dialog.showMessageBox(editor,{type:'warning',message:'The current project could not be opened.',detail:e.message+' Restore the previous saved state?',buttons:['Cancel','Use recovery copy'],defaultId:0,cancelId:0});if(result.response!==1)return null;project=await read(true);}recovered=true;}
 if(expectedProjectId&&project.id!==expectedProjectId)throw Error('This folder contains a different investigation. Locate the original project or use Open project to add this one.');
 const prepare=async signal=>{const next=store.dir===dir?store:new Store();try{if(next!==store)await next.attach(dir,project.id);if(signal?.aborted)throw Error('Project open cancelled.');next.projectId=project.id;const bytes=await boundedRead(path.join(dir,'project.json'),20*1024*1024,signal).catch(e=>{if(e.code==='ENOENT')return null;throw e;});if(signal?.aborted)throw Error('Project open cancelled.');next.fingerprint=bytes?crypto.createHash('sha256').update(bytes).digest('hex'):null;if(recovered)await next.save(project,{force:true});if(signal?.aborted)throw Error('Project open cancelled.');return next;}catch(e){if(next!==store)await next.release();throw e;}};
 const next=bounded?await caseDesk.nativeRead('project-attach:'+dir,prepare,{milliseconds:5000,foreground:true}):await prepare();await adoptStore(next);
 current=project;if(!drafts.isManaged())await drafts.clear();const previous=(await caseDesk.read()).recents.find(e=>path.resolve(e.path).toLowerCase()===dir.toLowerCase());await rememberDesk(project,dir,{opened:true});return {project,path:dir,isDraft:drafts.isManaged(),workspace:previous?.workspace||null};
}
handle('project:open',async()=>{const dir=await chooseDirectory('Open a Lazarus PI project folder');return dir?openProjectDirectory(dir):null;});
handle('project:resume-draft',async()=>{if(store.dir&&!drafts.isManaged())return null;const result=await drafts.resume();if(result)current=result.project;return result;});
handle('project:file-options',()=>({legacyAutomation:legacyFileAutomation()}));
handle('project:default-location',async title=>{const parent=path.join(app.getPath('documents'),'Lazarus PI');await fs.mkdir(parent,{recursive:true});return {...projectLocations.grant(parent),name:suggestedName(title)};});
handle('project:choose-location',async()=>{const selected=await dialog.showOpenDialog(editor,{title:'Choose where to create the investigation folder',properties:['openDirectory','createDirectory']});return selected.canceled?null:projectLocations.grant(selected.filePaths[0]);});
handle('project:save-destination',(token,name)=>projectLocations.target(token,name));
handle('project:show-folder',async()=>{if(!store.dir)throw Error('Save the investigation first.');const error=await shell.openPath(store.dir);if(error)throw Error(error);});
handle('project:save-as',async(p,options)=>{(await core()).validateProject(p);const dir=options?await projectLocations.create(options.locationToken,options.name):await chooseDirectory('Save your investigation in a project folder');if(!dir)return null;const previous=store.dir;const r=await drafts.saveAs(dir,p);for(const s of p.sources.filter(s=>s.linked)){const old=linkGrants[previous+'|'+s.id];if(old)linkGrants[grantKey(s.id)]=old;}await writeGrants();current=p;await caseDesk.transferDraft(previous,r.path,p).catch(e=>caseDesk.problem=e.message);return r;});
let cleanupReview=null,cleanupBusy=false;
function cleanupLinks(){return {linkedPaths:Object.entries(linkGrants).filter(([key])=>key.startsWith(store.dir+'|')).map(([,file])=>file),unresolvedLinked:current.sources.some(s=>s.linked&&!linkGrants[grantKey(s.id)])};}
handle('media:cleanup-preview',async()=>{if(!current)throw Error('Open a project first.');const review=await require('./media-cleanup.cjs').previewCleanup(store,current,cleanupLinks());cleanupReview=review;return {token:review.token,files:review.files,warnings:review.warnings};});
handle('media:cleanup-purge',async({token,assets}={})=>{
 if(cleanupBusy||evidenceImportBusy||recordingGrant||presentationOperations.size)throw Error('Finish recording, importing or presenting before media cleanup.');if(!cleanupReview||token!==cleanupReview.token||!Array.isArray(assets)||!assets.length)throw Error('Review unused media before purging.');
 cleanupBusy=true;try{const review=cleanupReview,identity=current,dir=store.dir,chosen=review.files.filter(f=>assets.includes(f.asset));if(chosen.length!==assets.length)throw Error('Invalid cleanup selection.');
 const approval=await dialog.showMessageBox(editor,{type:'warning',message:'Permanently purge '+chosen.length+' unused copied media file(s)?',detail:'This removes the selected copied files from this project. Linked originals stay untouched. This cannot be undone. Undo history and the previous recovery snapshot will be replaced with the cleaned project.',buttons:['Cancel','Purge files'],defaultId:0,cancelId:0,noLink:true});
 if(approval.response!==1)return null;if(current!==identity||store.dir!==dir)throw Error('Project changed. Review unused media again.');
 const result=await require('./media-cleanup.cjs').purgeCleanup(store,current,review,assets,cleanupLinks());current=result.project;cleanupReview=null;localMediaTokens.clear();await rememberDesk(current,store.dir);return result;
 }finally{cleanupBusy=false;}
});
handle('project:save',async p=>{(await core()).validateProject(p);await store.save(p);current=p;await rememberDesk(p,store.dir);return {path:store.dir,isDraft:drafts.isManaged(),savedAt:new Date().toISOString()};});
handle('project:recover',async()=>{
 if(!store.dir)throw Error('Open a project first.');
 if(!process.env.TH_TEST_DIR){const r=await dialog.showMessageBox(editor,{type:'warning',buttons:['Cancel','Restore previous save'],defaultId:0,cancelId:0,message:'Restore the previous saved state?',detail:'Current changes will be replaced. The current saved state will become the new recovery copy.'});if(r.response!==1)return null;}
 const p=await store.load(store.dir,true);await store.save(p,{force:true});current=p;return {project:p,path:store.dir,isDraft:drafts.isManaged()};
});
const sourceExtensions={image:['png','jpg','jpeg','webp','gif'],audio:['mp3','wav','ogg','m4a'],video:['mp4','webm','mov']};
function allowedExtensions(kind){return sourceExtensions[kind]||['png','jpg','jpeg','webp','gif','mp3','wav','ogg','m4a','mp4','webm','mov','pdf','txt'];}
function checkFileKind(file,kind){if(!allowedExtensions(kind).includes(path.extname(file).slice(1).toLowerCase()))throw Error('Choose a supported '+(kind||'source')+' file.');}
handle('source:import',async(options={})=>{
 (await core()).validateProject(options.project);
 let file=process.env.TH_TEST_ASSET;
 if(!file){const r=await dialog.showOpenDialog(editor,{title:'Copy a source into this project',properties:['openFile'],filters:[{name:options.kind==='image'?'Images':options.kind==='audio'?'Audio recordings':'Supported sources',extensions:allowedExtensions(options.kind)}]});if(r.canceled)return null;file=r.filePaths[0];}
 checkFileKind(file,options.kind);const largeReplacement=options.forReplacement===true&&['.mp4','.webm','.mov'].includes(path.extname(file).toLowerCase())&&(await fs.stat(file)).size>50*1024*1024;if(!largeReplacement&&(await fs.stat(file)).size>50*1024*1024)throw Error('Alpha import limit: 50 MB per file.');await drafts.ensure(options.project);current=options.project;
 if(largeReplacement){const result=(await importEvidenceFiles(store,current,[{name:path.basename(file),path:file}]))[0];if(result.error)throw Error(result.error);return {id:crypto.randomUUID(),name:path.basename(file),asset:result.source.asset,kind:result.source.kind,projectPath:store.dir,isDraft:drafts.isManaged()};}
 const imported=await store.importFile(file);
 return {...imported,projectPath:store.dir,isDraft:drafts.isManaged(),...(imported.kind==='image'?{imageSize:await store.assetPath(imported).then(imageSize).catch(()=>null)}:{})};
});
async function linkFile(sourceId,options={}){
 let file=process.env.TH_TEST_ASSET;
 if(!file){const r=await dialog.showOpenDialog(editor,{title:'Link a local source file',properties:['openFile'],filters:[{name:'Sources',extensions:['png','jpg','jpeg','webp','gif','mp3','wav','ogg','m4a','mp4','webm','mov','pdf','txt']}]});if(r.canceled)return null;file=r.filePaths[0];}
 const expected=sourceId?current?.sources.find(s=>s.id===sourceId)?.kind:options.kind;checkFileKind(file,['image','audio','video'].includes(expected)?expected:undefined);
 if(!sourceId){(await core()).validateProject(options.project);await drafts.ensure(options.project);current=options.project;}
 const ext=path.extname(file).toLowerCase();
 const id=sourceId||crypto.randomUUID();linkGrants[grantKey(id)]=await fs.realpath(file);await writeGrants();
 return {id,name:path.basename(file),linked:true,projectPath:store.dir,isDraft:drafts.isManaged(),kind:['.png','.jpg','.jpeg','.webp','.gif'].includes(ext)?'image':['.mp3','.wav','.ogg','.m4a'].includes(ext)?'audio':['.mp4','.webm','.mov'].includes(ext)?'video':'document'};
}
handle('source:link',options=>linkFile(null,options));
handle('source:relink',async id=>{const s=current?.sources.find(s=>s.id===id&&s.linked);if(!s)throw Error('Linked source not found.');return linkFile(id);});
handle('clipboard:write',value=>{if(typeof value!=='string'||value.length>10000)throw Error('Invalid clipboard text.');require('electron').clipboard.writeText(value);return true;});
handle('source:image-size',async id=>{const source=current?.sources.find(item=>item.id===id&&item.kind==='image');return source?imageSize(await sourcePath(source)):null;});
handle('source:info',async id=>{const source=current?.sources.find(s=>s.id===id);if(!source)throw Error('Source unavailable.');if(!source.asset&&!source.linked)return {available:true};try{const file=await sourcePath(source),stat=await fs.stat(file);return {available:stat.isFile(),bytes:stat.size,modifiedAt:stat.mtime.toISOString()};}catch(e){return {available:false,error:e.message};}});
handle('source:read',async id=>{
 const s=current?.sources.find(s=>s.id===id);if(!s||(!s.asset&&!s.linked))return null;
 if(!['image','audio','video'].includes(s.kind))return null;
 const file=await sourcePath(s),stat=await fs.stat(file);if(s.kind==='video'&&stat.size>50*1024*1024){if(stat.size>VIDEO_LIMIT)throw Error('Local video preview exceeds 2 GB.');const key=current.id+'|'+s.id;let token=[...localMediaTokens].find(([,v])=>v.key===key)?.[0];if(!token){token=crypto.randomUUID();if(localMediaTokens.size>=5000)localMediaTokens.delete(localMediaTokens.keys().next().value);localMediaTokens.set(token,{key,projectId:current.id,sourceId:s.id});}return 'holmes-media://asset/'+token;}if(stat.size>50*1024*1024)throw Error('Preview exceeds 50 MB.');
 const ext=path.extname(file).toLowerCase();const types={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.gif':'image/gif','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.m4a':'audio/mp4','.mp4':'video/mp4','.webm':'video/webm','.mov':'video/quicktime'};
 if(!types[ext])throw Error('Unsupported preview.');
 return 'data:'+types[ext]+';base64,'+(await boundedRead(file)).toString('base64');
});
handle('source:document',async id=>{
 const source=current?.sources.find(s=>s.id===id);if(!source||source.kind!=='document')throw Error('Document source not found.');
 const file=await sourcePath(source),stat=await fs.stat(file);if(stat.size>20*1024*1024)throw Error('Document preview limit: 20 MB.');
 const ext=path.extname(file).toLowerCase();
 if(ext==='.txt'){if(stat.size>2*1024*1024)throw Error('Text preview limit: 2 MB.');return {format:'text',text:(await boundedRead(file,2*1024*1024)).toString('utf8')};}
 if(ext==='.pdf'){const data=await boundedRead(file,20*1024*1024);if(!data.subarray(0,5).equals(Buffer.from('%PDF-')))throw Error('This file is not a PDF.');return {format:'pdf',data:data.toString('base64')};}
 throw Error('Only PDF and plain-text documents can be previewed.');
});
handle('audio:begin-recording',async(options={})=>{
 if(recordingGrant?.saveUntil<Date.now())recordingGrant=null;
 if(recordingGrant)throw Error('Finish or cancel the current recording first.');
 const result=await dialog.showMessageBox(editor,{type:'question',title:'Microphone recording',message:'Allow microphone access for this recording?',detail:options.purpose==='note'?'Only the microphone is captured. Voice notes are private and save locally when you stop. Cancel discards an active recording. Recording stops after five minutes. Camera and screen capture stay disabled.':'Only the microphone is captured. Audio stays local. Recording stops after five minutes. You can review or discard it before saving. Camera and screen capture stay disabled.',buttons:['Cancel','Allow microphone'],defaultId:0,cancelId:0});
 if(result.response!==1)return null;
 recordingGrant={token:crypto.randomUUID(),captureUntil:Date.now()+30000,saveUntil:Date.now()+360000};return {token:recordingGrant.token};
});
handle('audio:recording-started',token=>{if(recordingGrant?.token!==token)throw Error('Recording grant is unavailable.');recordingGrant.captureUntil=0;return true;});
handle('audio:cancel-recording',token=>{if(recordingGrant?.token===token)recordingGrant=null;return true;});
handle('audio:save-recording',async options=>{
 if(!recordingGrant||options.token!==recordingGrant.token||recordingGrant.saveUntil<Date.now())throw Error('Recording permission expired. Start a new recording.');
 const {buffer,duration}=validateRecording(options.data);(await core()).validateProject(options.project);
 const temporary=path.join(app.getPath('userData'),'recording-'+crypto.randomUUID()+'.wav');
 try{await fs.writeFile(temporary,buffer,{flag:'wx'});await drafts.ensure(options.project);current=options.project;const asset=await store.importFile(temporary);recordingGrant=null;return {...asset,name:typeof options.title==='string'?options.title.slice(0,200):'Microphone recording',duration,projectPath:store.dir,isDraft:drafts.isManaged()};}finally{await fs.unlink(temporary).catch(()=>{});}
});
handle('audio:import-transcript',async id=>{
 if(!current?.sources.some(s=>s.id===id&&s.kind==='audio'))throw Error('Choose an audio source first.');
 const result=await dialog.showOpenDialog(editor,{title:'Import a local transcript',properties:['openFile'],filters:[{name:'Transcript text or captions',extensions:['txt','srt','vtt']}]});if(result.canceled)return null;
 const file=result.filePaths[0];if(!/\.(txt|srt|vtt)$/i.test(file)||(await fs.stat(file)).size>2*1024*1024)throw Error('Choose a TXT, SRT or VTT transcript under 2 MB.');
 const text=await fs.readFile(file,'utf8');if(text.length>500000)throw Error('Transcript limit: 500,000 characters.');return {name:path.basename(file),text};
});
handle('source:approve-audio',async id=>{const source=current?.sources.find(s=>s.id===id&&s.kind==='audio');if(!source)throw Error('Choose an audio source first.');if(source.privateNoteId)throw Error('Private note recordings cannot be approved for presentation.');const file=await sourcePath(source);if((await fs.stat(file)).size>50*1024*1024)throw Error('Audio exceeds 50 MB.');return {hash:crypto.createHash('sha256').update(await boundedRead(file)).digest('hex')};});
handle('source:approve-image',async id=>{const source=current?.sources.find(s=>s.id===id&&s.kind==='image');if(!source)throw Error('Select an image source first.');const file=await sourcePath(source),stat=await fs.stat(file);if(stat.size>20*1024*1024)throw Error('Audience image limit: 20 MB.');return {hash:crypto.createHash('sha256').update(await boundedRead(file)).digest('hex')};});
handle('source:approve-media',async id=>{const source=current?.sources.find(s=>s.id===id&&['audio','video'].includes(s.kind));if(!source)throw Error('Attach a playable audio/video source first.');if(source.privateNoteId)throw Error('Private note recordings cannot be approved for presentation.');if(current.evidence.some(e=>e.sourceId===id&&e.private))throw Error('This source is attached to private research.');const file=await sourcePath(source),stat=await fs.stat(file);if(stat.size>50*1024*1024)throw Error('Audience source limit: 50 MB.');return {hash:crypto.createHash('sha256').update(await boundedRead(file)).digest('hex')};});
const imageCache=new Map();
async function preparedView(project,viewId,{signal}={}){
 (await core()).validateProject(project);const projection=(await core()).audienceProjection(project,viewId);
 for(const target of projection.cards.filter(c=>c.imageApproved)){
 const placement=project.cards.find(c=>c.id===target.id),evidence=project.evidence.find(e=>e.id===placement.evidenceId);
 const {entityImageSourceId}=await import('../src/entity-images.mjs');
 const source=project.sources.find(s=>s.id===entityImageSourceId(evidence));
 try{
 if(!source||source.kind!=='image')throw Error('No image source attached.');
 const file=await sourcePath(source),stat=await fs.stat(file);
 if(!/\.(png|jpe?g|webp|gif)$/i.test(file)||stat.size>20*1024*1024)throw Error('Image is not supported or exceeds 20 MB.');
 const hash=crypto.createHash('sha256').update(await boundedRead(file)).digest('hex');if(hash!==evidence.audienceImageHash)throw Error('Image content changed; approve the current image again.');
 const key=hash;
 let png=imageCache.get(key);
 if(!png){const thumbnail=await nativeImage.createThumbnailFromPath(file,{width:1600,height:1200});if(thumbnail.isEmpty())throw Error('Image unavailable.');if(crypto.createHash('sha256').update(await boundedRead(file)).digest('hex')!==hash)throw Error('Image changed while preparing.');png='data:image/png;base64,'+thumbnail.toPNG().toString('base64');if(imageCache.size>=20)imageCache.delete(imageCache.keys().next().value);imageCache.set(key,png);}
 target.image=png;
 }catch{target.imageApproved=false;target.imageError='Image unavailable or changed. Check and reapprove the source in Research.';}
 }
 return prepareMedia(project,projection,viewId,sourcePath,path.join(app.getPath('userData'),'media-render'),{signal});
}
let audienceExportController=null,previewPreparation=null,audiencePreparation=null;
handle('audience:cancel-export',()=>{audienceExportController?.abort();return true;});
handle('audience:export',async project=>{if(audienceExportController)throw Error('An audience export is already running.');(await core()).validateProject(project);if(!project.views.length)throw Error('Save a story view first.');const r=await dialog.showSaveDialog(editor,{title:'Export audience-only offline story',defaultPath:project.title.replace(/[^a-zA-Z0-9 -]/g,'')+'-audience.html',filters:[{name:'Offline audience story',extensions:['html']}]});if(r.canceled||!r.filePath)return null;const started=performance.now();audienceExportController=new AbortController();const signal=audienceExportController.signal;try{const deck=[];let deckBytes=0;for(const chapter of project.chapters)for(const view of project.views.filter(v=>v.chapterId===chapter.id)){if(signal.aborted)throw Error('Audience export cancelled.');const data=await preparedView(project,view.id,{signal});if(data.cards.length||data.presenter?.layout==='presenter'){deckBytes+=(data.narration?.data?.length||0)+data.cards.reduce((n,c)=>n+(c.image?.length||0)+(c.media?.length||0)+Buffer.byteLength(c.text||'')+1000,0);if(deckBytes>200*1024*1024)throw Error('Audience export exceeds the media budget. Use fewer or shorter views.');deck.push(data);}}if(signal.aborted)throw Error('Audience export cancelled.');const html=await audienceHTML(deck);if(signal.aborted)throw Error('Audience export cancelled.');await writeAudienceFile(r.filePath,html,signal);return {path:r.filePath,views:deck.length,processingMs:performance.now()-started};}finally{audienceExportController=null;}});
handle('audience:cancel-preparation',()=>{previewPreparation?.abort();return true;});
handle('audience:prepare',async d=>{previewPreparation?.abort();const controller=new AbortController();previewPreparation=controller;try{return await preparedView(d.project,d.viewId,{signal:controller.signal});}catch(error){if(controller.signal.aborted)return null;throw error;}finally{if(previewPreparation===controller)previewPreparation=null;}});
handle('source:open',async id=>{
 const s=current?.sources.find(s=>s.id===id);if(!s)throw Error('Source not found.');
 if(s.url){const u=new URL(s.url);if(!['https:','http:'].includes(u.protocol))throw Error('Only HTTP and HTTPS links can be opened.');
 const r=await dialog.showMessageBox(editor,{type:'question',message:'Open external website?',detail:u.href,buttons:['Cancel','Open browser'],defaultId:0,cancelId:0});if(r.response===1)await shell.openExternal(u.href);
 }else if(s.asset||s.linked){const file=await sourcePath(s);if(!/\.(png|jpe?g|webp|gif|mp3|wav|ogg|m4a|mp4|webm|mov|pdf|txt)$/i.test(file))throw Error('This file type cannot be opened.');const r=await dialog.showMessageBox(editor,{type:'question',message:'Open source in its default application?',detail:path.basename(file),buttons:['Cancel','Open file'],defaultId:0,cancelId:0});if(r.response===1){const err=await shell.openPath(file);if(err)throw Error(err);}}
});
handle('project:export',async p=>{
 (await core()).validateProject(p);if(!store.dir)throw Error('Save this project first.');
 let file=process.env.TH_TEST_EXPORT;
 if(!file){const r=await dialog.showSaveDialog(editor,{title:'Export complete research project — includes private research',defaultPath:p.title.replace(/[^a-zA-Z0-9 -]/g,'')+'.lpbundle',filters:[{name:'Lazarus PI project bundle',extensions:['lpbundle']}]});if(r.canceled)return null;file=r.filePath;}
 const started=performance.now();const portable=structuredClone(p);const added=[];try{for(const s of portable.sources.filter(s=>s.linked)){const item=await store.importFile(await sourcePath(s));s.asset=item.asset;delete s.linked;added.push(item.asset);}await store.exportBundle(portable,file);}finally{for(const asset of added)await fs.unlink(path.join(store.dir,asset)).catch(()=>{});}return {path:file,processingMs:performance.now()-started};
});
async function importProjectBundle(file){
 const readStarted=performance.now();
 const bundle=await caseDesk.nativeRead('bundle-read:'+path.resolve(file),signal=>store.readBundle(file,{signal}),{milliseconds:5000,foreground:true});
 const readMs=performance.now()-readStarted;
 if(!legacyFileAutomation()){const review=await dialog.showMessageBox(editor,{type:'question',message:'Import '+bundle.project.title+'?',detail:bundle.project.boards.length+' boards · '+bundle.project.sources.length+' sources. This research bundle may contain private notes and original files. Import creates a separate editable investigation; existing investigations stay unchanged.',buttons:['Cancel','Choose destination'],defaultId:1,cancelId:0});if(review.response!==1)return null;}
 const parent=await chooseDirectory('Choose where to create the imported investigation');if(!parent)return null;const location=projectLocations.grant(parent);let dir;for(let index=0;index<1000;index++){try{dir=await projectLocations.create(location.token,suggestedName(bundle.project.title).slice(0,95)+' (imported'+(index?' '+(index+1):'')+')');break;}catch(e){if(!e.message.includes('already exists'))throw e;}}if(!dir)throw Error('Choose a different import location.');
 if(!legacyFileAutomation()){const review=await dialog.showMessageBox(editor,{type:'question',message:'Create imported copy?',detail:'Creates: '+dir+'\nThe original investigation and bundle remain unchanged.',buttons:['Cancel','Import copy'],defaultId:1,cancelId:0});if(review.response!==1){await fs.rmdir(dir);return null;}}
 const started=performance.now();const next=new Store();await fs.mkdir(path.join(dir,'assets'));try{for(const asset of bundle.assets)await fs.writeFile(path.join(dir,asset.path),Buffer.from(asset.data,'base64'),{flag:'wx'});await next.attach(dir,bundle.project.id);await next.save(bundle.project);await adoptStore(next);}catch(e){await next.release();throw e;}current=bundle.project;await drafts.clear();await rememberDesk(current,dir,{opened:true});return {project:current,path:dir,processingMs:readMs+performance.now()-started};
}
handle('project:import',async()=>{let file=process.env.TH_TEST_BUNDLE;if(!file){const result=await dialog.showOpenDialog(editor,{title:'Import project bundle',properties:['openFile'],filters:[{name:'Lazarus PI project bundle',extensions:['lpbundle']}]});if(result.canceled)return null;file=result.filePaths[0];}return importProjectBundle(file);});
let caseOpening=false;async function caseOperation(fn){if(caseOpening)throw Error('Finish the current Case Desk action first.');caseOpening=true;try{return await fn();}finally{caseOpening=false;}}
handle('case:choose-project',async()=>caseOperation(async()=>{const dir=await chooseDirectory('Open a Lazarus PI project folder');return dir?openProjectDirectory(dir,{bounded:true}):null;}));
handle('case:choose-project-file',async()=>caseOperation(async()=>{const selected=await dialog.showOpenDialog(editor,{title:'Select project.json inside an investigation folder',properties:['openFile'],filters:[{name:'Lazarus PI project.json',extensions:['json']}]});if(selected.canceled)return null;const file=selected.filePaths[0];if(path.basename(file).toLowerCase()!=='project.json')throw Error('Choose project.json inside an investigation folder. Add images, PDFs and videos through Add evidence.');return openProjectDirectory(path.dirname(file),{bounded:true});}));
handle('case:window-mode',desk=>{if(typeof desk!=='boolean')throw Error('Invalid window mode.');briefingExportEpoch++;briefingExport?.abort();clearBriefingClips();if(desk&&['source-extraction','research'].includes(gumshoeJobKind))gumshoeJob?.abort();const min=desk?[760,600]:[1050,700];editor.setMinimumSize(...min);const [width,height]=editor.getSize();if(width<min[0]||height<min[1])editor.setSize(Math.max(width,min[0]),Math.max(height,min[1]));return true;});
handle('case:state',()=>caseDesk.state(readDeskProject));
handle('case:remember',async options=>{if(!current||!store.dir)return null;return caseDesk.remember(current,store.dir,{workspace:options?.workspace,thumbnail:options?.thumbnail,isDraft:drafts.isManaged()});});
handle('case:preference',value=>caseDesk.preference(value));
handle('case:collection',(id,name)=>caseDesk.moveToCollection(id,name));
handle('case:pin',(id,value)=>caseDesk.pin(id,value));
handle('case:remove',id=>caseDesk.remove(id));
handle('case:open',async(id,options={})=>caseOperation(async()=>{const entry=await caseDesk.entry(id);return openProjectDirectory(entry.path,{expectedProjectId:entry.projectId,automatic:options.automatic===true,bounded:true});}));
handle('case:locate',async id=>caseOperation(async()=>{const entry=await caseDesk.entry(id),dir=await chooseDirectory('Locate '+entry.title);if(!dir)return null;const result=await openProjectDirectory(dir,{expectedProjectId:entry.projectId,bounded:true});if(result){await caseDesk.relocate(id,dir);result.workspace=entry.workspace;}return result;}));
handle('case:create',async(kind,title)=>caseOperation(async()=>{if(!['new','sample'].includes(kind)||kind==='new'&&(typeof title!=='string'||!title.trim()||title.trim().length>200))throw Error('Choose a valid investigation name.');let project;const next=new Store(),nextDrafts=new Drafts(next,profile);try{await caseDesk.ensureDraftRoot();if(kind==='sample'){const {createDemo}=await import('./sample-project.mjs'),projectId=require('node:crypto').randomUUID();project=(await createDemo({output:path.join(profile,'drafts',projectId),projectId})).project;}else project=(await core()).blankProject(title.trim());await nextDrafts.ensure(project);await adoptStore(next);}catch(e){await next.release();throw e;}current=project;await rememberDesk(project,store.dir,{opened:true});return {project,path:store.dir,isDraft:true};}));
handle('case:discard-drafts',async ids=>caseOperation(async()=>{if(!Array.isArray(ids)||!ids.length||ids.length>100||new Set(ids).size!==ids.length)throw Error('Select between 1 and 100 drafts.');for(const id of ids){const dir=await caseDesk.draftPath(id);if(store.dir&&path.resolve(store.dir).toLowerCase()===path.resolve(dir).toLowerCase())throw Error('Close the active investigation before discarding its draft.');}const result=await dialog.showMessageBox(editor,{type:'warning',message:'Move '+ids.length+' local draft'+(ids.length===1?'':'s')+' to Recycle Bin?',detail:'This removes the selected drafts and their copied files. Saved investigations elsewhere are unchanged. You can restore discarded folders from your system Recycle Bin.',buttons:['Keep drafts','Discard drafts'],defaultId:0,cancelId:0});if(result.response!==1)return {discarded:[],failed:[],cancelled:true};const discarded=[],failed=[];for(const id of ids)try{await caseDesk.discardDraft(id,{currentPath:store.dir,readProject:readDeskProject,trash:file=>shell.trashItem(file)});discarded.push(id);}catch(e){failed.push({id,error:e.message});}return {discarded,failed};}));
handle('case:recover-draft',async id=>caseOperation(async()=>{const dir=await caseDesk.draftPath(id);return openProjectDirectory(dir,{bounded:true});}));
handle('case:open-drop',async value=>caseOperation(async()=>{if(typeof value!=='string'||!path.isAbsolute(value)||value.length>4000)throw Error('Drop an actual project folder or bundle from your file manager.');const target=await caseDesk.nativeRead('drop-stat:'+path.resolve(value),()=>fs.stat(value),{milliseconds:3000,foreground:true});if(target.isDirectory()){if(!legacyFileAutomation()){const review=await dialog.showMessageBox(editor,{type:'question',message:'Open investigation folder?',detail:value+'\nOpens the existing investigation in place. To import a separate copy, choose a .lpbundle research bundle.',buttons:['Cancel','Open investigation'],defaultId:1,cancelId:0});if(review.response!==1)return null;}return openProjectDirectory(value,{bounded:true});}if(target.isFile()&&path.extname(value).toLowerCase()==='.lpbundle')return importProjectBundle(value);if(target.isFile()&&path.basename(value).toLowerCase()==='project.json')return openProjectDirectory(path.dirname(value),{bounded:true});throw Error('Choose a Lazarus PI project folder, project.json, or .lpbundle file.');}));
handle('audience:show',async d=>{
 audiencePreparation?.abort();const controller=new AbortController();audiencePreparation=controller;const request=++audienceRequest;const model=await core();model.validateProject(d.project);const immediate=model.audienceProjection(d.project,d.viewId);
 const privateSource=id=>d.project.evidence.some(e=>e.private&&e.sourceId===id);
 const revoked=lastAudience&&(lastAudience.viewId!==d.viewId||lastAudience.cards.some(old=>{const next=immediate.cards.find(c=>c.id===old.id),placement=d.project.cards.find(c=>c.id===old.id),e=d.project.evidence.find(e=>e.id===placement?.evidenceId);return !next||old.imageApproved&&!next.imageApproved||old.mediaApproved&&(!next.mediaApproved||privateSource(e?.sourceId));})||lastAudience.narration&&(!d.project.views.find(v=>v.id===d.viewId)?.narration?.approved||privateSource(d.project.views.find(v=>v.id===d.viewId)?.narration?.sourceId)));
 if(revoked&&audience&&!audience.isDestroyed()){lastAudience={...immediate,step:Math.max(1,Math.min(5000,Math.floor(Number(d.step)||1))),reduced:!!d.reduced,cutout:!!d.cutout};audience.webContents.send('audience:view',lastAudience);}
 let projection;try{projection=await preparedView(d.project,d.viewId,{signal:controller.signal});}catch(error){if(controller.signal.aborted)return false;throw error;}finally{if(audiencePreparation===controller)audiencePreparation=null;}if(request!==audienceRequest)return false;
 lastAudience={...projection,step:Math.max(1,Math.min(5000,Math.floor(Number(d.step)||1))),reduced:!!d.reduced,cutout:!!d.cutout};
 if(!audience||audience.isDestroyed()){
 const displays=screen.getAllDisplays(),primary=screen.getDisplayMatching(editor.getBounds()),other=displays.find(d=>d.id!==primary.id);
 audience=secureWindow('audience.html','audience-preload.cjs',{title:'Lazarus PI — Audience',width:1280,height:800,...(other?{x:other.bounds.x+20,y:other.bounds.y+20}:{})});
 const openedAudience=audience;openedAudience.on('closed',()=>{if(audience!==openedAudience)return;audienceRequest++;audiencePreparation?.abort();audiencePreparation=null;audience=null;editor?.webContents.send('audience:closed');});
 }else audience.webContents.send('audience:view',lastAudience);
 return true;
});
handle('audience:close',()=>{audienceRequest++;audiencePreparation?.abort();previewPreparation?.abort();audience?.close();return true;});
handle('app:theme',value=>{nativeTheme.themeSource=value==='dark'?'dark':'light';});
handle('app:interface-zoom',percent=>{
 if(![80,90,100,110,125,150].includes(percent))throw Error('Invalid interface zoom.');
 editor.webContents.setZoomFactor(percent/100);
});
ipcMain.on('audience:ready',event=>{if(audience&&event.sender.id===audience.webContents.id&&lastAudience)event.sender.send('audience:view',lastAudience);});
ipcMain.on('audience:command',(event,value)=>{if(audience&&event.sender.id===audience.webContents.id&&['next','previous','close','cutout'].includes(value)){if(value==='close')audience.close();else editor?.webContents.send('audience:command',value);}});
app.whenReady().then(async()=>{
 protocol.handle('holmes-media',async request=>{try{const url=new URL(request.url);if(url.hostname==='watson-soundtrack')return await watsonSoundtrack.stream(request,url.pathname.slice(1));const entry=localMediaTokens.get(url.pathname.slice(1));if(url.hostname!=='asset'||!entry||current?.id!==entry.projectId)return new Response(null,{status:403});const source=current.sources.find(s=>s.id===entry.sourceId&&s.kind==='video');if(!source)return new Response(null,{status:404});const file=await sourcePath(source),ext=path.extname(file).toLowerCase(),type={'.mp4':'video/mp4','.webm':'video/webm','.mov':'video/quicktime'}[ext];if(!type)return new Response(null,{status:415});return await mediaResponse(request,file,type);}catch{return new Response(null,{status:404});}});
 // Identify only the explicitly requested YouTube embed; never send a local file path.
 const {session}=require('electron');
 session.defaultSession.webRequest.onBeforeSendHeaders({urls:['https://www.youtube-nocookie.com/embed/*']},(details,callback)=>{
  callback({requestHeaders:{...details.requestHeaders,Referer:'https://true-holmes.local/'}});
 });
 await fs.mkdir(app.getPath('userData'),{recursive:true});try{linkGrants=JSON.parse(await fs.readFile(path.join(app.getPath('userData'),'linked-sources.json'),'utf8'));}catch{linkGrants={};}

 Menu.setApplicationMenu(null);app.on('web-contents-created',(_,wc)=>{
 const allowed=(requester,permission,details,types)=>mayCapture({editorId:editor?.webContents.id,requesterId:requester?.id,permission,approvedUntil:recordingGrant?.captureUntil||0,isMainFrame:details.isMainFrame,requestingUrl:details.requestingUrl,editorUrl:editor?.webContents.getURL(),mediaTypes:types});
 wc.session.setPermissionRequestHandler((requester,permission,cb,details)=>cb(allowed(requester,permission,details,details.mediaTypes)));
 wc.session.setPermissionCheckHandler((requester,permission,origin,details)=>allowed(requester,permission,details,details.mediaType==='audio'?['audio']:[]));
 });
 editor=secureWindow('index.html','preload.cjs',{title:'Lazarus PI · '+app.getVersion(),icon:path.join(__dirname,'../src/lazarus-pi.ico'),minWidth:760,minHeight:600});
 editor.on('page-title-updated',event=>{event.preventDefault();editor.setTitle('Lazarus PI · '+app.getVersion());});
 editor.on('close',event=>{
 event.preventDefault();if(quitting||closePending)return;closePending=true;
 editor.webContents.executeJavaScript('window.flushProject ? window.flushProject() : Promise.resolve(true)').then(async ok=>{if(!ok){closePending=false;return;}quitting=true;recordingGrant=null;audienceRequest++;previewPreparation?.abort();audiencePreparation?.abort();audienceExportController?.abort();briefingExport?.abort();clearBriefingClips();await shutdownMediaRendering();await Promise.allSettled([...presentationOperations]);await store.release();audience?.destroy();editor.destroy();}).catch(()=>{closePending=false;quitting=false;dialog.showMessageBox(editor,{type:'error',message:'Unable to finish saving. Keep this window open and try again.'});});
 });
});
app.on('window-all-closed',()=>app.quit());
