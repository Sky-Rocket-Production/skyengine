import { test } from 'node:test';
import assert from 'node:assert';
import { sweepStates } from '../../src/lib/pure.js';

test('sweep: null states → empty object', () => {
  assert.deepEqual(sweepStates(null, 1000, 100), {});
});
