import { test } from 'node:test';
import assert from 'node:assert';
import { truncateBody } from '../../src/lib/pure.js';

test('truncate: undefined → empty string', () => {
  assert.equal(truncateBody(undefined), '');
});
