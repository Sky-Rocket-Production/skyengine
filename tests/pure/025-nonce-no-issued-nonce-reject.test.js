import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: no issued nonce → reject', () => {
  assert.equal(nonceCheck(null, 'n1', '42', 1000), 'reject');
});
