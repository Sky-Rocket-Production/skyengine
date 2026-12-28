import { test } from 'node:test';
import assert from 'node:assert';
import { rememberUpdate } from '../../src/lib/pure.js';

test('rememberUpdate never stores the same uid twice', () => {
  let r = rememberUpdate(rememberUpdate([], 5), 5); assert.deepEqual(r, [5]);
});
