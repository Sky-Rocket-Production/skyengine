import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: simple amount', () => {
  assert.deepEqual(parseCost('12.5'), { usd: 12.5 });
});
