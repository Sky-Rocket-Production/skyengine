import { test } from 'node:test';
import assert from 'node:assert';
import { isIdle } from '../../src/lib/pure.js';

test('idle: missing ts treated as epoch 0 → idle', () => {
  assert.equal(isIdle({}, Date.now(), 30_000), true);
});
