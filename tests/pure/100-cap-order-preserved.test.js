import { test } from 'node:test';
import assert from 'node:assert';
import { capList } from '../../src/lib/pure.js';

test('cap: order preserved', () => {
  const list = Array.from({ length: 30 }, (_, i) => i);
  assert.deepEqual(capList(list, 12), list.slice(-12));
});
