import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: comma decimal documented as truncated at comma', () => {
  assert.deepEqual(parseCost('12,5'), { usd: 12 });
});
