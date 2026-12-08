-- MSJ-219 checks: policy groups, group-based compliance, block list on claims and bookings, who may manage.
-- One transaction, rolled back. Run: supabase/tests/run-local.sh supabase/tests/policy_groups_msj219_test.sql
begin;
create temp table r219 (n serial, test text, passed boolean, detail text);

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
  insert into r219 (test, passed, detail) values (test, got like want, got);
$$;

-- Fixture: Acme (T = travel manager, E = employee, X = executive), Other (O = travel manager of another company).
insert into public.companies (id, name) values
  ('e1000000-0000-4000-8000-000000000001', 'Acme 219'), ('e1000000-0000-4000-8000-000000000002', 'Other 219');
insert into auth.users (id, email, aud, role) values
  ('e2000000-0000-4000-8000-000000000001', 't@t219.local', 'authenticated', 'authenticated'),
  ('e2000000-0000-4000-8000-000000000002', 'e@t219.local', 'authenticated', 'authenticated'),
  ('e2000000-0000-4000-8000-000000000003', 'x@t219.local', 'authenticated', 'authenticated'),
  ('e2000000-0000-4000-8000-000000000004', 'o@t219.local', 'authenticated', 'authenticated');
update public.profiles set company_id = 'e1000000-0000-4000-8000-000000000001'
 where id in ('e2000000-0000-4000-8000-000000000001','e2000000-0000-4000-8000-000000000002','e2000000-0000-4000-8000-000000000003');
update public.profiles set company_id = 'e1000000-0000-4000-8000-000000000002' where id = 'e2000000-0000-4000-8000-000000000004';
insert into public.user_roles (user_id, role) values
  ('e2000000-0000-4000-8000-000000000001', 'travel_manager'), ('e2000000-0000-4000-8000-000000000004', 'travel_manager');
insert into public.policy_groups (company_id, name, is_default, max_hotel_price_per_night, max_flight_price, allowed_categories)
  values ('e1000000-0000-4000-8000-000000000001', 'Company policy', true, 800, 3000, '{}');

create temp table ids (k text primary key, id uuid);

-- 1-4: who may create groups
select pg_temp.check('Employee cannot create a policy group',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000002', $q$insert into public.policy_groups (company_id, name, max_hotel_price_per_night, max_flight_price) values ('e1000000-0000-4000-8000-000000000001','Execs',2000,9000)$q$), 'ERR:%row-level security%');
insert into ids select 'G', (pg_temp.as_user('e2000000-0000-4000-8000-000000000001',
  $q$insert into public.policy_groups (company_id, name, max_hotel_price_per_night, max_flight_price) values ('e1000000-0000-4000-8000-000000000001','Executives',2000,9000) returning id::text$q$))::uuid;
select pg_temp.check('Travel manager creates the "Executives" group', (select (id is not null)::text from ids where k = 'G'), 'true');
select pg_temp.check('Travel manager of another company cannot create a group here',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000004', $q$insert into public.policy_groups (company_id, name, max_hotel_price_per_night, max_flight_price) values ('e1000000-0000-4000-8000-000000000001','Hack',1,1)$q$), 'ERR:%row-level security%');
select pg_temp.check('Other company cannot read Acme groups',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000004', $q$select count(*)::text from public.policy_groups where company_id = 'e1000000-0000-4000-8000-000000000001'$q$), '0');

-- 5-8: assigning a group
select pg_temp.check('Employee cannot put themselves in a group (direct update)',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000002', format($q$update public.profiles set policy_group_id = '%s' where id = 'e2000000-0000-4000-8000-000000000002'$q$, (select id from ids where k='G'))), 'ERR:%travel or finance manager%');
select pg_temp.check('Employee cannot use the assign function',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000002', format($q$select public.set_policy_group('e2000000-0000-4000-8000-000000000002','%s')::text$q$, (select id from ids where k='G'))), 'ERR:%Only a travel or finance manager%');
select pg_temp.check('Travel manager assigns X to Executives',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000001', format($q$select public.set_policy_group('e2000000-0000-4000-8000-000000000003','%s')::text$q$, (select id from ids where k='G'))), '');
select pg_temp.check('X is now in the group', (select (policy_group_id = (select id from ids where k='G'))::text from public.profiles where id = 'e2000000-0000-4000-8000-000000000003'), 'true');

-- 9-11: compliance follows the group
select pg_temp.check('Employee hotel claim of 1500 is out of the company policy (cap 800)',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000002', $q$insert into public.expenses (amount, category, merchant, expense_date) values (1500,'Hotel','Riad Rose','2026-11-01') returning is_compliant::text$q$), 'false');
select pg_temp.check('Executive hotel claim of 1500 is within the group cap (2000)',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000003', $q$insert into public.expenses (amount, category, merchant, expense_date) values (1500,'Hotel','Riad Rose','2026-11-01') returning is_compliant::text$q$), 'true');
select pg_temp.check('Executive hotel claim of 2500 breaks the group cap',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000003', $q$insert into public.expenses (amount, category, merchant, expense_date) values (2500,'Hotel','Riad Rose','2026-11-02') returning is_compliant::text$q$), 'false');

-- 12-16: block list
select pg_temp.check('Employee cannot add to the block list',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000002', $q$insert into public.blocked_properties (company_id, name) values ('e1000000-0000-4000-8000-000000000001','Hotel Bad')$q$), 'ERR:%row-level security%');
select pg_temp.check('Travel manager blocks "Hotel Atlas Noisy"',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000001', $q$insert into public.blocked_properties (company_id, name, reason) values ('e1000000-0000-4000-8000-000000000001','Hotel Atlas Noisy','Safety complaints') returning 'ok'$q$), 'ok');
select pg_temp.check('A claim at the blocked property is out of policy (even under the cap)',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000003', $q$insert into public.expenses (amount, category, merchant, expense_date) values (300,'Hotel','  hotel atlas   NOISY Marrakech','2026-11-03') returning is_compliant::text$q$), 'false');
select pg_temp.check('Booking the blocked property is refused with its name',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000002', $q$insert into public.bookings (type, item_name, booking_date, amount, customer_name, adult_confirmed) values ('hotel','Hotel Atlas Noisy','2026-12-20',500,'Eve',true)$q$), 'ERR:%has blocked "Hotel Atlas Noisy"%');
select pg_temp.check('Booking another hotel is accepted',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000002', $q$insert into public.bookings (type, item_name, booking_date, amount, customer_name, adult_confirmed) values ('hotel','Riad Rose','2026-12-20',500,'Eve',true) returning status::text$q$), 'pending');
select pg_temp.check('The block list does not touch another company''s bookings',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000004', $q$insert into public.bookings (type, item_name, booking_date, amount, customer_name, adult_confirmed) values ('hotel','Hotel Atlas Noisy','2026-12-20',500,'Olga',true) returning status::text$q$), 'pending');
select pg_temp.check('check_blocked_property gives the reason to the UI',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000002', $q$select public.check_blocked_property('Hotel Atlas Noisy')$q$), 'Safety complaints');
select pg_temp.check('check_blocked_property is empty for an allowed place',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000002', $q$select coalesce(public.check_blocked_property('Riad Rose'), 'none')$q$), 'none');

-- 20-21: removing a group puts the employee back on the company policy
select pg_temp.check('Deleting the group is allowed for the travel manager',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000001', format($q$delete from public.policy_groups where id = '%s'$q$, (select id from ids where k='G'))), 'ok');
select pg_temp.check('X falls back to the company policy (1500 hotel now out of policy)',
  pg_temp.as_user('e2000000-0000-4000-8000-000000000003', $q$insert into public.expenses (amount, category, merchant, expense_date) values (1500,'Hotel','Riad Rose','2026-11-05') returning is_compliant::text$q$), 'false');
select pg_temp.check('Assignment is in the audit log', (select (count(*) > 0)::text from public.audit_logs where action = 'policy_group.assign'), 'true');

select n, test, passed, detail from r219 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r219;
do $$ begin if exists (select 1 from r219 where not passed) then raise exception 'MSJ-219: % failing', (select count(*) from r219 where not passed); end if; end $$;
rollback;
