import { test } from 'node:test';
import assert from 'node:assert';
import { rememberUpdate } from '../../src/lib/pure.js';

test('rememberUpdate caps the window and drops the oldest ids', () => {
  let r = []; for (let i = 1; i <= 25; i++) r = rememberUpdate(r, i); assert.equal(r.length, 20); assert.equal(r[0], 6); assert.equal(r[19], 25);
});
