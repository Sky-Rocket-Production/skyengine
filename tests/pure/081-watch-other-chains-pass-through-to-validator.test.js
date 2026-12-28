import { test } from 'node:test';
import assert from 'node:assert';
import { parseWatch } from '../../src/lib/pure.js';

test('watch: other chains pass through to validator', () => {
  assert.deepEqual(parseWatch('sol 4tQnYkXfPqMhJkT2RzV9bN8wLdYcAeSgHuFiJoKnPmQr', (c) => c === 'sol'), { chain: 'sol', address: '4tQnYkXfPqMhJkT2RzV9bN8wLdYcAeSgHuFiJoKnPmQr' });
});
