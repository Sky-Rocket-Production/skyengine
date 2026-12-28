import { test } from 'node:test';
import assert from 'node:assert';
import { gateAllows } from '../../src/lib/pure.js';

test('gate: logged-out empty command is blocked', () => {
  assert.equal(gateAllows('', false), false);
});
