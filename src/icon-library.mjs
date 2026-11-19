import {icon} from './icons.mjs';
import {libraryIcons,validLibraryIcon} from './evidence-organization.mjs';

export function chooseLibraryIcon({recommended,label='Use default icon'}={}){
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');
  dialog.className='icon-library';dialog.setAttribute('aria-label','Choose icon');
  dialog.innerHTML='<h2>Choose icon</h2><input type="search" aria-label="Search icons" placeholder="Find an icon…"><div></div><footer></footer>';
  const search=dialog.querySelector('input'),grid=dialog.querySelector('div'),footer=dialog.querySelector('footer');
  let picked;
  const key='th-recent-library-icons';
  const recent=(localStorage.getItem(key)||'').split(',').filter(validLibraryIcon);
  function button(text,activate){
   const node=document.createElement('button');node.type='button';node.textContent=text;node.onclick=activate;return node;
  }
  function paint(){
   const query=search.value.trim().toLowerCase();
   grid.replaceChildren();
   const choices=[...new Set([recommended,...recent,...Object.keys(libraryIcons)])].filter(validLibraryIcon);
   for(const name of choices.filter(name=>libraryIcons[name].toLowerCase().includes(query))){
    const item=button(libraryIcons[name].split(' ')[0],()=>{
     picked=name;
     localStorage.setItem(key,[name,...recent.filter(value=>value!==name)].slice(0,5).join(','));
     dialog.close();
    });
    item.dataset.iconChoice=name;
    item.insertAdjacentHTML('afterbegin',icon(name));
    grid.append(item);
   }
   if(!grid.childElementCount)grid.textContent='No icons match.';
  }
  footer.append(button(label,()=>{picked='';dialog.close();}),button('Cancel',()=>dialog.close()));
  search.oninput=paint;
  dialog.onclose=()=>{dialog.remove();resolve(picked);};
  document.body.append(dialog);dialog.showModal();search.focus();paint();
 });
}
