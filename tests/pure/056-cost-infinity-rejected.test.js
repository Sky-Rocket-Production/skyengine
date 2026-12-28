import { test } from 'node:test';
import assert from 'node:assert';
import { parseCost } from '../../src/lib/pure.js';

test('cost: Infinity rejected', () => {
  assert.deepEqual(parseCost('Infinity'), { error: 'bad amount' });
});
