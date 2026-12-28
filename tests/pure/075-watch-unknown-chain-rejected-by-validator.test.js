import { test } from 'node:test';
import assert from 'node:assert';
import { parseWatch } from '../../src/lib/pure.js';

const validEth = (chain, addr) => chain === 'ethereum' && /^0x[0-9a-fA-F]{40}$/.test(addr);

test('watch: unknown chain rejected by validator', () => {
  assert.deepEqual(parseWatch('cardano abc123', validEth), { error: 'bad format' });
});
