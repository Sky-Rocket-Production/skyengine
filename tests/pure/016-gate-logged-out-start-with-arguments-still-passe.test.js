import { test } from 'node:test';
import assert from 'node:assert';
import { gateAllows } from '../../src/lib/pure.js';

test('gate: logged-out /start with arguments still passes', () => {
  assert.equal(gateAllows('start', false), true); // args are stripped by parseCommand before the gate
});
