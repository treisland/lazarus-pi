export function mountWorkspaceCommands({ groups, paletteItems=()=>[], viewMenu, helpMenu, helpButton, available }) {
 const bar=document.createElement('nav');
 bar.id='workspace-commands';
 bar.setAttribute('aria-label','Workspace commands');
 const header=document.querySelector('.topbar');
 header.prepend(bar);
 new ResizeObserver(()=>{
  document.body.style.setProperty('--workspace-header-height',header.offsetHeight+'px');
 }).observe(header);

 const palette=document.createElement('dialog');
 palette.id='command-palette';
 palette.setAttribute('aria-label','Command palette');
 palette.innerHTML='<label>Command palette <input type="search" placeholder="Find a command…"></label><div class="command-results"></div><p role="status"></p>';
 document.body.append(palette);
 const search=palette.querySelector('input'),results=palette.querySelector('.command-results');
 const items=Object.entries(groups).flatMap(([group,commands])=>commands.map(command=>({...command,group})));
 const menus=new Map();
 let opener,hintId=0;
 function closeMenus(){
  for(const menu of menus.keys())menu.open=false;
  if(helpMenu.matches(':popover-open'))helpMenu.hidePopover();
 }
 function fitMenu(contents){
  contents.style.removeProperty('--command-menu-offset');
  const bounds=contents.getBoundingClientRect();
  if(!bounds.width)return;
  const right=document.documentElement.clientWidth-8;
  const offset=Math.max(8-bounds.left,0)-Math.max(bounds.right-right,0);
  if(offset)contents.style.setProperty('--command-menu-offset',offset*contents.offsetWidth/bounds.width+'px');
 }
 function commandButton(command){
  const button=document.createElement('button');
  button.type='button';
  button.className='workspace-command';
  if(command.fileAction)button.dataset.file=command.fileAction;
  button.setAttribute('aria-label',command.name);
  const name=document.createElement('span');
  name.textContent=command.name;
  button.append(name);
  const shortcut=document.createElement('kbd');
  shortcut.textContent=command.shortcut||'';
  if(command.shortcut)button.setAttribute('aria-keyshortcuts',command.shortcut.replace('Ctrl','Control'));
  else shortcut.hidden=true;
  button.append(shortcut);
  const hint=document.createElement('small');
  hint.className='command-unavailable';
  hint.id='workspace-command-hint-'+(++hintId);
  button.setAttribute('aria-describedby',hint.id);
  button.append(hint);
  const update=()=>{
   const reason=command.unavailable?.()||'';
   button.setAttribute('aria-disabled',String(!!reason));
   hint.textContent=reason;
   hint.hidden=!reason;
   return reason;
  };
  button.addEventListener('focus',update);
  button.addEventListener('click',()=>{
   if(update())return;
   const trigger=button.closest('.workspace-command-menu')?.firstElementChild||
    (helpMenu.contains(button)?helpButton:null);
   closeMenus();
   if(palette.open)palette.close();
   trigger?.focus();
   command.action();
  });
  update();
  return {button,update};
 }
 function installMenu(menu,contents,commands){
  const rows=commands.map(commandButton);
  contents.append(...rows.map(row=>row.button));
  menus.set(menu,rows);
  menu.addEventListener('toggle',()=>{
   if(menu.open){
    for(const popover of document.querySelectorAll(':popover-open'))if(!menu.contains(popover))popover.hidePopover();
    for(const other of menus.keys())if(other!==menu)other.open=false;
    if(helpMenu.matches(':popover-open'))helpMenu.hidePopover();
    for(const row of rows)row.update();
    fitMenu(contents);
   }
  });
 }
 window.addEventListener('resize',()=>{
  for(const menu of menus.keys())if(menu.open)fitMenu(menu.lastElementChild);
 });
 for(const [group,commands] of Object.entries(groups)){
  if(group==='Help'){
   bar.append(helpButton);
   const rows=commands.map(commandButton);
   helpMenu.append(...rows.map(row=>row.button));
   helpMenu.addEventListener('beforetoggle',event=>{
    if(event.newState==='open'){
     for(const menu of menus.keys())menu.open=false;
     for(const row of rows)row.update();
     const anchor=helpButton.getBoundingClientRect();
     helpMenu.style.inset=anchor.bottom+5+'px auto auto '+Math.max(8,Math.min(anchor.left,innerWidth-245))+'px';
    }
   });
   continue;
  }
  const menu=group==='View'?viewMenu:document.createElement('details');
  if(group!=='View'){
   const label=document.createElement('summary');
   label.textContent=group;
   menu.append(label,document.createElement('div'));
  }
  if(group==='Case'){
   menu.firstElementChild.id='file-menu-button';
   menu.lastElementChild.id='file-menu';
  }
  menu.classList.add('workspace-command-menu');
  menu.lastElementChild.classList.add('workspace-command-list');
  installMenu(menu,menu.lastElementChild,commands);
  bar.append(menu);
 }

 function renderPalette(){
  const query=search.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches=(query.length?[...items,...paletteItems()]:items).filter(command=>query.every(term=>(command.group+' '+command.name).toLowerCase().includes(term)));
  results.replaceChildren(...matches.map(command=>commandButton(command).button));
  palette.querySelector('[role=status]').textContent=matches.length?'':'No matching commands.';
 }
 function openPalette(){
  if(!available()||document.querySelector('dialog[open]'))return;
  opener=document.activeElement;
  closeMenus();
  search.value='';
  renderPalette();
  palette.showModal();
  search.focus();
 }
 palette.addEventListener('close',()=>{if(opener?.isConnected&&document.activeElement===document.body)opener.focus();});
 search.addEventListener('input',renderPalette);
 const move=(event,buttons)=>{
  if(!buttons.length)return;
  const current=buttons.indexOf(document.activeElement);
  const index=event.key==='Home'?0:event.key==='End'?buttons.length-1:
   event.key==='ArrowUp'?(current<0?buttons.length-1:(current-1+buttons.length)%buttons.length):(current+1)%buttons.length;
  event.preventDefault();
  event.stopPropagation();
  buttons[index].focus();
 };
 palette.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
   event.preventDefault();event.stopPropagation();palette.close();return;
  }
  if(event.target===search&&event.key==='Enter'){
   event.preventDefault();
   results.querySelector('button[aria-disabled=false]')?.click();
  }
  if(['ArrowUp','ArrowDown'].includes(event.key)||event.target!==search&&['Home','End'].includes(event.key))move(event,[...results.querySelectorAll('button')]);
 });
 bar.addEventListener('keydown',event=>{
  const menu=event.target.closest('.workspace-command-menu');
  if(event.target.closest('#interface-zoom-menu'))return;
  if(event.target===helpButton&&['ArrowUp','ArrowDown'].includes(event.key)){
   if(!helpMenu.matches(':popover-open'))helpMenu.showPopover();
   move(event,[...helpMenu.querySelectorAll('button')]);
   return;
  }
  if(menu&&event.key==='Escape'&&menu.open){event.preventDefault();event.stopPropagation();menu.open=false;menu.querySelector('summary').focus();return;}
  if(menu&&['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
   menu.open=true;
   move(event,[...menu.lastElementChild.querySelectorAll('button')].filter(button=>button.getClientRects().length));
  }
  if(['ArrowLeft','ArrowRight'].includes(event.key)&&event.target.matches('summary,#help-menu-button')&&event.target.parentElement!==null){
   const triggers=[...bar.querySelectorAll(':scope > details > summary, :scope > button')];
   const index=triggers.indexOf(event.target);
   if(index>=0){
    event.preventDefault();event.stopPropagation();closeMenus();
    triggers[(index+(event.key==='ArrowLeft'?-1:1)+triggers.length)%triggers.length].focus();
   }
  }
 });
 helpMenu.addEventListener('keydown',event=>{
  if(event.key==='Escape'){event.preventDefault();event.stopPropagation();helpMenu.hidePopover();helpButton.focus();}
  if(['ArrowDown','ArrowUp','Home','End'].includes(event.key))move(event,[...helpMenu.querySelectorAll('button')]);
 });
 document.addEventListener('pointerdown',event=>{if(!bar.contains(event.target)&&!helpMenu.contains(event.target))closeMenus();});

 return {openPalette};
}
