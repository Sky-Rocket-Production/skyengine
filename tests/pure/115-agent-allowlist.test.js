import { test } from 'node:test';
import assert from 'node:assert';
import { isAllowedTool, AGENT_TOOLS } from '../../src/lib/agent.js';

test('agent allowlist: only the declared tools execute, invented names are refused', () => {
  for (const t of AGENT_TOOLS) assert.equal(isAllowedTool(t.function.name), true, t.function.name);
  assert.equal(isAllowedTool('shell_exec'), false);
  assert.equal(isAllowedTool('org_file_delete'), false);
  assert.equal(isAllowedTool(''), false);
  assert.equal(isAllowedTool(undefined), false);
  assert.equal(isAllowedTool('org_file_write '), false); // no whitespace tricks
});