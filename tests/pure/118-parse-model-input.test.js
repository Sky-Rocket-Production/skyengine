import { test } from 'node:test';
import assert from 'node:assert';
import { parseModelInput } from '../../src/lib/pure.js';

test('model input: url + key required, model name optional third token', () => {
  assert.deepEqual(parseModelInput('https://a.example.com sk-1'), { url: 'https://a.example.com', key: 'sk-1', model: null });
  assert.deepEqual(parseModelInput('https://a.example.com sk-1 gpt-4o-mini'), { url: 'https://a.example.com', key: 'sk-1', model: 'gpt-4o-mini' });
  assert.deepEqual(parseModelInput('http://localhost:8080 k'), { url: 'http://localhost:8080', key: 'k', model: null });
  assert.deepEqual(parseModelInput('ftp://no sk-1'), { error: 'bad url' });
  assert.deepEqual(parseModelInput('https://a.example.com'), { error: 'missing key' });
  assert.deepEqual(parseModelInput(''), { error: 'bad url' });
  assert.deepEqual(parseModelInput(null), { error: 'bad url' });
});