import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: numeric chatId coerced to string → ok', () => {
  assert.equal(nonceCheck({ n: 'a', chatId: 42, exp: 2000 }, 'a', '42', 1000), 'ok');
});
