import { test } from 'node:test';
import assert from 'node:assert';
import { validateRepoName } from '../../src/lib/pure.js';

test('repo: shell metacharacters rejected', () => {
  assert.equal(validateRepoName('repo;rm -rf'), false);
});
