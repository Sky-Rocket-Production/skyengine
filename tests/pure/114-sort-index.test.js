import { test } from 'node:test';
import assert from 'node:assert';
import { sortIndex } from '../../src/lib/pure.js';

test('sort index: most recently touched first, archived sessions hidden', () => {
  const idx = {
    old: { updatedAt: 10 },
    fresh: { updatedAt: 30 },
    mid: { updatedAt: 20 },
    gone: { updatedAt: 40, archived: true },
  };
  assert.deepEqual(sortIndex(idx), ['fresh', 'mid', 'old']);
  assert.deepEqual(sortIndex(null), []);
  assert.deepEqual(sortIndex({}), []);
});