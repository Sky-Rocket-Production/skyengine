import { test } from 'node:test';
import assert from 'node:assert';
import { shouldSkipUpdate } from '../../src/lib/pure.js';

test('dedupe: large ids compare numerically not lexicographically', () => {
  assert.equal(shouldSkipUpdate(999999999, 1000000000), false);
  assert.equal(shouldSkipUpdate(1000000000, 999999999), true);
});
