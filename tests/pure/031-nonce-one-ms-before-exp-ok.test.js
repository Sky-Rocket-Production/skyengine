import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: one ms before exp → ok', () => {
  assert.equal(nonceCheck({ n: 'a', chatId: '42', exp: 1001 }, 'a', '42', 1000), 'ok');
});
