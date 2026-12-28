import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: negative amount rejected', () => {
  assert.deepEqual(parseCost('-5'), { error: 'bad amount' });
});
