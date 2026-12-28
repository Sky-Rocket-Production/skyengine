// Tron adapter — public TronGrid API (api.trongrid.io, no key for basic use).
// Detects INCOMING transfers to an address: TRX native (sun) + TRC20 (USDT...).

const API = 'https://api.trongrid.io';

// Tron address: starts with 'T', 34 base58 chars
export function isValidAddress(address) {
  return /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address);
}

async function get(path) {
  const res = await fetch(`${API}${path}`);
  if (!res.ok) throw new Error(`trongrid ${res.status}`);
  return res.json();
}

/**
 * Incoming transfers to `address` after `sinceUnix`.
 * @returns {Promise<Array<{txid:string, units:string, token:string, confirmations:number, time:number}>>}
 *   units: TRX = sun (1e6), TRC20 = token decimals (USDT = 6)
 */
export async function scan(address, sinceUnix) {
  const received = [];
  const sinceMs = sinceUnix * 1000;

  // 1) TRC20 transfers (USDT...) — clean TronGrid endpoint
  try {
    const trc20 = await get(`/v1/accounts/${address}/transactions/trc20?limit=50`);
    for (const t of trc20.data || []) {
      if (t.to !== address) continue;
      const ts = Number(t.timestamp) || 0;
      if (ts < sinceMs) continue;
      received.push({
        txid: t.transaction_id,
        units: String(t.quant),
        token: t.tokenAddress,
        confirmations: 1, // Tron finality is fast; configurable above
        time: Math.floor(ts / 1000),
      });
    }
  } catch { /* skip if endpoint fails */ }

  // 2) TRX native — parse TransferContract
  try {
    const txns = await get(`/v1/accounts/${address}/transactions?limit=50`);
    for (const tx of txns.data || []) {
      if ((tx.ret?.contractRet || '').toUpperCase() !== 'SUCCESS') continue;
      const ts = tx.block_timestamp || 0;
      if (ts < sinceMs) continue;
      for (const c of tx.raw_data?.contract || []) {
        const type = c.type;
        const param = c.parameter?.value || {};
        if ((type === 'TransferContract' || type === 'TransferAssetContract') && param.to_address === address) {
          const amount = param.amount || 0; // sun
          if (amount > 0) {
            received.push({ txid: tx.txID, units: String(amount), token: 'TRX', confirmations: 1, time: Math.floor(ts / 1000) });
          }
        }
      }
    }
  } catch { /* skip */ }

  return received;
}

/** Native TRX balance (sun) at `address`. */
export async function balance(address) {
  const res = await fetch(`${API}/wallet/getaccount`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address }),
  });
  if (!res.ok) throw new Error(`trongrid ${res.status}`);
  const j = await res.json();
  return { units: String(j.balance ?? 0), token: 'TRX', decimals: 6 };
}

export const id = 'tron';
export const label = 'Tron';
export const decimals = 6;