import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: expired → extend (late click revives link)', () => {
  assert.equal(nonceCheck({ n: 'a', chatId: '42', exp: 500 }, 'a', '42', 1000), 'extend');
});
