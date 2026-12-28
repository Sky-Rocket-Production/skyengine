import { test } from 'node:test';
import assert from 'node:assert';
import { gateAllows } from '../../src/lib/pure.js';

test('gate: logged-out /start passes (shows login menu)', () => {
  assert.equal(gateAllows('start', false), true);
});
