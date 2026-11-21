const words = value => String(value || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function isCaptureHeadline(text, title) {
  const body = words(text);
  const heading = words(title);
  if (!body || !heading) return false;
  if (body === heading) return true;
  const withoutPublisher = value => words(String(value).split(/\s+(?:[-–—|]|·)\s+/u)[0]);
  if (withoutPublisher(text) === withoutPublisher(title)) return true;
  return heading.length >= 20 && /(?:\.{3}|…)\s*$/u.test(title)
    && body.length - heading.length <= 85 && body.startsWith(heading);
}
