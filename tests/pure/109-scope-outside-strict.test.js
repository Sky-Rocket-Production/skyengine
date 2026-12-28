import { test } from 'node:test';
import assert from 'node:assert';
import { scopeMode } from '../../src/lib/pure.js';

test('scope: only exact outside (or legacy full) unlocks the personal PAT', () => {
  assert.equal(scopeMode({ scope: 'outside' }), 'outside');
  assert.equal(scopeMode({ scope: 'full' }), 'outside'); // legacy stored value keeps working
  assert.equal(scopeMode({ scope: 'OUTSIDE' }), 'org'); // case-sensitive: no accidental unlock
  assert.equal(scopeMode({ scope: ' outside' }), 'org');
});