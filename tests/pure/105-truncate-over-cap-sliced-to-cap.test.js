import { test } from 'node:test';
import assert from 'node:assert';
import { truncateBody } from '../../src/lib/pure.js';

test('truncate: over cap sliced to cap', () => {
  assert.equal(truncateBody('b'.repeat(5000)).length, 4000);
});
