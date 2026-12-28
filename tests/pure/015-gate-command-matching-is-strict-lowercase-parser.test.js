import { test } from 'node:test';
import assert from 'node:assert';
import { gateAllows } from '../../src/lib/pure.js';

test('gate: command matching is strict lowercase (parser lowercases upstream)', () => {
  assert.equal(gateAllows('START', false), false);
});
