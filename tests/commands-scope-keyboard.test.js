import { test } from 'node:test';
import assert from 'node:assert';
import { menuKeyboard, scopeKeyboard, scopeConfirmKeyboard } from '../src/lib/commands.js';

test('scope: main menu offers the Scope button and the switch page offers one action plus Back', () => {
  const top = menuKeyboard('top').inline_keyboard.flat().map((b) => b.text);
  assert.ok(top.includes('🔒 Scope'), 'top menu must expose the Scope button');
  const orgPage = scopeKeyboard('org').inline_keyboard.flat().map((b) => b.text);
  assert.deepEqual(orgPage, ['🔓 Switch to full scope', '« Back']);
  const fullPage = scopeKeyboard('full').inline_keyboard.flat().map((b) => b.text);
  assert.deepEqual(fullPage, ['🔒 Switch to org-scope', '« Back']);
  const confirm = scopeConfirmKeyboard().inline_keyboard.flat().map((b) => b.text);
  assert.deepEqual(confirm, ['⚠️ Confirm full scope', '« Back']);
});