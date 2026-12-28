import { test } from 'node:test';
import assert from 'node:assert';
import { isDupUpdate } from '../../src/lib/pure.js';

test('seen uid inside the window is a duplicate and is skipped', () => {
  assert.equal(isDupUpdate([4, 5, 6], 5), true); assert.equal(isDupUpdate([4, 5, 6], 6), true);
});
