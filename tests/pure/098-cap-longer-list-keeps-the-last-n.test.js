import { test } from 'node:test';
import assert from 'node:assert';
import { capList } from '../../src/lib/pure.js';

test('cap: longer list keeps the last N', () => {
  assert.deepEqual(capList([1, 2, 3, 4, 5], 2), [4, 5]);
});
