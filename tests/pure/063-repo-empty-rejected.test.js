import { test } from 'node:test';
import assert from 'node:assert';
import { validateRepoName } from '../../src/lib/pure.js';

test('repo: empty rejected', () => {
  assert.equal(validateRepoName(''), false);
});
