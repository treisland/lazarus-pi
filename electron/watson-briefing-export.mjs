import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import media from './presentation-media.cjs';
import { validateBriefings } from '../src/gumshoe-briefings-model.mjs';
import { spokenGumshoeText } from '../src/gumshoe-voice-model.mjs';
import { validPublicURL } from '../src/research-watches.mjs';
import { briefingCaptionCues } from '../src/watson-caption-cues.mjs';

export const maxBriefingClips = 32;
export const maxBriefingClipBytes = 30 * 1024 * 1024;
const maxAudioSeconds = 600;
const samplingRate = 24000;
const maxSampleBytes = maxAudioSeconds * samplingRate * 2;
const maxMP3Bytes = 12 * 1024 * 1024;
const maxSoundtrackBytes = 25 * 1024 * 1024;
const esc = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);
const text = value => typeof value === 'string';
const token = value => text(value) && /^[a-f0-9-]{36}$/.test(value);
const styles = 'html{color-scheme:dark light;font:16px/1.5 system-ui,sans-serif}body{margin:0 auto;max-width:70rem;padding:clamp(1rem,4vw,3rem)}h1,h2{line-height:1.15}section{border-block-start:1px solid;padding:1.5rem 0;break-inside:avoid}p,blockquote{white-space:pre-wrap;overflow-wrap:anywhere}blockquote{border-inline-start:3px solid;padding-inline-start:1rem;margin-inline:0}img{display:block;max-width:min(100%,30rem);height:auto}audio{display:block;width:min(100%,34rem);margin-block:.5rem 1rem}a{color:LinkText}summary{cursor:pointer}aside{margin-top:1.25rem}small{display:block}';

const exportFormats = Object.freeze({
  html: { label: 'Offline Watson briefing', filename: 'briefing' },
  mp3: { label: 'Watson narration MP3', filename: 'narration' },
  vtt: { label: 'Watson narration captions', filename: 'captions' },
});

export function readBriefingExportRequest(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)
    || !Object.keys(input).every(key => ['caseId', 'briefing', 'format', 'voiceTokens', 'includeSoundtrack'].includes(key))
    || !text(input.caseId) || !/^[A-Za-z0-9_-]{1,160}$/.test(input.caseId)
    || !text(input.format) || !Object.hasOwn(exportFormats, input.format)
    || (input.includeSoundtrack !== undefined && typeof input.includeSoundtrack !== 'boolean')
    || (input.includeSoundtrack && input.format !== 'html')
    || (input.voiceTokens !== undefined && (!Array.isArray(input.voiceTokens)
      || !input.voiceTokens.length || input.voiceTokens.length > maxBriefingClips || !input.voiceTokens.every(token)))) {
    throw Error('Invalid briefing download request.');
  }
  validateBriefings({ briefings: [input.briefing] }, new Set());
  if (new Set(input.briefing.sources.map(source => source.id)).size !== input.briefing.sources.length) {
    throw Error('This briefing has conflicting source references.');
  }
  if (input.format !== 'html' && input.voiceTokens === undefined) {
    throw Error('Play the complete narration with one voice before downloading audio or captions.');
  }
  return input;
}

export function briefingSaveOptions(briefing, format) {
  const { label, filename } = exportFormats[format];
  const cleanTitle = briefing.title.normalize('NFKD').replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 90).trimEnd();
  return { title: 'Download private ' + label, defaultPath: (cleanTitle ? cleanTitle + ' - ' : '') + filename + '.' + format,
    filters: [{ name: label, extensions: [format] }] };
}

export function requireBriefingExtension(file, format) {
  if (!text(file) || path.extname(file).toLowerCase() !== '.' + format) {
    throw Error('Choose a filename ending in .' + format + '.');
  }
  return file;
}

export function verifyNarrationClips(briefing, clips) {
  if (!Array.isArray(clips) || !clips.length || clips.length !== briefing.cards.length || clips.length > maxBriefingClips) {
    throw Error('Play the complete narration with one voice before downloading audio or captions.');
  }
  let total = 0;
  for (const [index, clip] of clips.entries()) {
    if (!Buffer.isBuffer(clip?.bytes) || !clip.bytes.length || clip.voice !== clips[0]?.voice
      || clip.text !== spokenGumshoeText(briefing.cards[index].narration ?? briefing.cards[index].text)) {
      throw Error('These narration clips no longer match this briefing. Play the full narration again.');
    }
    total += clip.bytes.length;
  }
  if (total > maxBriefingClipBytes) throw Error('Briefing narration exceeds the 30 MB source budget.');
}

function transcode(args, input, { signal, byteLimit }) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawn(media.ffmpegPath(), ['-nostdin', '-hide_banner', '-loglevel', 'error', '-max_alloc', '67108864',
      '-protocol_whitelist', 'pipe', ...args], {
      windowsHide: true, shell: false, stdio: ['pipe', 'pipe', 'ignore'],
    });
    let size = 0, failed = false;
    const output = [];
    const stop = () => { failed = true; child.kill(); };
    const timer = setTimeout(stop, 20000);
    timer.unref();
    signal?.addEventListener('abort', stop, { once: true });
    if (signal?.aborted) stop();
    child.stdin.on('error', () => {});
    child.stdout.on('data', chunk => {
      size += chunk.length;
      if (size > byteLimit) stop();
      else if (!failed) output.push(chunk);
    });
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', stop);
    };
    child.once('error', () => { cleanup(); reject(Error('Bundled audio renderer could not start.')); });
    child.once('close', code => {
      cleanup();
      if (signal?.aborted) return reject(Error('Briefing download cancelled.'));
      if (failed || code !== 0 || !size) return reject(Error('Could not prepare the full narration within its audio limits.'));
      resolve(Buffer.concat(output, size));
    });
    child.stdin.end(input);
  });
}

const vttTime = seconds => {
  let rest = Math.round(seconds * 1000);
  const hours = Math.floor(rest / 3600000);
  rest %= 3600000;
  const minutes = Math.floor(rest / 60000);
  rest %= 60000;
  const whole = Math.floor(rest / 1000);
  return [hours, minutes, whole].map(value => String(value).padStart(2, '0')).join(':') + '.' + String(rest % 1000).padStart(3, '0');
};

export function briefingVTT(cues) {
  return 'WEBVTT\n\n' + cues.filter(({start,end})=>Math.round(end*1000)>Math.round(start*1000))
    .map(({ start, end, text }) => vttTime(start) + ' --> ' + vttTime(end) + '\n'
    + esc(text.replace(/\s+/g, ' ').trim()) + '\n\n').join('');
}

export async function prepareBriefingAudio(briefing, clips, { signal, mp3 = true } = {}) {
  verifyNarrationClips(briefing, clips);
  const chunks = [], cues = [];
  let frames = 0;
  for (const clip of clips) {
    const bytes = await transcode(['-f', 'mp3', '-i', 'pipe:0', '-map', '0:a:0', '-vn', '-sn', '-dn',
      '-map_metadata', '-1', '-ac', '1', '-ar', String(samplingRate), '-f', 's16le', 'pipe:1'],
    clip.bytes, { signal, byteLimit: maxSampleBytes - frames * 2 });
    const start = frames / samplingRate;
    frames += bytes.length / 2;
    for (const cue of briefingCaptionCues(clip.text, bytes.length / 2 / samplingRate)) {
      cues.push({ start: start + cue.start, end: start + cue.end, text: cue.text });
    }
    if (mp3) chunks.push(bytes);
  }
  const audio = mp3 ? await transcode(['-f', 's16le', '-ar', String(samplingRate), '-ac', '1', '-i', 'pipe:0',
    '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', '96k', '-f', 'mp3', 'pipe:1'],
  Buffer.concat(chunks, frames * 2), { signal, byteLimit: maxMP3Bytes }) : undefined;
  return { audio, captions: briefingVTT(cues) };
}

export async function prepareBriefingSoundtrack(bytes, signal) {
  return transcode(['-f', 'mp3', '-i', 'pipe:0', '-map', '0:a:0', '-vn', '-sn', '-dn',
    '-map_metadata', '-1', '-codec:a', 'libmp3lame', '-b:a', '96k', '-f', 'mp3', 'pipe:1'],
  bytes, { signal, byteLimit: maxSoundtrackBytes });
}

export function offlineBriefingHTML(briefing, narration, soundtrack) {
  validateBriefings({ briefings: [briefing] }, new Set());
  if (narration && (!Buffer.isBuffer(narration.audio) || narration.audio.length > maxMP3Bytes
    || !text(narration.captions) || narration.captions.length > 100000)) throw Error('Invalid briefing narration.');
  if (soundtrack && (!Buffer.isBuffer(soundtrack) || soundtrack.length > maxSoundtrackBytes)) throw Error('Invalid briefing soundtrack.');
  const byId = new Map(briefing.sources.map(source => [source.id, source]));
  const citationRows = briefing.citations.map(({ sourceId, quote }, index) => {
    const source = byId.get(sourceId);
    const url = source.url && validPublicURL(source.url) ? new URL(source.url).href : '';
    const label = esc(source.title);
    const reference = url ? '<a rel="noreferrer noopener" referrerpolicy="no-referrer" href="' + esc(url) + '">' + label + '</a>' : label;
    const thumbnail = source.image?.thumbnail;
    return '<li id="citation-' + (index + 1) + '">' + reference
      + (source.capturedAt ? '<small>Captured ' + esc(source.capturedAt) + '</small>' : '')
      + (source.version ? '<small>Version ' + esc(source.version) + '</small>' : '')
      + '<blockquote>' + esc(quote) + '</blockquote>'
      + (thumbnail ? '<img loading="lazy" alt="" src="' + thumbnail + '">' : '') + '</li>';
  }).join('');
  const cards = briefing.cards.map((card, index) => '<section aria-labelledby="slide-' + index + '"><small>' + esc(card.label)
    + '</small><h2 id="slide-' + index + '">' + esc(card.text) + '</h2>'
    + (card.context ? '<p>' + esc(card.context) + '</p>' : '')
    + (card.citationIndex != null ? '<p><a href="#citation-' + (card.citationIndex + 1) + '">Source ' + (card.citationIndex + 1) + '</a></p>' : '')
    + (card.narration && card.narration !== card.text ? '<details><summary>Narration text</summary><p>' + esc(card.narration) + '</p></details>' : '')
    + '</section>').join('');
  const audio = narration ? '<aside><h2>Narration</h2><audio controls preload="none" aria-label="AI-generated narration" src="data:audio/mpeg;base64,'
    + narration.audio.toString('base64') + '"></audio><a download="watson-captions.vtt" href="data:text/vtt;base64,'
    + Buffer.from(narration.captions).toString('base64') + '">Download narration captions</a></aside>' : '';
  const music = soundtrack ? '<aside><h2>Soundtrack</h2><audio controls preload="none" aria-label="Optional local soundtrack" loop src="data:audio/mpeg;base64,'
    + soundtrack.toString('base64') + '"></audio></aside>' : '';
  const cssHash = createHash('sha256').update(styles).digest('base64');
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
    + '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'sha256-' + cssHash
    + '\'; img-src data:; media-src data:; connect-src \'none\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'">'
    + '<meta name="referrer" content="no-referrer"><title>' + esc(briefing.title) + '</title><style>' + styles + '</style></head>'
    + '<body><header><small>Private Watson briefing</small><h1>' + esc(briefing.title) + '</h1>'
    + (briefing.subtitle ? '<p>' + esc(briefing.subtitle) + '</p>' : '') + '</header><main>'
    + audio + music + cards + (citationRows ? '<section aria-label="Sources"><h2>Sources</h2><ol>' + citationRows + '</ol></section>' : '')
    + '</main></body></html>';
  if (Buffer.byteLength(html) > 60 * 1024 * 1024) throw Error('This briefing exceeds the 60 MB offline download limit.');
  return html;
}
