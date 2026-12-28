import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: nonce type mismatch (number vs string) → reject (strict)', () => {
  assert.equal(nonceCheck({ n: 1, chatId: '42', exp: 2000 }, '1', '42', 1000), 'reject');
});
