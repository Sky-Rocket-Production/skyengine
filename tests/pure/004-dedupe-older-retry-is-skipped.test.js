import { test } from 'node:test';
import assert from 'node:assert';
import { shouldSkipUpdate } from '../../src/lib/pure.js';

test('dedupe: older retry is skipped', () => {
  assert.equal(shouldSkipUpdate(5, 4), true);
});
