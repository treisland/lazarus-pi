import test from 'node:test';
import assert from 'node:assert/strict';
import { briefingCaptionCues } from '../src/watson-caption-cues.mjs';

test('captions roll across a measured narration clip without dropping words', () => {
  const narration = ('The full narration is longer than a single caption. ').repeat(5).trim();
  const cues = briefingCaptionCues(narration, 10);
  assert(cues.length > 1);
  assert.equal(cues[0].start, 0);
  assert.equal(cues.at(-1).end, 10);
  assert.equal(cues.map(cue => cue.text).join(' '), narration);
  assert(cues.every((cue, index) => cue.text.length <= 72
    && cue.end > cue.start && (index === 0 || cue.start === cues[index - 1].end)));
  assert.deepEqual(briefingCaptionCues(narration, NaN), []);
});
