export function validateBookmarks(project){
 if(project.bookmarks===undefined)return;
 if(!Array.isArray(project.bookmarks)||project.bookmarks.length>1000)throw Error('Invalid bookmarks.');
 const ids=new Set();for(const b of project.bookmarks){
  if(!b||typeof b.id!=='string'||!/^[a-zA-Z0-9_-]{1,200}$/.test(b.id)||ids.has(b.id)||typeof b.title!=='string'||!b.title.trim()||b.title.length>200||!project.boards.some(board=>board.id===b.boardId))throw Error('Invalid bookmark.');
  ids.add(b.id);const v=b.viewport;if(!v||!Number.isFinite(v.x)||!Number.isFinite(v.y)||Math.abs(v.x)>1000000||Math.abs(v.y)>1000000||!Number.isFinite(v.zoom)||v.zoom<.000001||v.zoom>10)throw Error('Invalid bookmark viewport.');
  if(b.cardId&&!project.cards.some(c=>c.id===b.cardId&&c.boardId===b.boardId))throw Error('Invalid bookmark evidence.');
 }
}
export function createBookmark(project,{title,boardId,viewport,cardId=null}){
 const b={id:crypto.randomUUID(),title:title.trim(),boardId,viewport:{...viewport},cardId};const copy={...project,bookmarks:[...(project.bookmarks||[]),b]};validateBookmarks(copy);project.bookmarks=copy.bookmarks;return b;
}
export function mountBookmarks({host,getProject,getLocation,onChange,onNavigate,ask}){
 const heading=document.createElement('div');heading.className='nav-heading';heading.textContent='BOOKMARKS';const add=document.createElement('button');add.type='button';add.textContent='+';add.setAttribute('aria-label','Bookmark current board view');heading.append(add);const list=document.createElement('div');list.className='bookmark-list';host.append(heading,list);
 add.addEventListener('click',()=>ask('Bookmark current view',getProject().boards.find(b=>b.id===getLocation().boardId)?.title||'Board view',title=>onChange(()=>createBookmark(getProject(),{...getLocation(),title}))));
 function render(){list.replaceChildren();const project=getProject();for(const bookmark of project.bookmarks||[]){const row=document.createElement('div');row.className='bookmark-row';const jump=document.createElement('button');jump.type='button';jump.className='bookmark-jump';jump.textContent=bookmark.title;jump.title=project.boards.find(b=>b.id===bookmark.boardId)?.title||'';jump.dataset.bookmark=bookmark.id;jump.addEventListener('click',()=>onNavigate(bookmark));const rename=document.createElement('button');rename.type='button';rename.textContent='Edit';rename.setAttribute('aria-label','Rename bookmark '+bookmark.title);rename.addEventListener('click',()=>ask('Rename bookmark',bookmark.title,title=>onChange(()=>bookmark.title=title.trim())));const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Delete bookmark '+bookmark.title);remove.addEventListener('click',()=>onChange(()=>project.bookmarks=project.bookmarks.filter(b=>b.id!==bookmark.id)));row.append(jump,rename,remove);list.append(row);}if(!list.childElementCount){const p=document.createElement('p');p.className='nav-empty';p.textContent='Save a place to return to.';list.append(p);}}
 return {render};
}
