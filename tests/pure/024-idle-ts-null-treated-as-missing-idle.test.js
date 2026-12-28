import { test } from 'node:test';
import assert from 'node:assert';
import { isIdle } from '../../src/lib/pure.js';

test('idle: ts null treated as missing → idle', () => {
  assert.equal(isIdle({ ts: null }, Date.now(), 30_000), true);
});
