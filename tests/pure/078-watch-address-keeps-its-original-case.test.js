import { test } from 'node:test';
import assert from 'node:assert';
import { parseWatch } from '../../src/lib/pure.js';

test('watch: address keeps its original case', () => {
  const addr = `0x${'A'.repeat(40)}`;
  const r = parseWatch(`ethereum ${addr}`, (c, a) => c === 'ethereum' && a === addr);
  assert.equal(r.address, addr);
});
