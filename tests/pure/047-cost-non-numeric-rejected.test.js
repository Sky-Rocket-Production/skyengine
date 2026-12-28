import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: non-numeric rejected', () => {
  assert.deepEqual(parseCost('abc'), { error: 'bad amount' });
});
