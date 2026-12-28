// Bitcoin adapter — mempool.space API (public, no key).
// Returns INCOMING transfers to an address within a time window, with satoshi amounts + confirmations.

const API = 'https://mempool.space/api';

// Valid BTC address (legacy P2PKH 1..., P2SH 3..., native segwit bc1...)
export function isValidAddress(address) {
  return /^(bc1[a-z0-9]{25,62}|[13][a-km-zA-HJ-NP-Z0-9]{25,39})$/.test(address);
}

/**
 * Incoming transfers to `address` after `sinceUnix`.
 * @returns {Promise<Array<{txid:string, units:string, token:string, confirmations:number, time:number}>>}
 *   units = satoshi (string, avoids overflow)
 */
export async function scan(address, sinceUnix) {
  const res = await fetch(`${API}/address/${address}/txs`);
  if (!res.ok) throw new Error(`mempool.space ${res.status}`);
  const txs = await res.json();

  const received = [];
  const currentHeight = await getCurrentHeight();

  for (const tx of txs) {
    const confirmedAt = tx.status?.confirmed ? tx.status.block_time : null;
    if (!confirmedAt || confirmedAt < sinceUnix) continue;

    // Sum outputs paying exactly to our address
    let sat = 0n;
    for (const out of tx.vout || []) {
      if (out.scriptpubkey_address === address) sat += BigInt(out.value);
    }
    if (sat <= 0n) continue;

    const conf = tx.status?.block_height ? currentHeight - tx.status.block_height + 1 : 0;
    received.push({
      txid: tx.txid,
      units: sat.toString(),
      token: 'BTC',
      confirmations: conf,
      time: confirmedAt,
    });
  }
  return received;
}

/** BTC balance (satoshi) at `address` = received - spent. */
export async function balance(address) {
  const res = await fetch(`${API}/address/${address}/chain`);
  if (!res.ok) throw new Error(`mempool.space ${res.status}`);
  const c = await res.json();
  const sat = BigInt(c.funded_txo_sum || 0) - BigInt(c.spent_txo_sum || 0);
  return { units: (sat < 0n ? 0n : sat).toString(), token: 'BTC', decimals: 8 };
}

let cachedHeight = { value: 0, at: 0 };
async function getCurrentHeight() {
  const now = Date.now();
  if (cachedHeight.value && now - cachedHeight.at < 30_000) return cachedHeight.value;
  const res = await fetch(`${API}/blocks/tip/height`);
  const h = res.ok ? parseInt(await res.text(), 10) : cachedHeight.value;
  cachedHeight = { value: h, at: now };
  return h;
}

export const id = 'btc';
export const label = 'Bitcoin';
export const decimals = 8;