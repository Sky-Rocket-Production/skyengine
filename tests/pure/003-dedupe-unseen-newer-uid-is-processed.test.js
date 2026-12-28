import { test } from 'node:test';
import assert from 'node:assert';
import { isDupUpdate } from '../../src/lib/pure.js';

test('unseen newer uid is processed', () => {
  assert.equal(isDupUpdate([4, 5, 6], 7), false);
});
