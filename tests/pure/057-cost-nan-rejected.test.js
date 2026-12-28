import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: NaN rejected', () => {
  assert.deepEqual(parseCost('NaN'), { error: 'bad amount' });
});
