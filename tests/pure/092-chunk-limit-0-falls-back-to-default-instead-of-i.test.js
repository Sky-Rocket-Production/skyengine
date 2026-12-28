import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: limit 0 falls back to default instead of infinite loop', () => {
  const out = chunkText('z'.repeat(100), 0);
  assert.ok(out.length >= 1);
});
