// Original SVG paths on a shared 24px grid. Decorative icons always accompany text.
const paths = {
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
