import { test } from 'node:test';
import assert from 'node:assert';
import { validateRepoName } from '../../src/lib/pure.js';

test('repo: dots underscores dashes accepted', () => {
  assert.equal(validateRepoName('a.b_c-d'), true);
});
