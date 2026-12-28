import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: scientific notation accepted (documented leniency)', () => {
  assert.deepEqual(parseCost('1e3'), { usd: 1000 });
});
