// Original SVG paths on a shared 24px grid. Decorative icons always accompany text.
const paths = {
  folder: '<path d="M3 7h7l2 2h9v11H3zM3 7V5h7l2 2h7v2"/>',
  pin: '<path d="M20 9c0 5-8 12-8 12S4 14 4 9a8 8 0 1 1 16 0Z"/><circle cx="12" cy="9" r="2.5"/>',
  note: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M8 12h8M8 16h6"/>',
  quote: '<path d="M10 6H5v7h5v-7ZM5 13c0 3-1 4-2 5M21 6h-5v7h5v-7ZM16 13c0 3-1 4-2 5"/>',
  question: '<path d="M21 11a8 8 0 0 1-8 8H8l-5 3 1.5-6A8 8 0 1 1 21 11Z"/><path d="M9 8a3 3 0 0 1 6 0c0 2-3 2-3 4M12 15h.01"/>',
  person: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2Z"/>',
  event: '<path d="M8 2v4M16 2v4M21 10V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h6M3 9h18"/><circle cx="17" cy="17" r="5"/><path d="M17 14v3l2 1"/>',
  source: '<path d="M13 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h5M13 3v6h6l-6-6ZM8 12h5M8 16h2"/><path d="m15 15 2-2a3 3 0 0 1 4 4l-2 2M17 17l-2 2a3 3 0 0 1-4-4l2-2M14 18l4-4"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m3 17 5-5 4 4 3-4 6 6"/>',
  audio: '<path d="M3 10v4M6 7v10M9 4v16M12 2v20M15 6v12M18 8v8M21 10v4"/>',
  board: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  notebook: '<rect x="5" y="3" width="15" height="18" rx="2"/><path d="M9 3v18M3 7h4M3 12h4M3 17h4M12 8h5M12 12h5"/>',
  relationships: '<circle cx="12" cy="4" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="m11 6-5 10M13 6l5 10M7.5 19h9"/>',
  list: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 8h.01M7 12h.01M7 16h.01M10 8h7M10 12h7M10 16h7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  tag: '<path d="M3 4h8l10 10-7 7L3 10Z"/><path d="M7.5 8h.01"/>',
  back: '<path d="m11 5-7 7 7 7M4 12h16"/>',
  forward: '<path d="m13 5 7 7-7 7M4 12h16"/>',
  undo: '<path d="m9 5-5 5 5 5M4 10h10a5 5 0 0 1 0 10"/>',
  redo: '<path d="m15 5 5 5-5 5m5-5H10a5 5 0 0 0 0 10"/>',
  fit: '<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>',
  play: '<path d="m6 4 14 8-14 8Z"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  panelLeft: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  panelRight: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  link: '<path d="m10 14 4-4m-5 6-2 2a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0m2 0 2-2a4 4 0 0 1 6 6l-4 4a4 4 0 0 1-6 0" transform="translate(1 0)"/>',
  theme: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M12 9l4-4m-4 9 7-7m-7 12 9-9"/>',
  settings: '<path d="M4 6h16M4 12h16M4 18h16M8 4v4m8 2v4m-7 2v4"/>',
  motion: '<path d="M3 9h5l3-5 4 16 3-7h3"/>',
  minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};

export function icon(name) {
  return '<svg class="outline-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+(paths[name]||paths.note)+'</svg>';
}

export const CARD_GROUPS = [
  {title:'Write & investigate',items:[
    {type:'note',label:'Note',description:'Capture an observation'},
    {type:'quote',label:'Quote',description:'Preserve someone’s words'},
    {type:'question',label:'Question',description:'Track an open question'},
  ]},
  {title:'People & events',items:[
    {type:'person',label:'Person',description:'Identify someone involved'},
    {type:'event',label:'Event',description:'Record what happened and when'},
  ]},
  {title:'Sources & media',items:[
    {type:'source',label:'Source',description:'Reference supporting material'},
    {type:'image',label:'Image',description:'Add visual evidence'},
    {type:'audio',label:'Audio',description:'Add a recording'},
  ]},
];
