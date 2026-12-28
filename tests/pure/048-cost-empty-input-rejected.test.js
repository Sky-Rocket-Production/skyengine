import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: empty input rejected', () => {
  assert.deepEqual(parseCost(''), { error: 'bad amount' });
});
