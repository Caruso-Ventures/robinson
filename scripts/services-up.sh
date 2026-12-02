#!/usr/bin/env bash
# Start local infrastructure: Docker (via Colima if needed), Mailpit, Supabase.
# Safe to run repeatedly.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! docker info >/dev/null 2>&1; then
  if command -v colima >/dev/null 2>&1; then
    echo "→ Docker isn't reachable; starting Colima…"
    colima start
  else
    echo "✗ Docker isn't running and Colima isn't installed. Start Docker and retry." >&2
    exit 1
  fi
fi

echo "→ Starting Mailpit…"
docker compose up -d mailpit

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
