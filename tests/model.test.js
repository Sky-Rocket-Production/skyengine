import { test } from 'node:test';
import assert from 'node:assert';
import { completionsUrl } from '../src/lib/model.js';
import { escapeHtml } from '../src/lib/telegram.js';

test('completionsUrl: normalises many URL shapes', () => {
  assert.equal(completionsUrl('https://x.trycloudflare.com'), 'https://x.trycloudflare.com/v1/chat/completions');
  assert.equal(completionsUrl('https://x.trycloudflare.com/'), 'https://x.trycloudflare.com/v1/chat/completions');
  assert.equal(completionsUrl('https://x.trycloudflare.com/v1'), 'https://x.trycloudflare.com/v1/chat/completions');
  assert.equal(completionsUrl('https://x.trycloudflare.com/v1/chat/completions'), 'https://x.trycloudflare.com/v1/chat/completions');
});

test('escapeHtml: escapes special characters', () => {
  assert.equal(escapeHtml('<b>a & b</b>'), '&lt;b&gt;a &amp; b&lt;/b&gt;');
});
