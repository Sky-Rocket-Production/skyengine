// Registry: register all chains + public RPCs (no API key).
// Every chain exposes a uniform interface: { id, label, nativeSymbol, decimals, isValidAddress(addr),
// scan(addr, sinceUnix, fromBlock) -> {transfers, lastBlock}, balance(addr) -> {units, token, decimals} }

import { createEvmAdapter } from './evm.js';
import * as tron from './tron.js';
import * as sol from './sol.js';
import * as btc from './btc.js';

// Public RPCs — overridable via env at deploy time if a private RPC is preferred.
const EVM_CHAINS = {
  ethereum: {
    label: 'Ethereum',
    symbol: 'ETH',
    chainId: 1,
    rpcUrl: 'https://ethereum-rpc.publicnode.com',
    tokens: {
      USDT: '0xdAC17F958D2ee523a2206206994597C13D831ec7',
      USDC: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
    },
  },
  bsc: {
    label: 'BNB Chain',
    symbol: 'BNB',
    chainId: 56,
    rpcUrl: 'https://bsc-rpc.publicnode.com',
    tokens: {
      USDT: '0x55d398326f99059fF775485246999027B3197955',
      USDC: '0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d',
    },
  },
  polygon: {
    label: 'Polygon',
    symbol: 'POL',
    chainId: 137,
    rpcUrl: 'https://polygon-bor-rpc.publicnode.com',
    tokens: {
      USDT: '0xc2132D05D31c914a87C6611C10748AEb04B58E8f',
      USDC: '0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359',
    },
  },
};

function buildEvm(id) {
  const cfg = EVM_CHAINS[id];
  const adapter = createEvmAdapter({ rpcUrl: cfg.rpcUrl, tokens: cfg.tokens, chainId: cfg.chainId });
  return {
    id,
    label: cfg.label,
    nativeSymbol: cfg.symbol,
    decimals: 18,
    isValidAddress: adapter.isValidAddress,
    async scan(address, sinceUnix, fromBlock = null) {
      return adapter.scan(address, sinceUnix, fromBlock);
    },
    async balance(address) {
      return adapter.balance(address);
    },
    async tokenBalances(address, etherscanKey = null) {
      return adapter.tokenBalances(address, etherscanKey);
    },
  };
}

function wrapSimple(mod, id, label, nativeSymbol) {
  return {
    id,
    label,
    nativeSymbol,
    decimals: mod.decimals,
    isValidAddress: mod.isValidAddress,
    async scan(address, sinceUnix) {
      const transfers = await mod.scan(address, sinceUnix);
      return { transfers, lastBlock: null };
    },
    async balance(address) {
      return mod.balance(address);
    },
  };
}

export const CHAINS = {
  ethereum: buildEvm('ethereum'),
  bsc: buildEvm('bsc'),
  polygon: buildEvm('polygon'),
  tron: wrapSimple(tron, 'tron', 'Tron', 'TRX'),
  sol: wrapSimple(sol, 'sol', 'Solana', 'SOL'),
  btc: wrapSimple(btc, 'btc', 'Bitcoin', 'BTC'),
};

export function getChain(id) {
  return CHAINS[id] || null;
}

export function listChains() {
  return Object.values(CHAINS).map((c) => ({ id: c.id, label: c.label }));
}

// Known stablecoin addresses/mints per chain — used to match transfers to the right token.
const STABLE_TOKENS = {
  ethereum: EVM_CHAINS.ethereum.tokens,
  bsc: EVM_CHAINS.bsc.tokens,
  polygon: EVM_CHAINS.polygon.tokens,
  tron: { USDT: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t' },
  sol: {
    USDT: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
    USDC: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
  },
  btc: {},
};

/** Value `token` an adapter returns for this stablecoin on this chain, or null if unknown. */
export function getStableToken(chainId, symbol) {
  return STABLE_TOKENS[chainId]?.[symbol] || null;
}

/** Display symbol for a transfer: native -> chain native coin; contract/mint -> known symbol, else null. */
export function symbolForTransfer(chainId, token) {
  const ch = CHAINS[chainId];
  if (!ch) return null;
  if (!token || token === 'native') return ch.nativeSymbol;
  const stable = STABLE_TOKENS[chainId] || {};
  for (const [sym, addr] of Object.entries(stable)) {
    if (String(addr).toLowerCase() === String(token).toLowerCase()) return sym;
  }
  return null;
}