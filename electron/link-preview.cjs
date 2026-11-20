const {fetchPublic, plain} = require('./research-fetch.cjs');

function metadata(html, url) {
  const head = html.split(/<\/head\s*>|<body\b/i, 1)[0].replace(/<!--[\s\S]*?-->|<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  const meta = new Map();
  for (const match of head.matchAll(/<meta\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi)) {
    const attributes = new Map();
    for (const [, key, double, single, bare] of match[0].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+))/g)) {
      attributes.set(key.toLowerCase(), double ?? single ?? bare);
    }
    const key = (attributes.get('property') || attributes.get('name'))?.toLowerCase();
    if (key && !meta.has(key)) meta.set(key, attributes.get('content') || '');
  }
  const title = plain(meta.get('og:title') || meta.get('twitter:title') ||
    /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1] || '').slice(0, 200);
  const description = plain(meta.get('og:description') || meta.get('description') || plain(html)).slice(0, 1000);
  const imageUrls = [...new Set(['og:image:secure_url','og:image','og:image:url','twitter:image','twitter:image:src'].flatMap(key => {
    const value = meta.get(key);
    if (!value) return [];
    try {
      const image = new URL(value.replace(/&amp;/gi, '&'), url);
      return ['http:', 'https:'].includes(image.protocol) && !image.username && !image.password ? [image.href] : [];
    } catch { return []; }
  }))];
  return {title, description, imageUrl: imageUrls[0], imageUrls};
}

async function linkPreview(url, fetcher = fetchPublic) {
  const budget = {deadline: Date.now() + 12000, requests: 0, limit: 6};
  const page = await fetcher(url, {budget});
  const {title, description, imageUrl} = metadata(page.body, page.url);
  let image;
  if (imageUrl) {
    budget.pageOrigin = new URL(page.url).origin;
    try {
      const response = await fetcher(imageUrl, {budget, image: true});
      image = {type: response.type.split(';')[0].trim().toLowerCase(), bytes: response.body};
    } catch {
      // Keep the page metadata when its image is unavailable.
    }
  }
  return {title, description, image};
}

module.exports = {linkPreview, metadata};
