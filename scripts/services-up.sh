#!/usr/bin/env bash
# Start local infrastructure: Docker (via Colima if needed), Mailpit, Supabase.
# Safe to run repeatedly.
set -euo pipefail
cd "$(dirname "$0")/.."

MAILPIT_CONTAINER=robinson-mailpit
MAILPIT_IMAGE=axllent/mailpit:latest

if ! docker info >/dev/null 2>&1; then
  if command -v colima >/dev/null 2>&1; then
    echo "→ Docker isn't reachable; starting Colima…"
    colima start
  else
    echo "✗ Docker isn't running and Colima isn't installed. Start Docker and retry." >&2
    exit 1
  fi
fi

# Mailpit catches every email the fixture site (and later, test runs) send locally.
# Plain `docker run` rather than compose: one container, and Colima's CLI has no compose plugin.
echo "→ Starting Mailpit…"
if docker container inspect "$MAILPIT_CONTAINER" >/dev/null 2>&1; then
  docker start "$MAILPIT_CONTAINER" >/dev/null
else
  docker run -d --name "$MAILPIT_CONTAINER" --restart unless-stopped \
    -p 8025:8025 -p 1025:1025 \
    -e MP_MAX_MESSAGES=5000 -e MP_SMTP_AUTH_ACCEPT_ANY=1 -e MP_SMTP_AUTH_ALLOW_INSECURE=1 \
    "$MAILPIT_IMAGE" >/dev/null
fi

if supabase status >/dev/null 2>&1; then
  echo "→ Supabase already running."
else
  echo "→ Starting Supabase (first run pulls images and can take a few minutes)…"
  supabase start
fi

echo
echo "Services ready:"
echo "  Supabase API     http://127.0.0.1:55321"
echo "  Supabase Studio  http://127.0.0.1:55323"
echo "  Mailpit          http://127.0.0.1:8025"
echo
