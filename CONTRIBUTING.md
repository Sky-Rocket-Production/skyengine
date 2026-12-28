# Contributing

SkyEngine is a personal Telegram bot for its single owner: it chats with a model endpoint, watches wallets for incoming payments, and manages the GitHub organisation. Every rule it follows is the shared set published in the [organisation's .github repository](https://github.com/Sky-Rocket-Production/.github/blob/main/docs/repository-standards.md).

## What a change has to be

- Focused on one logical change; the tests and docs that verify it travel in the same commit.
- Passing `npm test` before it is opened.
- No secrets, tokens, or wallet private keys anywhere in the tree.

## How to contribute

1. Open an issue describing the change.
2. Branch from `main` and make the change together with its tests.
3. Open a pull request against `main`.

## Working on the chain adapters

The chain adapters in `src/chains/` are the easy part to get wrong: each decodes a different on-chain format. Verify a scanner against a small real transaction before changing it.

## Working on the public log

The bot writes work history to the `workspace` repository, which is public. Never log wallet addresses, secrets, or anything the owner has not chosen to publish — the masking in `src/github.js` is the boundary.

## Commit conventions

The commit shape and review bar are the shared set: see [commit-release-conventions.md](https://github.com/Sky-Rocket-Production/.github/blob/main/docs/commit-release-conventions.md).

## Code of conduct

Keep review and discussion respectful and technical; this is a small personal project.
