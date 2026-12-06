#!/usr/bin/env bash
# Loads 50 Czone-style products into PostgreSQL.
# Usage: ./run_seed.sh [database] [user] [host] [port]
set -euo pipefail
DB="${1:-sageant}"; USER_="${2:-postgres}"; HOST="${3:-localhost}"; PORT="${4:-5432}"
HERE="$(cd "$(dirname "$0")" && pwd)"
P=(psql -h "$HOST" -p "$PORT" -U "$USER_")

command -v psql >/dev/null || { echo "psql not found. Install the PostgreSQL client."; exit 1; }

if [ "$("${P[@]}" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='$DB'")" != "1" ]; then
  echo "Creating database $DB"
  "${P[@]}" -d postgres -c "CREATE DATABASE \"$DB\""
fi
if [ -z "$("${P[@]}" -d "$DB" -tAc "SELECT to_regclass('public.products')")" ]; then
  echo "Tables not found, applying 01_schema_draft3.sql"
  "${P[@]}" -d "$DB" -v ON_ERROR_STOP=1 -f "$HERE/01_schema_draft3.sql"
fi
"${P[@]}" -d "$DB" -v ON_ERROR_STOP=1 -f "$HERE/02_seed_products.sql"
echo Done.
