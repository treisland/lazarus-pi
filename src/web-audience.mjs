const ident = location.hash.slice(1);
if (!/^[a-f0-9-]{36}$/.test(ident)) throw Error('Open the audience view from the Story editor.');
history.replaceState(null, '', location.pathname);
const channel = new BroadcastChannel('lazarus-audience:' + ident);
let render;
channel.onmessage = ({data}) => {
  if (data?.type === 'view') render?.(data.view);
  if (data?.type === 'stop') {
    document.getElementById('audience-stage').replaceChildren();
    document.getElementById('audience-title').textContent = '';
    channel.close();
    window.close();
  }
};
window.audience = {
  onView(listener) { render = listener; },
  ready() { channel.postMessage({type: 'ready'}); },
  command(command) { channel.postMessage({type: 'command', command}); },
};
window.addEventListener('pagehide', () => {
  channel.postMessage({type: 'closed'});
  channel.close();
}, {once: true});
await import('./audience.mjs');
