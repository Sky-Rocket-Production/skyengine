import { test } from 'node:test';
import assert from 'node:assert';
import { shouldSkipUpdate } from '../../src/lib/pure.js';

test('dedupe: last=0 behaves like no-last for positive uids', () => {
  assert.equal(shouldSkipUpdate(0, 1), false);
});
