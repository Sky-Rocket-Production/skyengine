import { test } from 'node:test';
import assert from 'node:assert';
import { sweepStates } from '../../src/lib/pure.js';

test('sweep: empty object stays empty', () => {
  assert.deepEqual(sweepStates({}, 1000, 100), {});
});
