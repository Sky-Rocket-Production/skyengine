import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: hard cut backs off one unit when it would split an emoji', () => {
  // cut would land at 100, splitting the emoji that starts at index 99
  const s = 'x'.repeat(99) + '😀' + 'y'.repeat(200);
  const out = chunkText(s, 100);
  assert.equal(out[0], 'x'.repeat(99)); // backed off to 99 — no lone surrogate
  assert.ok(out[0].charCodeAt(out[0].length - 1) < 0xd800 || out[0].length === 0);
});
