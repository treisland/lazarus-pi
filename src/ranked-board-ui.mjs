import {newRankedNavigation, verticalDestination} from './ranked-board.mjs';
import audioConfig from '../desk-audio.example.json' with {type: 'json'};

const arrows = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
const muteKey = 'lazarus-ranked-navigation-muted';

export function mountRankedNavigation({host, toggle, getModel, getSelection, show, form, mutate, connections, reports}) {
 let active = false, boardKey, group = null, focus = null, choices = null, choice = 0, reverse = null;
 let reason = '';
 let trail = [], visited = new Map(), lastSound = -Infinity;
 let muted = localStorage.getItem(muteKey) === 'true';
 const audio = new Map();

 function play(cue) {
  const sound = audioConfig.sounds[audioConfig.events['board.navigation.' + cue]];
  const channel = audioConfig.defaults.channels.effects;
  if (muted || audioConfig.defaults.masterMuted || !channel.enabled || !sound?.enabled ||
   performance.now() - lastSound < (audioConfig.playback.navigationMinimumIntervalMs ?? 90)) return;
  lastSound = performance.now();
  for (const player of audio.values()) player.pause();
  if (!audio.has(cue)) {
   const player = new Audio(new URL(sound.file.replace(/^src\//, './'), import.meta.url));
   player.volume = Math.min(1, Math.max(0, channel.volume));
   audio.set(cue, player);
  }
  const player = audio.get(cue);
  player.currentTime = 0;
  player.play().catch(() => {});
 }

 function reset() {
  group = null; focus = null; choices = null; reverse = null; reason = ''; trail = []; visited = new Map();
 }

 function render() {
  if (!active) {
   host.hidden = true;
   toggle.setAttribute('aria-pressed', 'false');
   return;
  }
  const model = getModel();
  const key = model && [model.projectId, model.board.id].join('/');
  if (key !== boardKey) {
   reset();
   if (boardKey !== undefined) active = false;
   boardKey = key;
  }
  host.hidden = !active || !model;
  toggle.setAttribute('aria-pressed', String(active && !!model));
  if (host.hidden) return;
  if (group && !model.groups.has(group)) reset();
  if (focus && !model.cards.has(focus) && !model.groups.has(focus)) {
   focus = null; choices = null; reverse = null; reason = '';
  }
  const {children, tiers, unranked} = model.scope(group);
  const peers = tiers.find(tier => tier.cards.some(card => card.id === focus));
  const card = model.cards.get(focus);
  const sections = [];
  for (let id = group; id !== null; id = model.parentOf(id)) sections.unshift(model.groups.get(id).title);
  const parent = group && model.parentOf(group);
  const nodes = [];
  const text = (tag, value) => {
   const element = document.createElement(tag);
   element.textContent = value;
   nodes.push(element);
   return element;
  };
  function button(action, label, value = '', selected = false, disabled = false) {
   const element = text('button', label);
   element.type = 'button';
   element.dataset.rankedAction = action;
   element.dataset.value = value;
   if (selected) element.setAttribute('aria-current', 'true');
   element.disabled = disabled;
   return element;
  }
  text('strong', [model.board.title, ...sections].join(' › '));
  if (group) button('up', 'G · Back to ' + (model.groups.get(parent)?.title || model.board.title));
  const status = text('p', peers ?
   'Rank ' + (tiers.indexOf(peers) + 1) + ' of ' + tiers.length + ' · ' + peers.title +
   ' · Card ' + (peers.cards.findIndex(item => item.id === focus) + 1) + ' of ' + peers.cards.length :
   card ? 'Unranked · ' + card.title : model.groups.get(focus)?.title || 'Browsing hierarchy');
  status.setAttribute('role', 'status');
  if (reason) status.append(' · ' + reason);
  if (choices) {
   text('strong', 'Connections');
   if (!choices.length) text('p', 'No visible connected cards.');
   choices.forEach((row, index) => button('follow', row.label + ' → ' + row.title, index, index === choice));
   button('close', 'Close connections');
  } else {
   for (const child of children) {
    const el = button('group', child.title, child.id, focus === child.id);
    el.setAttribute('aria-label', 'Open group ' + child.title);
   }
   tiers.forEach((tier, index) => button('rank', (index < 9 ? (index + 1) + ' · ' : '') +
    tier.title + ' (' + tier.cards.length + ')', tier.id, tier === peers, !tier.cards.length));
   if (peers && unranked.length) button('card', 'Unranked (' + unranked.length + ')', unranked[0].id);
   for (const peer of peers?.cards || unranked) button('card', peer.title, peer.id, peer.id === focus);
   button('add-tier', 'Add rank');
   if (tiers.length) button('edit-tiers', 'Edit ranks');
   const selected = getSelection();
   if (model.groups.has(selected.id)) button('organize', 'Set group parent', selected.id);
   if (model.cards.has(selected.id)) button('assign', 'Set card rank', selected.id);
   button('mute', muted ? 'Navigation sounds off' : 'Navigation sounds on').setAttribute('aria-pressed', String(!muted));
  }
  // Preserve focus across canvas updates and keep arrow navigation on the board.
  const old = document.activeElement;
  const ownedFocus = old !== host && host.contains(old);
  const replacement = ownedFocus && nodes.find(node => node.dataset.rankedAction &&
   node.dataset.rankedAction === old.dataset.rankedAction && node.dataset.value === old.dataset.value && !node.disabled);
  host.replaceChildren(...nodes);
  if (replacement) replacement.focus({preventScroll: true});
  else if (ownedFocus) host.focus({preventScroll: true});
 }

 function move(id, cue = 'peer', moveReason = '') {
  const model = getModel();
  if (!id || id === focus || !model) return false;
  const card = model.cards.get(id);
  if (!card && !model.groups.has(id)) return false;
  focus = id;
  reason = moveReason;
  if (card) {
   group = model.groupOf(card);
   const tier = model.tiersOf(group).find(item => item.id === model.config.ranks[id]);
   if (tier) visited.set(JSON.stringify([group, tier.id]), id);
  }
  show(id, card ? 'card' : 'section');
  play(cue);
  host.focus({preventScroll: true});
  return true;
 }

 function enter(id) {
  group = id;
  focus = null;
  choices = null;
  reverse = null;
  const {children, tiers, unranked} = getModel().scope(group);
  if (!move(children[0]?.id || tiers.find(tier => tier.cards.length)?.cards[0].id || unranked[0]?.id, 'down')) {
   show(id, 'section');
   play('down');
   host.focus({preventScroll: true});
  }
 }

 function up() {
  if (!group) return;
  const from = group;
  group = getModel().parentOf(group);
  focus = null;
  choices = null;
  reverse = null;
  move(from, 'up');
 }

 function rank(tier, tiers) {
  if (!tier?.cards.length) return;
  const current = tiers.findIndex(item => item.cards.some(card => card.id === focus));
  const index = tiers.indexOf(tier);
  const last = visited.get(JSON.stringify([group, tier.id]));
  reverse = null;
  move(tier.cards.find(card => card.id === last)?.id || tier.cards[0].id,
   index === current ? 'peer' : index < current ? 'up' : 'down');
 }

 function follow(index) {
  const row = choices?.[index];
  if (!row || !getModel().cards.has(row.target)) return;
  trail.push(focus);
  choices = null;
  reverse = null;
  move(row.target, 'follow');
 }

 function keydown(event) {
  if (!active || host.hidden || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
   event.shiftKey || event.target.closest('input,textarea,select,[contenteditable],dialog') ||
   (!host.contains(event.target) && event.target !== host.parentElement &&
    !event.target.matches('[data-card],[data-select-section]'))) return false;
  const key = event.key;
  if (![...arrows, 'Home', 'End', 'Enter', 'Escape', 'Backspace', 'g', 'G'].includes(key) && !/^[1-9]$/.test(key)) return false;
  if (key === 'Enter' && event.target.matches('button[data-ranked-action]')) return false;
  const model = getModel();
  if (!model) return false;
  const {children, tiers, unranked} = model.scope(group);
  const card = model.cards.get(focus);
  const peers = tiers.find(tier => tier.cards.some(item => item.id === focus))?.cards;
  const groupsFocused = model.groups.has(focus) || (!focus && children.length);
  event.preventDefault();
  if (key === 'Escape') {
   if (choices) { choices = null; render(); host.focus({preventScroll: true}); }
   else stop();
  } else if (key.toLowerCase() === 'g') {
   up();
  } else if (choices) {
   if (key === 'Enter') follow(choice);
   else if (arrows.includes(key) && choices.length) {
    choice = (choice + (['ArrowRight', 'ArrowDown'].includes(key) ? 1 : choices.length - 1)) % choices.length;
    render();
    host.focus({preventScroll: true});
   }
  } else if (key === 'Enter') {
   if (groupsFocused && focus) enter(focus);
   else if (card) { choices = connections(focus); choice = 0; render(); host.focus({preventScroll: true}); }
  } else if (key === 'Backspace') {
   let target;
   while (trail.length && !model.cards.has(target)) target = trail.pop();
   reverse = null;
   move(target, 'follow');
  } else if (/^[1-9]$/.test(key)) {
   rank(tiers[Number(key) - 1], tiers);
  } else if (key === 'ArrowUp' || key === 'ArrowDown') {
   const direction = key === 'ArrowUp' ? -1 : 1;
   const previous = focus;
   const reporting = reports(focus, direction);
   const target = verticalDestination(tiers, card, direction, reporting,
    reverse?.from === focus && reverse.direction === -direction ? reverse.to : null);
   const label = reporting.has(target) ? (direction < 0 ? 'Reports to' : 'Reports here') :
    (card && peers ? (direction < 0 ? 'Higher rank' : 'Lower rank') : 'Rank jump');
   if (move(target, direction < 0 ? 'up' : 'down', label)) reverse = {from: target, to: previous, direction};
  } else {
   const list = groupsFocused ? children : peers || (key === 'Home' || key === 'End' ? tiers.flatMap(tier => tier.cards) : unranked);
   const boundary = key === 'Home' || key === 'End';
   const items = boundary && !groupsFocused ? tiers.flatMap(tier => tier.cards) : list;
   const index = items.findIndex(item => item.id === focus);
   const target = key === 'Home' ? items[0] : key === 'End' ? items.at(-1) :
    items[index < 0 ? 0 : index + (key === 'ArrowLeft' ? -1 : 1)];
   const targetRank = tiers.findIndex(tier => tier.cards.includes(target));
   const currentRank = tiers.findIndex(tier => tier.cards.includes(card));
   reverse = null;
   move(target?.id, targetRank === currentRank ? 'peer' : targetRank < currentRank ? 'up' : 'down');
  }
  return true;
 }

 async function edit(action, id) {
  const model = getModel();
  const currentGroup = group;
  const tiers = model.tiersOf(currentGroup);
  let result, destination;
  if (action === 'organize') {
   const options = [{value: '', label: model.board.title}];
   for (const section of model.groups.values()) {
    let candidate = section.id;
    while (candidate && candidate !== id) candidate = model.parentOf(candidate);
    if (!candidate) options.push({value: section.id, label: section.title});
   }
   result = await form('Set group parent', [{name: 'parent', label: 'Parent group', type: 'select',
    value: model.parentOf(id) || '', options}], 'Save');
  } else if (action === 'assign') {
   const card = model.cards.get(id);
   destination = model.groupOf(card);
   const options = [{value: '', label: 'Unranked'},
    ...model.tiersOf(destination).map(tier => ({value: tier.id, label: tier.title}))];
   result = await form('Set rank for ' + card.title, [{name: 'rank', label: 'Rank', type: 'select',
    value: options.some(option => option.value === model.config.ranks[id]) ? model.config.ranks[id] : '', options}], 'Save');
  } else {
   const fields = action === 'add-tier' ?
    [{name: 'title', label: 'Rank name', required: true, max: 100}] :
    tiers.flatMap((tier, index) => [
     {name: 'title-' + index, label: 'Name for ' + tier.title + ' (clear to remove)', value: tier.title, max: 100},
     {name: 'order-' + index, label: 'Position for ' + tier.title, type: 'number', value: index + 1}
    ]);
   result = await form(action === 'add-tier' ? 'Add rank' : 'Edit ranks', fields, 'Save', values => {
    if (action === 'add-tier' && (!values.title.trim() || tiers.length >= 100)) throw Error('Enter a name. Groups support up to 100 ranks.');
    if (action === 'edit-tiers' && tiers.some((_, index) => values['title-' + index].trim() &&
     (!Number.isInteger(Number(values['order-' + index])) || Number(values['order-' + index]) < 1 ||
      Number(values['order-' + index]) > tiers.length))) throw Error('Enter a whole-number position within the rank list.');
   });
  }
  if (getModel()?.board !== model.board) return;
  if (!result) { host.focus({preventScroll: true}); return; }
  mutate(() => {
   const config = model.board.rankedNavigation ??= newRankedNavigation();
   if (action === 'organize') {
    config.groups[id] = {parent: result.parent || null, tiers: model.tiersOf(id)};
    if (focus === id && group !== config.groups[id].parent) focus = null;
   } else if (action === 'assign') {
    if (result.rank) config.ranks[id] = result.rank;
    else delete config.ranks[id];
   } else {
    const target = currentGroup ? (config.groups[currentGroup] ??= {parent: null, tiers: []}) : config;
    if (action === 'add-tier') target.tiers.push({id: crypto.randomUUID(), title: result.title.trim()});
    else {
     target.tiers = tiers.map((tier, index) => ({id: tier.id, title: result['title-' + index].trim(),
      order: Number(result['order-' + index])})).filter(tier => tier.title).sort((a, b) => a.order - b.order)
      .map(({id, title}) => ({id, title}));
     const removed = new Set(tiers.filter(tier => !target.tiers.some(item => item.id === tier.id)).map(tier => tier.id));
     for (const [cardId, rankId] of Object.entries(config.ranks)) {
      if (removed.has(rankId)) delete config.ranks[cardId];
     }
    }
   }
  });
  host.focus({preventScroll: true});
 }

 function stop() {
  active = false;
  reset();
  show();
  toggle.focus({preventScroll: true});
 }

 toggle.onclick = () => {
  if (active) { stop(); return; }
  const model = getModel();
  if (!model) return;
  boardKey = [model.projectId, model.board.id].join('/');
  active = true;
  const {children, tiers, unranked} = model.scope(null);
  if (!move(children[0]?.id || tiers.find(tier => tier.cards.length)?.cards[0].id || unranked[0]?.id)) show();
  host.focus({preventScroll: true});
 };

 host.onclick = event => {
  const button = event.target.closest('[data-ranked-action]');
  if (!button) return;
  const {rankedAction: action, value} = button.dataset;
  if (action === 'group') enter(value);
  else if (action === 'up') up();
  else if (action === 'card') move(value);
  else if (action === 'rank') {
   const {tiers} = getModel().scope(group);
   rank(tiers.find(tier => tier.id === value), tiers);
  } else if (action === 'follow') follow(Number(value));
  else if (action === 'close') { choices = null; render(); host.focus({preventScroll: true}); }
  else if (action === 'mute') {
   muted = !muted;
   localStorage.setItem(muteKey, String(muted));
   if (muted) for (const player of audio.values()) player.pause();
   render();
  } else return edit(action, value);
 };

 function syncSelection(id) {
  if (!active || host.hidden || id === focus) return;
  const model = getModel();
  const card = model?.cards.get(id);
  if (card) group = model.groupOf(card);
  else if (model?.groups.has(id)) group = model.parentOf(id);
  focus = (card || model?.groups.has(id)) ? id : null;
  reason = '';
  choices = null;
  reverse = null;
 }

 return {render, keydown, syncSelection, get active() { return active && !host.hidden; }, get group() { return active ? group : null; }};
}
