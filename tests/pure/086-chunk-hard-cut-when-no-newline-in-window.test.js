import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: hard cut when no newline in window', () => {
  const out = chunkText('x'.repeat(25), 10);
  assert.equal(out[0].length, 10);
});
