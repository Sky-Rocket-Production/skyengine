import { test } from 'node:test';
import assert from 'node:assert';
import { gateAllows } from '../../src/lib/pure.js';

test('gate: logged-in user passes even with no command', () => {
  assert.equal(gateAllows(undefined, true), true);
});
