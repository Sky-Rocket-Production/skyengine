import { test } from 'node:test';
import assert from 'node:assert';
import { sweepStates } from '../../src/lib/pure.js';

test('sweep: mixed keeps only fresh', () => {
  const out = sweepStates({ fresh: { ts: 990 }, old: { ts: 100 } }, 1000, 100);
  assert.deepEqual(Object.keys(out), ['fresh']);
});
