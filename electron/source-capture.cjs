const {createHash} = require('node:crypto');
const {fetchPublic, plain, tags} = require('./research-fetch.cjs');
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

function articleText(html) {
  const skipped = new Set(['script', 'style', 'template', 'noscript', 'textarea', 'svg']);
  const regions = new Map();
  let skip;
  for (const tag of tags(html)) {
    if (skip) {
      if (tag.name === skip && tag.closing) skip = null;
      continue;
    }
    if (skipped.has(tag.name) && !tag.closing && !tag.raw.endsWith('/')) {
      skip = tag.name;
      continue;
    }
    if (!['article', 'main', 'body'].includes(tag.name)) continue;
    const region = regions.get(tag.name);
    if (!tag.closing && !region) regions.set(tag.name, { start: tag.end });
    else if (tag.closing && region && region.end === undefined) {
      region.end = tag.start;
      if (tag.name === 'article') break;
    }
  }
  for (const name of ['article', 'main', 'body']) {
    const region = regions.get(name);
    if (region?.end === undefined) continue;
    const text = plain(html.slice(region.start, region.end), 10000);
    if (text) return text;
  }
  return plain(html, 10000);
}

async function captureSourcePage(url, {signal, discover, decodeThumbnail, fetcher = fetchPublic, origin, textOnly = false, onExtract = () => {}}) {
  const budget = {deadline: Date.now() + 16000, limit: 8, requests: 0};
  const page = await fetcher(url, {signal, budget, allowedOrigin: origin});
  onExtract();
  const {title, imageUrls} = metadata(page.body, page.url);
  const text = articleText(page.body);
  const links = discover ? pageLinks(page.body, page.url) : [];
  if (!text && !links.length) throw Error('No readable text was found.');
  let thumbnail, thumbnailFallback;
  for (const imageUrl of text && !textOnly ? imageUrls : []) {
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

module.exports = {captureSourcePage, pageLinks, articleText};
