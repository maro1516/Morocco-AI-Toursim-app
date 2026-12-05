#!/usr/bin/env bash
# Replay every migration on a throwaway local Postgres 16 (with supabase/tests/shim.sql),
# then run the given SQL test files. Usage: supabase/tests/run-local.sh supabase/tests/vat_msj34_test.sql
# Needs postgresql-16 installed (pg_ctl in /usr/lib/postgresql/16/bin).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BIN=/usr/lib/postgresql/16/bin
DATA="$(mktemp -d)"
PORT=${PGPORT_LOCAL:-54329}
cleanup() { "$BIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT
"$BIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
"$BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp" -l "$DATA/log" start >/dev/null
PSQL=(psql -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${PSQL[@]}" -f "$ROOT/supabase/tests/shim.sql" 2>/dev/null
for m in "$ROOT"/supabase/migrations/*.sql; do
  sed 's/create extension if not exists pg_cron[^;]*;//I' "$m" | "${PSQL[@]}" -f - >/dev/null || { echo "migration failed: $m"; exit 1; }
done
echo "migrations replayed: $(ls "$ROOT"/supabase/migrations/*.sql | wc -l)"
# Like production: the platform owner exists, so the allow-list (migration 027) makes him admin + super admin.
"${PSQL[@]}" -c "insert into auth.users (id, email, aud, role) values ('00000000-0000-4000-8000-0000000000aa', 'm.chaabani@enim.ac.ma', 'authenticated', 'authenticated') on conflict do nothing"
for t in "$@"; do
  echo "== $t"
  "${PSQL[@]}" -f "$t"
done
