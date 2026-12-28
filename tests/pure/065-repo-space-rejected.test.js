import { test } from 'node:test';
import assert from 'node:assert';
import { validateRepoName } from '../../src/lib/pure.js';

test('repo: space rejected', () => {
  assert.equal(validateRepoName('has space'), false);
});
