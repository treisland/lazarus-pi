import {CARD_GROUPS,icon} from './icons.mjs';

export function setupCardMenu({triggers,onChoose,reuse}) {
  const popover=document.createElement('div');
  popover.id='add-card-popover';
  popover.className='card-popover';
  popover.hidden=true;
  popover.innerHTML='<header><h2 id="add-card-heading">Add a card</h2><p>Choose what to add to your board</p></header>'+
    '<div class="card-menu" role="menu" aria-labelledby="add-card-heading">'+CARD_GROUPS.map((group,index)=>
      '<div role="group" aria-labelledby="card-group-'+index+'"><h3 id="card-group-'+index+'">'+group.title+'</h3>'+group.items.map(item=>
        '<button type="button" role="menuitem" tabindex="-1" data-add-card="'+item.type+'" aria-labelledby="card-label-'+item.type+'" aria-describedby="card-description-'+item.type+'">'+
        '<span class="card-menu-icon">'+icon(item.type)+'</span><span class="card-menu-copy"><strong id="card-label-'+item.type+'">'+item.label+'</strong><small id="card-description-'+item.type+'">'+item.description+'</small></span><span class="card-menu-enter" aria-hidden="true">↵</span></button>'
      ).join('')+'</div>'
    ).join('')+'</div><footer aria-hidden="true"><span>↑ ↓ Navigate</span><span><kbd>Enter</kbd> Add</span><span><kbd>Esc</kbd> Close</span></footer>';
  if(reuse){
    popover.querySelector('header').append(reuse);
    reuse.addEventListener('click',()=>close());
    reuse.addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();close(true);}});
  }
  document.body.append(popover);
  const menu=popover.querySelector('[role="menu"]');
  const items=[...menu.querySelectorAll('[role="menuitem"]')];
  let opener=null,context=null,query='',lastKey=0;

  function position() {
    if(popover.hidden||!opener)return;
    const rect=opener.getBoundingClientRect();
    popover.style.maxHeight=Math.max(100,window.innerHeight-24)+'px';
    const desiredTop=context?.clientY??rect.bottom+8;
    const top=Math.max(12,Math.min(desiredTop,window.innerHeight-240));
    popover.style.top=top+'px';
    popover.style.maxHeight=(window.innerHeight-top-12)+'px';
    popover.style.left=Math.max(12,Math.min(context?.clientX??rect.right-12,window.innerWidth-popover.offsetWidth-12))+'px';
  }
  function focusItem(index) {
    items.forEach((item,i)=>item.tabIndex=i===index?0:-1);
    items[index].focus({preventScroll:true});
    items[index].scrollIntoView({block:'nearest'});
  }
  function close(restoreFocus=false) {
    popover.hidden=true;
    if(!context)opener?.setAttribute('aria-expanded','false');
    if(restoreFocus)opener?.focus({preventScroll:true});
    context=null;query='';
  }
  function open(trigger,last=false,at=null) {
    if(!at&&!popover.hidden&&trigger===opener){close(true);return;}
    close();opener=trigger;context=at;
    // The project menu and card picker should never overlap.
    document.querySelector('#file-menu')?.classList.add('hidden');
    document.querySelector('#file-menu-button')?.setAttribute('aria-expanded','false');
    popover.hidden=false;if(!context)opener.setAttribute('aria-expanded','true');
    position();focusItem(last?items.length-1:0);
  }
  for(const trigger of triggers) {
    trigger.setAttribute('aria-haspopup','menu');
    trigger.setAttribute('aria-controls',popover.id);
    trigger.setAttribute('aria-expanded','false');
    trigger.addEventListener('click',()=>open(trigger));
    trigger.addEventListener('keydown',event=>{
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){
        event.preventDefault();event.stopPropagation();open(trigger,event.key==='ArrowUp');
      }
    });
  }
  menu.addEventListener('click',event=>{
    const item=event.target.closest('[data-add-card]');
    if(!item)return;
    const placement=context?.placement;
    close();onChoose(item.dataset.addCard,placement);
  });
  menu.addEventListener('keydown',event=>{
    // Menu keys must not move or delete selected evidence on the canvas.
    event.stopPropagation();
    const index=items.indexOf(document.activeElement);
    if(event.key==='Escape'){event.preventDefault();close(true);return;}
    if(event.key==='Tab'){if(reuse&&event.shiftKey){event.preventDefault();reuse.focus();}else close(true);return;}
    if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
      event.preventDefault();
      focusItem(event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length);
    }else if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey&&event.key!==' '){
      event.preventDefault();
      const now=Date.now();query=now-lastKey>650?'':query;lastKey=now;query+=event.key.toLowerCase();
      const match=items.findIndex(item=>item.querySelector('strong').textContent.toLowerCase().startsWith(query));
      if(match>=0)focusItem(match);
    }
  });
  document.addEventListener('pointerdown',event=>{
    if(!popover.hidden&&!popover.contains(event.target)&&(context||!opener?.contains(event.target)))close();
  },true);
  document.addEventListener('focusin',event=>{
    if(!popover.hidden&&!popover.contains(event.target)&&event.target!==opener)close();
  });
  window.addEventListener('resize',position);
  document.addEventListener('scroll',event=>{if(!popover.contains(event.target))position();},true);
  return {open,close,openAt:(trigger,at)=>open(trigger,false,at)};
}
