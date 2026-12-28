import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: empty text yields one empty chunk (documented)', () => {
  assert.deepEqual(chunkText(''), ['']);
});
