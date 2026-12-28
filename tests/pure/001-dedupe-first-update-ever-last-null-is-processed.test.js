import { test } from 'node:test';
import assert from 'node:assert';
import { shouldSkipUpdate } from '../../src/lib/pure.js';

test('dedupe: first update ever (last=null) is processed', () => {
  assert.equal(shouldSkipUpdate(null, 1), false);
});
