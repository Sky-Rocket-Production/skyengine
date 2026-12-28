import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: exactly at exp → extend (boundary)', () => {
  assert.equal(nonceCheck({ n: 'a', chatId: '42', exp: 1000 }, 'a', '42', 1000), 'extend');
});
