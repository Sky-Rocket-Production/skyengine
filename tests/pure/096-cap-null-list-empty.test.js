import { test } from 'node:test';
import assert from 'node:assert';
import { capList } from '../../src/lib/pure.js';

test('cap: null list → empty', () => {
  assert.deepEqual(capList(null, 12), []);
});
