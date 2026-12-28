import { test } from 'node:test';
import assert from 'node:assert';
import { switchKey } from '../../src/lib/pure.js';

test('switch key: dynamic session-use suffixes collapse to the static case label', () => {
  assert.equal(switchKey('m:s:use:abc123'), 'm:s:use');
  assert.equal(switchKey('m:s:use:'), 'm:s:use');
  assert.equal(switchKey('m:s:new'), 'm:s:new');
  assert.equal(switchKey('m:cs:start'), 'm:cs:start');
  assert.equal(switchKey(''), '');
  assert.equal(switchKey(undefined), '');
});