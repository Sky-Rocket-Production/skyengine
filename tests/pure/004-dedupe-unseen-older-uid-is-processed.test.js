import { test } from 'node:test';
import assert from 'node:assert';
import { isDupUpdate } from '../../src/lib/pure.js';

test('unseen older uid is processed — a watermark would have wrongly skipped it', () => {
  assert.equal(isDupUpdate([1000000000, 1000000001], 456789012), false);
});
