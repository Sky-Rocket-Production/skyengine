import { test } from 'node:test';
import assert from 'node:assert';
import { scopeMode } from '../../src/lib/pure.js';

test('scope: missing or partial config defaults to org-mode', () => {
  assert.equal(scopeMode(undefined), 'org');
  assert.equal(scopeMode(null), 'org');
  assert.equal(scopeMode({}), 'org');
  assert.equal(scopeMode({ modelUrl: 'x' }), 'org');
  assert.equal(scopeMode({ scope: 'org' }), 'org');
  assert.equal(scopeMode({ scope: 'whatever-else' }), 'org'); // fail safe: anything unrecognised stays org
});