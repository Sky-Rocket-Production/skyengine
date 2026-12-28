import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: trailing junk after month ignored (documented)', () => {
  assert.deepEqual(parseCost('12.5 2026-11 junk'), { usd: 12.5, month: '2026-11' });
});
