import { test } from 'node:test';
import assert from 'node:assert';
import { shouldSkipUpdate } from '../../src/lib/pure.js';

test('dedupe: newer uid is processed', () => {
  assert.equal(shouldSkipUpdate(5, 6), false);
});
