// money.js — USD conversion for balances/events via the public CoinGecko API (no key, 10-min cache).
// Stablecoins stay 1:1. Tokens outside the table -> null (skipped when summing).

const COINGECKO = 'https://api.coingecko.com/api/v3/simple/price';

const IDS = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  BNB: 'binancecoin',
  POL: 'polygon-ecosystem-token',
  SOL: 'solana',
  TRX: 'tron',
  USDT: 'tether',
  USDC: 'usd-coin',
};

const STABLE = new Set(['USDT', 'USDC']);

let cache = { at: 0, prices: {} };

/** Test-only: clear the price cache so mocks do not leak between tests. */
export function resetPriceCache() {
  cache = { at: 0, prices: {} };
}

/** USD price of one token; null when unknown. `apiKey` optional CoinGecko key. */
export async function priceUsd(symbol, apiKey = null) {
  if (STABLE.has(symbol)) return 1;
  const id = IDS[symbol];
  if (!id) return null;
  const now = Date.now();
  if (now - cache.at > 600_000) {
    const url = `${COINGECKO}?ids=${Object.values(IDS).join(',')}&vs_currencies=usd`;
    const send = async (headers) => {
      try {
        const res = await fetch(url, { headers });
        return res;
      } catch {
        return null;
      }
    };
    let res = apiKey ? await send({ 'x-cg-demo-api-key': apiKey }) : await send({});
    if (res && res.status === 401 && apiKey) res = await send({ 'x-cg-pro-api-key': apiKey });
    if (res && res.ok) cache = { at: now, prices: await res.json() };
    else cache = { at: now, prices: cache.prices };
  }
  const p = cache.prices[id]?.usd;
  return typeof p === 'number' ? p : null;
}

/** Exact decimal string from units (BigInt string) + decimals, trailing zeros trimmed. */
export function formatUnits(units, decimals) {
  const v = BigInt(units);
  const base = 10n ** BigInt(decimals);
  const whole = v / base;
  const frac = (v % base).toString().padStart(decimals, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : `${whole}`;
}

/** USD value of a balance/event; null when the token cannot be priced. */
export async function usdOf(symbol, units, decimals, apiKey = null) {
  const p = await priceUsd(symbol, apiKey);
  if (p == null) return null;
  return Number(formatUnits(units, decimals)) * p;
}

/** Decimals for a token when only the symbol is known (stablecoins are 6); null when unknown. */
export function decimalsOf(symbol) {
  return STABLE.has(symbol) ? 6 : null;
}