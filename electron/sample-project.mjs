import {associateEvidence,attachAudio} from '../src/person-evidence-model.mjs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {randomUUID,createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import {createRequire} from 'node:module';
import {blankProject,card,addEvidence,reuseEvidence,captureView,validateProject,evidenceFor} from '../src/core.mjs';
import {createTag,assignTags} from '../src/tags.mjs';
import {newClaim,addClaim,placeClaim} from '../src/relationship-claims.mjs';
import {ensureNotes,createNote} from '../src/notes-model.mjs';
import {CONNECTION_DEFAULTS} from '../src/connection-settings.mjs';
import {newConnection} from '../src/connectors.mjs';
import {createBookmark} from '../src/bookmarks.mjs';
import {encodeWav,parseTranscript} from '../src/audio-model.mjs';
import {createWatch,applyWatchResult} from '../src/research-watches.mjs';
import {addNewsroomSample} from './sample-investigation.mjs';
const require=createRequire(import.meta.url),{Store}=require('./storage.cjs');
const DATE='2026-11-17T12:00:00.000Z';
const sha=data=>createHash('sha256').update(data).digest('hex');
function crc(bytes){let n=0xffffffff;for(const b of bytes){n^=b;for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0);}return (n^0xffffffff)>>>0;}
function chunk(name,data){const type=Buffer.from(name),out=Buffer.alloc(12+data.length);out.writeUInt32BE(data.length,0);type.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc(Buffer.concat([type,data])),8+data.length);return out;}
// Original geometric illustrations; no external images, fonts or libraries are required.
export function illustration(portrait=false){
 const width=portrait?240:600,height=portrait?280:360,pixels=Buffer.alloc(width*height*3);
 const dot=(x,y,c)=>{x=Math.round(x);y=Math.round(y);if(x<0||y<0||x>=width||y>=height)return;const i=(y*width+x)*3;pixels[i]=c[0];pixels[i+1]=c[1];pixels[i+2]=c[2];};
 const rect=(x,y,w,h,c)=>{for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)dot(xx,yy,c);};
 const circle=(x,y,r,c)=>{for(let yy=Math.floor(y-r);yy<=y+r;yy++)for(let xx=Math.floor(x-r);xx<=x+r;xx++)if((xx-x)**2+(yy-y)**2<=r*r)dot(xx,yy,c);};
 rect(0,0,width,height,[234,241,234]);
 if(portrait){rect(0,200,240,80,[36,118,101]);circle(120,200,74,[36,118,101]);rect(104,140,32,45,[211,159,120]);circle(120,103,58,[221,179,143]);rect(63,53,114,25,[48,65,66]);rect(80,26,80,40,[48,65,66]);rect(89,100,10,7,[48,65,66]);rect(141,100,10,7,[48,65,66]);rect(103,137,34,4,[155,95,76]);rect(114,180,12,80,[247,241,218]);}
 else{rect(0,0,600,180,[214,232,235]);circle(480,63,30,[240,202,119]);rect(0,180,600,180,[77,139,145]);for(let i=0;i<7;i++)rect(15+i*84,215+(i%2)*30,55,3,[179,214,208]);rect(0,270,380,40,[151,113,79]);rect(45,300,18,60,[98,78,57]);rect(260,300,18,60,[98,78,57]);rect(280,113,22,157,[62,93,81]);rect(430,113,22,157,[62,93,81]);rect(280,105,172,20,[62,93,81]);for(let x=310;x<430;x+=22)rect(x,130,7,140,[62,93,81]);rect(280,177,172,10,[62,93,81]);rect(65,120,90,120,[178,115,82]);rect(55,112,110,18,[61,80,78]);rect(90,153,30,36,[235,223,167]);rect(482,254,95,17,[240,202,119]);rect(500,225,40,28,[246,240,218]);rect(519,192,4,40,[62,93,81]);}
 const scan=Buffer.alloc((width*3+1)*height);for(let y=0;y<height;y++){scan[y*(width*3+1)]=0;pixels.copy(scan,y*(width*3+1)+1,y*width*3,(y+1)*width*3);}
 const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
export function demoPDF(){
 const pages=[['FICTIONAL HARBOR REGISTER','Page 1 - invented demonstration record.','The east gate was logged closed at 9:32 PM.','Eleanor Hayes reports to Harbor Authority in this register.','Jonah Mason also reports to Harbor Authority.','This document is synthetic and proves no historical claim.'],['FICTIONAL ORAL HISTORY','Page 2 - invented witness recollection.','Eleanor Hayes recalled the gate open at about 9:45 PM.','Eleanor named Jonah Mason as her shift supervisor.','Mara Quinn is the archive curator whom Jonah consulted.','The discrepancy remains an open question.']];
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 5 0 R] /Count 2 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 4 0 R >>',null,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 7 0 R >> >> /Contents 6 0 R >>',null,'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
 pages.forEach((lines,i)=>{const stream='BT /F1 14 Tf 45 730 Td '+lines.map((line,j)=>(j?'0 -28 Td ':'')+'('+line.replace(/[()\\]/g,'\\$&')+') Tj').join('\n')+' ET';objects[3+i*2]='<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream';});
 let pdf='%PDF-1.4\n',offsets=[0];objects.forEach((object,i)=>{offsets.push(Buffer.byteLength(pdf));pdf+=(i+1)+' 0 obj\n'+object+'\nendobj\n';});const at=Buffer.byteLength(pdf);pdf+='xref\n0 8\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n'+at+'\n%%EOF';return pdf;
}
export async function createDemo({output,bundle=false,projectId=null}={}){
 const dir=path.resolve(output||path.join('release','demo','Harbor-'+randomUUID()));await fs.mkdir(path.dirname(dir),{recursive:true});
 // Deliberately exclusive: regenerating never overwrites a user's edited investigation.
 try{await fs.mkdir(dir);}catch(e){if(e.code==='EEXIST')throw Error('Demo destination already exists; choose a new folder. Nothing was overwritten.');throw e;}
 await fs.mkdir(path.join(dir,'assets'));const p=blankProject('The Harbor Archive · Local feature demo');if(projectId)p.id=projectId;p.createdAt=p.updatedAt=DATE;
 const overview=p.boards[0];overview.title='Harbor investigation';overview.kind='evidence';
 const archive={id:randomUUID(),title:'Archive',parentId:null},mediaFolder={id:randomUUID(),title:'Sources & media',parentId:archive.id};p.folders=[archive,mediaFolder];
 const media={id:randomUUID(),title:'Media & excerpts',folderId:mediaFolder.id,kind:'evidence'},people={id:randomUUID(),title:'People & places',folderId:archive.id,kind:'people',peopleLayouts:{mode:'freeform'}};p.boards.push(media,people);
 const srt='1\n00:00:00,000 --> 00:00:02,000\nSynthetic 440 Hz calibration tone begins. No speech.\n\n2\n00:00:03,000 --> 00:00:05,000\nTone rises briefly. This is not witness testimony.\n';
 const audio=encodeWav([Float32Array.from({length:16000*8},(_,i)=>{const t=i/16000,fade=Math.min(1,t*5,(8-t)*5);return Math.sin(2*Math.PI*(t>3&&t<5?660:440)*t)*.18*Math.max(0,fade);})],16000);
 const assets=[['harbor-illustration.png',illustration()],['eleanor-portrait.png',illustration(true)],['calibration-tone.wav',audio],['harbor-register.pdf',Buffer.from(demoPDF())],['oral-history.txt',Buffer.from('FICTIONAL DEMONSTRATION - NOT HISTORICAL EVIDENCE\n\nInterview recorded: 1908-10-16.\n\nInterview paragraph 1: Eleanor Hayes worked at the east gate and named Jonah Mason as her shift supervisor.\nInterview paragraph 2: She recalled the east gate open at about 9:45 PM.\nInterview paragraph 3: Compare the recollection against the register, which lists 9:32 PM.\n\nInterview paragraph 4: An unidentified second visitor was mentioned, but no date was recorded.\n\nInterview paragraph 5: A crew roster lists Jonah Mason as shift supervisor, Eleanor Hayes and Ada Bell as attendants, and Theo Reed as a trainee. The roster lists roles but does not identify who supervised Ada or Theo.\n\nAll names, accounts, dates and images in this demonstration are invented.\n')]];
 for(const [name,bytes]of assets)await fs.writeFile(path.join(dir,'assets',name),bytes,{flag:'wx'});
 await fs.writeFile(path.join(dir,'calibration-transcript.srt'),srt,{flag:'wx'});
 const source=(id,title,kind,asset,description)=>({id,title,kind,asset:'assets/'+asset,description,author:'Lazarus PI fictional local demo',date:'1908-10-14',url:''});
 const oral=source(randomUUID(),'Fictional oral history','document','oral-history.txt','Invented selectable text. Compare recollection with the register.'),register=source(randomUUID(),'Fictional harbor register · 2 pages','document','harbor-register.pdf','Invented two-page PDF with selectable text.'),scene=source(randomUUID(),'Geometric harbor illustration','image','harbor-illustration.png','Original geometric drawing of an invented harbor; not a photograph.'),portrait=source(randomUUID(),'Eleanor · geometric portrait','image','eleanor-portrait.png','Original stylized portrait of a fictional character; no real person.'),tone=source(randomUUID(),'Synthetic calibration tone · not testimony','audio','calibration-tone.wav','Eight seconds of generated tone, not speech or witness audio.');
 oral.date='1908-10-16';
 tone.audioResearch={duration:8,markers:[{id:randomUUID(),time:1,label:'Steady 440 Hz tone'},{id:randomUUID(),time:3,label:'Higher tone begins'}],transcript:parseTranscript(srt,'calibration-transcript.srt')};p.sources=[oral,register,scene,portrait,tone];
 const tags={};for(const [name,color,description]of [['Witness accounts','#247665','Reported recollections; verify against primary records.'],['Timeline','#5966b6','Dated events and conflicting time estimates.'],['Needs review','#b65343','Questions requiring additional evidence.'],['Media','#a77825','Local visual and audio demonstration assets.'],['Archived lead','#737d88','Retained for testing archive behavior.']])tags[name]=createTag(p,name,{color,description,archived:name==='Archived lead'});
 const add=(type,title,text,x,y,board=overview.id,extra={})=>{const c={...card(type,x,y),title,text,...extra};return addEvidence(p,c,board);};
 const witness=add('person','Eleanor Hayes','Fictional harbor attendant. Her recollection is a report, not a verified fact.',100,130,overview.id,{status:'Reported',attributes:{entityKind:'person',aliases:'The Gatekeeper',role:'East gate attendant',portraitSourceId:portrait.id,profileNotes:'PRIVATE_PROFILE_CANARY: seek independent confirmation.',linkedEvidenceIds:[]},citations:[{sourceId:oral.id,locator:'Interview, paragraph 1'}]});
 const quote=add('quote','A reported open gate','“The east gate was still open at about 9:45 PM.” Invented quotation for this demo.',430,130,overview.id,{status:'Reported',sourceId:oral.id,citations:[{sourceId:oral.id,locator:'Interview, paragraph 2'}]});
 const log=add('source','The register says 9:32','The fictional written register lists the east gate closed at 9:32 PM.',760,130,overview.id,{status:'Documented',sourceId:register.id,citations:[{sourceId:register.id,locator:'Page 1',page:1}]});
 const event=add('event','Gate closing · disputed time','The two invented accounts disagree. Preserve the uncertainty.',100,460,overview.id,{status:'Interpretation',attributes:{dateStart:'1908-10-14',dateEnd:'1908-10-15',datePrecision:'disputed',location:'Fictional east harbor gate'}});
 const question=add('question','Which gate and which clock?','Could the accounts concern different gates, approximate times, or an inaccurate clock?',430,460,overview.id,{status:'Open question',color:'#fff4d8'});
 const image=add('image','East gate · illustrative map','Geometric illustration only. The pin marks the invented gate area.',760,460,overview.id,{sourceId:scene.id,width:320,height:310,citations:[{sourceId:scene.id,locator:'Whole synthetic illustration'}]});
 const privateNote=add('note','Start here · sample feature tour','Open Notebook → Start here · feature tour for a guided walkthrough. Start with Relationships to compare Eleanor’s competing reporting lines. PRIVATE_RESEARCH_CANARY: interview the fictional keeper before changing the claim.',100,790,overview.id,{private:true});
 evidenceFor(p,witness.id).attributes.linkedEvidenceIds=[quote.evidenceId,log.evidenceId];
 const early=add('event','The interview was recorded','The recollection was recorded later; its publication date is not the reported event date.',430,790,overview.id,{status:'Documented',attributes:{dateStart:'1908-10-16',dateEnd:'',datePrecision:'exact',location:'Harbor archive'},citations:[{sourceId:oral.id,locator:'Interview header'}]});
 const undated=add('event','A second visitor · date unknown','A lead with an unknown date stays in Timeline until further evidence is found.',760,850,overview.id,{status:'Open question',attributes:{dateStart:'',dateEnd:'',datePrecision:'unknown',location:'East gate'},citations:[{sourceId:oral.id,locator:'Interview, paragraph 4'}]});
 const section={id:randomUUID(),boardId:overview.id,title:'Witness accounts',x:65,y:75,width:660,height:310,collapsed:false};p.sections=[section];witness.sectionId=quote.sectionId=section.id;
 const junction={id:randomUUID(),boardId:overview.id,title:'Time discrepancy',x:720,y:380};p.junctions.push(junction);
 p.connections.push(newConnection(overview.id,witness.id,quote.id,{label:'reports',certainty:'unverified',citations:[{sourceId:oral.id,locator:'Paragraph 2'}]}),newConnection(overview.id,quote.id,junction.id,{label:'reported time',color:'#5966b6'}),newConnection(overview.id,junction.id,log.id,{label:'compare with register',color:'#b65343',style:'yarn',arrow:true}),newConnection(overview.id,junction.id,question.id,{label:'raises question',style:'dashed'}),newConnection(overview.id,image.id,question.id,{label:'gate detail',fromDetail:{x:.62,y:.48},fromAnchor:'left',style:'clean'}),newConnection(overview.id,question.id,privateNote.id,{label:'Research follow-up',style:'yarn',color:'#b65343'}));
 const audioCard=add('audio','Calibration tone excerpt · 1–2 seconds','Synthetic tone only. Exercise excerpt playback; this is not testimony.',100,120,media.id,{sourceId:tone.id,width:340,height:250,attributes:{audioStart:1,audioEnd:2},citations:[{sourceId:tone.id,locator:'Synthetic tone, 1–2 seconds',start:1,end:2}]});
 associateEvidence(p,image.evidenceId,[witness.evidenceId]);attachAudio(p,witness.evidenceId,tone,{pin:true});
 const imageReuse=reuseEvidence(p,image.evidenceId,media.id,500,120);imageReuse.width=320;imageReuse.height=310;
 const pdfCard=add('source','Open the PDF at page 2','The invented oral-history summary appears on page two.',100,480,media.id,{sourceId:register.id,citations:[{sourceId:register.id,locator:'Page 2',page:2}]});
 const quoteReuse=reuseEvidence(p,quote.evidenceId,media.id,500,480);
 const peopleWitness=reuseEvidence(p,witness.evidenceId,people.id,430,430);
 const authority=add('person','Harbor Authority','Fictional organization responsible for the east gate.',430,80,people.id,{attributes:{entityKind:'organization',role:'Operator',aliases:'Harbor Office',linkedEvidenceIds:[log.evidenceId]}});
 const mason=add('person','Jonah Mason','Fictional supervisor. The reporting relationship is unverified.',100,430,people.id,{attributes:{entityKind:'person',role:'Shift supervisor',aliases:'J. Mason',linkedEvidenceIds:[quote.evidenceId]}});
 const gate=add('person','East harbor gate','Fictional location represented in the geometric illustration.',760,430,people.id,{attributes:{entityKind:'location',role:'Incident location',linkedEvidenceIds:[image.evidenceId]}});
 const curator=add('person','Mara Quinn','Fictional archive curator consulted by Jonah. Explore two degrees from Eleanor to reach Mara.',760,790,people.id,{attributes:{entityKind:'person',role:'Archive curator',aliases:'M. Quinn',linkedEvidenceIds:[log.evidenceId]},citations:[{sourceId:register.id,locator:'Page 2',page:2}]});
 const peopleQuote=reuseEvidence(p,quote.evidenceId,people.id,100,790),peopleEvent=reuseEvidence(p,event.evidenceId,people.id,430,790);
 p.connections.push(newConnection(people.id,authority.id,peopleWitness.id,{label:'employs',arrow:true,certainty:'confirmed',hierarchy:true,citations:[{sourceId:register.id,locator:'Fictional demonstration assumption'}]}),newConnection(people.id,authority.id,mason.id,{label:'employs',arrow:true,certainty:'confirmed',hierarchy:true}),newConnection(people.id,mason.id,peopleWitness.id,{label:'may supervise',arrow:true,certainty:'unverified',hierarchy:true,style:'dashed'}),newConnection(people.id,peopleWitness.id,mason.id,{label:'disputed reciprocal report',arrow:true,certainty:'unverified',hierarchy:true,style:'dashed'}),newConnection(people.id,peopleWitness.id,gate.id,{label:'worked at',arrow:true,certainty:'unverified',hierarchy:false}),newConnection(people.id,peopleWitness.id,peopleQuote.id,{label:'statement',certainty:'unverified',hierarchy:false}),newConnection(people.id,gate.id,peopleEvent.id,{label:'context',certainty:'unverified',hierarchy:false}));
 // Canonical claims are distinct from the freeform demonstration lines above.
 const report=addClaim(p,newClaim(witness.evidenceId,mason.evidenceId,{type:'Reports to',certainty:'disputed',periodLabel:'Autumn 1908',periodStart:'1908-09-01',periodEnd:'1908-11-30',notes:'The interview names Jonah as supervisor, while the written register lists the Harbor Authority. Keep both claims until resolved.',supportingEvidenceIds:[quote.evidenceId],contradictingEvidenceIds:[log.evidenceId],citations:[{sourceId:oral.id,locator:'Interview, paragraph 1'},{sourceId:register.id,locator:'Page 1',page:1}]}));
 const competing=addClaim(p,newClaim(witness.evidenceId,authority.evidenceId,{type:'Reports to',certainty:'unverified',periodLabel:'Autumn 1908',supportingEvidenceIds:[log.evidenceId],contradictingEvidenceIds:[quote.evidenceId],citations:[{sourceId:register.id,locator:'Page 1',page:1}]}));
 const employer=addClaim(p,newClaim(mason.evidenceId,authority.evidenceId,{type:'Reports to',certainty:'confirmed',periodLabel:'1908',supportingEvidenceIds:[log.evidenceId],citations:[{sourceId:register.id,locator:'Page 1',page:1}]}));
 const locationClaim=addClaim(p,newClaim(witness.evidenceId,gate.evidenceId,{type:'Works at',certainty:'confirmed',supportingEvidenceIds:[image.evidenceId],citations:[{sourceId:oral.id,locator:'Interview, paragraph 1'}]}));
 const acquaintance=addClaim(p,newClaim(mason.evidenceId,curator.evidenceId,{type:'Consulted',certainty:'unverified',directed:false,citations:[{sourceId:register.id,locator:'Page 2',page:2}]}));
 for(const c of [report,competing,employer,locationClaim,acquaintance])placeClaim(p,c.id,people.id);
 const secondDisplay=placeClaim(p,report.id,media.id);for(const [key,x]of [['from',100],['to',500]]){const c=p.cards.find(c=>c.id===secondDisplay[key]);c.x=x;c.y=820;}
 secondDisplay.appearanceOverrides={color:'#b65343',style:'dashed',showStatus:true};
 // The authored navigation tiers are independent of the competing reporting claims.
 const navigationSection=(title,x,y,width,height)=>{
  const group={id:randomUUID(),boardId:people.id,title,x,y,width,height,collapsed:false};
  p.sections.push(group);
  return group;
 };
 const operations=navigationSection('Harbor Operations',60,80,680,1295);
 const crew=navigationSection('East Gate Crew',80,405,640,930);
 const records=navigationSection('Archive & Records',795,80,330,645);
 const incident=navigationSection('Gate incident evidence',1175,80,370,855);
 function placeInGroup(placement,group,x,y){
  Object.assign(placement,{sectionId:group.id,x,y});
 }
 const attendant=add('person','Ada Bell','Fictional relief attendant. Ada shares Eleanor’s crew rank. Her supervisor is unknown.',430,785,people.id,{attributes:{entityKind:'person',role:'Relief attendant'}});
 const rosterCitation={sourceId:oral.id,locator:'Interview, paragraph 5'};
 const trainee=add('person','Theo Reed','Fictional trainee listed on the crew roster. The roster leaves Theo’s reporting line open.',115,1060,people.id,{attributes:{entityKind:'person',role:'Trainee'},citations:[rosterCitation]});
 const roster=add('source','East Gate crew roster','Lists a supervisor, two attendants, and a trainee. The roster does not name Ada’s or Theo’s supervisor.',830,410,people.id,{sourceId:oral.id,citations:[rosterCitation]});
 placeInGroup(trainee,crew,115,1060);
 placeInGroup(roster,records,830,410);
 p.connections.push(newConnection(people.id,trainee.id,roster.id,{label:'Listed on',hierarchy:false,citations:[rosterCitation]}));
 placeInGroup(authority,operations,115,145);
 placeInGroup(mason,crew,115,470);
 placeInGroup(peopleWitness,crew,115,785);
 placeInGroup(attendant,crew,430,785);
 placeInGroup(curator,records,830,145);
 placeInGroup(gate,incident,1230,145);
 placeInGroup(peopleQuote,incident,1230,405);
 placeInGroup(peopleEvent,incident,1230,665);
 const directorRank={id:randomUUID(),title:'Authority'};
 const supervisorRank={id:randomUUID(),title:'Shift supervisor'};
 const attendantRank={id:randomUUID(),title:'Attendants'};
 const traineeRank={id:randomUUID(),title:'Trainees'};
 people.rankedNavigation={
  tiers:[],
  groups:{
   [operations.id]:{parent:null,tiers:[directorRank]},
   [crew.id]:{parent:operations.id,tiers:[supervisorRank,attendantRank,traineeRank]}
  },
  ranks:{
   [authority.id]:directorRank.id,
   [mason.id]:supervisorRank.id,
   [peopleWitness.id]:attendantRank.id,
   [attendant.id]:attendantRank.id,
   [trainee.id]:traineeRank.id
  }
 };
 for(const board of p.boards)board.connectionDefaults={...CONNECTION_DEFAULTS,pinStyle:'metal',pinVisibility:'always',showStatus:true};
 image.mediaFit={mode:'fit',x:.5,y:.5};imageReuse.mediaFit={mode:'fill',x:.62,y:.48};
 quote.cardAppearance={bodyFont:'serif',bodyItalic:true,titleColor:'#247665'};
 privateNote.cardAppearance={showStatus:false,showType:false,showCitations:false};
 const unplaced=card('note');unplaced.title='Unplaced archive lead';unplaced.text='This evidence record has no board appearance yet. Open Evidence, inspect its citation, then choose Place on board.';unplaced.citations=[{sourceId:register.id,locator:'Page 2',page:2}];const orphan=addEvidence(p,unplaced,media.id);p.cards=p.cards.filter(c=>c.id!==orphan.id);
 for(const c of [witness,quote,mason])assignTags(p,[c.evidenceId],tags['Witness accounts'].id);for(const c of [event,early,undated,log])assignTags(p,[c.evidenceId],tags.Timeline.id);for(const c of [question,privateNote])assignTags(p,[c.evidenceId],tags['Needs review'].id);for(const c of [audioCard,image])assignTags(p,[c.evidenceId],tags.Media.id);assignTags(p,[privateNote.evidenceId],tags['Archived lead'].id);
 p.notebook='# Harbor investigation — private notebook\n\n**All material is fictional.** Keep reported accounts separate from interpretation.\n\n## Working question\nCompare [['+quote.evidenceId+'|the witness account]] with [['+log.evidenceId+'|the written register]].\n\n- [x] Preserve the original local sources\n- [ ] Verify which gate each account describes\n- [ ] Check the fictional clock\n\nPRIVATE_NOTEBOOK_CANARY: do not show this notebook to the audience.\n\nThe audio is a `synthetic calibration tone`, not testimony.\n';
 const guide=ensureNotes(p)[0];guide.title='Start here · feature tour';guide.pinned=true;guide.text='# Explore this sample\n\nAll material is fictional. This is your own editable copy.\n\n1. Board: right-click a card or line; try Edit, Appearance and Arrange. Double-click titles or text to edit. Try Fit selection and the minimap.\n2. Evidence: search for Unplaced archive lead, inspect its citation and place it on a board. Removing a card keeps the evidence record.\n3. Relationships: choose Eleanor Hayes. Compare the disputed Reports to claim to Jonah Mason against the competing Harbor Authority claim. Inspect supporting and contradicting evidence and open their citations.\n4. The Eleanor → Jonah claim is displayed on People & places and Media & excerpts. Edit the claim once and compare both boards. The media board keeps its red dashed appearance override.\n5. Network: explore two degrees of separation through Jonah to archive curator Mara Quinn. Reporting hierarchy uses only explicit Reports to claims. Freeform board lines can be promoted separately.\n6. Timeline: review disputed, dated and unknown-date events. Add an event, or create one from a source citation.\n7. Sources: preview the local illustration, selectable two-page PDF, text and synthetic audio. Compare Fit versus Fill on the reused illustration. Right-click an image to Create entity from image or Use as portrait for an existing entity. Entity portraits support Photo first and Compact profile layouts.\n8. Notebook: explore pinned and source-linked notes. Audio is a synthetic tone, not witness testimony.\n9. Story: open Open on camera under Presenter demo · The east gate. Advance with Right Arrow or choose Play rehearsal timing. The witness quote holds for your cue. Try Record rehearsal to save your own timings. In OBS, put the camera over the reserved area on screen.\n10. Case Desk / project menu: choose a permanent folder, export a research bundle, or import an independent copy.\n\nNo network access is required. The example research watch is paused.\n';p.notebook=guide.text+'\nPRIVATE_NOTEBOOK_CANARY: research notes remain private.\n[['+quote.evidenceId+'|Witness account]]';guide.text=p.notebook;
 const sourceNote=createNote(p,{title:'Register follow-up · source-linked',context:{sourceId:register.id,page:1}});sourceNote.text='Check whether the register names an employer or the person supervising that shift. Open the linked PDF page and compare the competing claims.';
 const archivedNote=createNote(p,{title:'Earlier hypothesis · archived',context:{evidenceId:question.evidenceId}});archivedNote.text='Retained for review: the accounts might describe different gates.';archivedNote.archived=true;
 p.chapters=[{id:randomUUID(),title:'Presenter demo · The east gate'},{id:randomUUID(),title:'Board story and media'}];
 const makeView=(title,boardId,chapterId,ids)=>{const v={id:randomUUID(),boardId,chapterId,title,cardIds:ids,notes:'PRIVATE_PRESENTER_CANARY: explain that this investigation is fictional.',reveal:true,transition:'fade'};captureView(p,v);p.views.push(v);return v;};
 const presenterStep=(title,layout,card,headline,detail,notes,duration,hold=false)=>{
  const view=makeView(title,overview.id,p.chapters[0].id,card?[card.id]:[]);
  view.reveal=false;
  view.notes=notes;
  view.presenter={layout,cameraSide:'left',format:detail?'quote':'headline',headline,detail,hold,duration};
 };
 presenterStep('Open on camera','presenter',null,'','','Introduce the fictional east gate and ask which account you would trust.',5000);
 presenterStep('The official account','split',log,'The register says 9:32.','','Read the recorded time. Let the audience assume this settled the matter.',5500);
 presenterStep('The witness remembers 9:45','split',quote,'Still open at 9:45?','“The east gate was still open at about 9:45 PM.”','Let the contradiction land. This step waits for your cue in timed playback.',null,true);
 presenterStep('Bring back the register','card',log,'9:32 is what the register records.','Could the accounts refer to different gates or different clocks?','Point out the difference between a timestamp and an explanation.',6500);
 presenterStep('Close on camera','presenter',null,'','','Finish with what you would check next. Try Restart step for another take.',null,true);
 const intro=makeView('The witness and the written record',overview.id,p.chapters[1].id,[witness.id,quote.id,log.id]);intro.highlightId=witness.id;
 makeView('An open question, not a conclusion',overview.id,p.chapters[1].id,[quote.id,log.id,question.id,image.id]);
 const mediaView=makeView('Media consent and synthetic tone',media.id,p.chapters[1].id,[audioCard.id,imageReuse.id,pdfCard.id,quoteReuse.id]);mediaView.narration={sourceId:tone.id,start:0,end:2,delay:.25,volume:.2,autoplay:false,approved:false};
 createBookmark(p,{title:'Start · competing accounts',boardId:overview.id,cardId:quote.id,viewport:{x:20,y:10,zoom:.75}});createBookmark(p,{title:'Media lab',boardId:media.id,cardId:audioCard.id,viewport:{x:20,y:20,zoom:.8}});createBookmark(p,{title:'People and disputed reporting lines',boardId:people.id,cardId:peopleWitness.id,viewport:{x:20,y:10,zoom:.7}});
 const watch=createWatch({title:'Paused fictional research watch · no network run',kind:'page',urls:'https://example.com/harbor-demo-page',keywords:'gate',boardId:overview.id,evidenceId:question.evidenceId,intervalMinutes:60,requestBudget:2},Date.parse(DATE));p.research.watches.push(watch);const fixtureText='FICTIONAL LOCAL FIXTURE: the gate timing remains unresolved. No network retrieval was performed.';applyWatchResult(p,watch.id,{items:[{url:watch.urls[0],title:'Fictional gate update · review exercise',text:fixtureText,hash:sha(fixtureText),publisher:'Local demo fixture',publishedAt:'1908-10-14'}]},Date.parse(DATE));watch.paused=true;watch.lastStatus='Paused demonstration fixture; no network request has been made.';p.research.runs[0].status='fixture';p.research.runs[0].message='Generated locally for the review-inbox exercise; not fetched from the URL.';
 await addNewsroomSample(p,dir);
 guide.text+='\n## Try ranked board navigation\n\nOpen People & places from the board picker and choose Browse hierarchy. Press Enter twice to open Harbor Operations, then East Gate Crew. Press 2 to visit Eleanor Hayes, then Right Arrow to select Ada Bell in the same rank. Press Up to find Jonah Mason. Press Enter and choose Consulted → Mara Quinn to visit an unranked card in Archive & Records. Press Backspace to return to Jonah. Press G twice to return through Harbor Operations to the board overview. At the crew level, Home selects Jonah and End selects Theo Reed in rank 3, Trainees. On Theo, press Enter and follow Listed on → East Gate crew roster to see the evidence for his rank. Use the Navigation sounds button to mute the cues.\n';
 guide.text+='\n## Newsroom exercise\n\nOpen Claims and search for Juniper Hospital. Compare the paper-charts claim with the open data-theft claim. Open each excerpt in the nurse interview. The public post and secondhand report share one origin. To practice updating a reviewed claim, attach the later hospital confirmation from Sources and resolve the open follow-up.\n';
 p.notebook=guide.text;
 validateProject(p);const store=new Store();let bundlePath=null;try{await store.attach(dir,p.id);await store.save(p);if(bundle){bundlePath=path.join(dir,'Harbor-demo.lpbundle');await store.exportBundle(p,bundlePath);}}finally{await store.release();}
 await fs.writeFile(path.join(dir,'DEMO-README.txt'),'LAZARUS PI LOCAL DEMONSTRATION\n\nOpen this folder using Project menu > Open project folder.\nAll people, dates, quotations, documents and images are fictional.\nAudio is a synthetic calibration tone, not speech or witness testimony.\nThe research watch is paused and its finding is a locally generated fixture.\nNo network request was performed. Keep it paused for offline testing.\nImages and narration begin unapproved. Review them before audience approval.\nFull walkthrough: docs/manual-test-roadmap.md in the repository.\n\nThis generator refuses existing destinations; edit this copy freely.\n',{flag:'wx'});
 return {dir,project:p,bundlePath};
}
