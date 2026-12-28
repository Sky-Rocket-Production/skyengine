import { test } from 'node:test';
import assert from 'node:assert';
import { parseWatch } from '../../src/lib/pure.js';

const validEth = (chain, addr) => chain === 'ethereum' && /^0x[0-9a-fA-F]{40}$/.test(addr);

test('watch: missing chain rejected', () => {
  assert.deepEqual(parseWatch('0xabc', validEth), { error: 'bad format' });
});
