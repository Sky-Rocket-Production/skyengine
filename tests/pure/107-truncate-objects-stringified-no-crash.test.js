import { test } from 'node:test';
import assert from 'node:assert';
import { truncateBody } from '../../src/lib/pure.js';

test('truncate: objects stringified (no crash)', () => {
  assert.equal(typeof truncateBody({ a: 1 }), 'string');
});
