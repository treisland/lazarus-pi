import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spokenGumshoeText, styleInstructions } from '../src/gumshoe-voice-model.mjs';

test('spoken text preserves dates and attribution while removing raw links, citation markers, and code', () => {
  const answer = [
    '## Timeline', 'The [vendor advisory](https://example.com/advisory) says November 10. [S1]',
    'https://example.com/other', '', '| Event | Date |', '| --- | --- |', '| Detection | November 12 |',
    '', '```js', 'secretFunction()', '```', 'Containment remains uncertain.',
  ].join('\n');
  const spoken = spokenGumshoeText(answer);
  assert.match(spoken, /vendor advisory says November 10/);
  assert.match(spoken, /Event: Detection. Date: November 12/);
  assert.match(spoken, /Containment remains uncertain/);
  assert.doesNotMatch(spoken, /https|S1|secretFunction|\|/);
  assert.equal(spokenGumshoeText('https://example.com'), '');
});

test('each style adds trusted instructions and unknown settings fall back', () => {
  assert.match(styleInstructions({ personality: 'skeptical', tone: 'formal' }), /contradictions.*professional wording/);
  assert.equal(styleInstructions({ personality: 'invalid', tone: 'invalid' }), styleInstructions());
});
