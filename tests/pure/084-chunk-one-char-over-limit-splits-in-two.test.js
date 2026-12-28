import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: one char over limit splits in two', () => {
  assert.deepEqual(chunkText('a'.repeat(11), 10), ['a'.repeat(10), 'a']);
});
