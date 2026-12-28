import { test } from 'node:test';
import assert from 'node:assert';
import { capList } from '../../src/lib/pure.js';

test('cap: shorter list untouched', () => {
  assert.deepEqual(capList([1, 2], 12), [1, 2]);
});
