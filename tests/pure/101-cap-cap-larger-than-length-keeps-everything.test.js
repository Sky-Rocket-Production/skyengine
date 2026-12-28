import { test } from 'node:test';
import assert from 'node:assert';
import { capList } from '../../src/lib/pure.js';

test('cap: cap larger than length keeps everything', () => {
  assert.deepEqual(capList([1, 2], 50), [1, 2]);
});
