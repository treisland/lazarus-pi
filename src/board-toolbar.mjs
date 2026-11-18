export function mountBoardToolbar(connectionDefaults) {
 const tools = document.querySelector('#board-tools');
 const makePopover = (id, label) => {
  const trigger = document.createElement('button');
  trigger.id = id;
  trigger.type = 'button';
  trigger.textContent = label;
  const popup = document.createElement('section');
  popup.id = id + '-panel';
  popup.className = 'board-tool-popover';
  popup.popover = 'auto';
  popup.setAttribute('aria-label', label);
  trigger.popoverTargetElement = popup;
  tools.append(trigger, popup);
  return {trigger, popup};
 };
 const filterMenu = makePopover('board-filters', 'Filters');
 const layoutMenu = makePopover('board-layout', 'Layout');
 const toolbarAdd = document.createElement('button');
 toolbarAdd.id = 'board-add';
 toolbarAdd.type = 'button';
 toolbarAdd.textContent = '＋ Add';
 toolbarAdd.setAttribute('aria-label', 'Add evidence');
 document.querySelector('#connect').before(toolbarAdd);
 document.querySelector('#connect').after(connectionDefaults);
 document.querySelector('.zoom-controls').prepend(document.querySelector('#fit'));
 layoutMenu.popup.append(document.querySelector('#people-controls'));
 const tags = document.querySelector('#tag-filters');
 const peopleFilters = document.querySelector('#people-filters');
 const search = document.querySelector('.sidebar-search');
 const sidebar = search.parentElement;
 filterMenu.popup.append(search, tags, peopleFilters);

 function update(onBoard, count) {
  document.body.classList.toggle('canvas-first', onBoard);
  for (const trigger of [toolbarAdd, connectionDefaults, filterMenu.trigger, layoutMenu.trigger]) trigger.hidden = !onBoard;
  filterMenu.trigger.textContent = count ? 'Filters (' + count + ')' : 'Filters';
  if (onBoard) {
   if (search.parentElement !== filterMenu.popup) filterMenu.popup.prepend(search);
   if (tags.parentElement !== filterMenu.popup) filterMenu.popup.insertBefore(tags, peopleFilters);
  } else {
   filterMenu.popup.hidePopover();
   layoutMenu.popup.hidePopover();
   if (search.parentElement !== sidebar) sidebar.querySelector('#add-evidence').before(search);
   if (tags.parentElement === filterMenu.popup) document.querySelector('.board-heading').after(tags);
  }
 }

 return {update, addButton: toolbarAdd};
}
