import { test } from 'node:test';
import assert from 'node:assert';
import { sweepStates } from '../../src/lib/pure.js';

test('sweep: input object is not mutated', () => {
  const s = { a: { ts: 100 } };
  sweepStates(s, 1000, 100);
  assert.deepEqual(s, { a: { ts: 100 } });
});
