import { test } from 'node:test';
import assert from 'node:assert';
import { truncateBody } from '../../src/lib/pure.js';

test('truncate: numbers coerced to string', () => {
  assert.equal(truncateBody(12345), '12345');
});
