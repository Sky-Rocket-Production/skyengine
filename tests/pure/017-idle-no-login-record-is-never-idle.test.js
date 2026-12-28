import { test } from 'node:test';
import assert from 'node:assert';
import { isIdle } from '../../src/lib/pure.js';

test('idle: no login record is never idle', () => {
  assert.equal(isIdle(null, 1000, 30_000), false);
});
