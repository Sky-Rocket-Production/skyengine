import { test } from 'node:test';
import assert from 'node:assert';
import { sweepStates } from '../../src/lib/pure.js';

test('sweep: fresh states are kept', () => {
  const s = { a: { ts: 950 } };
  assert.deepEqual(sweepStates(s, 1000, 100), { a: { ts: 950 } });
});
