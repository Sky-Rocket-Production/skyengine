// Solana adapter — public JSON-RPC (api.mainnet-beta.solana.com, no key).
// Detects INCOMING transfers to an address: native SOL (lamports) + SPL tokens (USDT/USDC...).

const RPC = 'https://api.mainnet-beta.solana.com';

// Solana address: base58, 32–44 chars
export function isValidAddress(address) {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address);
}

async function rpc(method, params) {
  const res = await fetch(RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`solana rpc ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || 'solana rpc error');
  return json.result;
}

/**
 * Incoming transfers to `address` after `sinceUnix`.
 * @returns {Promise<Array<{txid:string, units:string, token:string, confirmations:number, time:number}>>}
 */
export async function scan(address, sinceUnix) {
  const sigs = await rpc('getSignaturesForAddress', [address, { limit: 25 }]);
  const received = [];

  for (const sig of sigs) {
    if (!sig.blockTime || sig.blockTime < sinceUnix) continue;
    let tx;
    try {
      tx = await rpc('getTransaction', [sig.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]);
    } catch { continue; }
    if (!tx) continue;

    const conf = sig.confirmations || 0;
    const pre = tx.meta?.preBalances || [];
    const post = tx.meta?.postBalances || [];
    // index of our address among affected accounts
    const keys = tx.transaction?.message?.accountKeys || [];
    const idx = keys.findIndex((k) => (typeof k === 'string' ? k : k.pubkey) === address);
    if (idx === -1) continue;

    // Native SOL (lamports)
    const lamportsDelta = (post[idx] || 0) - (pre[idx] || 0);
    if (lamportsDelta > 0) {
      received.push({ txid: sig.signature, units: String(lamportsDelta), token: 'SOL', confirmations: conf, time: sig.blockTime });
    }

    // SPL tokens: compare pre/post token balances owned by address
    const preTok = tx.meta?.preTokenBalances || [];
    const postTok = tx.meta?.postTokenBalances || [];
    const byMint = new Map();
    for (const b of preTok) if (b.owner === address) byMint.set(b.mint, { pre: b.uiTokenAmount?.amount || '0', dec: b.uiTokenAmount?.decimals ?? 0 });
    for (const b of postTok) {
      if (b.owner !== address) continue;
      const p = byMint.get(b.mint);
      const preAmt = BigInt(p?.pre || '0');
      const postAmt = BigInt(b.uiTokenAmount?.amount || '0');
      const delta = postAmt - preAmt;
      if (delta > 0n) {
        received.push({ txid: sig.signature, units: delta.toString(), token: b.mint, confirmations: conf, time: sig.blockTime });
      }
    }
  }
  return received;
}

/** Native SOL balance (lamports) at `address`. */
export async function balance(address) {
  const r = await rpc('getBalance', [address]);
  return { units: String(r?.value ?? 0), token: 'SOL', decimals: 9 };
}

export const id = 'sol';
export const label = 'Solana';
export const decimals = 9;