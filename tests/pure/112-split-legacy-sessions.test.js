import { test } from 'node:test';
import assert from 'node:assert';
import { splitLegacySessions } from '../../src/lib/pure.js';

test('legacy split: inline messages move to per-session records and the index slims down', () => {
  const raw = {
    s1: { title: 'hello', createdAt: 10, updatedAt: 20, messages: [{ role: 'user', content: 'a' }] },
    s2: { title: 'new format', createdAt: 5, updatedAt: 6, count: 0 },
  };
  const out = splitLegacySessions(raw);
  assert.equal(out.changed, true);
  assert.deepEqual(out.msgs, { s1: [{ role: 'user', content: 'a' }] });
  assert.deepEqual(out.index.s1, { title: 'hello', createdAt: 10, updatedAt: 20, count: 1 });
  assert.deepEqual(out.index.s2, { title: 'new format', createdAt: 5, updatedAt: 6, count: 0 });
  // idempotent: re-splitting the new format changes nothing
  assert.equal(splitLegacySessions(out.index).changed, false);
  assert.deepEqual(splitLegacySessions(null).index, {});
});