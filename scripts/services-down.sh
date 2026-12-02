#!/usr/bin/env bash
# Stop local infrastructure. Database data is kept (supabase stop keeps volumes).
set -euo pipefail
cd "$(dirname "$0")/.."
supabase stop || true
docker compose down
