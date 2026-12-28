import { test } from 'node:test';
import assert from 'node:assert';
import { isDupUpdate } from '../../src/lib/pure.js';

test('legacy watermark seeds the window once', () => {
  const recent = [999999999]; assert.equal(isDupUpdate(recent, 999999999), true); assert.equal(isDupUpdate(recent, 1234567890), false);
});
