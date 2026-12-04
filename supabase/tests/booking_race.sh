#!/usr/bin/env bash
# MSJ-260: 50 travellers ask for the last unit at the same moment; exactly one must get it.
# Replays every migration on a throwaway local Postgres 16 (like run-local.sh), then runs 50 parallel
# connections calling public.request_booking. Usage: supabase/tests/booking_race.sh
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
BIN=/usr/lib/postgresql/16/bin
DATA="$(mktemp -d)"
PORT=${PGPORT_LOCAL:-54330}
N=${RACE_N:-50}
cleanup() { "$BIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT
"$BIN/initdb" -D "$DATA" -U postgres -A trust >/dev/null
"$BIN/pg_ctl" -D "$DATA" -o "-p $PORT -k /tmp -c max_connections=120" -l "$DATA/log" start >/dev/null
PSQL=(psql -h /tmp -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)
"${PSQL[@]}" -f "$ROOT/supabase/tests/shim.sql" 2>/dev/null
for m in "$ROOT"/supabase/migrations/*.sql; do
  sed 's/create extension if not exists pg_cron[^;]*;//I' "$m" | "${PSQL[@]}" -f - >/dev/null || { echo "migration failed: $m"; exit 1; }
done

"${PSQL[@]}" <<'SQL'
insert into public.cities (id, name, region, lat, lng) values ('race-c', 'Race City', 'Oriental', 34, -2);
insert into public.partners (id, name, kind, city_id, mode, published) values ('aaaaaaaa-0000-4000-8000-000000000001', 'Race Riad', 'riad', 'race-c', 'instant', true);
insert into public.listings (id, partner_id, kind, name, capacity, price_mad, published) values ('aaaaaaaa-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-000000000001', 'room', 'Last room', 2, 400, true);
insert into public.listing_days values ('aaaaaaaa-0000-4000-8000-000000000002', current_date + 1, 1);
insert into auth.users (id, email, aud, role)
  select ('bbbbbbbb-0000-4000-8000-' || lpad(g::text, 12, '0'))::uuid, 'race' || g || '@t.local', 'authenticated', 'authenticated' from generate_series(1, 200) g;
SQL

for i in $(seq 1 "$N"); do
  uid="bbbbbbbb-0000-4000-8000-$(printf '%012d' "$i")"
  ( psql -h /tmp -p "$PORT" -U postgres -d postgres -X -q -t -A -c "
      select set_config('request.jwt.claims', json_build_object('sub', '$uid', 'role', 'authenticated')::text, false);
      set role authenticated;
      select status from public.request_booking('aaaaaaaa-0000-4000-8000-000000000002', current_date + 1, current_date + 2, 1, true, 'Racer $i');" \
      >/dev/null 2>&1 && echo ok || echo refused ) > "$DATA/r$i" &
done
wait

ok=$(cat "$DATA"/r* | grep -c '^ok$' || true)
refused=$(cat "$DATA"/r* | grep -c '^refused$' || true)
booked=$("${PSQL[@]}" -t -A -c "select count(*) from public.bookings where listing_id = 'aaaaaaaa-0000-4000-8000-000000000002'")
units=$("${PSQL[@]}" -t -A -c "select units_open from public.listing_days where listing_id = 'aaaaaaaa-0000-4000-8000-000000000002'")
echo "parallel requests: $N · succeeded: $ok · refused: $refused · bookings: $booked · units left: $units"
[ "$ok" = 1 ] && [ "$booked" = 1 ] && [ "$units" = 0 ] && echo "PASS race: exactly one traveller got the last unit" || { echo "FAIL race"; exit 1; }

# Cancelling gives the unit back.
uid=$("${PSQL[@]}" -t -A -c "select user_id from public.bookings where listing_id = 'aaaaaaaa-0000-4000-8000-000000000002'")
psql -h /tmp -p "$PORT" -U postgres -d postgres -X -q -t -A -c "
  select set_config('request.jwt.claims', json_build_object('sub', '$uid', 'role', 'authenticated')::text, false);
  set role authenticated;
  update public.bookings set status = 'cancelled' where listing_id = 'aaaaaaaa-0000-4000-8000-000000000002';" >/dev/null
units=$("${PSQL[@]}" -t -A -c "select units_open from public.listing_days where listing_id = 'aaaaaaaa-0000-4000-8000-000000000002'")
[ "$units" = 1 ] && echo "PASS cancel: the unit is back ($units)" || { echo "FAIL cancel: units $units"; exit 1; }
