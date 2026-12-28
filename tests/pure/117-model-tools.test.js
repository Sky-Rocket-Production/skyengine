import { test } from 'node:test';
import assert from 'node:assert';
import { modelTools } from '../../src/lib/pure.js';

test('model tools: the agent toolset ships only in org-mode, outside-org-mode gets none', () => {
  const tools = [{ type: 'function' }];
  assert.equal(modelTools('org', tools), tools);
  assert.equal(modelTools('outside', tools), undefined);
  assert.equal(modelTools('whatever', tools), undefined); // fail safe: no tools outside org
});