import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: negative limit falls back to default', () => {
  const out = chunkText('z'.repeat(100), -5);
  assert.ok(out.length >= 1);
});
