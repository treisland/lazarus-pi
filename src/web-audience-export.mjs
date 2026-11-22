import {audienceProjection, resolvedCard, validateProject} from './core.mjs';
import {entityImageSourceId} from './entity-images.mjs';
import {statementSourceIds} from './investigation-claims.mjs';

export async function hashBytes(bytes) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function encode(bytes) {
  let characters = '';
  for (let offset = 0; offset < bytes.length; offset += 8192)
    characters += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  return btoa(characters);
}

export async function prepareWebView(project, viewId, imageBytes, {signal, renderMedia} = {}) {
  signal?.throwIfAborted();
  const data = audienceProjection(project, viewId);
  const restricted = statementSourceIds(project);
  for (const card of data.cards.filter(card => card.imageApproved)) {
    const evidence = resolvedCard(project, card.id);
    const id = entityImageSourceId(evidence);
    const source = project.sources.find(item => item.id === id);
    try {
      if (!source || source.privateNoteId || source.gumshoeJobPrivate || restricted.has(id)) throw Error('Image is private.');
      const bytes = await imageBytes(source);
      if (!bytes || bytes.length > 20 * 1024 * 1024 || await hashBytes(bytes) !== evidence.audienceImageHash)
        throw Error('Image unavailable or changed.');
      const image = await createImageBitmap(new Blob([bytes]));
      try {
        const scale = Math.min(1, 1600 / image.width, 1200 / image.height);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(image.width * scale));
        canvas.height = Math.max(1, Math.floor(image.height * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        card.image = canvas.toDataURL('image/png');
      } finally { image.close(); }
    } catch {
      card.imageApproved = false;
      card.imageError = 'Image unavailable or changed. Check and reapprove it in Research.';
    }
    signal?.throwIfAborted();
  }
  if (!renderMedia) return data;
  let remaining = 100 * 1024 * 1024 - data.cards.reduce((size, card) => size + (card.image?.length || 0), 0);
  async function prepare(id, kind, hash, start, end) {
    const source = project.sources.find(item => item.id === id);
    if (!source || source.kind !== kind || source.privateNoteId || source.gumshoeJobPrivate || restricted.has(id) ||
        project.evidence.some(item => item.private && item.sourceId === id))
      throw Error('Approved media is attached to private research or unavailable.');
    const bytes = await imageBytes(source);
    if (!bytes || !hash || await hashBytes(bytes) !== hash) throw Error('Approve the current source bytes before sending them to the media service.');
    signal?.throwIfAborted();
    const extension = '.' + (source.asset || source.fileName).split('.').pop().toLowerCase();
    const rendered = await renderMedia({bytes, kind, extension, hash, start, end, signal});
    if (Math.ceil(rendered.bytes.length / 3) * 4 > remaining) throw Error('View media exceeds the browser delivery budget.');
    const output = 'data:' + rendered.type + ';base64,' + encode(rendered.bytes);
    remaining -= output.length;
    return {data: output, duration: rendered.duration};
  }
  for (const card of data.cards.filter(card => card.mediaApproved)) {
    const source = resolvedCard(project, card.id);
    const rendered = await prepare(source.sourceId, card.mediaKind, source.audienceMediaHash, card.mediaStart, card.mediaEnd);
    card.media = rendered.data;
    card.mediaStart = 0;
    card.mediaEnd = rendered.duration;
  }
  const narration = project.views.find(view => view.id === viewId)?.narration;
  if (narration?.approved) {
    const rendered = await prepare(narration.sourceId, 'audio', narration.hash, narration.start, narration.end);
    data.narration = {data: rendered.data, start: 0, end: rendered.duration, delay: narration.delay,
      volume: narration.volume, autoplay: narration.autoplay};
  }
  return data;
}

export async function webAudienceHTML(project, imageBytes, {signal, renderMedia} = {}) {
  validateProject(project);
  const deck = [];
  let bytes = 0;
  for (const chapter of project.chapters) for (const view of project.views.filter(view => view.chapterId === chapter.id)) {
    const data = await prepareWebView(project, view.id, imageBytes, {signal, renderMedia});
    if (!data.cards.length && data.presenter?.layout !== 'presenter') continue;
    if (!renderMedia && (data.cards.some(card => card.mediaApproved) || view.narration?.approved))
      throw Error('Enable the browser media service to include approved audio, video or narration.');
    bytes += new Blob([JSON.stringify(data)]).size;
    if (bytes > 200 * 1024 * 1024) throw Error('Audience export exceeds the media budget. Use fewer views.');
    deck.push(data);
  }
  if (!deck.length) throw Error('Add an audience-visible story view before exporting.');
  const response = await fetch(new URL('./audience-template.txt', import.meta.url), {signal});
  if (!response.ok) throw Error('Rebuild the web app to enable audience downloads.');
  const template = await response.text();
  const start = template.indexOf('<script>') + '<script>'.length;
  const end = template.lastIndexOf('</script>');
  const invocation = template.lastIndexOf('\nbootOffline(document,', end);
  if (start < '<script>'.length || invocation < start || end < invocation) throw Error('The audience player is unavailable.');
  const safe = JSON.stringify(deck).replace(/[<>\u2028\u2029]/g, character => '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0'));
  const script = template.slice(start, invocation) + '\nbootOffline(document,' + safe + ');';
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(script));
  const hash = btoa(String.fromCharCode(...new Uint8Array(digest)));
  const html = template.slice(0, start).replace(/sha256-[A-Za-z0-9+/=]+/, 'sha256-' + hash) + script + template.slice(end);
  signal?.throwIfAborted();
  return {html, views: deck.length};
}
