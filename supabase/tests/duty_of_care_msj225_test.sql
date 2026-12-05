-- MSJ-225 checks: trip-based traveller list, managers only, same company only, opt-out, no location columns.
-- Run: supabase/tests/run-local.sh supabase/tests/duty_of_care_msj225_test.sql
begin;
create temp table r225 (n serial, test text, passed boolean, detail text);

create function pg_temp.as_user(who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r225 (test, passed, detail) values (test, got like want, got);
$$;

insert into public.companies (id, name) values ('d5000000-0000-4000-8000-000000000001', 'Acme 225'), ('d5000000-0000-4000-8000-000000000002', 'Other 225');
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('d5100000-0000-4000-8000-000000000001', 't@t225.local', 'authenticated', 'authenticated', '{"full_name":"Tara Travel"}'),
  ('d5100000-0000-4000-8000-000000000002', 'e@t225.local', 'authenticated', 'authenticated', '{"full_name":"Eve"}'),
  ('d5100000-0000-4000-8000-000000000003', 'x@t225.local', 'authenticated', 'authenticated', '{"full_name":"Xena"}'),
  ('d5100000-0000-4000-8000-000000000004', 'o@t225.local', 'authenticated', 'authenticated', '{"full_name":"Olga"}');
update public.profiles set company_id = 'd5000000-0000-4000-8000-000000000001' where id in ('d5100000-0000-4000-8000-000000000001','d5100000-0000-4000-8000-000000000002','d5100000-0000-4000-8000-000000000003');
update public.profiles set company_id = 'd5000000-0000-4000-8000-000000000002' where id = 'd5100000-0000-4000-8000-000000000004';
insert into public.user_roles (user_id, role) values ('d5100000-0000-4000-8000-000000000001', 'travel_manager'), ('d5100000-0000-4000-8000-000000000004', 'travel_manager');

select pg_temp.as_user('d5100000-0000-4000-8000-000000000002', $q$insert into public.business_trips (city, start_date, end_date) values ('Casablanca', '2026-12-08', '2026-12-10')$q$);
select pg_temp.as_user('d5100000-0000-4000-8000-000000000003', $q$insert into public.business_trips (city, start_date, end_date) values ('Fes', '2026-12-09', '2026-12-09')$q$);
select pg_temp.as_user('d5100000-0000-4000-8000-000000000003', $q$insert into public.business_trips (city, start_date, end_date) values ('Agadir', '2027-02-01', '2027-02-03')$q$);
select pg_temp.as_user('d5100000-0000-4000-8000-000000000004', $q$insert into public.business_trips (city, start_date, end_date) values ('Rabat', '2026-12-09', '2026-12-09')$q$);

select pg_temp.check('No location column: trips hold a city and dates only',
  (select count(*)::text from information_schema.columns where table_schema = 'public' and table_name = 'business_trips' and column_name ~* '(lat|lng|lon|gps|location|coord)'), '0');
select pg_temp.check('Travel manager sees the 2 Acme trips in the week of 7 Dec',
  pg_temp.as_user('d5100000-0000-4000-8000-000000000001', $q$select string_agg(traveller || '@' || city, ',' order by start_date) from public.company_travellers('2026-12-07','2026-12-13')$q$), 'Eve@Casablanca,Xena@Fes');
select pg_temp.check('Trips outside the period are not shown',
  pg_temp.as_user('d5100000-0000-4000-8000-000000000001', $q$select count(*)::text from public.company_travellers('2026-12-07','2026-12-13') where city = 'Agadir'$q$), '0');
select pg_temp.check('Employees cannot see who is travelling',
  pg_temp.as_user('d5100000-0000-4000-8000-000000000002', $q$select count(*)::text from public.company_travellers('2026-12-07','2026-12-13')$q$), 'ERR:%Only travel or finance managers%');
select pg_temp.check('Another company''s manager sees only their own company',
  pg_temp.as_user('d5100000-0000-4000-8000-000000000004', $q$select string_agg(city, ',') from public.company_travellers('2026-12-07','2026-12-13')$q$), 'Rabat');
select pg_temp.check('Employees cannot read colleagues'' trips directly (RLS)',
  pg_temp.as_user('d5100000-0000-4000-8000-000000000002', $q$select count(*)::text from public.business_trips where user_id <> 'd5100000-0000-4000-8000-000000000002'$q$), '0');
select pg_temp.check('A period over a year is refused',
  pg_temp.as_user('d5100000-0000-4000-8000-000000000001', $q$select count(*)::text from public.company_travellers('2026-01-01','2027-06-01')$q$), 'ERR:%at most one year%');
select pg_temp.check('Xena opts out', coalesce(nullif(pg_temp.as_user('d5100000-0000-4000-8000-000000000003', $q$select public.set_duty_of_care_opt_out(true)::text$q$), ''), 'ok'), 'ok');
select pg_temp.check('Opted-out travellers are no longer shown',
  pg_temp.as_user('d5100000-0000-4000-8000-000000000001', $q$select string_agg(traveller, ',') from public.company_travellers('2026-12-07','2026-12-13')$q$), 'Eve');
select pg_temp.check('The opt-out only changes the caller''s own profile',
  (select string_agg(email || '=' || duty_of_care_opt_out::text, ',' order by email) from public.profiles where email like '%@t225.local'), 'e@t225.local=false,o@t225.local=false,t@t225.local=false,x@t225.local=true');

select n, test, passed, detail from r225 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r225;
do $$ begin if exists (select 1 from r225 where not passed) then raise exception 'MSJ-225: % failing', (select count(*) from r225 where not passed); end if; end $$;
rollback;
