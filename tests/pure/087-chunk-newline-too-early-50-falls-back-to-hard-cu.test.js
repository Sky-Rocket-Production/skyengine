import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: newline too early (<50%) falls back to hard cut', () => {
  const s = '\n' + 'x'.repeat(20);
  const out = chunkText(s, 10);
  assert.equal(out[0].length, 10);
});
