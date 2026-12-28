# Setup

Status: adopted. One-time setup to get SkyEngine running.
Source of truth: this document.
Siblings: [architecture.md](architecture.md)

## Secrets

Runtime secrets go on Cloudflare (Workers & Pages → skyengine → Settings → Variables → Secrets):

| Secret | Value |
|---|---|
| `TELEGRAM_BOT_TOKEN` | token from @BotFather |
| `TELEGRAM_WEBHOOK_SECRET` | a random string you choose |
| `ADMIN_CHAT_ID` | your Telegram ID (from @userinfobot) |
| `MODEL_API_KEY` | your model endpoint's key |
| `GITHUB_TOKEN` | personal fallback token — only used in `full` scope mode |
| `SKY_ROCKET_AUTOMATION_PRIVATE_KEY` | GitHub App private key (PEM) — org-scope mode's preferred credential, paired with `SKY_ROCKET_AUTOMATION_APP_ID` |
| `GITHUB_ORG_TOKEN` | fine-grained PAT with **Resource owner = the org** — alternative org-scope credential when the App key is not set |
| `CODESPACES_TOKEN` | token for the Codespace start/stop buttons (Codespaces permission) |
| `CS_REPORT_SECRET` | shared secret so the Codespace can report its fresh tunnel URL |
| `COINGECKO_API_KEY` | optional — more reliable price conversion for /balance and /chart |
| `ETHERSCAN_API_KEY` | optional — ERC-20 balances under public-RPC rate limits |
| `GITHUB_OAUTH_CLIENT_ID` | GitHub OAuth App client ID (login flow) |
| `GITHUB_OAUTH_CLIENT_SECRET` | GitHub OAuth App client secret |
| `ALLOWED_GITHUB_USERS` | comma-separated GitHub usernames allowed to log in |

## GitHub OAuth login

1. github.com → Settings → Developer settings → **OAuth Apps** → New OAuth App
2. Authorization callback URL: `https://skyengine.tpc-pascal.workers.dev/oauth/callback`
3. Generate a client secret; put client ID + secret in the secrets above
4. Put your GitHub username(s) in `ALLOWED_GITHUB_USERS`
5. In the bot: `/start` → 🔑 Login → open the link in a browser → approve → back in Telegram you get "✅ Logged in"
| `SKY_ROCKET_AUTOMATION_PRIVATE_KEY` | optional — GitHub App private key; when set with the App ID, GitHub ops run as the org App bot |
| `SKY_ROCKET_AUTOMATION_APP_ID` | optional — the App's public ID (GitHub App settings) |

Deploy secrets go in the **GitHub repository secrets**: `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## Webhook

Point Telegram at the Worker and attach the secret:

```bash
curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -d "url=https://skyengine.<subdomain>.workers.dev/webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```

## Exposing a local model endpoint (Cloudflare Tunnel)

If the model runs on your own machine (for example FreeLLMAPI on `127.0.0.1:3001`), Cloudflare cannot reach it directly. Expose it with `cloudflared` to get a public HTTPS URL, then send `/model https://<tunnel-url>` to the bot (or use the 🤖 Model button in `/start`). A quick tunnel changes URL on every restart; for a stable URL use a named tunnel on a domain you control.

## First-run configuration

Chat with the bot or open the `/start` button menu:

- `/model https://xxx.trycloudflare.com` — set the model endpoint.
- `/watch ethereum 0x...` — watch an address on that chain.
- `/unwatch ethereum` — stop watching it.
