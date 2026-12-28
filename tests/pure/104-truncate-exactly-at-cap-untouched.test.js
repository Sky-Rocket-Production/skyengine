import { test } from 'node:test';
import assert from 'node:assert';
import { truncateBody } from '../../src/lib/pure.js';

test('truncate: exactly at cap untouched', () => {
  const s = 'a'.repeat(4000);
  assert.equal(truncateBody(s), s);
});
