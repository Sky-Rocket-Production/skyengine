import { test } from 'node:test';
import assert from 'node:assert';
import { isIdle } from '../../src/lib/pure.js';

test('idle: idleMs 0 means instantly idle when ts is past', () => {
  assert.equal(isIdle({ ts: 1 }, 2, 0), true);
});
