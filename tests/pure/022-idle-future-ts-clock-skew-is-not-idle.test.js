import { test } from 'node:test';
import assert from 'node:assert';
import { isIdle } from '../../src/lib/pure.js';

test('idle: future ts (clock skew) is not idle', () => {
  assert.equal(isIdle({ ts: Date.now() + 60_000 }, Date.now(), 30_000), false);
});
