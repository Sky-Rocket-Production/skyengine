import { test } from 'node:test';
import assert from 'node:assert';
import { capList } from '../../src/lib/pure.js';

test('cap: cap 0 → empty', () => {
  assert.deepEqual(capList([1, 2], 0), []);
});
