import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: same nonce, different chat → reject (no cross-chat replay)', () => {
  assert.equal(nonceCheck({ n: 'a', chatId: '1', exp: 2000 }, 'a', '2', 1000), 'reject');
});
