import { test } from 'node:test';
import assert from 'node:assert';
import { validateRepoName } from '../../src/lib/pure.js';

test('repo: 100 chars accepted, 101 rejected (GitHub limit)', () => {
  assert.equal(validateRepoName('a'.repeat(100)), true);
  assert.equal(validateRepoName('a'.repeat(101)), false);
});
