const element=(tag,text)=>{
 const node=document.createElement(tag);
 if(text)node.textContent=text;
 return node;
};

export function mountBoardInspection({host,getCard,getConnections,follow,highlight}){
 const panel=element('section');
 panel.className='board-inspection';
 panel.hidden=true;
 const title=element('h2');
 title.id='board-inspection-title';
 panel.setAttribute('aria-labelledby',title.id);
 const closeButton=element('button','Close');
 closeButton.type='button';
 const header=element('header');
 header.append(title,closeButton);
 const content=element('div');
 content.className='board-inspection-content';
 panel.append(header,content);
 host.append(panel);
 let origin,kind;

 const cardNode=id=>host.querySelector('#cards-layer [data-card="'+CSS.escape(id)+'"]');
 function close(restore=false){
  if(!origin)return false;
  const card=cardNode(origin);
  card?.removeAttribute('aria-describedby');
  card?.removeAttribute('aria-details');
  origin=kind=null;
  panel.hidden=true;
  highlight(null);
  if(restore)(card||host).focus({preventScroll:true});
  return true;
 }
 closeButton.onclick=()=>close(true);
 function open(id,nextKind){
  const node=cardNode(id),card=getCard(id);
  if(!node||!card)return;
  if(origin===id&&kind===nextKind){close(true);return;}
  close();
  origin=id;
  kind=nextKind;
  title.textContent=nextKind==='preview'?card.title:'Connections · '+card.title;
  content.replaceChildren();
  panel.hidden=false;
  const bounds=host.getBoundingClientRect(),rect=node.getBoundingClientRect();
  const right=rect.right-bounds.left+12,left=rect.left-bounds.left-panel.offsetWidth-12;
  const maxLeft=Math.max(8,host.clientWidth-panel.offsetWidth-8);
  panel.style.left=Math.min(maxLeft,right<=maxLeft?Math.max(8,right):left>=8?left:maxLeft)+'px';
  if(nextKind==='preview'){
   if(card.excerpt)content.append(element('p',card.excerpt));
   if(card.source)content.append(element('small',card.source));
   if(!card.excerpt&&!card.source)content.append(element('p','No excerpt or source on this card.'));
   node.focus({preventScroll:true});
   node.setAttribute('aria-describedby','board-inspection-title');
   node.setAttribute('aria-details','board-inspection-content');
   content.id='board-inspection-content';
  }else{
   const rows=getConnections(id);
   const buttons=rows.map(row=>{
    const button=element('button',row.title+' · '+row.label);
    button.type='button';
    button.onfocus=()=>highlight(row);
    button.onclick=()=>{close();follow(row);};
    return button;
   });
   content.append(...buttons);
   if(!buttons.length)content.append(element('p','No linked cards visible on this board.'));
   (buttons[0]||closeButton).focus({preventScroll:true});
  }
  panel.style.top=Math.max(8,Math.min(rect.top-bounds.top,host.clientHeight-panel.offsetHeight-8))+'px';
 }
 panel.addEventListener('keydown',event=>{
  event.stopPropagation();
  if(!['ArrowDown','ArrowUp','Home','End'].includes(event.key)||kind!=='connections')return;
  const buttons=[...content.querySelectorAll('button')];
  if(!buttons.length)return;
  event.preventDefault();
  const index=buttons.indexOf(document.activeElement);
  const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:
   index<0?0:(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length;
  buttons[next].focus();
 });
 document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.key!=='Escape'||!origin||document.querySelector('dialog[open],:popover-open,.board-context-menu,.board-inline-editor,.workspace-command-menu[open]'))return;
  event.preventDefault();
  event.stopImmediatePropagation();
  close(true);
 },true);
 document.addEventListener('focusin',event=>{
  if(origin&&!panel.contains(event.target)&&!(kind==='preview'&&event.target===cardNode(origin)))close();
 });
 document.addEventListener('pointerdown',event=>{
  if(origin&&!panel.contains(event.target))close();
 },true);
 return {open,close};
}
