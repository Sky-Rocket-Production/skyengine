import { test } from 'node:test';
import assert from 'node:assert';
import { nonceCheck } from '../../src/lib/pure.js';

test('nonce: missing exp fails safe → extend, never ok', () => {
  assert.equal(nonceCheck({ n: 'a', chatId: '42' }, 'a', '42', 1000), 'extend');
});
