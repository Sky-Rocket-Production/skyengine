import { test } from 'node:test';
import assert from 'node:assert';
import { shouldSkipUpdate } from '../../src/lib/pure.js';

test('dedupe: missing uid is processed', () => {
  assert.equal(shouldSkipUpdate(5, undefined), false);
});
