import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: zero is a valid amount', () => {
  assert.deepEqual(parseCost('0'), { usd: 0 });
});
