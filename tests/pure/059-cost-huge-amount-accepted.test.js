import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: huge amount accepted', () => {
  assert.deepEqual(parseCost('999999999'), { usd: 999999999 });
});
