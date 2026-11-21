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

export function savedJobCaptureText(source) {
  if (typeof source.youtubeTranscript === 'string' && source.youtubeTranscript) return source.youtubeTranscript;
  if (typeof source.gumshoeCaptureText === 'string') return source.gumshoeCaptureText;
  const [, oldText] = typeof source.description === 'string'
    ? /^Captured [^\n]+\n\n([\s\S]+)$/.exec(source.description) || [] : [];
  if (!oldText) return '';
  const annotation = { excerpt: 'Search excerpt\n', headline: 'Headline only\n' }[source.gumshoeCaptureKind];
  return annotation && oldText.startsWith(annotation) ? oldText.slice(annotation.length) : oldText;
}
