import { test } from 'node:test';
import assert from 'node:assert';
import { isDupUpdate } from '../../src/lib/pure.js';

test('missing uid is never a duplicate', () => {
  assert.equal(isDupUpdate([1, 2], undefined), false); assert.equal(isDupUpdate([1, 2], 0), false);
});
