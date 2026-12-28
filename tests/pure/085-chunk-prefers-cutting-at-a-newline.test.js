import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: prefers cutting at a newline', () => {
  const s = 'a'.repeat(8) + '\n' + 'b'.repeat(8);
  const out = chunkText(s, 10);
  assert.equal(out[0], 'a'.repeat(8)); // cut at the newline (index 8 >= 50% of 10)
});
