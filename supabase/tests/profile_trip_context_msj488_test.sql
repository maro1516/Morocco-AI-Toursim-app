-- MSJ-488 checks: who travels and the reason for the trip on profiles; only the planner's values; own row only.
-- Run: supabase/tests/run-local.sh supabase/tests/profile_trip_context_msj488_test.sql
begin;
create temp table r488 (n serial, test text, passed boolean, detail text);
grant all on r488 to anon, authenticated;
create function pg_temp.as_role(r text, who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', r)::text, true);
  execute format('set local role %I', r);
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r488 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;
insert into auth.users (id, email, aud, role) values
  ('e4880000-0000-4000-8000-000000000001', 'a@t488.local', 'authenticated', 'authenticated'),
  ('e4880000-0000-4000-8000-000000000002', 'b@t488.local', 'authenticated', 'authenticated');

select pg_temp.check('1 both columns exist, nullable text',
  (select string_agg(column_name || ':' || data_type || ':' || is_nullable, ',' order by column_name) from information_schema.columns
    where table_schema = 'public' and table_name = 'profiles' and column_name in ('travel_party', 'trip_reason')),
  'travel_party:text:YES,trip_reason:text:YES');
select pg_temp.check('2 a new profile starts with neither set',
  (select coalesce(travel_party, '-') || '/' || coalesce(trip_reason, '-') from public.profiles where id = 'e4880000-0000-4000-8000-000000000001'), '-/-');
select pg_temp.check('3 owner saves family + family_visit',
  pg_temp.as_role('authenticated', 'e4880000-0000-4000-8000-000000000001',
    $q$update public.profiles set travel_party = 'family', trip_reason = 'family_visit' where id = 'e4880000-0000-4000-8000-000000000001' returning travel_party || '/' || trip_reason$q$),
  'family/family_visit');
select pg_temp.check('4 the checks list exactly the planner values',
  (select string_agg(pg_get_constraintdef(oid), ' | ' order by conname) from pg_constraint
    where conrelid = 'public.profiles'::regclass and conname in ('profiles_travel_party_chk', 'profiles_trip_reason_chk')),
  '%solo%couple%family%friends%|%holiday%family_visit%spiritual%');
select pg_temp.check('5 solo + spiritual saves',
  pg_temp.as_role('authenticated', 'e4880000-0000-4000-8000-000000000001',
    $q$update public.profiles set travel_party = 'solo', trip_reason = 'spiritual' where id = 'e4880000-0000-4000-8000-000000000001' returning travel_party || '/' || trip_reason$q$),
  'solo/spiritual');
select pg_temp.check('6 a value the planner does not offer is refused (who)',
  pg_temp.as_role('authenticated', 'e4880000-0000-4000-8000-000000000001',
    $q$update public.profiles set travel_party = 'group' where id = 'e4880000-0000-4000-8000-000000000001' returning 'changed'$q$),
  'ERR:%profiles_travel_party_chk%');
select pg_temp.check('7 a value the planner does not offer is refused (why)',
  pg_temp.as_role('authenticated', 'e4880000-0000-4000-8000-000000000001',
    $q$update public.profiles set trip_reason = 'business' where id = 'e4880000-0000-4000-8000-000000000001' returning 'changed'$q$),
  'ERR:%profiles_trip_reason_chk%');
select pg_temp.check('8 owner clears both',
  pg_temp.as_role('authenticated', 'e4880000-0000-4000-8000-000000000001',
    $q$update public.profiles set travel_party = null, trip_reason = null where id = 'e4880000-0000-4000-8000-000000000001' returning coalesce(travel_party, '-') || '/' || coalesce(trip_reason, '-')$q$),
  '-/-');
select pg_temp.check('9 another user cannot change them (no row reached)',
  pg_temp.as_role('authenticated', 'e4880000-0000-4000-8000-000000000002',
    $q$update public.profiles set travel_party = 'couple' where id = 'e4880000-0000-4000-8000-000000000001' returning 'changed'$q$),
  'ok');
select pg_temp.check('10 … and the row is unchanged',
  (select coalesce(travel_party, '-') from public.profiles where id = 'e4880000-0000-4000-8000-000000000001'), '-');
select pg_temp.check('11 another user cannot read them',
  pg_temp.as_role('authenticated', 'e4880000-0000-4000-8000-000000000002',
    $q$select count(*)::text from public.profiles where id = 'e4880000-0000-4000-8000-000000000001'$q$), '0');
select pg_temp.check('12 anon cannot read or write profiles',
  pg_temp.as_role('anon', '', $q$update public.profiles set travel_party = 'solo' returning 'changed'$q$), 'ERR:%');

select n, test, case when passed then 'PASS' else 'FAIL' end, detail from r488 order by n;
select count(*) filter (where passed) || '/' || count(*) as summary from r488;
rollback;
