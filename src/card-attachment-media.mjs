import {applyMediaFit} from './media-fit.mjs';
import {youtubeId} from './media-viewer.mjs';
import {attachmentSourceAllowed} from './card-attachments.mjs';

function element(tag, className, label) {
 const node = document.createElement(tag);
 if (className) node.className = className;
 if (label) node.textContent = label;
 return node;
}

function button(className, label) {
 const node = element('button', className, label);
 node.type = 'button';
 return node;
}

function startLabel(seconds) {
 if (!seconds) return 'From beginning';
 seconds = Math.floor(seconds);
 const hours = Math.floor(seconds / 3600);
 const mins = Math.floor(seconds / 60) % 60;
 const secs = String(seconds % 60).padStart(2, '0');
 return 'Start at ' + (hours ? hours + ':' + String(mins).padStart(2, '0') : mins) + ':' + secs;
}

function externalButton(source, youtube, startTime) {
 const open = button('attachment-open', youtube ? 'Open on YouTube' : 'Open original');
 let url = source.url;
 if (youtube) {
  const watch = new URL('https://www.youtube.com/watch');
  watch.searchParams.set('v', youtube);
  if (startTime) watch.searchParams.set('t', String(Math.floor(startTime)));
  url = watch.href;
 }
 open.onclick = () => window.desktop.openResearchURL(url).catch(() => {
  open.textContent = 'Link unavailable';
 });
 return open;
}

export function attachmentMarkup(card) {
 const attachment = card.mediaAttachments?.at(-1);
 if (!attachment) return '';
 return '<div class="board-attachment-list"><div class="board-media-attachment" data-media-attachment="' + attachment.id + '"></div></div>';
}

export function mountCardAttachments(layer, cards, cache, sources) {
 const sourcesById = new Map(sources.map(source => [source.id, source]));
 const slots = new Map();
 for (const slot of layer.querySelectorAll('[data-media-attachment]')) {
  const cardId = slot.closest('[data-card]')?.dataset.card;
  slots.set(cardId + ':' + slot.dataset.mediaAttachment, slot);
 }
 for (const card of cards) {
  for (const attachment of card.mediaAttachments || []) {
   const slot = slots.get(card.id + ':' + attachment.id);
   if (!slot) continue;
   const source = sourcesById.get(attachment.sourceId);
   const data = cache.get(attachment.sourceId);
   const youtube = youtubeId(source?.url);
   const key = JSON.stringify([attachment.sourceId, attachment.startTime, source?.title, source?.url, source?.kind]);
   applyMediaFit(slot, {mediaFit: card.attachmentMediaFit?.[attachment.id]});
   if (slot.attachmentKey === key && slot.attachmentData === data) continue;
   slot.attachmentKey = key;
   slot.attachmentData = data;
   slot.replaceChildren();
   mountPreview(slot, source, data, youtube, attachment.startTime);
  }
 }
}

function mountPreview(slot, source, data, youtube, startTime) {
 if (!attachmentSourceAllowed(source)) {
  if (source?.kind === 'url') {
   slot.append(element('span', 'attachment-unavailable', 'Link unavailable'));
   return;
  }
  slot.append(element('span', 'attachment-unavailable', 'Attachment source unavailable'));
  return;
 }
 if (youtube) {
  const metadata = element('div', 'attachment-caption');
  metadata.append(element('span', '', startLabel(startTime)), externalButton(source, youtube, startTime));
  if (window.desktop.web) {
   slot.append(metadata);
   return;
  }
  const poster = button('attachment-poster');
  poster.setAttribute('aria-label', 'Play ' + source.title + ' · ' + startLabel(startTime));
  const image = element('img');
  image.src = 'https://i.ytimg.com/vi/' + youtube + '/hqdefault.jpg';
  image.alt = '';
  image.loading = 'lazy';
  image.referrerPolicy = 'no-referrer';
  image.draggable = false;
  image.onerror = () => image.remove();
  poster.append(image, element('span', 'attachment-play', '▶'));
  poster.onclick = () => {
   const frame = element('iframe');
   frame.title = source.title;
   frame.dataset.boardYoutube = '';
   frame.allow = 'autoplay; encrypted-media; picture-in-picture';
   frame.referrerPolicy = 'strict-origin-when-cross-origin';
   frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
   const embed = new URL('https://www.youtube-nocookie.com/embed/' + youtube);
   embed.searchParams.set('autoplay', '1');
   if (startTime) embed.searchParams.set('start', String(Math.floor(startTime)));
   frame.src = embed.href;
   frame.resetBoardAttachment = () => frame.replaceWith(poster);
   poster.replaceWith(frame);
  };
  const preview = element('div', 'attachment-video-preview');
  preview.append(poster);
  slot.append(preview, metadata);
  return;
 }
 if (source.kind === 'url' && source.url) {
  const details = element('div', 'attachment-caption');
  const title = element('span', '', source.title);
  title.title = source.title;
  details.append(title, externalButton(source));
  slot.append(details);
  return;
 }
 if (typeof data !== 'string') {
  slot.append(element('span', 'attachment-unavailable', data?.error ? 'Attachment preview unavailable' : 'Loading attachment…'));
  return;
 }
 const failed = () => slot.replaceChildren(element('span', 'attachment-unavailable', 'Attachment preview unavailable'));
 if (source.kind === 'image') {
  const preview = button('attachment-image-preview');
  preview.dataset.viewMedia = source.id;
  preview.setAttribute('aria-label', 'Open image attachment · ' + source.title);
  const image = element('img');
  image.alt = '';
  image.src = data;
  image.draggable = false;
  image.onerror = failed;
  preview.append(image);
  slot.append(preview);
 } else if (source.kind === 'video') {
  const video = element('video');
  video.controls = true;
  video.preload = 'metadata';
  video.src = data;
  video.setAttribute('aria-label', 'Play video attachment · ' + source.title);
  video.onplay = () => video.classList.add('attachment-playing');
  video.onloadedmetadata = () => {
   if (startTime && startTime < video.duration) video.currentTime = startTime;
  };
  video.onerror = failed;
  slot.append(video);
 }
}
