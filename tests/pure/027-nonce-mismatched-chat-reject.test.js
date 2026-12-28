import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: mismatched chat → reject', () => {
  assert.equal(nonceCheck({ n: 'a', chatId: '42', exp: 2000 }, 'a', '43', 1000), 'reject');
});
