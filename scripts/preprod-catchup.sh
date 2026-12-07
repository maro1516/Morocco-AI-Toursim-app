#!/usr/bin/env bash
# Usage: scripts/preprod-catchup.sh > preprod-catchup.sql, then paste it in the SQL Editor of the PREPROD project.
# Why not `supabase db push`: 034 was applied on preprod before 011-033, and 019 would narrow its event list.
# Builds a catch-up script for the PREPROD database only: every repo migration whose version is not in
# supabase_migrations.schema_migrations runs in its own transaction and records its file version.
set -euo pipefail
MIG="${1:-supabase/migrations}"
echo "-- Preprod catch-up (enxrdrnxymkzmdregfly ONLY, never production). Generated $(date -u +%FT%TZ)."
echo "-- Safe to re-run: each migration is skipped when its version is already recorded."
echo "create schema if not exists supabase_migrations;"
echo "create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);"
echo "update supabase_migrations.schema_migrations set version='20261205000034' where version='20261205110327';"
for f in "$MIG"/*.sql; do
  b=$(basename "$f" .sql); v=${b%%_*}; n=${b#*_}
  echo
  echo "-- ===== $b"
  echo "begin;"
  echo "do \$do\$ begin"
  echo "if exists (select 1 from supabase_migrations.schema_migrations where version = '$v') then raise notice 'skip $v'; return; end if;"
  echo "execute \$mig\$"
  cat "$f"
  echo
  echo "\$mig\$;"
  echo "insert into supabase_migrations.schema_migrations(version, name) values ('$v', '$n');"
  echo "raise notice 'applied $v';"
  echo "end \$do\$;"
  echo "commit;"
done
echo
echo "-- 019 narrows analytics_events_name_check; re-assert 034's wider list (no-op if already there)."
echo "alter table public.analytics_events drop constraint if exists analytics_events_name_check;"
sed -n '/add constraint/,$p' "$MIG"/20261205000034_youth_analytics_events.sql
echo "select version, name from supabase_migrations.schema_migrations order by version;"
