import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import media from '../electron/presentation-media.cjs';
import { briefingSaveOptions, briefingVTT, offlineBriefingHTML, prepareBriefingAudio, readBriefingExportRequest,
  requireBriefingExtension, verifyNarrationClips } from '../electron/watson-briefing-export.mjs';
import { spokenGumshoeText } from '../src/gumshoe-voice-model.mjs';

const time = '2025-02-11T16:00:00.000Z';
const briefing = {
  version: 1, id: 'case-briefing', title: 'Harbor briefing <draft>', subtitle: 'Private case material',
  createdAt: time, updatedAt: time, privateContext: true, question: 'What changed?', summary: 'A fictional hearing changed.',
  cards: [
    { label: 'Case briefing', text: 'Harbor hearing', narration: 'We reviewed the harbor hearing.' },
    { label: 'Watson findings', text: 'Review the date <as reported>', context: 'The publisher moved the hearing.',
      citationIndex: 0, narration: 'The publisher moved the hearing.' },
    { label: 'End of briefing', text: 'Verify the new date', narration: 'Verify the new date.' },
  ],
  citations: [{ sourceId: 'S1', quote: '<Provisional> hearing moved to Monday.' }],
  sources: [{ id: 'S1', title: 'Harbor register', url: 'https://example.com/notice?a=1&b=2', capturedAt: time, version: 'a'.repeat(64),
    image: { key: 'thumbnail', thumbnail: 'data:image/jpeg;base64,AA==' } }],
};

test('offline briefing is self-contained, escaped, source-linked, and soundtrack-free unless provided', () => {
  const html = offlineBriefingHTML(briefing);
  assert(html.includes('Harbor briefing &lt;draft&gt;'));
  assert(html.includes('&lt;Provisional&gt; hearing moved to Monday.'));
  assert(html.includes('href="#citation-1"'));
  assert(html.includes('href="https://example.com/notice?a=1&amp;b=2"'));
  assert(html.includes('Version ' + 'a'.repeat(64)));
  assert(html.includes('data:image/jpeg;base64,AA=='));
  assert(!html.includes('<script'));
  assert(!html.includes('Soundtrack'));
  assert(!html.includes('<audio'));
  assert(!html.includes('src="https:'));
  const privateLink = structuredClone(briefing);
  privateLink.sources[0].url = 'https://example.com/notice?token=private';
  assert(!offlineBriefingHTML(privateLink).includes('token=private'));
  assert(offlineBriefingHTML(briefing, undefined, Buffer.from('fixture music')).includes('Soundtrack'));
});

test('downloads validate format, window-owned request shape, and clip-to-slide narration', () => {
  const request = { caseId: 'case', briefing, format: 'html', includeSoundtrack: false };
  assert.equal(readBriefingExportRequest(request), request);
  assert.throws(() => readBriefingExportRequest({ ...request, format: 'mp3' }), /Play the complete narration/);
  assert.throws(() => readBriefingExportRequest({ ...request, path: 'case-briefing.html' }), /Invalid briefing download request/);
  assert.throws(() => requireBriefingExtension('briefing.exe', 'html'), /ending in/);
  assert.equal(requireBriefingExtension('briefing.HTML', 'html'), 'briefing.HTML');
  assert.match(briefingSaveOptions(briefing, 'html').defaultPath, /^Harbor briefing draft/);
  const clips = briefing.cards.map(card => ({ bytes: Buffer.from('fixture'), voice: 'voice', text: spokenGumshoeText(card.narration) }));
  verifyNarrationClips(briefing, clips);
  assert.throws(() => verifyNarrationClips(briefing, [...clips].reverse()), /no longer match/);
  clips[1].voice = 'different-voice';
  assert.throws(() => verifyNarrationClips(briefing, clips), /no longer match/);
  assert.match(briefingVTT([{ start:0, end:1.25, text:'Review <before> --> after\nwith source.' }]),
    /00:00:00\.000 --> 00:00:01\.250\nReview &lt;before&gt; --&gt; after with source/);
});

test('prepared narration combines valid MP3 clips and measures contiguous slide captions', async () => {
  const generated = spawnSync(media.ffmpegPath(), ['-hide_banner', '-loglevel', 'error', '-f', 's16le', '-ar', '24000',
    '-ac', '1', '-i', 'pipe:0', '-codec:a', 'libmp3lame', '-f', 'mp3', 'pipe:1'],
  { input: Buffer.alloc(12000), windowsHide: true, timeout: 10000 });
  assert.equal(generated.status, 0, generated.stderr?.toString() || generated.error?.message);
  const clips = briefing.cards.map(card => ({ bytes: generated.stdout, voice: 'voice', text: spokenGumshoeText(card.narration) }));
  const result = await prepareBriefingAudio(briefing, clips);
  assert(result.audio.length > generated.stdout.length);
  assert.equal(result.audio.subarray(0, 3).toString(), 'ID3');
  const timestamps = [...result.captions.matchAll(/(\d\d:\d\d:\d\d\.\d{3}) --> (\d\d:\d\d:\d\d\.\d{3})/g)];
  assert.equal(timestamps.length, briefing.cards.length);
  assert.equal(timestamps[0][1], '00:00:00.000');
  for (const [index, [, from, to]] of timestamps.entries()) {
    assert(from < to);
    if (index) assert.equal(from, timestamps[index - 1][2]);
  }
  assert.match(result.captions, /The publisher moved the hearing\./);
  assert(offlineBriefingHTML(briefing, result).includes('Download narration captions'));
});
