import { test } from 'node:test';
import assert from 'node:assert';
import { scopeMode } from '../../src/lib/pure.js';

test('scope: only the exact string full unlocks the PAT fallback', () => {
  assert.equal(scopeMode({ scope: 'full' }), 'full');
  assert.equal(scopeMode({ scope: 'FULL' }), 'org'); // case-sensitive: no accidental unlock
  assert.equal(scopeMode({ scope: ' full' }), 'org');
});