import test from 'node:test';
import assert from 'node:assert';
import { formatUnits, priceUsd, usdOf, decimalsOf, resetPriceCache } from '../src/lib/money.js';

test('formatUnits: ETH 18 decimals', () => {
  assert.equal(formatUnits('1000000000000000000', 18), '1');
  assert.equal(formatUnits('1500000000000000000', 18), '1.5');
  assert.equal(formatUnits('0', 18), '0');
});

test('formatUnits: BTC 8 decimals', () => {
  assert.equal(formatUnits('100000000', 8), '1');
  assert.equal(formatUnits('12345678', 8), '0.12345678');
});

test('formatUnits: USDT 6 decimals', () => {
  assert.equal(formatUnits('1000000', 6), '1');
  assert.equal(formatUnits('100', 6), '0.0001');
});

test('priceUsd: stablecoins = 1 without fetch', async () => {
  assert.equal(await priceUsd('USDT'), 1);
  assert.equal(await priceUsd('USDC'), 1);
});

test('priceUsd: unknown token = null', async () => {
  assert.equal(await priceUsd('DOGGECOIN'), null);
});

test('priceUsd: sends the CoinGecko key header when provided', async () => {
  resetPriceCache();
  const real = globalThis.fetch;
  let seen = null;
  globalThis.fetch = async (url, init) => {
    seen = init?.headers || {};
    return { ok: true, status: 200, json: async () => ({ bitcoin: { usd: 1 } }) };
  };
  try {
    await priceUsd('BTC', 'mykey');
    assert.equal(seen['x-cg-demo-api-key'], 'mykey');
  } finally {
    globalThis.fetch = real;
  }
});

test('usdOf: BTC conversion with mocked fetch', async () => {
  resetPriceCache();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ bitcoin: { usd: 50000 } }),
  });
  try {
    const v = await usdOf('BTC', '20000000', 8); // 0.2 BTC
    assert.equal(v, 10000);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('decimalsOf: stable = 6, others = null', () => {
  assert.equal(decimalsOf('USDT'), 6);
  assert.equal(decimalsOf('BTC'), null);
});