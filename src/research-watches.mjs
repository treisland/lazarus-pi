import {reuseEvidence} from './core.mjs';
export const RESEARCH_VERSION=1;
const uuid=()=>crypto.randomUUID();
const bounded=(v,n)=>typeof v==='string'&&v.length<=n;
export function researchState(p){return p.research??={version:RESEARCH_VERSION,watches:[],findings:[],runs:[],digestSeenAt:null};}
export function validateResearch(p){
 if(!p||p.research===undefined)return;
 const r=p.research,fail=()=>{throw Error('Invalid research watch data.');};
 if(!r||r.version!==1||!Array.isArray(r.watches)||!Array.isArray(r.findings)||!Array.isArray(r.runs)||r.watches.length>100||r.findings.length>5000||r.runs.length>1000)fail();
 const identity=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,200}$/.test(v);const date=v=>v===null||typeof v==='string'&&v.length<=100&&Number.isFinite(Date.parse(v));if(!date(r.digestSeenAt))fail();
 const ids=new Set();for(const w of r.watches){if(!w||!identity(w.id)||ids.has(w.id)||!bounded(w.title,200)||!['rss','page'].includes(w.kind)||!Array.isArray(w.urls)||!w.urls.length||w.urls.length>20||w.urls.some(u=>!validPublicURL(u))||!bounded(w.keywords,2000)||!bounded(w.exclusions,2000)||typeof w.paused!=='boolean'||!Number.isInteger(w.intervalMinutes)||w.intervalMinutes<15||w.intervalMinutes>43200||!Number.isInteger(w.requestBudget)||w.requestBudget<1||w.requestBudget>20||w.runBudgetSeconds!==undefined&&(!Number.isInteger(w.runBudgetSeconds)||w.runBudgetSeconds<15||w.runBudgetSeconds>120)||w.boardId&&!p.boards.some(b=>b.id===w.boardId)||w.evidenceId&&!p.evidence.some(e=>e.id===w.evidenceId)||!Array.isArray(w.snapshots)||w.snapshots.length>20)fail();if(!date(w.lastRunAt)||!date(w.nextRunAt)||!bounded(w.lastStatus,1000)||!Number.isInteger(w.failures)||w.failures<0||w.failures>10||w.cursor!==undefined&&(!Number.isInteger(w.cursor)||w.cursor<0||w.cursor>20))fail();ids.add(w.id);for(const s of w.snapshots)if(!validPublicURL(s.url)||!bounded(s.text,100000)||!/^[a-f0-9]{64}$/.test(s.hash))fail();}
 if(r.watches.reduce((sum,w)=>sum+w.snapshots.reduce((n,s)=>n+s.text.length,0),0)>2000000)throw Error('Research snapshot budget exceeds 2,000,000 characters. Remove unused watches.');
 const findingIds=new Set();for(const f of r.findings){if(!f||!identity(f.id)||findingIds.has(f.id)||!validPublicURL(f.url)||!bounded(f.title,500)||!bounded(f.excerpt,20000)||!bounded(f.previousText,20000)||!/^[a-f0-9]{64}$/.test(f.hash)||!Array.isArray(f.watchIds)||f.watchIds.length>100||f.watchIds.some(id=>!identity(id))||new Set(f.watchIds).size!==f.watchIds.length||!['new','approved','dismissed','muted'].includes(f.state)||!date(f.retrievedAt)||!bounded(f.publisher,500)||!bounded(f.publishedAt,200)||f.evidenceId&&!p.evidence.some(e=>e.id===f.evidenceId))fail();findingIds.add(f.id);}
 for(const run of r.runs)if(!run||!identity(run.watchId)||!date(run.at)||!bounded(run.status,40)||!bounded(run.message,1000)||!Number.isInteger(run.added)||run.added<0)fail();
}
export function validPublicURL(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&![...u.searchParams.keys()].some(k=>/^(api[_-]?key|access[_-]?token|auth|authorization|password|secret|token)$/i.test(k))&&value.length<=4000;}catch{return false;}}
export function canonicalURL(value){const u=new URL(value);u.hash='';for(const k of [...u.searchParams.keys()])if(k.startsWith('utm_')||['fbclid','gclid'].includes(k))u.searchParams.delete(k);u.searchParams.sort();return u.href;}
export function createWatch(values,now=Date.now()){return {id:uuid(),title:String(values.title).trim().slice(0,200),kind:values.kind,urls:[...new Set(String(values.urls).split(/\n/).map(s=>s.trim()).filter(Boolean).map(canonicalURL))],keywords:values.keywords||'',exclusions:values.exclusions||'',boardId:values.boardId||null,evidenceId:values.evidenceId||null,intervalMinutes:Number(values.intervalMinutes||60),requestBudget:Number(values.requestBudget||5),runBudgetSeconds:Number(values.runBudgetSeconds||45),paused:false,lastRunAt:null,nextRunAt:new Date(now).toISOString(),failures:0,lastStatus:'Never checked',snapshots:[]};}
export function dueWatches(p,now=Date.now()){return researchState(p).watches.filter(w=>!w.paused&&(!w.nextRunAt||Date.parse(w.nextRunAt)<=now));}
export function matchesWatch(w,item){const text=(item.title+' '+item.text).toLowerCase();const tokens=s=>s.split(',').map(t=>t.trim().toLowerCase()).filter(Boolean);const yes=tokens(w.keywords),no=tokens(w.exclusions);return (!yes.length||yes.some(t=>text.includes(t)))&&!no.some(t=>text.includes(t));}
export function comparisonContext(previous,current,limit=20000){
 if(previous.length<=limit&&current.length<=limit)return {previousText:previous,excerpt:current};
 let offset=0;while(offset<Math.min(previous.length,current.length)&&previous[offset]===current[offset])offset++;
 const start=Math.max(0,offset-Math.floor(limit/4)),label=start?'[Context beginning at character '+(start+1)+'; first difference at '+(offset+1)+']\n':'';
 const available=limit-label.length;return {previousText:label+previous.slice(start,start+available),excerpt:label+current.slice(start,start+available)};
}
export function applyWatchResult(p,watchId,result,now=Date.now()){
 const r=researchState(p),w=r.watches.find(w=>w.id===watchId);if(!w||w.paused)return {added:0};
 const at=new Date(now).toISOString();let added=0,storageWarning='';if(Number.isInteger(result.cursor))w.cursor=result.cursor;
 if(result.error){w.failures=Math.min(10,(w.failures||0)+1);w.lastStatus=result.error.slice(0,1000);}else{
 w.failures=result.warning?Math.min(10,(w.failures||0)+1):0;w.lastStatus=result.warning?('Partial check: '+result.warning).slice(0,1000):'Checked successfully';if(Number.isInteger(result.cursor))w.cursor=result.cursor;
 for(const item of result.items||[]){if(!validPublicURL(item.url))continue;const url=canonicalURL(item.url),previous=w.snapshots.find(s=>s.url===url);const changed=!!previous&&previous.hash!==item.hash;
 if(w.kind==='page'&&r.watches.reduce((sum,watch)=>sum+watch.snapshots.reduce((n,s)=>n+s.text.length,0),0)-(previous?.text.length||0)+item.text.length>2000000){storageWarning='Snapshot storage budget reached (2,000,000 characters). Delete unused watches or choose smaller pages.';continue;}
 const comparison=w.kind==='page'&&changed?comparisonContext(previous.text,item.text):{excerpt:item.text.slice(0,20000),previousText:''};
 if(matchesWatch(w,item)&&(!previous||changed)){
 let finding=r.findings.find(f=>f.url===url&&f.hash===item.hash);
 const muted=r.findings.some(f=>f.url===url&&f.state==='muted');
 if(finding){if(!finding.watchIds.includes(w.id))finding.watchIds.push(w.id);}else if(!muted&&r.findings.length<5000){finding={id:uuid(),url,title:item.title.slice(0,500),publisher:(item.publisher||new URL(url).hostname).slice(0,500),publishedAt:(item.publishedAt||'').slice(0,200),retrievedAt:at,excerpt:comparison.excerpt,previousText:comparison.previousText,hash:item.hash,watchIds:[w.id],state:'new',evidenceId:null};r.findings.push(finding);added++;}
 }
 if(w.kind==='page'){const snap={url,hash:item.hash,text:item.text};if(previous)Object.assign(previous,snap);else if(w.snapshots.length<20)w.snapshots.push(snap);}
 }
 }
 if(storageWarning){w.lastStatus=storageWarning;w.failures=Math.min(10,w.failures+1);}
 w.lastRunAt=at;w.nextRunAt=new Date(now+Math.max(w.intervalMinutes*60000,Math.min(86400000,60000*2**w.failures))).toISOString();
 r.runs.push({watchId:w.id,at,status:result.error?'error':result.warning||storageWarning?'partial':'ok',message:result.error||result.warning||storageWarning||`${added} new findings`,added});if(r.runs.length>1000)r.runs.splice(0,r.runs.length-1000);return {added};
}
export function approveFinding(p,id,{title,text,boardId}={},helpers){const r=researchState(p),f=r.findings.find(f=>f.id===id);if(!f)throw Error('Finding no longer exists.');if(f.evidenceId&&p.evidence.some(e=>e.id===f.evidenceId)){const placement=p.cards.find(c=>c.evidenceId===f.evidenceId);f.state='approved';return placement||reuseEvidence(p,f.evidenceId,boardId||r.watches.find(w=>f.watchIds.includes(w.id))?.boardId||p.boards[0].id,160,150);}
 const source={id:uuid(),title:f.title,kind:'url',url:f.url,author:f.publisher,date:f.publishedAt,description:'Retrieved '+f.retrievedAt+'; reviewed research-watch finding.'};p.sources.push(source);const c=helpers.card('quote',160,150);c.title=(title||f.title).slice(0,200);c.text=(text??f.excerpt).slice(0,20000);c.status='Reported';c.sourceId=source.id;c.citations=[{sourceId:source.id,locator:'Retrieved '+f.retrievedAt}];const placement=helpers.addEvidence(p,c,boardId||r.watches.find(w=>f.watchIds.includes(w.id))?.boardId||p.boards[0].id);f.evidenceId=placement.evidenceId;f.state='approved';return placement;}
