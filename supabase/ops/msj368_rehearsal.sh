#!/usr/bin/env bash
# MSJ-368: dress rehearsal of the history repair and its rollback on a throwaway Postgres 16, built like
# production: every migration applied (008 by hand), prod history rows from the 2026-12-08 snapshot
# (40 timestamped rows + 033, 034, 048-055 with their file versions).
# Usage: bash supabase/ops/msj368_rehearsal.sh   (needs postgresql-16, like supabase/tests/run-local.sh; not as root)
set -euo pipefail
OUT="$(mktemp -d)"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BIN=/usr/lib/postgresql/16/bin
DATA="$(mktemp -d)"; PORT=54331
cleanup() { "$BIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA" "$OUT"; }
trap cleanup EXIT
"$BIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
"$BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp" -l "$DATA/log" start >/dev/null
P=(psql -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q)
"${P[@]}" -f "$ROOT/supabase/tests/shim.sql" 2>/dev/null
# Prod state: every migration (008 run by hand), with prod's history rows.
for m in "$ROOT"/supabase/migrations/*.sql; do
  sed 's/create extension if not exists pg_cron[^;]*;//I' "$m" | "${P[@]}" -f - >/dev/null
done
"${P[@]}" -c "create schema if not exists supabase_migrations; create table supabase_migrations.schema_migrations (version text primary key, statements text[], name text, created_by text, idempotency_key text, rollback text[]);"
while read v n; do "${P[@]}" -c "insert into supabase_migrations.schema_migrations(version,name,statements,created_by) values ('$v','$n',array['-- prod sql'],'owner')"; done < "$ROOT/supabase/ops/msj368_prod_history_2026-12-08.txt"
dump() { "${P[@]}" -At -c "select coalesce(json_agg(json_build_object('version',version,'name',name) order by version),'[]') from supabase_migrations.schema_migrations" > "$1"; }
echo "== 1. guard: tampered history must abort with no change"
"${P[@]}" -c "update supabase_migrations.schema_migrations set name='x' where version='20261108130600'"
if "${P[@]}" -f "$ROOT/supabase/ops/msj368_repair_history.sql" 2>$OUT/err.txt; then echo "FAIL: guard did not stop"; exit 1; fi
grep -o 'MSJ-368: history differs[^.]*' $OUT/err.txt
"${P[@]}" -c "update supabase_migrations.schema_migrations set name='core_schema' where version='20261108130600'"
"${P[@]}" -At -c "select 'backup table exists after abort: '||(to_regclass('supabase_migrations.schema_migrations_bak_msj368') is not null)"
echo "== 2. repair"
"${P[@]}" -f "$ROOT/supabase/ops/msj368_repair_history.sql"
dump $OUT/after.json
node "$ROOT/scripts/check-migrations.mjs" --from-json $OUT/after.json
echo "== 3. rollback restores the exact rows"
"${P[@]}" -f "$ROOT/supabase/ops/msj368_repair_history.rollback.sql"
"${P[@]}" -At -c "select 'rows identical to backup: '||not exists((select * from supabase_migrations.schema_migrations except select * from supabase_migrations.schema_migrations_bak_msj368) union all (select * from supabase_migrations.schema_migrations_bak_msj368 except select * from supabase_migrations.schema_migrations))"
"${P[@]}" -c "drop table supabase_migrations.schema_migrations_bak_msj368"
echo "== 4. repair again: final state, nothing pending (what db push would see)"
"${P[@]}" -f "$ROOT/supabase/ops/msj368_repair_history.sql"
dump $OUT/final.json
node "$ROOT/scripts/check-migrations.mjs" --from-json $OUT/final.json
echo "== 5. 033/034 still behave: lead tests on the prod-shaped database"
"${P[@]}" -c "insert into auth.users (id, email, aud, role) values ('00000000-0000-4000-8000-0000000000aa', 'm.chaabani@enim.ac.ma', 'authenticated', 'authenticated') on conflict do nothing"
"${P[@]}" -f "$ROOT/supabase/tests/leads_msj319_test.sql" > $OUT/leads.log 2>&1 || true
echo "lead checks: $(grep -cE '\| t +\||\| PASS' $OUT/leads.log) pass, $(grep -cE '\| f +\||\| FAIL|ERROR:' $OUT/leads.log) fail"
"${P[@]}" -At -c "select 'youth event accepted: '||(pg_get_constraintdef(oid) like '%youth_notify%') from pg_constraint where conname='analytics_events_name_check'"
