import { test } from 'node:test';
import assert from 'node:assert';
import { isIdle } from '../../src/lib/pure.js';

test('idle: fresh login is not idle', () => {
  assert.equal(isIdle({ ts: 1000 }, 2000, 30_000), false);
});
