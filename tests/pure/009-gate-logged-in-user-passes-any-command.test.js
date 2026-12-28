import { test } from 'node:test';
import assert from 'node:assert';
import { gateAllows } from '../../src/lib/pure.js';

test('gate: logged-in user passes any command', () => {
  assert.equal(gateAllows('status', true), true);
});
