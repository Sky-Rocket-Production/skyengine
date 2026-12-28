import test from 'node:test';
import assert from 'node:assert';
import { makeSession, titleFrom, contextOf, capMessages } from '../src/lib/sessions.js';

test('makeSession: empty log, no title', () => {
  const s = makeSession(1);
  assert.equal(s.title, '');
  assert.deepEqual(s.messages, []);
});

test('titleFrom: first 40 chars', () => {
  assert.equal(titleFrom('x'.repeat(60)), 'x'.repeat(40));
  assert.equal(titleFrom(''), '');
});

test('contextOf: last N messages as role/content', () => {
  const s = makeSession(1);
  s.messages = [
    { role: 'user', content: 'a' },
    { role: 'assistant', content: 'b' },
    { role: 'user', content: 'c' },
  ];
  assert.deepEqual(contextOf(s, 2), [
    { role: 'assistant', content: 'b' },
    { role: 'user', content: 'c' },
  ]);
  assert.equal(contextOf(null).length, 0);
});

test('capMessages: keeps the tail only', () => {
  const msgs = Array.from({ length: 150 }, (_, i) => ({ role: 'user', content: String(i) }));
  const capped = capMessages(msgs, 100);
  assert.equal(capped.length, 100);
  assert.equal(capped[99].content, '149');
});