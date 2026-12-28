import { test } from 'node:test';
import assert from 'node:assert';
import { sweepStates } from '../../src/lib/pure.js';

test('sweep: one ms past ttl is dropped', () => {
  assert.deepEqual(sweepStates({ a: { ts: 899 } }, 1000, 100), {});
});
