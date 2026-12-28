import { test } from 'node:test';
import assert from 'node:assert';
import { shouldSkipUpdate } from '../../src/lib/pure.js';

test('dedupe: uid 0 is processed (telegram ids start at 1)', () => {
  assert.equal(shouldSkipUpdate(5, 0), false);
});
