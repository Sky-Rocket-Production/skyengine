import { test } from 'node:test';
import assert from 'node:assert';
import { parseWatch } from '../../src/lib/pure.js';

const validEth = (chain, addr) => chain === 'ethereum' && /^0x[0-9a-fA-F]{40}$/.test(addr);

test('watch: multiple spaces between tokens tolerated', () => {
  assert.equal(parseWatch(`ethereum    0x${'a'.repeat(40)}`, validEth).chain, 'ethereum');
});
