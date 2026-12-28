import { test } from 'node:test';
import assert from 'node:assert';
import { validateRepoName } from '../../src/lib/pure.js';

test('repo: simple name accepted', () => {
  assert.equal(validateRepoName('my-repo'), true);
});
