import {BOARD_CARD_THEMES,CARD_TYPE_COLORS} from './board-card-colors.mjs';
import {CARD_DEFAULTS,CARD_PRESETS,effectiveCardAppearance} from './card-appearance.mjs';
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
export function createCardAppearanceUI({getProject,getBoard,mutate}){
 function controls(host,getValues,getOverrides,change,reset){let part=host.dataset.typographyPart||'title';const top=el('div'),heading=el('h3','Typography & information'),presets=el('div');presets.className='appearance-presets';for(const [name,value]of Object.entries(CARD_PRESETS)){const b=el('button',name);b.type='button';b.dataset.cardPreset=name;b.setAttribute('aria-pressed',String(Object.entries(value).every(([key,v])=>getValues()[key]===v)));b.onclick=()=>change(value);presets.append(b);}host.append(heading,presets);const switcher=el('div');switcher.className='appearance-presets';for(const key of ['title','body']){const b=el('button',key==='title'?'Title':'Body');b.type='button';b.dataset.typographyPart=key;b.onclick=()=>{part=key;host.dataset.typographyPart=key;render();};switcher.append(b);}host.append(switcher,top);
 function render(){top.replaceChildren();for(const b of presets.children)b.setAttribute('aria-pressed',String(Object.entries(CARD_PRESETS[b.dataset.cardPreset]).every(([key,v])=>getValues()[key]===v)));for(const b of switcher.children)b.setAttribute('aria-pressed',String(b.dataset.typographyPart===part));const values=getValues(),overrides=getOverrides(),prefix=part==='title'?'Title':'Body';const field=(name,node,key)=>{const label=el('label',name),badge=el('small',Object.hasOwn(overrides,key)?'Custom':'Board default');label.className='typography-field';label.append(badge,node);top.append(label);node.setAttribute('aria-label',prefix+' '+name.toLowerCase());};
 const select=(name,key,choices)=>{const input=el('select');for(const [v,label]of choices){const option=el('option',label);option.value=String(v);input.append(option);}input.value=String(values[key]);input.onchange=()=>change({[key]:key.endsWith('Weight')&&input.value!=='auto'?Number(input.value):input.value});field(name,input,key);};
 select('Font',part+'Font',[['auto','Theme default'],['interface','Interface'],['serif','Serif'],['mono','Monospace']]);const size=el('input');size.type='number';size.min=8;size.max=72;size.placeholder='Auto';size.value=values[part+'Size']==='auto'?'':values[part+'Size'];size.onchange=()=>{const n=size.value===''?'auto':Number(size.value);if(n==='auto'||n>=8&&n<=72)change({[part+'Size']:n});else size.value=values[part+'Size']==='auto'?'':values[part+'Size'];};field('Size',size,part+'Size');select('Weight',part+'Weight',[['auto','Theme default'],[400,'Regular'],[600,'Semibold'],[700,'Bold']]);select('Style',part+'Italic',[['auto','Theme default'],['false','Regular'],['true','Italic']]);const italic=top.lastElementChild.querySelector('select');italic.value=String(values[part+'Italic']);italic.onchange=()=>change({[part+'Italic']:italic.value==='auto'?'auto':italic.value==='true'});select('Alignment',part+'Align',[['auto','Theme default'],['left','Left'],['center','Center'],['right','Right']]);
 const color=el('div');color.className='typography-swatches';for(const [name,value]of [['Forest','#174b3b'],['Blue','#245b8f'],['Burgundy','#7b263d'],['Brown','#705022'],['Mint','#8dd5bb'],['White','#ffffff']]){const b=el('button');b.type='button';b.style.background=value;b.title=name;b.setAttribute('aria-label',prefix+' color '+name);b.setAttribute('aria-pressed',String(values[part+'Color']===value));b.onclick=()=>change({[part+'Color']:value});color.append(b);}const custom=el('input');custom.type='color';custom.value=values[part+'Color']==='auto'?'#233b36':values[part+'Color'];custom.setAttribute('aria-label',prefix+' custom text color');custom.onchange=()=>change({[part+'Color']:custom.value});const auto=el('button','Theme color');auto.type='button';auto.onclick=()=>change({[part+'Color']:'auto'});color.append(custom,auto);top.append(color);const sample=el('p',part==='title'?'The missing shipment':'A short observation from the investigation.');sample.className='typography-sample';const fonts={serif:'Georgia,serif',mono:'Consolas,monospace',interface:'"Segoe UI",sans-serif'};Object.assign(sample.style,{fontFamily:fonts[values[part+'Font']]||'inherit',fontSize:values[part+'Size']==='auto'?'16px':values[part+'Size']+'px',fontWeight:values[part+'Weight']==='auto'?'400':values[part+'Weight'],fontStyle:values[part+'Italic']===true?'italic':'normal',textAlign:values[part+'Align']==='auto'?'left':values[part+'Align'],color:values[part+'Color']==='auto'?'inherit':values[part+'Color']});top.append(sample);}
 const visibility=el('div');visibility.className='card-visibility';visibility.append(el('h3','Visible information'));for(const [key,label]of [['showBody','Body text'],['showType','Type badge'],['showStatus','Evidence state'],['showCitations','Citation footer'],['showTags','Tags']]){const l=el('label',label),input=el('input');input.type='checkbox';input.checked=getValues()[key];input.setAttribute('aria-label',label);input.onchange=()=>change({[key]:input.checked});l.append(input);visibility.append(l);}
 const statusStyle=el('select');
 for(const [value,label] of [['badge','Badge'],['large','Large badge'],['stamp','Stamp']]){
  const option=el('option',label);
  option.value=value;
  statusStyle.append(option);
 }
 statusStyle.value=getValues().statusStyle;
 statusStyle.onchange=()=>change({statusStyle:statusStyle.value});
 const statusLabel=el('label','Evidence state style');
 statusLabel.className='status-style-field';
 statusLabel.append(statusStyle);
 host.append(visibility,statusLabel,el('p','Hidden information stays saved. Privacy and audience approval remain independent.'));const r=el('button','Reset to board default');r.type='button';r.onclick=reset;host.append(r);render();return ()=>render();}
 function button(label,action){
  const control=el('button',label);
  control.type='button';
  control.onclick=action;
  return control;
 }
 function showColors(){
  const board=getProject().boards.find(item=>item.id===getBoard());
  const opener=document.activeElement;
  const dialog=el('dialog');
  dialog.className='board-card-colors-dialog';
  dialog.setAttribute('aria-label','Board card colors');
  const label=el('label','Card color theme'),select=el('select'),preview=el('div');
  for(const [value,name] of Object.entries(BOARD_CARD_THEMES))select.add(new Option(name,value));
  select.value=board.cardColorTheme||'original';
  label.append(select);
  preview.className='board-card-colors-preview';
  preview.setAttribute('aria-label','Card color preview');
  for(const [name,light,dark] of Object.values(CARD_TYPE_COLORS)){
   const sample=el('div',name);
   sample.className='card-color-sample';
   sample.style.setProperty('--card-type-accent',light);
   sample.style.setProperty('--card-type-accent-dark',dark);
   preview.append(sample);
  }
  const actions=el('div');
  actions.className='dialog-actions';
  const affected=el('p');
  affected.setAttribute('aria-live','polite');
  function applyTheme(allCards) {
   if(getProject().boards.includes(board)&&getBoard()===board.id){
    const nextTheme=select.value;
    const placements=getProject().cards.filter(card=>card.boardId===board.id);
    if(nextTheme!==(board.cardColorTheme||'original')||allCards){
     mutate(()=>{
      if(nextTheme==='original')delete board.cardColorTheme;
      else board.cardColorTheme=nextTheme;
      if(allCards)for(const card of placements)card.boardColorAccent='theme';
     },{reviewViews:false});
    }
   }
   dialog.close();
  }
  const apply=button('Apply theme',()=>applyTheme(false));
  const bulk=button('Apply theme to all cards',()=>applyTheme(true));
  const boardCards=getProject().cards.filter(card=>card.boardId===board.id);
  const {evidence}=getProject();
  const colorsByEvidence=new Map(evidence.map(record=>[record.id,record.color.toLowerCase()]));
  const overrides=boardCards.filter(card=>card.boardColorAccent==='original'||card.boardColorAccent?.startsWith('#')).length;
  const legacyFills=boardCards.some(card=>!card.boardColorAccent&&colorsByEvidence.get(card.evidenceId)!=='#ffffff');
  function update(){
   preview.dataset.theme=select.value;
   bulk.disabled=select.value==='original'||!boardCards.length;
   affected.textContent=select.value==='original'?'':[
    overrides ? `Apply to all will replace ${overrides} custom or original-appearance ${overrides===1?'setting':'settings'}.` : '',
    legacyFills ? 'Cards with custom backgrounds will also get a type accent.' : '',
   ].filter(Boolean).join(' ');
  }
  select.onchange=update;
  update();
  apply.className='primary';
  actions.append(button('Cancel',()=>dialog.close()),bulk,apply);
  dialog.append(el('h2','Board card colors'),label,preview,
   el('p','Apply theme keeps individual card color settings.'),affected,actions);
  dialog.onclose=()=>{
   dialog.remove();
   if(opener?.isConnected&&opener.getClientRects().length)opener.focus();
   else document.querySelector('#board-options summary')?.focus();
  };
  document.body.append(dialog);
  dialog.showModal();
 }
 function colorControls(section,lookup){
  const group=el('div');
  group.className='board-card-accent-controls';
  const input=el('input');
  input.type='color';
  const label=el('label','Custom accent on this board');
  label.append(input);
  const useTheme=button('Use board theme',()=>set('theme'));
  const original=button('Use original appearance',()=>set('original'));
  function refresh(){
   const value=lookup()?.boardColorAccent;
   input.value=value?.startsWith('#')?value:'#2866a8';
   useTheme.disabled=value==='theme';
   original.disabled=value==='original';
  }
  function set(value){
   const placement=lookup();
   if(!placement||placement.boardColorAccent===value)return;
   mutate(()=>{placement.boardColorAccent=value;},{render:false,reviewViews:false});
   refresh();
   document.dispatchEvent(new Event('card-appearance-change'));
  }
  input.onchange=()=>set(input.value);
  group.append(el('h3','Board color'),label,useTheme,original);
  section.append(group);
  refresh();
 }
 function decorate(host,card){const target=host.querySelector('#dossier-panel-appearance');if(!target)return;const section=el('section');section.className='card-typography';target.prepend(section);const lookup=()=>getProject().cards.find(c=>c.id===card.id);colorControls(section,lookup);let refresh;const update=value=>{mutate(()=>{lookup().cardAppearance={...lookup().cardAppearance,...value};},{render:false});refresh();for(const input of section.querySelectorAll('.card-visibility input')){const map={'Body text':'showBody','Type badge':'showType','Evidence state':'showStatus','Citation footer':'showCitations','Tags':'showTags'};input.checked=effectiveCardAppearance(getProject(),lookup())[map[input.getAttribute('aria-label')]];}document.dispatchEvent(new Event('card-appearance-change'));};refresh=controls(section,()=>effectiveCardAppearance(getProject(),lookup()),()=>lookup().cardAppearance||{},update,()=>{mutate(()=>delete lookup().cardAppearance);});const defaults=el('button','Board card defaults…');defaults.type='button';defaults.onclick=showDefaults;section.append(defaults);}
 function showDefaults(){document.querySelector('#card-defaults-dialog')?.remove();const dialog=el('dialog');dialog.id='card-defaults-dialog';dialog.setAttribute('aria-label','Board card defaults');document.body.append(dialog);const render=()=>{dialog.replaceChildren(el('h2','Board card defaults'));const board=getProject().boards.find(b=>b.id===getBoard());controls(dialog,()=>({...CARD_DEFAULTS,...board.cardDefaults}),()=>board.cardDefaults||{},value=>{mutate(()=>board.cardDefaults={...board.cardDefaults,...value});render();},()=>{mutate(()=>delete board.cardDefaults);render();});dialog.querySelectorAll('button').forEach(b=>{if(b.textContent==='Reset to board default')b.textContent='Reset board defaults';});const close=el('button','Done');close.onclick=()=>dialog.remove();dialog.append(close);};render();dialog.addEventListener('cancel',()=>dialog.remove());dialog.showModal();}
 return {decorate,showDefaults,showColors};
}
