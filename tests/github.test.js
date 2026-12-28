import { test } from 'node:test';
import assert from 'node:assert';
import { maskAddress, logFileName, workLogMarkdown, paymentLogMarkdown } from '../src/lib/ledger.js';

test('maskAddress: keeps head/tail, hides the middle', () => {
  const m = maskAddress('0x1234567890abcdef1234567890abcdef12345678');
  assert.ok(m.startsWith('0x1234'));
  assert.ok(m.endsWith('5678'));
  assert.ok(!m.includes('abcdef'));
  assert.equal(maskAddress('short'), '•••');
});

test('logFileName: logs/<date>-<seq>-<kind>.md, no address inside', () => {
  const name = logFileName(new Date('2026-12-28T10:00:00Z').getTime(), 42, 'work');
  assert.equal(name, 'logs/2026-12-28-0042-work.md');
});

test('paymentLogMarkdown: wallet masked, full address never leaks', () => {
  const addr = 'T' + 'a'.repeat(33);
  const md = paymentLogMarkdown({ chain: 'tron', token: 'USDT', units: '500000', address: addr });
  assert.ok(md.includes('tron'));
  assert.ok(!md.includes(addr));
});

test('workLogMarkdown: contains prompt + result', () => {
  const md = workLogMarkdown({ prompt: 'hello', result: 'world', modelUrl: 'https://x' });
  assert.ok(md.includes('hello'));
  assert.ok(md.includes('world'));
});