import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: amount with month', () => {
  assert.deepEqual(parseCost('12.5 2026-11'), { usd: 12.5, month: '2026-11' });
});
