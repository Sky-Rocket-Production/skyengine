import { test } from 'node:test';
import assert from 'node:assert';
import { formatSessionView } from '../../src/lib/pure.js';

test('session view: title, count and the capped tail of the conversation', () => {
  const msgs = [
    { role: 'user', content: 'first' },
    { role: 'assistant', content: 'second message that is far longer than the cap' },
    { role: 'user', content: 'third' },
  ];
  const out = formatSessionView('hi man', msgs, 2, 10);
  assert.ok(out.includes('Session «hi man»'));
  assert.ok(out.includes('(3 messages)'));
  assert.ok(out.includes('🧑 third'));
  assert.ok(out.includes('🤖 second me'));
  assert.ok(!out.includes('first'), 'cap drops the oldest message');
  assert.equal(formatSessionView('t', [], 8, 200).includes('(0 messages)'), true);
});