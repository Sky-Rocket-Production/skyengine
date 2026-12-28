#!/usr/bin/env bash
# e2e/run.sh — make sure the model endpoint is reachable, then run the Playwright suite.
set -euo pipefail
cd "$(dirname "$0")/.."

NAME=$(gh api user/codespaces --jq '.codespaces[] | select(.display_name=="uplink-model") | .name' | head -1)
if [ -z "$NAME" ]; then
  echo "no uplink-model codespace found" >&2
  exit 1
fi
STATE=$(gh api "user/codespaces/$NAME" --jq .state)
if [ "$STATE" != "Available" ]; then
  echo "starting codespace ($STATE)..."
  gh api -X POST "user/codespaces/$NAME/start" >/dev/null
  for _ in $(seq 1 36); do
    sleep 5
    STATE=$(gh api "user/codespaces/$NAME" --jq .state)
    [ "$STATE" = "Available" ] && break
  done
fi

URL=""
for _ in $(seq 1 36); do
  URL=$(gh codespace ssh -c "$NAME" -- 'grep -oE "https://[a-z0-9-]+\.trycloudflare\.com" /tmp/uplink-start.log 2>/dev/null | tail -1' 2>/dev/null | tail -1 || true)
  if [ -n "$URL" ] && curl -sf -m 10 "$URL/api/ping" >/dev/null; then
    echo "endpoint up: $URL"
    break
  fi
  sleep 5
done
if [ -z "$URL" ]; then
  echo "endpoint not reachable — run the suite anyway (auto-start path will be exercised)" >&2
fi

npx playwright test "$@"