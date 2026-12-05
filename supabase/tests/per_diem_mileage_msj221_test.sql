-- MSJ-221 checks: company rates with their source, per diem from a trip, mileage, nothing typed by hand. Rolled back.
-- Run: supabase/tests/run-local.sh supabase/tests/per_diem_mileage_msj221_test.sql
begin;
create temp table r221 (n serial, test text, passed boolean, detail text);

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
  insert into r221 (test, passed, detail) values (test, got like want, got);
$$;

insert into public.companies (id, name) values ('a7000000-0000-4000-8000-000000000001', 'Acme 221'), ('a7000000-0000-4000-8000-000000000002', 'Other 221');
insert into auth.users (id, email, aud, role) values
  ('a7100000-0000-4000-8000-000000000001', 'f@t221.local', 'authenticated', 'authenticated'),
  ('a7100000-0000-4000-8000-000000000002', 'e@t221.local', 'authenticated', 'authenticated'),
  ('a7100000-0000-4000-8000-000000000003', 'o@t221.local', 'authenticated', 'authenticated');
update public.profiles set company_id = 'a7000000-0000-4000-8000-000000000001' where id in ('a7100000-0000-4000-8000-000000000001','a7100000-0000-4000-8000-000000000002');
update public.profiles set company_id = 'a7000000-0000-4000-8000-000000000002' where id = 'a7100000-0000-4000-8000-000000000003';
insert into public.user_roles (user_id, role) values ('a7100000-0000-4000-8000-000000000001', 'finance_manager');
create temp table ids (k text primary key, id uuid);

-- 1-2: day counting
select pg_temp.check('A same-day trip counts 1 day', public.per_diem_days('2026-11-10','2026-11-10')::text, '1');
select pg_temp.check('10 Nov to 12 Nov counts 3 days', public.per_diem_days('2026-11-10','2026-11-12')::text, '3');

-- 3-6: rates
select pg_temp.check('Employee cannot set a per diem rate',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', $q$insert into public.per_diem_rates (company_id, country, daily_rate, source) values ('a7000000-0000-4000-8000-000000000001','Morocco',300,'Me')$q$), 'ERR:%row-level security%');
select pg_temp.check('A rate needs its source',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000001', $q$insert into public.per_diem_rates (company_id, country, daily_rate, source) values ('a7000000-0000-4000-8000-000000000001','Morocco',300,'')$q$), 'ERR:%check constraint%');
select pg_temp.check('Finance sets Morocco 300 MAD/day and Casablanca 450 MAD/day, with sources',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000001', $q$insert into public.per_diem_rates (company_id, country, city, daily_rate, source) values
     ('a7000000-0000-4000-8000-000000000001','Morocco',null,300,'Acme travel policy 2026, section 4'),
     ('a7000000-0000-4000-8000-000000000001','Morocco','Casablanca',450,'Acme travel policy 2026, section 4') returning 'ok'$q$), 'ok');
select pg_temp.check('Other company cannot read these rates',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000003', $q$select count(*)::text from public.per_diem_rates where company_id = 'a7000000-0000-4000-8000-000000000001'$q$), '0');

-- 7-12: per diem
insert into ids select 'T1', (pg_temp.as_user('a7100000-0000-4000-8000-000000000002',
  $q$insert into public.business_trips (city, start_date, end_date, purpose) values ('Casablanca','2026-11-10','2026-11-12','Client visit') returning id::text$q$))::uuid;
insert into ids select 'T2', (pg_temp.as_user('a7100000-0000-4000-8000-000000000002',
  $q$insert into public.business_trips (city, start_date, end_date) values ('Fes','2026-11-20','2026-11-21') returning id::text$q$))::uuid;
insert into ids select 'TX', (pg_temp.as_user('a7100000-0000-4000-8000-000000000002',
  $q$insert into public.business_trips (country, city, start_date, end_date) values ('Spain','Madrid','2026-11-25','2026-11-26') returning id::text$q$))::uuid;
select pg_temp.check('A trip cannot end before it starts',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', $q$insert into public.business_trips (city, start_date, end_date) values ('Rabat','2026-11-10','2026-11-09')$q$), 'ERR:%check constraint%');
insert into ids select 'P1', (pg_temp.as_user('a7100000-0000-4000-8000-000000000002', format($q$select public.claim_per_diem('%s')::text$q$, (select id from ids where k='T1'))))::uuid;
select pg_temp.check('Casablanca, 3 days × 450 = 1350 MAD (city rate wins)',
  (select amount::text || ' ' || currency || ' ' || kind from public.expenses where id = (select id from ids where k='P1')), '1350.00 MAD per_diem');
insert into ids select 'P2', (pg_temp.as_user('a7100000-0000-4000-8000-000000000002', format($q$select public.claim_per_diem('%s')::text$q$, (select id from ids where k='T2'))))::uuid;
select pg_temp.check('Fes has no city rate: 2 days × the country rate 300 = 600',
  (select amount::text from public.expenses where id = (select id from ids where k='P2')), '600.00');
select pg_temp.check('Claiming the same trip twice is refused',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', format($q$select public.claim_per_diem('%s')::text$q$, (select id from ids where k='T1'))), 'ERR:%already claimed%');
select pg_temp.check('No rate for Spain: a clear message, nothing invented',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', format($q$select public.claim_per_diem('%s')::text$q$, (select id from ids where k='TX'))), 'ERR:%no per diem rate for Madrid (Spain)%');
select pg_temp.check('Nobody else can claim my trip',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000001', format($q$select public.claim_per_diem('%s')::text$q$, (select id from ids where k='T2'))), 'ERR:%Not your trip%');
select pg_temp.check('A claimed trip''s dates cannot change',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', format($q$update public.business_trips set end_date = '2026-11-30' where id = '%s'$q$, (select id from ids where k='T1'))), 'ERR:%already claimed%');

-- 14-16: no typing amounts by hand
select pg_temp.check('A per diem cannot be inserted directly with any amount',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', $q$insert into public.expenses (amount, category, merchant, expense_date, kind) values (99999,'Per diem','Me','2026-11-10','per_diem')$q$), 'ERR:%calculated from your company%');
select pg_temp.check('A per diem amount cannot be edited afterwards',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', format($q$update public.expenses set amount = 5000 where id = '%s'$q$, (select id from ids where k='P1'))), 'ERR:%cannot be edited%');
select pg_temp.check('Ordinary claims still work as before',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', $q$insert into public.expenses (amount, category, merchant, expense_date) values (80,'Meals','Cafe','2026-11-10') returning kind$q$), 'standard');

-- 17-22: mileage
select pg_temp.check('Mileage without a company rate: a clear message',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', $q$select public.claim_mileage(120, 'Rabat', 'Casablanca', '2026-11-10')::text$q$), 'ERR:%no mileage rate yet%');
select pg_temp.check('A mileage rate needs its source',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000001', $q$insert into public.company_expense_rates (company_id, mileage_rate) values ('a7000000-0000-4000-8000-000000000001', 2.5)$q$), 'ERR:%check constraint%');
select pg_temp.check('Finance sets 2.5 MAD/km with its source',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000001', $q$insert into public.company_expense_rates (company_id, mileage_rate, mileage_source) values ('a7000000-0000-4000-8000-000000000001', 2.5, 'Acme travel policy 2026, section 5') returning 'ok'$q$), 'ok');
insert into ids select 'M1', (pg_temp.as_user('a7100000-0000-4000-8000-000000000002', $q$select public.claim_mileage(87.36, 'Rabat', 'Casablanca', '2026-11-10')::text$q$))::uuid;
select pg_temp.check('87.4 km × 2.5 = 218.50 MAD (distance rounded to 0.1 km)',
  (select amount::text || ' ' || distance_km::text || ' ' || merchant from public.expenses where id = (select id from ids where k='M1')), '218.50 87.4 Mileage: Rabat → Casablanca, 87.4 km');
select pg_temp.check('Future journeys are refused',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', $q$select public.claim_mileage(10, 'A', 'B', current_date + 1)::text$q$), 'ERR:%cannot be in the future%');
select pg_temp.check('Absurd distances are refused',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000002', $q$select public.claim_mileage(9000, 'A', 'B', '2026-11-10')::text$q$), 'ERR:%between 0 and 5000%');
select pg_temp.check('Finance (travel managers too) can see the company''s trips; the other company cannot',
  pg_temp.as_user('a7100000-0000-4000-8000-000000000001', $q$select count(*)::text from public.business_trips$q$) || '/' ||
  pg_temp.as_user('a7100000-0000-4000-8000-000000000003', $q$select count(*)::text from public.business_trips$q$), '3/0');
select pg_temp.check('Per diem claims go through the normal approval routing',
  (select status::text || '/' || approval_path from public.expenses where id = (select id from ids where k='P1')), 'pending/%');

select n, test, passed, detail from r221 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r221;
do $$ begin if exists (select 1 from r221 where not passed) then raise exception 'MSJ-221: % failing', (select count(*) from r221 where not passed); end if; end $$;
rollback;
