// EVM adapter (Ethereum / BNB Chain / Polygon) — public JSON-RPC, no API key.
// Detects INCOMING transfers to an address: native coin (wei) + ERC-20 (USDT/USDC...) via eth_getLogs.
//
// Factory: createEvmAdapter({ rpcUrl, tokens }) → { scan, balance, isValidAddress }
// `tokens`: map symbol -> contract address (known ahead, e.g. chain USDT/USDC).

export const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

export function isValidAddress(address) {
  return /^0x[0-9a-fA-F]{40}$/.test(address);
}

function padAddress(address) {
  return address.toLowerCase().replace(/^0x/, '').padStart(64, '0');
}

function hexToBigInt(hex) {
  if (!hex || hex === '0x') return 0n;
  return BigInt(hex);
}

export function createEvmAdapter({ rpcUrl, tokens = {}, chainId = null }) {
  let idCounter = 0;
  async function rpc(method, params) {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++idCounter, method, params }),
    });
    if (!res.ok) throw new Error(`evm rpc ${res.status}`);
    const json = await res.json();
    if (json.error) throw new Error(json.error.message || 'evm rpc error');
    return json.result;
  }

  /**
   * @param {string} address address to watch
   * @param {number} sinceUnix ignore transfers before this time
   * @param {number|null} fromBlock last scanned block (null => default window)
   * @returns {Promise<{transfers:Array, lastBlock:number}>}
   *   transfers: { txid, units(string), token, confirmations, time, blockNumber }
   */
  async function scan(address, sinceUnix, fromBlock = null) {
    const latestHex = await rpc('eth_blockNumber', []);
    const latest = Number(hexToBigInt(latestHex));
    const target = address.toLowerCase();

    const start = fromBlock && fromBlock + 1 <= latest
      ? fromBlock + 1
      : Math.max(0, latest - 40); // fallback window ~a few minutes
    const from = start;
    const to = latest;
    if (from > to) return { transfers: [], lastBlock: latest };

    const transfers = [];
    const fromHex = '0x' + from.toString(16);
    const toHex = '0x' + to.toString(16);

    // 1) Native coin: scan blocks, keep txs whose `to` == address
    for (let n = from; n <= to; n++) {
      let block;
      try {
        block = await rpc('eth_getBlockByNumber', ['0x' + n.toString(16), true]);
      } catch { continue; }
      if (!block) continue;
      const ts = Number(hexToBigInt(block.timestamp));
      if (ts < sinceUnix) continue;
      for (const tx of block.transactions || []) {
        if ((tx.to || '').toLowerCase() !== target) continue;
        const value = hexToBigInt(tx.value);
        if (value <= 0n) continue;
        transfers.push({
          txid: tx.hash,
          units: value.toString(),
          token: 'native',
          confirmations: latest - n,
          time: ts,
          blockNumber: n,
        });
      }
    }

    // 2) ERC-20: all Transfer logs with `to` == address in the block range
    try {
      const logs = await rpc('eth_getLogs', [{
        fromBlock: fromHex,
        toBlock: toHex,
        topics: [TRANSFER_TOPIC, null, '0x' + padAddress(address)],
      }]);
      for (const log of logs || []) {
        const ts = Number(hexToBigInt(log.blockTimestamp || '0x0'));
        if (ts < sinceUnix) continue;
        const amount = hexToBigInt(log.data);
        if (amount <= 0n) continue;
        const blockNumber = Number(hexToBigInt(log.blockNumber));
        transfers.push({
          txid: log.transactionHash,
          units: amount.toString(),
          token: log.address, // token contract address
          confirmations: latest - blockNumber,
          time: ts,
          blockNumber,
        });
      }
    } catch { /* RPC without getLogs -> skip tokens, native still works */ }

    return { transfers, lastBlock: latest };
  }

  /** Native coin balance (wei) at `address`. */
  async function balance(address) {
    const hex = await rpc('eth_getBalance', [address, 'latest']);
    return { units: hexToBigInt(hex).toString(), token: 'native', decimals: 18 };
  }

  /**
   * ERC-20 balances of the configured stable tokens at `address`.
   * Uses Etherscan v2 when `etherscanKey` is provided (more reliable under public-RPC
   * rate limits), otherwise falls back to eth_call balanceOf on the public RPC.
   * @returns {Promise<Array<{symbol:string, contract:string, units:string, decimals:number}>>}
   */
  async function tokenBalances(address, etherscanKey = null) {
    const out = [];
    for (const [symbol, contract] of Object.entries(tokens)) {
      let units = null;
      if (etherscanKey && chainId) {
        try {
          const res = await fetch(
            `https://api.etherscan.io/v2/api?chainid=${chainId}&module=account&action=tokenbalance&contractaddress=${contract}&address=${address}&apikey=${etherscanKey}`,
          );
          if (res.ok) {
            const j = await res.json();
            if (j.status === '1' && /^\d+$/.test(String(j.result))) units = String(j.result);
          }
        } catch { /* fall back to RPC */ }
      }
      if (units == null) {
        try {
          const hex = await rpc('eth_call', [{ to: contract, data: '0x70a08231' + padAddress(address) }, 'latest']);
          units = hexToBigInt(hex).toString();
        } catch { continue; }
      }
      out.push({ symbol, contract, units, decimals: symbol === 'USDT' || symbol === 'USDC' ? 6 : 18 });
    }
    return out;
  }

  return { scan, balance, tokenBalances, isValidAddress, tokens, chainId };
}

export const decimals = 18;