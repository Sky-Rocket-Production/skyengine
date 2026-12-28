import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: every chunk respects the limit on long text', () => {
  const out = chunkText('y'.repeat(10_000), 3800);
  for (const c of out) assert.ok(c.length <= 3800, `chunk too long: ${c.length}`);
});
