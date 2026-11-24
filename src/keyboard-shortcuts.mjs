// A plus-separated binding uses Ctrl on Windows/Linux and Command on macOS.
export function keyboardBindings(web) {
  return {
    note: web ? 'N' : 'Ctrl+Shift+N',
    find: web ? '/' : 'Ctrl+K',
    palette: web ? '>' : 'Ctrl+Shift+P',
    watson: 'Ctrl+Shift+W',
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
  if (!binding || event.altKey || event.isComposing || event.defaultPrevented) return false;
  const parts = binding.split('+');
  const key = parts.pop().toLowerCase();
  if (event.key.toLowerCase() !== key || (event.ctrlKey || event.metaKey) !== parts.includes('Ctrl')) return false;
  // Shift may be needed to produce punctuation on some keyboard layouts.
  return /^[a-z0-9]$/.test(key) ? event.shiftKey === parts.includes('Shift') : true;
}
