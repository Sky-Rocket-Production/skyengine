import { test } from 'node:test';
import assert from 'node:assert';
import { safeToolPath } from '../../src/lib/agent.js';

test('safe tool path: repos stay flat, paths allow slashes, traversal and absolutes rejected', () => {
  assert.equal(safeToolPath('workspace'), 'workspace');
  assert.equal(safeToolPath('docs/architecture.md', true), 'docs/architecture.md');
  assert.equal(safeToolPath('../etc/passwd'), '');
  assert.equal(safeToolPath('/abs/path', true), '');
  assert.equal(safeToolPath('repo;rm -rf /'), '');
  assert.equal(safeToolPath('nested/repo'), ''); // repo must stay flat
  assert.equal(safeToolPath('', true), '');
  assert.equal(safeToolPath(undefined), '');
});