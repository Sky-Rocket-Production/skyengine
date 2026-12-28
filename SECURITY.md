# Security Policy

## Supported versions

The version on the default branch (`main`) is the only supported one.

## Reporting a vulnerability

Report privately through GitHub **Security → Report a vulnerability** for this repository. Do not open a public issue for a flaw. Expect an acknowledgement within 7 days.

## What counts as a vulnerability here

- Any path that leaks a secret: the Telegram bot token, the webhook secret, the model API key, the GitHub token, or the owner id.
- Any path that makes the bot act outside the owner's account or move funds — it is read-only on-chain by design, and every GitHub action goes through the owner's own token.
- Any path that writes private information (wallet addresses, secrets, non-work content) into the public `workspace` repository.

## Do not commit secrets

This repository holds no credentials. Secrets live in GitHub Actions secrets (for deploy) and Cloudflare Workers secrets (for runtime). Never add tokens, API keys, or wallet private keys to the tree.
