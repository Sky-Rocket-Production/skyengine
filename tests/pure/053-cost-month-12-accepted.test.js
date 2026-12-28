import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: month 12 accepted', () => {
  assert.deepEqual(parseCost('5 2026-12'), { usd: 5, month: '2026-12' });
});
