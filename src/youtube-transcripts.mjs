import { youtubeId } from './media-viewer.mjs';

export const transcriptLimit = 120000;

export function youtubeWatchURL(value) {
  const id = youtubeId(value);
  return id ? 'https://www.youtube.com/watch?v=' + id : null;
}

export function firecrawlTranscript(markdown) {
  const lines = markdown.split(/\r?\n/);
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) { fence = !fence; continue; }
    if (!fence && /^##\s+Transcript\s*$/i.test(lines[i])) {
      return lines.slice(i + 1).join('\n').trim();
    }
  }
  return '';
}

export function transcriptJumpURL(url, body, quote) {
  const original = youtubeWatchURL(url);
  if (!original || !quote) return null;
  let seconds;
  for (const line of body.split('\n')) {
    const cue = /^(?:\*\*)?\[?((?:\d{1,3}:)?\d{1,3}:[0-5]\d)\]?(?:\*\*)?(?:\s+|\s*$)/.exec(line.trim());
    if (cue) seconds = cue[1].split(':').reduce((total, value) => total * 60 + Number(value), 0);
    const spoken = cue ? line.trim().slice(cue[0].length) : line;
    if (seconds !== undefined && spoken.includes(quote)) return original + '&t=' + seconds + 's';
  }
  return null;
}
