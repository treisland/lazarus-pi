// A plus-separated binding uses Ctrl on Windows/Linux and Command on macOS.
export function keyboardBindings(web) {
  return {
    note: web ? 'N' : 'Ctrl+Shift+N',
    find: web ? 'Shift+K' : 'Ctrl+K',
    palette: web ? 'Shift+P' : 'Ctrl+Shift+P',
    watson: web ? 'Alt+Shift+W' : 'Ctrl+Shift+W',
    help: '?',
    save: web ? '' : 'Ctrl+S',
    zoom: web ? '' : 'Ctrl+0',
    focus: web ? '' : 'Ctrl+Shift+F',
    muteDeskAudio: 'Ctrl+Shift+M',
    undo: 'Ctrl+Z',
    redo: 'Ctrl+Shift+Z',
    selectAll: 'Ctrl+A',
    details: 'D',
    fit: 'F',
    fitBoard: 'Shift+F',
    returnView: 'R',
    preview: 'P',
    mark: 'M',
  };
}

export function matchesShortcut(event, binding) {
  if (!binding || event.isComposing || event.defaultPrevented) return false;
  const parts = binding.split('+');
  const key = parts.pop().toLowerCase();
  if (event.altKey !== parts.includes('Alt') || (event.ctrlKey || event.metaKey) !== parts.includes('Ctrl')) return false;
  const letterWithAlt = event.altKey && /^[a-z]$/.test(key) && event.code === 'Key'+key.toUpperCase();
  if (event.key.toLowerCase() !== key && !letterWithAlt) return false;
  // Shift may be needed to produce punctuation on some keyboard layouts.
  return /^[a-z0-9]$/.test(key) ? event.shiftKey === parts.includes('Shift') : true;
}

export function matchesKeyboardHelp(event, binding) {
  return matchesShortcut(event,binding) ||
    (event.key==='/'&&event.code==='Slash'&&event.shiftKey&&matchesShortcut(event,'/'));
}
