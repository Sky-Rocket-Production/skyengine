import { test } from 'node:test';
import assert from 'node:assert';
import { shouldCompact } from '../../src/lib/pure.js';

test('compaction threshold: compacts past 24 stored messages, never at or below', () => {
  assert.equal(shouldCompact(new Array(24).fill(0)), false);
  assert.equal(shouldCompact(new Array(25).fill(0)), true);
  assert.equal(shouldCompact(null), false);
  assert.equal(shouldCompact([], 5), false);
  assert.equal(shouldCompact(new Array(6).fill(0), 5), true);
});