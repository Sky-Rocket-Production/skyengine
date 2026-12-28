import { test } from 'node:test';
import assert from 'node:assert';
import { isIdle } from '../../src/lib/pure.js';

test('idle: exactly at idleMs is not idle yet (boundary)', () => {
  assert.equal(isIdle({ ts: 1000 }, 31_000, 30_000), false);
});
