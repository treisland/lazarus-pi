import {playDeskEvent} from './desk-audio.mjs';
import {findingContexts} from './evidence-navigation.mjs';
import {researchState,createWatch,dueWatches,applyWatchResult,approveFinding,validateResearch} from './research-watches.mjs';
import {card,addEvidence,clone} from './core.mjs';
import {createFilterPopover,filterResultText,renderFilterChips} from './workspace-filters.mjs';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function setupResearchUI({getProject,getCaseKey,getBoard,mutate,form,toast,jumpCard,navigateEvidence,onBoard,showPanel,isAvailable=()=>true,syncProject}){
 const host=document.querySelector('#research-panel');let busy=false,filter='new',query='',scope='board',runningId=null,filterCase=null;const timers=new Set(),generations=new Map();
 const stateLabels={new:'New',approved:'Approved',dismissed:'Dismissed',muted:'Muted',all:'All states'};
 const scopeLabels={board:'This board and case-wide',project:'Entire case'};
 function element(tag,text){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node;}
 function optionField(name,choices,value,label){
  const control=element('select');control.dataset.watchFilter=name;control.setAttribute('aria-label',label);
  for(const [key,text] of Object.entries(choices))control.add(new Option(text,key));
  control.value=value;return control;
 }
 function focusFindings(){host.querySelector('[data-watch-filter=query]')?.focus();}
 function resetFilters(){scope='board';filter='new';query='';render();focusFindings();}
 function broadenFilters(){scope='project';filter='all';query='';render();focusFindings();}
 const browser=Boolean(window.desktop.web),approvals=new Map();
 const browserScheduling=browser&&Boolean(navigator.locks);
 const invalidate=id=>{approvals.delete(id);generations.set(id,(generations.get(id)||0)+1);};
 const config=w=>JSON.stringify([w.kind,w.urls,w.keywords,w.exclusions,w.boardId,w.evidenceId,w.intervalMinutes,w.requestBudget,w.runBudgetSeconds]);
 const watchScope=(p,w)=>JSON.stringify([p.id,config(w),window.desktop.webJobConnectionStamp?.()]);
 const approved=(p,w)=>approvals.get(w.id)===watchScope(p,w);
 function toggleSchedule(p,w){
  if(!w||w.paused)return;
  if(approved(p,w)){approvals.delete(w.id);render();return;}
  const disclosure=`Allow “${w.title}” to run every ${w.intervalMinutes} minutes while this case is open?\n\nThe browser sends the public URLs and request limits to ${location.origin}. The service may follow public redirects and feed links. Keywords and comparisons stay in this browser.\n\n${w.urls.join('\n')}\n\nInclude: ${w.keywords || 'Any'}\nExclude: ${w.exclusions || 'None'}`;
  if(confirm(disclosure)){approvals.set(w.id,watchScope(p,w));render();}
 }
 function contexts(p,f){return '<div class="finding-context" aria-label="Research context">'+findingContexts(p,f).map(c=>'<div class="finding-context-row" data-watch-context="'+c.watchId+'"><strong>'+esc(c.watchTitle)+'</strong>'+(c.deleted?'<span>'+esc(c.boardTitle)+'</span>':(c.boardId?'<button data-finding-board="'+c.boardId+'">Board: '+esc(c.boardTitle)+'</button>':'<span>Entire project</span>')+(c.evidenceId?'<button data-finding-claim="'+c.evidenceId+'" data-context-board="'+(c.boardId||'')+'">Claim: '+esc(c.claimTitle)+'</button>':'<span>No linked claim</span>'))+'</div>').join('')+'</div>';}
 function render(){
  const p=getProject(),r=researchState(p),board=getBoard();
  if(filterCase!==p.id){filterCase=p.id;scope='board';filter='new';query='';}
  const focused=host.contains(document.activeElement)?document.activeElement:null;
  const filterFocus=focused?.dataset.watchFilter;
  const cursor=filterFocus==='query'?[focused.selectionStart,focused.selectionEnd]:null;
  const reopen=Boolean(host.querySelector('#research-alert-filters:popover-open'));
  const watches=r.watches.filter(w=>scope==='project'||!w.boardId||w.boardId===board);
  const ids=new Set(watches.map(w=>w.id));
  const term=query.trim().toLowerCase();
  const findings=r.findings.filter(f=>(scope==='project'||f.watchIds.some(id=>ids.has(id)))&&(filter==='all'||f.state===filter)
    &&(!term||(f.title+' '+f.excerpt+' '+f.publisher).toLowerCase().includes(term))).sort((a,b)=>b.retrievedAt.localeCompare(a.retrievedAt));
  const unseen=r.findings.filter(f=>f.state==='new'&&(!r.digestSeenAt||f.retrievedAt>r.digestSeenAt)).length;
 const nav=document.querySelector('[data-panel=research]');if(nav)nav.querySelector('b').textContent=r.findings.filter(f=>f.state==='new').length;
 host.innerHTML='<div class="watch-privacy">Public source URLs are checked '+(browser?'through this site’s Research service.':'by Lazarus PI.')+' Keywords are matched locally. Findings are untrusted research until reviewed. Text comparisons support up to 100,000 normalized characters per page/feed item and 2,000,000 stored snapshot characters per project. Monitoring runs only while this app and project are open; no closed-app alerts.</div><div class="watch-toolbar"><button class="primary" data-watch-action="create">＋ New watch</button><button data-watch-action="run-all" '+(busy?'disabled':'')+'>Check due watches</button></div>'+
 '<button class="watch-digest" data-watch-action="digest">Daily digest · '+unseen+' new findings since your last review</button><h2>Research watches</h2>'+(watches.length?watches.map(w=>'<article class="watch-tile"><div><strong>'+esc(w.title)+'</strong><span class="watch-status">'+(runningId===w.id?'Checking…':w.paused?'Paused':esc(w.lastStatus))+'</span></div><p>'+esc(w.kind.toUpperCase())+' · '+esc(w.boardId?p.boards.find(b=>b.id===w.boardId)?.title:'Entire project')+(w.evidenceId?' · Claim: '+esc(p.evidence.find(e=>e.id===w.evidenceId)?.title):'')+'</p><small>Last: '+esc(w.lastRunAt?new Date(w.lastRunAt).toLocaleString():'Never')+' · Next: '+esc(w.paused?'Paused':new Date(w.nextRunAt).toLocaleString())+' · '+w.requestBudget+' requests/run</small><div class="watch-actions"><button data-watch-run="'+w.id+'" '+(busy||w.paused?'disabled':'')+'>Check now</button><button data-watch-edit="'+w.id+'">Edit</button><button data-watch-pause="'+w.id+'">'+(w.paused?'Resume':'Pause')+'</button>'+(browserScheduling&&!w.paused?'<button data-watch-schedule="'+w.id+'">'+(approved(p,w)?'Stop in this tab':'Allow in this tab')+'</button>':'')+'<button data-watch-delete="'+w.id+'">Delete</button></div></article>').join(''):'<p>No watches yet. Monitor a public RSS feed or a specific page.</p>')+
 '<h2>Evidence inbox</h2><div data-watch-finding-tools></div>'+(findings.length?findings.map(f=>'<article class="finding-tile" tabindex="-1" id="finding-'+f.id+'"><span class="watch-status">'+esc(f.state)+'</span><h3>'+esc(f.title)+'</h3><p class="finding-url">'+esc(f.url)+'</p><small>'+esc(f.publisher)+' · Published: '+esc(f.publishedAt||'Not provided')+' · Retrieved: '+esc(new Date(f.retrievedAt).toLocaleString())+'</small>'+contexts(p,f)+(f.previousText?'<details><summary>Page changed — compare previous text</summary><h4>Previous</h4><p>'+esc(f.previousText)+'</p><h4>Current</h4><p>'+esc(f.excerpt)+'</p></details>':'<p class="finding-excerpt">'+esc(f.excerpt)+'</p>')+'<div class="watch-actions"><button data-finding-open="'+f.id+'">Open source</button><button data-finding-approve="'+f.id+'">'+(f.state==='approved'?'Open evidence':'Review & approve…')+'</button><button data-finding-state="dismissed" data-finding-id="'+f.id+'">Dismiss</button><button data-finding-state="muted" data-finding-id="'+f.id+'">Mute URL</button>'+(f.state!=='new'?'<button data-finding-state="new" data-finding-id="'+f.id+'">Return to inbox</button>':'')+'</div></article>').join(''):'<div data-watch-empty></div>')+
 '<details><summary>Recent run history</summary>'+r.runs.slice(-30).reverse().map(run=>'<p>'+esc(new Date(run.at).toLocaleString())+' · '+esc(r.watches.find(w=>w.id===run.watchId)?.title||'Deleted watch')+' · '+esc(run.status)+': '+esc(run.message)+'</p>').join('')+'</details>';
  const tools=host.querySelector('[data-watch-finding-tools]');
  const filters=createFilterPopover('research-alert-filters',{title:'Research alert filters'});
  const boardScope=optionField('scope',scopeLabels,scope,'Watch scope');
  const state=optionField('state',stateLabels,filter,'Review state');
  const search=element('input');search.type='search';search.dataset.watchFilter='query';
  search.setAttribute('aria-label','Relevance search');
  search.value=query;search.placeholder='Title, excerpt or publisher';
  const scopeLabel=element('label','Scope');scopeLabel.append(boardScope);
  filters.body.append(scopeLabel);
  const stateLabel=element('label','Review state');stateLabel.append(state);
  const bar=element('div');bar.className='watch-toolbar';bar.append(search,stateLabel,filters.trigger,filters.panel);
  const active=[];
  if(scope!=='board')active.push({label:'Scope · '+scopeLabels[scope],remove:()=>{scope='board';render();focusFindings();}});
  if(filter!=='new')active.push({label:'State · '+stateLabels[filter],remove:()=>{filter='new';render();focusFindings();}});
  if(term)active.push({label:'Search · '+query.trim(),remove:()=>{query='';render();focusFindings();}});
  const chips=element('div');renderFilterChips(chips,active,{clear:resetFilters});filters.setCount(active.length);
  const count=element('p',filterResultText(findings.length,r.findings.length,'finding'));count.setAttribute('role','status');
  count.className='research-filter-count';
  tools.append(bar,chips,count);
  const empty=host.querySelector('[data-watch-empty]');
  if(empty){
    empty.append(element('p',r.findings.length?'No findings match this view.':'No findings yet. Check a watch to look for new findings.'));
    if(r.findings.length){
      const broaden=element('button','Show all project findings');broaden.type='button';broaden.onclick=broadenFilters;
      empty.append(broaden);
    }
  }
  if(reopen&&filters.trigger.getClientRects().length)filters.panel.showPopover();
  if(filterFocus){
    const replacement={scope:boardScope,state,query:search}[filterFocus];
    replacement?.focus({preventScroll:true});
    if(cursor) search.setSelectionRange(...cursor);
  }
 }
 async function edit(id){const p=getProject(),r=researchState(p),old=r.watches.find(w=>w.id===id);const values=await form(old?'Edit research watch':'Create research watch',[
 {name:'title',label:'Watch name',value:old?.title||'',required:true},{name:'kind',label:'Source adapter',type:'select',value:old?.kind||'rss',options:[{value:'rss',label:'RSS / Atom feed'},{value:'page',label:'Selected public page'}]},
 {name:'urls',label:'Public URLs (one per line, maximum 20)',type:'textarea',value:old?.urls.join('\n')||'',max:20000},{name:'keywords',label:'Include any keywords (comma separated; blank matches all)',value:old?.keywords||'',max:2000},{name:'exclusions',label:'Exclude keywords (comma separated)',value:old?.exclusions||'',max:2000},
 {name:'boardId',label:'Watch scope',type:'select',value:old?.boardId??getBoard(),options:[{value:'',label:'Entire project'},...p.boards.map(b=>({value:b.id,label:b.title}))]},{name:'evidenceId',label:'Related evidence / claim',type:'select',value:old?.evidenceId||'',options:[{value:'',label:'No linked claim'},...p.evidence.map(e=>({value:e.id,label:e.title}))]},
 {name:'intervalMinutes',label:'Check interval in minutes (15–43200)',type:'number',value:old?.intervalMinutes||60},{name:'runBudgetSeconds',label:'Run time budget in seconds (15–120; includes DNS, redirects and active requests)',type:'number',value:old?.runBudgetSeconds||45},{name:'requestBudget',label:'Maximum requests per run (1–20, including redirects)',type:'number',value:old?.requestBudget||5}
 ],'Save watch');if(!values||getProject()!==p)return;try{const watch=createWatch(values),candidate=clone(p);researchState(candidate).watches=old?r.watches.map(w=>w.id===id?{...watch,id:old.id,paused:old.paused,snapshots:old.snapshots,lastRunAt:old.lastRunAt}:w):[...r.watches,watch];validateResearch(candidate);if(old)invalidate(id);mutate(()=>p.research=candidate.research);}catch(e){toast(e.message,true);}}
 async function check(id,scheduled=false){
  if(!browserScheduling)return executeCheck(id);
  const p=getProject();
  await navigator.locks.request('lazarus-pi-research:'+getCaseKey(),{ifAvailable:true},async lock=>{
   if(!lock||busy||!isAvailable()||getProject()!==p)return;
   try{
    await syncProject();
    const watch=researchState(p).watches.find(item=>item.id===id);
    if(!isAvailable()||getProject()!==p||!watch||(scheduled&&!approved(p,watch)))return;
    await executeCheck(id);
    if(isAvailable()&&getProject()===p)await syncProject();
   }catch(error){approvals.delete(id);render();toast(error.message,true);}
  });
 }
 async function executeCheck(id){const p=getProject(),w=researchState(p).watches.find(w=>w.id===id);if(busy||!w||w.paused)return;const generation=generations.get(id)||0,configuration=config(w);busy=true;runningId=id;render();try{let result;try{result=await window.desktop.runResearchWatch(clone(w));}catch(e){result={error:e.message,items:[]};}if(getProject()!==p)return;const latest=researchState(p).watches.find(w=>w.id===id);if(!latest||latest.paused||(generations.get(id)||0)!==generation||config(latest)!==configuration)return;let added=0;mutate(()=>{added=applyWatchResult(p,id,result).added;},{render:false});if(added){toast(added+' research finding'+(added===1?'':'s')+' ready to review. Open Research alerts.');const n=document.querySelector('[data-panel=research]');n?.classList.add('has-findings');const alert=document.querySelector('#toast');alert.dataset.findingId=researchState(p).findings.filter(f=>f.watchIds.includes(id)&&f.state==='new').at(-1)?.id||'';alert.setAttribute('role','button');alert.tabIndex=0;playDeskEvent('alert.actionable.shown');}}finally{busy=false;runningId=null;render();}}
 host.addEventListener('change',e=>{
  if(e.target.dataset.watchFilter==='scope')scope=e.target.value;
  else if(e.target.dataset.watchFilter==='state')filter=e.target.value;
  else return;
  render();
 });
 function updateSearch(e){if(e.target.dataset.watchFilter!=='query'||e.isComposing)return;query=e.target.value;render();}
 host.addEventListener('input',updateSearch);
 host.addEventListener('compositionend',updateSearch);
 host.addEventListener('keydown',e=>{
  if(e.key!=='Enter'||e.isComposing||e.target.dataset.watchFilter!=='query')return;
  e.preventDefault();updateSearch(e);
 });
 host.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;try{const p=getProject(),r=researchState(p);if(b.dataset.findingBoard){if(p.boards.some(board=>board.id===b.dataset.findingBoard))onBoard(b.dataset.findingBoard);else toast('This board is no longer available.',true);return;}if(b.dataset.findingClaim){await navigateEvidence(b.dataset.findingClaim,{preferredBoardId:b.dataset.contextBoard||getBoard()});return;}if(b.dataset.watchAction==='create')return await edit();if(b.dataset.watchAction==='digest'){filter='new';mutate(()=>r.digestSeenAt=new Date().toISOString());return;}if(b.dataset.watchAction==='run-all'){for(const w of dueWatches(p))await check(w.id);return;}if(b.dataset.watchEdit)return await edit(b.dataset.watchEdit);if(b.dataset.watchRun)return await check(b.dataset.watchRun);if(b.dataset.watchSchedule)return toggleSchedule(p,r.watches.find(w=>w.id===b.dataset.watchSchedule));if(b.dataset.watchPause){invalidate(b.dataset.watchPause);mutate(()=>{const w=r.watches.find(w=>w.id===b.dataset.watchPause);w.paused=!w.paused;if(!w.paused)w.nextRunAt=new Date(Date.now()+w.intervalMinutes*60000).toISOString();});return;}if(b.dataset.watchDelete){if(confirm('Delete this watch? Existing findings and evidence are kept.')){invalidate(b.dataset.watchDelete);mutate(()=>r.watches=r.watches.filter(w=>w.id!==b.dataset.watchDelete));playDeskEvent('items.delete.succeeded');}return;}
 const id=b.dataset.findingApprove||b.dataset.findingOpen||b.dataset.findingId,f=r.findings.find(f=>f.id===id);if(!f)return;
 if(b.dataset.findingState){mutate(()=>f.state=b.dataset.findingState);return;}
 if(b.dataset.findingOpen){await window.desktop.openResearchURL(f.url);return;}
 if(b.dataset.findingApprove){if(f.evidenceId){const appearance=p.cards.find(c=>c.evidenceId===f.evidenceId);if(appearance){jumpCard(appearance.id);return;}if(p.evidence.some(e=>e.id===f.evidenceId)){const values=await form('Restore existing evidence to a board',[{name:'boardId',label:'Board for the restored appearance (existing content is preserved)',type:'select',value:getBoard(),options:p.boards.map(b=>({value:b.id,label:b.title}))}],'Restore appearance');if(!values||getProject()!==p)return;let placement;mutate(()=>placement=approveFinding(p,f.id,values,{card,addEvidence}));jumpCard(placement.id);return;}}
 const values=await form('Review finding before adding evidence',[{name:'title',label:'Evidence title',value:f.title.slice(0,200),required:true},{name:'text',label:'Review / edit excerpt (source text is not a verified claim)',type:'textarea',value:f.excerpt},{name:'boardId',label:'Add to board',type:'select',value:r.watches.find(w=>f.watchIds.includes(w.id))?.boardId||getBoard(),options:p.boards.map(b=>({value:b.id,label:b.title}))}],'Approve & create cited card');if(!values||getProject()!==p)return;let placement;mutate(()=>placement=approveFinding(p,f.id,values,{card,addEvidence}));jumpCard(placement.id);}
 }catch(err){toast(err.message,true);}});
 function openAlert(){const alert=document.querySelector('#toast'),id=alert.dataset.findingId;if(!id)return;const finding=researchState(getProject()).findings.find(f=>f.id===id);if(!finding){alert.classList.add('hidden');return;}filterCase=getProject().id;scope='project';filter=finding.state;query='';showPanel();const tile=document.getElementById('finding-'+id);tile?.scrollIntoView({block:'center'});tile?.focus();alert.classList.add('hidden');}
 document.querySelector('#toast').addEventListener('click',openAlert);document.querySelector('#toast').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.currentTarget.dataset.findingId){e.preventDefault();openAlert();}});
 const timer=setInterval(()=>{
  if(busy||!isAvailable()||document.querySelector('dialog[open]')||(browser&&!browserScheduling))return;
  const p=getProject();
  for(const w of researchState(p).watches)if(approvals.has(w.id)&&!approved(p,w))approvals.delete(w.id);
  const w=dueWatches(p).find(w=>!browser||approved(p,w));
  if(w)void check(w.id,true);
 },15000);timers.add(timer);
 window.addEventListener('pagehide',()=>approvals.clear());
 return {render,reset(){approvals.clear();},dispose(){for(const t of timers)clearInterval(t);}};
}
