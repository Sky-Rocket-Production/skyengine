import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: exactly at limit is one chunk', () => {
  const s = 'a'.repeat(10);
  assert.deepEqual(chunkText(s, 10), [s]);
});
