import { test } from 'node:test';
import assert from 'node:assert';
import { chunkText } from '../../src/lib/pure.js';

test('chunk: emoji surrogate pairs are never split', () => {
  const s = '😀'.repeat(2000); // each emoji = 2 code units
  const out = chunkText(s, 100);
  const isHi = (c) => c >= 0xd800 && c <= 0xdbff;
  const isLo = (c) => c >= 0xdc00 && c <= 0xdfff;
  for (const c of out) {
    for (let i = 0; i < c.length; i++) {
      const code = c.charCodeAt(i);
      // lone = high surrogate NOT followed by a low one, or low surrogate NOT preceded by a high one
      const lone = isHi(code) ? !(i + 1 < c.length && isLo(c.charCodeAt(i + 1)))
        : isLo(code) ? !(i > 0 && isHi(c.charCodeAt(i - 1)))
        : false;
      assert.ok(!lone, 'lone surrogate found — emoji was split');
    }
  }
});
