const path = require('node:path');
const { boundedRead } = require('./presentation-media.cjs');
const { fetchPublic } = require('./research-fetch.cjs');

function httpURL(value) {
  if (typeof value !== 'string' || value.length > 4000) return undefined;
  try {
    const url = new URL(value);
    const sensitive = [...url.searchParams.keys()].some(key => /^(api[_-]?key|access[_-]?token|auth|authorization|password|secret|token)$/i.test(key));
    if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !sensitive) return url.href;
  } catch {}
  return undefined;
}

function rasterExtension(bytes) {
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return '.png';
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return '.jpg';
  if (/^GIF8[79]a$/.test(bytes.toString('ascii', 0, 6))) return '.gif';
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  throw Error('Choose or drop a PNG, JPEG, GIF, or WebP image.');
}

async function prepareAttachmentImage({ item, imageUrl, pageUrl, title } = {}, fetcher = fetchPublic) {
  const url = httpURL(imageUrl);
  const referringPage = httpURL(pageUrl);
  if (imageUrl && !url && !item) throw Error('Drop an image from a public HTTP(S) URL.');
  let bytes, name;
  if (item) {
    if (item.error) throw Error(String(item.error));
    if (typeof item.path === 'string' && path.isAbsolute(item.path)) {
      bytes = await boundedRead(item.path, 50 * 1024 * 1024);
    } else if (item.bytes instanceof Uint8Array && item.bytes.byteLength <= 50 * 1024 * 1024) {
      bytes = Buffer.from(item.bytes);
    } else {
      throw Error('Drop an image of up to 50 MB.');
    }
    if (typeof item.name === 'string') name = path.basename(item.name).slice(0, 230);
  } else if (url) {
    const response = await fetcher(url, { image: true, budget: { deadline: Date.now() + 12000, requests: 0, limit: 4 } });
    bytes = response.body;
    const basename = path.posix.basename(new URL(url).pathname);
    try { name = path.basename(decodeURIComponent(basename)).slice(0, 230); }
    catch { name = basename.slice(0, 230); }
  } else {
    throw Error('The browser supplied no image. Open the image and drag it, or choose a saved copy.');
  }
  const extension = rasterExtension(bytes), originalName = name;
  const actualExtension = path.extname(name || '').toLowerCase();
  if (!actualExtension || (actualExtension !== extension && !(actualExtension === '.jpeg' && extension === '.jpg'))) {
    name = (name || 'Image') + extension;
  }
  const cleanTitle = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
  return {
    item: { name, bytes },
    imageOrigin: url || referringPage ? { url: url || '', pageUrl: referringPage, title: cleanTitle, originalName } : undefined
  };
}

module.exports = { prepareAttachmentImage };
