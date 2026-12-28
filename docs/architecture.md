# Architecture

Status: adopted. How SkyEngine works.
Source of truth: this document.
Siblings: [setup.md](setup.md)

The bot exists for exactly one user — the organisation owner. It has two jobs.

## Job 1: chat with your model

1. A Telegram message reaches the Worker's `/webhook`.
2. The Worker checks the webhook secret and forwards the update to the `Monitor` Durable Object (background, via `waitUntil`).
3. The DO drops anything from a non-owner chat, then calls the configured model endpoint (OpenAI-compatible `/v1/chat/completions`) with the message text.
4. The reply goes back to the chat, split into chunks under Telegram's 4096-character limit.

The model URL is stored in the DO's storage and set by chatting `model: https://...`. This lets the URL change (for example a new Cloudflare Tunnel address) without a redeploy.

## Job 2: watch your wallets

A cron trigger fires every 5 minutes. For every watched address the DO asks the chain's public RPC/API (`src/chains/`) for recent incoming transfers and messages you about each one it has not seen before (tracked by transaction id). Payment events are also published to the public `workspace` repository via `src/ledger.js`, with the wallet address masked.

| Chain | How it is read |
|---|---|
| Ethereum / BNB / Polygon | JSON-RPC block scan (native) + `eth_getLogs` (ERC-20) |
| Tron | TronGrid API |
| Solana | `getSignaturesForAddress` |
| Bitcoin | mempool.space API |

All reads are public RPC/APIs — no API keys, and the bot never holds or moves funds.

## Why a Durable Object

The DO keeps five things durable between requests: the login state, the chat sessions, the model URL, the watched wallets, and the set of already-reported transactions. The cron and chat messages both hit the same DO, so there is one consistent view and no duplicate alerts.

## Login and sessions

Identity is verified by GitHub OAuth, not a shared secret: `/menu` before login shows a Login menu whose 🔑 button issues a single-use nonce link that lives five minutes (deleted from the chat on success or expiry). The OAuth callback exchanges the code, reads the GitHub username, and admits it only if listed in `ALLOWED_GITHUB_USERS`. After login, plain messages run inside a **session**: the model receives the session's last twelve messages as context, and sessions can be created, switched, and ended from the menu. Without an active session, plain messages get a temporary hint instead of a model call. Strangers never get functionality — only the public `/start` presence message.

## Security posture

Read-only by design: no private keys, no funds movement. Secrets (bot token, webhook secret, owner id, model key, OAuth client secret, allowlist) live in Workers secrets, never in the repository. Login is GitHub-OAuth-gated with an allowlist; non-owner chats receive only the public presence reply. Public logs mask wallet addresses.

## Codespace lifecycle (model endpoint)

The model endpoint lives in the `uplink` Codespace, which **only exists while started**: 🚀 Start boots it, 🛑 Stop shuts it down, and GitHub idle-stops it when unused. While stopped the endpoint is offline and chat replies fail with a hint to start it. On start, the devcontainer `postStartCommand` re-runs `hosting/scripts/start.sh` (idempotent); the fresh tunnel URL is reported to the bot via `/cs-report`, and a DO alarm probes the endpoint as a fallback until it answers.
