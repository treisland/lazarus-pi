import {boardLayouts} from './board-layouts.mjs';

export function mountBoardToolbar(connectionDefaults, onLayout) {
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
 const layoutChoices = document.createElement('div');
 layoutChoices.className = 'board-layout-choices';
 layoutChoices.setAttribute('role', 'group');
 layoutChoices.setAttribute('aria-label', 'Arrange cards');
 const options = boardLayouts.map(([mode, label, icon]) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="' + icon + '"/></svg><span>' +
   label + '</span><span class="layout-check" aria-hidden="true">✓</span>';
  button.onclick = () => {
   layoutMenu.popup.hidePopover();
   onLayout(mode);
   layoutMenu.trigger.focus({preventScroll: true});
  };
  layoutChoices.append(button);
  return [mode, button];
 });
 layoutChoices.addEventListener('keydown', event => {
  if (['Escape', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Delete'].includes(event.key)) event.stopPropagation();
 });
 layoutMenu.trigger.addEventListener('keydown', event => {
  if (event.key === 'Escape' && layoutMenu.popup.matches(':popover-open')) event.stopPropagation();
 });
 const toolbarAdd = document.createElement('button');
 toolbarAdd.id = 'board-add';
 toolbarAdd.type = 'button';
 toolbarAdd.textContent = '＋ Add';
 toolbarAdd.setAttribute('aria-label', 'Add evidence');
 document.querySelector('#connect').before(toolbarAdd);
 document.querySelector('#connect').after(connectionDefaults);
 const zoom = document.querySelector('.zoom-controls');
 zoom.prepend(document.querySelector('#fit'));
 zoom.append(layoutMenu.trigger, layoutMenu.popup);
 layoutMenu.popup.append(layoutChoices, document.querySelector('#people-controls'));
 const tags = document.querySelector('#tag-filters');
 const peopleFilters = document.querySelector('#people-filters');
 const search = document.querySelector('.sidebar-search');
 const sidebar = search.parentElement;
 filterMenu.popup.append(search, tags, peopleFilters);

 function update(onBoard, count, layout) {
  document.body.classList.toggle('canvas-first', onBoard);
  for (const trigger of [toolbarAdd, connectionDefaults, filterMenu.trigger, layoutMenu.trigger]) trigger.hidden = !onBoard;
  filterMenu.trigger.textContent = count ? 'Filters (' + count + ')' : 'Filters';
  for (const [mode, button] of options) button.setAttribute('aria-pressed', String(mode === layout));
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
