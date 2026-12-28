import { test } from 'node:test';
import assert from 'node:assert';
import { isDupUpdate } from '../../src/lib/pure.js';

test('empty window: any uid is processed', () => {
  assert.equal(isDupUpdate([], 5), false); assert.equal(isDupUpdate(null, 5), false);
});
