import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: null coerced to empty string', () => {
  assert.deepEqual(chunkText(null), ['']);
});
