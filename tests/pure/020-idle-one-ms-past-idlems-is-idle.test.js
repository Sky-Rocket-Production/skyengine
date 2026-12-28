import { test } from 'node:test';
import assert from 'node:assert';
import { isIdle } from '../../src/lib/pure.js';

test('idle: one ms past idleMs is idle', () => {
  assert.equal(isIdle({ ts: 1000 }, 31_001, 30_000), true);
});
