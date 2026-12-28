import { test } from 'node:test';
import assert from 'node:assert';
import { formatFullHistory } from '../../src/lib/pure.js';

test('full history: every message in order with role icons, empty stays empty', () => {
  const out = formatFullHistory([
    { role: 'user', content: 'hello' },
    { role: 'assistant', content: 'hi there' },
  ]);
  assert.equal(out, '🧑 hello\n\n🤖 hi there');
  assert.equal(formatFullHistory([]), '');
  assert.equal(formatFullHistory(null), '');
});