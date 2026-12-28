import { test } from 'node:test';
import assert from 'node:assert';
import { gateAllows } from '../../src/lib/pure.js';

test('gate: logged-out command-less update is blocked', () => {
  assert.equal(gateAllows(undefined, false), false);
});
