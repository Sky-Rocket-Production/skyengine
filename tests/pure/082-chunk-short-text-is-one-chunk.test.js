import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: short text is one chunk', () => {
  assert.deepEqual(chunkText('hello'), ['hello']);
});
