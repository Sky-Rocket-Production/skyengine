import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: month 13 rejected (was accepted before tightening)', () => {
  assert.deepEqual(parseCost('5 2026-13'), { error: 'bad month' });
});
