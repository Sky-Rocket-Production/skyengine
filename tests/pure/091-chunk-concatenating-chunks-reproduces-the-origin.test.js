import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: concatenating chunks reproduces the original (lossless)', () => {
  const s = 'line one\nline two\n'.repeat(500);
  assert.equal(chunkText(s, 100).join(''), s);
});
