import { test } from 'node:test';
import assert from 'node:assert';
import { getChain, listChains } from '../src/chains/index.js';

test('listChains: lists all 6 chains', () => {
  const ids = listChains().map((c) => c.id);
  assert.deepEqual(ids.sort(), ['bsc', 'btc', 'ethereum', 'polygon', 'sol', 'tron']);
});

test('validates addresses per chain', () => {
  assert.ok(getChain('ethereum').isValidAddress('0x' + 'a'.repeat(40)));
  assert.ok(!getChain('ethereum').isValidAddress('0x123'));
  assert.ok(getChain('tron').isValidAddress('T' + 'a'.repeat(33)));
  assert.ok(getChain('btc').isValidAddress('bc1qw508d6qejxtdg4y5r3zarvary0c5xw7kv8f3t4'));
  assert.ok(getChain('sol').isValidAddress('4tQnYkXfPqMhJkT2RzV9bN8wLdYcAeSgHuFiJoKnPmQr'));
});

test('getChain: unknown chain returns null', () => {
  assert.equal(getChain('cardano'), null);
});
