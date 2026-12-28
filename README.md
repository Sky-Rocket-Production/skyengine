# skyengine

A personal Telegram bot for its single owner: a GitHub-OAuth login gates everything, chat runs inside **sessions** with conversation context, the bot watches wallet addresses and reports incoming money, and it publishes masked work/payment logs to a public repo.

Profiles: **Application or service**; **Automation or CI**. Shared rules: [repository standards](https://github.com/Sky-Rocket-Production/.github/blob/main/docs/repository-standards.md).

## Modules

Everything the bot needs lives in this one repository, split into focused modules:

| Path | Role |
|---|---|
| `src/index.js`, `src/do/Monitor.js` | Worker entry (webhook, GitHub OAuth routes, cron) + Durable Object: login gate, menu, sessions, wallet watch |
| `src/chains/` | Read-only on-chain scanners for 6 chains |
| `src/lib/` | Bot modules: menu keyboards, sessions, telegram helpers, model caller, money/USD, chart, ledger (org + public logs), Codespace control, GitHub App auth, nav stack |

Companion repositories: [uplink](https://github.com/Sky-Rocket-Production/uplink) (hosts the model endpoint) and [workspace](https://github.com/Sky-Rocket-Production/workspace) (public log destination).

## Run it locally

```bash
npm install
npm run dev
```

Local runs read secrets from `.dev.vars` — create it yourself with the values from the secrets table in [docs/setup.md](docs/setup.md) (never commit it). Deployments use Cloudflare secrets set via CI, so this file is only needed for local experiments.

## Use it in chat

- **Login** — before login, `/start` shows a Login menu; 🔑 sends a GitHub OAuth link that lives 5 minutes (deleted on success or expiry, single-use nonce). Only GitHub accounts in `ALLOWED_GITHUB_USERS` get in. Strangers only ever see the public `/start` presence message.
- **Menu** — after login, `/start` is one mutable message (BotFather style) with « Back stack: Model · Sessions · Codespace · Wallets · Finance · Org · Status · Logout. Login auto-expires after 30 minutes of idleness (`LOGIN_IDLE_MINUTES`).
- **Sessions** — plain messages go to the model with the session's conversation context (last 12 messages). Create/switch/end them under 🗂 Sessions; without an active session a temporary hint tells you to open one.
- **Finance** — Balance (native + ERC-20 via Etherscan when keyed, USD via CoinGecko) and Cost; the revenue-vs-cost Chart lives inside Finance.
- **Codespace** — Start/Stop the [uplink](https://github.com/Sky-Rocket-Production/uplink) Codespace; when the endpoint is down the bot auto-starts it and retries the pending message.
- **Wallets** — watch/unwatch addresses; incoming payments alert you and publish a masked event to the [workspace](https://github.com/Sky-Rocket-Production/workspace) repo.
- **Logout** — archives the session, ends it, logs you out, and removes the bot's messages from the chat; idle auto-logout covers the unattended case.
- **Scope** — two worlds, one switch: `org-mode` (default) runs every GitHub operation only with an org credential — the App installation token (`SKY_ROCKET_AUTOMATION_PRIVATE_KEY` + `SKY_ROCKET_AUTOMATION_APP_ID`) or a fine-grained PAT whose Resource owner is the org (`GITHUB_ORG_TOKEN`); the personal PAT is disabled, so repo list/create and public logs cannot touch anything outside the org. `outside-org-mode` re-enables the personal PAT (`GITHUB_TOKEN`) for resources outside the org, behind a confirmation. With no org credential configured, org-mode keeps GitHub operations disabled instead of widening scope. 🔒 Scope in the menu shows the current mode and the switch.
- **Agent tools** — OpenCode-style loop: the model may call a small allowlisted toolset (`org_repo_list`, `org_file_read`, `org_file_write`, `codespace_status/start/stop`, `wallet_balance`); the bot executes each call itself — owner-gated, org-scoped, traversal-proof paths, invented tool names refused — and feeds results back for up to 6 iterations. Every call shows a temporary 🔧 progress hint; the final answer is chunked and logged as work.
- Only one slash command exists: `/start`. Everything else is a button inside it (including repo creation, under Org).

When money lands in a watched wallet, the bot messages you and publishes the event to the workspace repository with the address masked. Design detail: [docs/architecture.md](docs/architecture.md).

## One-time setup

Secrets, webhook, and exposing a local model endpoint: [docs/setup.md](docs/setup.md).

## Validation

```bash
npm test
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE).
