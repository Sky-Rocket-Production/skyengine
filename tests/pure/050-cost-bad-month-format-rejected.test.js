import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: bad month format rejected', () => {
  assert.deepEqual(parseCost('5 november'), { error: 'bad month' });
});
