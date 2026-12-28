import { test } from 'node:test';
import assert from 'node:assert';
import { sweepStates } from '../../src/lib/pure.js';

test('sweep: exactly at ttl is kept (boundary)', () => {
  assert.deepEqual(sweepStates({ a: { ts: 900 } }, 1000, 100), { a: { ts: 900 } });
});
