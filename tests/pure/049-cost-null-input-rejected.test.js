import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: null input rejected', () => {
  assert.deepEqual(parseCost(null), { error: 'bad amount' });
});
