import {icon} from './icons.mjs';

export function mountBoardPicker({switchBoard}) {
 const trigger = document.querySelector('#board-picker-trigger');
 const picker = document.querySelector('#board-picker');
 const search = picker.querySelector('input');
 const results = picker.querySelector('#board-picker-results');
 const settings = document.createElement('button');
 settings.type = 'button';
 settings.className = 'collapsed-board-settings';
 settings.textContent = 'Board settings';
 settings.onclick = () => document.querySelector('#board-settings').click();
 picker.querySelector('footer').append(settings);
 const title = document.createElement('span');
 title.className = 'board-picker-title';
 trigger.innerHTML = icon('board');
 trigger.append(title);
 let groups = new Map(), activeId;

 function render() {
  results.replaceChildren();
  const query = search.value.trim().toLocaleLowerCase();
  for (const {folder, boards} of groups.values()) {
   const matches = boards.filter(board => (board.title + ' ' + folder).toLocaleLowerCase().includes(query));
   if (!matches.length) continue;
   const section = document.createElement('section');
   const heading = document.createElement('h3');
   heading.textContent = folder || 'Top level';
   section.append(heading);
   for (const board of matches) {
    const row = document.createElement('button');
    row.type = 'button';
    row.textContent = board.title;
    if (board.id === activeId) row.setAttribute('aria-current', 'true');
    row.onclick = () => {
     picker.hidePopover();
     switchBoard(board.id);
     trigger.focus();
    };
    section.append(row);
   }
   results.append(section);
  }
  if (!results.childElementCount) results.textContent = 'No matching boards.';
 }

 search.addEventListener('input', render);
 search.addEventListener('keydown', event => {
  if (event.key !== 'ArrowDown') return;
  event.preventDefault();
  results.querySelector('button')?.focus();
 });
 picker.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
   event.preventDefault();
   event.stopPropagation();
   picker.hidePopover();
   trigger.focus();
   return;
  }
  if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Delete'].includes(event.key)) event.stopPropagation();
  if (event.target === search) return;
  if (!['ArrowUp','ArrowDown'].includes(event.key)) return;
  const rows = [...results.querySelectorAll('button')];
  const index = rows.indexOf(event.target);
  if (index < 0) return;
  event.preventDefault();
  (rows[index + (event.key === 'ArrowDown' ? 1 : -1)] || search).focus();
 });
 picker.addEventListener('beforetoggle', event => {
  trigger.setAttribute('aria-expanded', String(event.newState === 'open'));
  if (event.newState === 'open') {
   search.value = '';
   render();
  }
 });
 picker.querySelector('footer').addEventListener('click', event => {
  if (event.target.closest('button')) picker.hidePopover();
 });
 trigger.setAttribute('aria-expanded', 'false');
 trigger.setAttribute('aria-controls', picker.id);

 return {update(boards, current, folderPath) {
  activeId = current;
  groups = new Map();
  for (const board of boards) {
   const folder = board.folderId ? folderPath(board.folderId) : '';
   const key = board.folderId || '';
   if (!groups.has(key)) groups.set(key, {folder, boards: []});
   groups.get(key).boards.push(board);
  }
  title.textContent = boards.find(board => board.id === current)?.title || 'Choose board';
  trigger.setAttribute('aria-label', 'Choose board. Current board: ' + title.textContent);
  trigger.title = trigger.getAttribute('aria-label');
  if (picker.matches(':popover-open')) render();
 }};
}
