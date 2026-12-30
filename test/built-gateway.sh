#!/usr/bin/env bash
# Run after next build. Never send mail or use the production database.
set -euo pipefail
export MCP_TEST_ORIGIN=http://127.0.0.1:34127
export BETTER_AUTH_URL="$MCP_TEST_ORIGIN" BETTER_AUTH_SECRET="$(openssl rand -hex 32)"
export DATABASE_URL=postgresql://127.0.0.1:1/gateway_test RESEND_API_KEY=
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 34127 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for attempt in {1..40}; do
  kill -0 "$pid"
  if curl -fs "$MCP_TEST_ORIGIN/.well-known/oauth-protected-resource" >/dev/null; then
    npm test
    exit 0
  fi
  sleep 0.5
done
echo "Gateway did not start" >&2
exit 1
