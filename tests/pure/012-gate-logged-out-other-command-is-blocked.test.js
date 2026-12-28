import { test } from 'node:test';
import assert from 'node:assert';
import { gateAllows } from '../../src/lib/pure.js';

test('gate: logged-out other command is blocked', () => {
  assert.equal(gateAllows('help', false), false);
});
