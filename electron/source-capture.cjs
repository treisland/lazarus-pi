const {createHash} = require('node:crypto');
const {fetchPublic, plain} = require('./research-fetch.cjs');
const {metadata} = require('./link-preview.cjs');

function pageLinks(html, base) {
  const links = new Map(), seed = new URL(base);
  const body = html.replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  for (const match of body.matchAll(/<a\s+(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
    const href = /\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'<>]+))/i.exec(match[0]);
    if (!href) continue;
    let next;
    try { next = new URL((href[1] ?? href[2] ?? href[3]).replace(/&amp;/gi, '&'), base); }
    catch { continue; }
    next.hash = '';
    if (next.origin !== seed.origin || next.username || next.password || next.href === seed.href || next.href.length > 3000 ||
        /\.(pdf|jpe?g|png|webp|gif|svg|zip|mp4|mp3|css|js)$/i.test(next.pathname)) continue;
    links.set(next.href, next.href);
    if (links.size === 12) break;
  }
  return [...links.values()];
}

async function captureSourcePage(url, {signal, discover, decodeThumbnail, fetcher = fetchPublic, origin, onExtract = () => {}}) {
  const budget = {deadline: Date.now() + 16000, limit: 8, requests: 0};
  const page = await fetcher(url, {signal, budget, allowedOrigin: origin});
  onExtract();
  const {title, imageUrls} = metadata(page.body, page.url);
  const content = /<(?:main|article)\b[^>]*>([\s\S]*?)<\/(?:main|article)\s*>/i.exec(page.body)?.[1] || page.body;
  const text = plain(content, 10000);
  const links = discover ? pageLinks(page.body, page.url) : [];
  if (!text && !links.length) throw Error('No readable text was found.');
  let thumbnail, thumbnailFallback;
  for (const imageUrl of text ? imageUrls : []) {
    budget.pageOrigin = new URL(page.url).origin;
    try {
      const response = await fetcher(imageUrl, {signal, budget, image: true});
      thumbnail = await decodeThumbnail(response.body, response.type);
      if (thumbnail) break;
      if (!thumbnailFallback && typeof response.type === 'string' && /^image\/(?:webp|gif)(?:;|$)/i.test(response.type)) {
        thumbnailFallback = {bytes:response.body,mime:response.type.split(';')[0].toLowerCase()};
      }
    } catch { signal?.throwIfAborted(); }
  }
  signal?.throwIfAborted();
  return {url: page.url, title: title || new URL(page.url).hostname, text, thumbnail, thumbnailFallback:thumbnail ? undefined : thumbnailFallback, links,
    capturedAt: new Date().toISOString(), version: createHash('sha256').update(text).digest('hex')};
}

module.exports = {captureSourcePage, pageLinks};
