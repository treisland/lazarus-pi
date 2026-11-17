export const VERSION = 1;
export const COLORS = ['#247665','#b65343','#5966b6','#a77825','#737d88'];
const id = () => globalThis.crypto.randomUUID();
export const clone = value => structuredClone(value);
export function blankProject(title='Untitled investigation') {
 return {schemaVersion:VERSION,id:id(),title,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),notebook:'',cards:[],sources:[],connections:[],sections:[],chapters:[{id:id(),title:'Chapter 1'}],views:[]};
}
export function card(type='note',x=100,y=100) {
 return {id:id(),type,title:type==='question'?'Open question':'New '+type,text:'',x,y,width:260,height:210,color:'#ffffff',status:'Unreviewed',tags:'',private:false,citations:[],sourceId:null,sectionId:null};
}
export function sampleProject() {
 const p=blankProject('The Harbor Archive');
 const source1={id:id(),title:'Harbor oral history',kind:'reference',url:'',author:'Fictional archive',date:'1908-10-14',description:'Fictional demonstration source. No historical claim is implied.'};
 const source2={id:id(),title:'Station log',kind:'reference',url:'',author:'Fictional station records',date:'1908-10-14',description:'Invented for this sample investigation.'};
 p.sources=[source1,source2];
 const a={...card('person',100,130),title:'Eleanor Hayes',text:'Harbor attendant and witness. What did Eleanor see that evening?',status:'Reported',citations:[{sourceId:source1.id,locator:'Interview, paragraph 1'}]};
 const b={...card('quote',430,130),title:'Witness statement',text:'“The gate was still open at 9:45.”',status:'Reported',citations:[{sourceId:source1.id,locator:'Interview, paragraph 3'}]};
 const c={...card('source',760,130),title:'Station log',text:'The evening entry records the gate as closed at 9:32 PM.',status:'Documented',citations:[{sourceId:source2.id,locator:'Page 5'}]};
 const d={...card('question',430,430),title:'Who returned to the pier?',text:'Compare the original account with the station record. Could the times refer to different gates?',status:'Open question',color:'#fff4d8'};
 const e={...card('note',760,430),title:'Research next steps',text:'Locate the original log. Check whether the interview date is accurate. Keep interpretation separate from source material.',private:true};
 const sec={id:id(),title:'Witness accounts',x:65,y:75,width:635,height:275,collapsed:false};
 a.sectionId=sec.id;b.sectionId=sec.id;p.sections=[sec];p.cards=[a,b,c,d,e];
 p.connections=[{id:id(),from:a.id,to:b.id,fromAnchor:'right',toAnchor:'left',label:'reports',color:COLORS[0],style:'thread',width:3,arrow:false,notes:'',citations:[]},
 {id:id(),from:b.id,to:c.id,fromAnchor:'right',toAnchor:'left',label:'contradicts',color:COLORS[1],style:'thread',width:3,arrow:true,notes:'The witness places the gate open after the recorded closing time. This discrepancy needs investigation.',citations:[{sourceId:source1.id,locator:'Paragraph 3'},{sourceId:source2.id,locator:'Page 5'}]},
 {id:id(),from:b.id,to:d.id,fromAnchor:'bottom',toAnchor:'top',label:'raises question',color:COLORS[2],style:'clean',width:2,arrow:true,notes:'',citations:[]}];
 p.notebook='## Investigation brief\n\nThis is a fictional demonstration project.\n\nQuestions\n• Are the two accounts referring to the same gate?\n• Is either time approximate?\n\nResearch decisions\nKeep reported recollections separate from documented records.';
 p.views=[{id:id(),chapterId:p.chapters[0].id,title:'The accounts',cardIds:[a.id,b.id,c.id],notes:'Introduce the witness and the discrepancy. Explain that this example is fictional.',reveal:true},
 {id:id(),chapterId:p.chapters[0].id,title:'An open question',cardIds:[b.id,c.id,d.id],notes:'Invite alternative explanations. Do not treat a sourced statement as automatically verified.',reveal:true}];
 return p;
}
function assert(v,msg){if(!v)throw Error(msg);}
function str(v,max=20000){return typeof v==='string' && v.length<=max;}
export function validateProject(p) {
 assert(p && typeof p==='object' && p.schemaVersion===VERSION,'Unsupported project format.');
 assert(str(p.id,100)&&str(p.title,200)&&str(p.notebook,500000),'Invalid project details.');
 for(const k of ['cards','sources','connections','sections','chapters','views'])assert(Array.isArray(p[k])&&p[k].length<=5000,'Invalid '+k);
 const all=new Set();
 for(const k of ['cards','sources','connections','sections','chapters','views'])for(const o of p[k]){
 assert(o&&str(o.id,100)&&/^[a-zA-Z0-9_-]+$/.test(o.id)&&!all.has(o.id),'Invalid or duplicated identity.');all.add(o.id);
 }
 const cs=new Set(p.cards.map(x=>x.id)),ss=new Set(p.sources.map(x=>x.id)),sections=new Set(p.sections.map(x=>x.id)),chs=new Set(p.chapters.map(x=>x.id));
 const cites=(arr)=>{assert(Array.isArray(arr)&&arr.length<=100,'Invalid citations.');for(const c of arr)assert(c&&ss.has(c.sourceId)&&str(c.locator,2000),'Invalid citation.');};
 const num=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
 for(const c of p.cards){
 assert(['note','person','event','quote','source','question','image','audio'].includes(c.type),'Invalid card type.');
 assert(str(c.title,200)&&str(c.text)&&str(c.tags,2000)&&str(c.status,100),'Invalid card text.');
 assert(num(c.x,-100000,100000)&&num(c.y,-100000,100000)&&num(c.width,160,1200)&&num(c.height,120,1200),'Invalid card geometry.');
 assert(/^#[a-fA-F0-9]{6}$/.test(c.color)&&typeof c.private==='boolean','Invalid card appearance.');
 assert(!c.sectionId||sections.has(c.sectionId),'Missing section.');assert(!c.sourceId||ss.has(c.sourceId),'Missing source.');cites(c.citations);
 }
 for(const s of p.sources)assert(str(s.title,200)&&['reference','url','image','audio','document'].includes(s.kind)&&(!s.asset||/^assets\/[a-zA-Z0-9_.-]+$/.test(s.asset))&&(!s.url||str(s.url,4000))&&(!s.description||str(s.description)),'Invalid source.');
 for(const s of p.sources)if(s.asset)assert(/\.(png|jpe?g|webp|gif|mp3|wav|ogg|m4a|pdf|txt)$/i.test(s.asset),'Unsupported asset file type.');
 const anchors=['top','right','bottom','left'];
 for(const c of p.connections){assert(cs.has(c.from)&&cs.has(c.to)&&c.from!==c.to,'Missing connection target.');assert(anchors.includes(c.fromAnchor)&&anchors.includes(c.toAnchor),'Invalid anchor.');assert(str(c.label,200)&&str(c.notes)&&['clean','thread','yarn','dashed'].includes(c.style)&&/^#[a-fA-F0-9]{6}$/.test(c.color)&&num(c.width,1,10)&&typeof c.arrow==='boolean','Invalid connection.');cites(c.citations);}
 for(const s of p.sections)assert(str(s.title,200)&&num(s.x,-100000,100000)&&num(s.y,-100000,100000)&&num(s.width,200,100000)&&num(s.height,150,100000)&&typeof s.collapsed==='boolean','Invalid section.');
 for(const c of p.chapters)assert(str(c.title,200),'Invalid chapter.');
 for(const v of p.views)assert(chs.has(v.chapterId)&&str(v.title,200)&&str(v.notes)&&typeof v.reveal==='boolean'&&Array.isArray(v.cardIds)&&v.cardIds.length<=5000&&v.cardIds.every(x=>cs.has(x)),'Invalid story view.');
 return p;
}
export function removeCard(p,cardId){
 p.cards=p.cards.filter(c=>c.id!==cardId);p.connections=p.connections.filter(c=>c.from!==cardId&&c.to!==cardId);
 p.views.forEach(v=>{if(v.cardIds.includes(cardId)){v.cardIds=v.cardIds.filter(x=>x!==cardId);v.needsReview=true;}});
}
export function duplicateCards(p,ids){
 const map=new Map(),added=[];
 for(const c of p.cards.filter(c=>ids.includes(c.id))){const n=clone(c);n.id=id();n.x+=35;n.y+=35;n.title+=' (copy)';map.set(c.id,n.id);added.push(n);}
 const links=p.connections.filter(c=>map.has(c.from)&&map.has(c.to)).map(c=>({...clone(c),id:id(),from:map.get(c.from),to:map.get(c.to)}));
 p.cards.push(...added);p.connections.push(...links);return added.map(c=>c.id);
}
export function audienceProjection(p,viewId){
 const v=p.views.find(v=>v.id===viewId);if(!v)throw Error('Select a story view first.');
 const visible=p.cards.filter(c=>v.cardIds.includes(c.id)&&!c.private);
 const ids=new Set(visible.map(c=>c.id));
 // Original local files and URLs are intentionally omitted from this alpha's audience projection.
 return {title:p.title,viewTitle:v.title,reveal:v.reveal,cards:visible.map(c=>({id:c.id,type:c.type,title:c.title,text:c.text,x:c.x,y:c.y,width:c.width,height:c.height,color:c.color,status:c.status,citations:c.citations.map(ci=>({title:p.sources.find(s=>s.id===ci.sourceId)?.title||'Source',locator:ci.locator}))})),
 connections:p.connections.filter(c=>ids.has(c.from)&&ids.has(c.to)).map(c=>({id:c.id,from:c.from,to:c.to,fromAnchor:c.fromAnchor,toAnchor:c.toAnchor,label:c.label,color:c.color,width:c.width,style:c.style,arrow:c.arrow}))};
}
export class History {
 constructor(){this.past=[];this.future=[];}
 record(p){this.past.push(clone(p));if(this.past.length>80)this.past.shift();this.future=[];}
 undo(p){if(!this.past.length)return p;this.future.push(clone(p));return this.past.pop();}
 redo(p){if(!this.future.length)return p;this.past.push(clone(p));return this.future.pop();}
}
export function anchor(c,side){return side==='top'?{x:c.x+c.width/2,y:c.y}:side==='bottom'?{x:c.x+c.width/2,y:c.y+c.height}:side==='left'?{x:c.x,y:c.y+c.height/2}:{x:c.x+c.width,y:c.y+c.height/2};}
export function connectionPath(a,b,style='clean'){
 if(style==='clean'||style==='dashed')return 'M '+a.x+' '+a.y+' L '+b.x+' '+b.y;
 const bend=Math.max(45,Math.min(160,Math.abs(b.x-a.x)*.4));
 return 'M '+a.x+' '+a.y+' C '+(a.x+bend)+' '+a.y+', '+(b.x-bend)+' '+b.y+', '+b.x+' '+b.y;
}
