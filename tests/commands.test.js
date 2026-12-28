import test from 'node:test';
import assert from 'node:assert';
import { parseCommand, menuKeyboard } from '../src/lib/commands.js';

test('parseCommand: simple command', () => {
  const c = parseCommand('/balance');
  assert.equal(c.cmd, 'balance');
  assert.deepEqual(c.argList, []);
});

test('parseCommand: command with arguments', () => {
  const c = parseCommand('/watch ethereum 0xabc');
  assert.equal(c.cmd, 'watch');
  assert.deepEqual(c.argList, ['ethereum', '0xabc']);
  assert.equal(c.args, 'ethereum 0xabc');
});

test('parseCommand: strips @botname suffix', () => {
  const c = parseCommand('/cost 12.5@skyenginebot');
  assert.equal(c.cmd, 'cost');
  assert.equal(c.argList[0], '12.5@skyenginebot');
});

test('parseCommand: plain message returns null', () => {
  assert.equal(parseCommand('hello world'), null);
  assert.equal(parseCommand(''), null);
  assert.equal(parseCommand('/'), null);
});


test('menuKeyboard: top page lists every feature in pairs; Codespace lives under Model', () => {
  const kb = menuKeyboard('top');
  assert.equal(kb.inline_keyboard.length, 4);
  for (const row of kb.inline_keyboard) assert.equal(row.length, 2);
  const flat = kb.inline_keyboard.flat().map((b) => b.text);
  assert.ok(!flat.includes('☁️ Codespace'), 'Codespace moved into the Model page');
  assert.ok(flat.indexOf('🔒 Scope') < flat.indexOf('🚪 Logout'), 'Logout swapped with Scope');
  assert.ok(flat.every((t) => t) && kb.inline_keyboard.flat().every((b) => b.text && b.callback_data));
  assert.ok(menuKeyboard('model').inline_keyboard.flat().some((b) => b.text === '☁️ Codespace'));
});

test('menuKeyboard: model/wallets/cancel pages have expected rows', () => {
  assert.equal(menuKeyboard('model').inline_keyboard.length, 2);
  assert.equal(menuKeyboard('modeldel').inline_keyboard.length, 2);
  assert.equal(menuKeyboard('wallets').inline_keyboard.length, 2);
  assert.equal(menuKeyboard('cancel').inline_keyboard.length, 1);
});