import { test } from 'node:test';
import assert from 'node:assert';
import { sweepStates } from '../../src/lib/pure.js';

test('sweep: old states are dropped', () => {
  assert.deepEqual(sweepStates({ a: { ts: 100 } }, 1000, 100), {});
});
