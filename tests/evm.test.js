import test from 'node:test';
import assert from 'node:assert';
import { createEvmAdapter } from '../src/chains/evm.js';

test('tokenBalances: uses Etherscan v2 when a key is provided', async () => {
  const real = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    return { ok: true, json: async () => ({ status: '1', result: '1000000' }) };
  };
  try {
    const a = createEvmAdapter({ rpcUrl: 'http://rpc.invalid', tokens: { USDT: '0xUSDT' }, chainId: 1 });
    const toks = await a.tokenBalances('0xabc', 'KEY');
    assert.equal(toks.length, 1);
    assert.equal(toks[0].units, '1000000');
    assert.equal(toks[0].symbol, 'USDT');
    assert.ok(calls[0].includes('api.etherscan.io/v2/api?chainid=1'));
    assert.ok(calls[0].includes('apikey=KEY'));
  } finally {
    globalThis.fetch = real;
  }
});

test('tokenBalances: falls back to eth_call balanceOf without a key', async () => {
  const real = globalThis.fetch;
  let sawEthCall = false;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    if (body.method === 'eth_call') {
      sawEthCall = true;
      assert.ok(body.params[0].data.startsWith('0x70a08231'));
      return { ok: true, json: async () => ({ jsonrpc: '2.0', id: 1, result: '0x4c4b40' }) };
    }
    throw new Error('unexpected fetch');
  };
  try {
    const a = createEvmAdapter({ rpcUrl: 'http://rpc', tokens: { USDC: '0xUSDC' }, chainId: 1 });
    const toks = await a.tokenBalances('0xabc');
    assert.equal(sawEthCall, true);
    assert.equal(toks[0].units, '5000000'); // 0x4c4b40
  } finally {
    globalThis.fetch = real;
  }
});