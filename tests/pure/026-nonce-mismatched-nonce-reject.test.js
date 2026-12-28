import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: mismatched nonce → reject', () => {
  assert.equal(nonceCheck({ n: 'a', chatId: '42', exp: 2000 }, 'b', '42', 1000), 'reject');
});
