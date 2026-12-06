-- MSJ-367 checks: the company policy is the default policy group; travel_policies is read-only.
-- One transaction, rolled back at the end. Run with supabase/tests/run-local.sh.
begin;
create temp table r367 (n serial, test text, passed boolean, detail text);
grant all on r367 to authenticated;

insert into auth.users (id, email, aud, role) values
  ('e3670000-0000-4000-8000-000000000001', 'tm@t367.local', 'authenticated', 'authenticated'),
  ('e3670000-0000-4000-8000-000000000002', 'emp@t367.local', 'authenticated', 'authenticated');
insert into public.companies (id, name) values ('e3670000-0000-4000-8000-0000000000c1', 'T367');
update public.profiles set company_id = 'e3670000-0000-4000-8000-0000000000c1'
 where id in ('e3670000-0000-4000-8000-000000000001', 'e3670000-0000-4000-8000-000000000002');
insert into public.user_roles (user_id, role) values ('e3670000-0000-4000-8000-000000000001', 'travel_manager') on conflict do nothing;

create function pg_temp.as_user(who text, stmt text) returns text language plpgsql as $$
declare err text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  begin execute stmt; exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, 'ok');
end $$;

-- 1. A travel manager can no longer write travel_policies (no write policy).
insert into r367 (test, passed, detail)
select 'travel_policies is read-only', r like 'ERR:%' or r = 'ok' and not exists (select 1 from public.travel_policies where company_id = 'e3670000-0000-4000-8000-0000000000c1'), r
from (select pg_temp.as_user('e3670000-0000-4000-8000-000000000001',
  $q$insert into public.travel_policies (company_id, max_hotel_price_per_night, max_flight_price) values ('e3670000-0000-4000-8000-0000000000c1', 1, 1)$q$) r) x;

-- 2. The travel manager saves the company policy as the default group.
insert into r367 (test, passed, detail)
select 'travel manager saves the company policy', r = 'ok', r
from (select pg_temp.as_user('e3670000-0000-4000-8000-000000000001',
  $q$insert into public.policy_groups (company_id, name, is_default, max_hotel_price_per_night, max_flight_price, allowed_categories)
     values ('e3670000-0000-4000-8000-0000000000c1', 'Company policy', true, 800, 3000, '{}')$q$) r) x;

-- 3. Only one default per company.
insert into r367 (test, passed, detail)
select 'one default group per company', r like 'ERR:%', r
from (select pg_temp.as_user('e3670000-0000-4000-8000-000000000001',
  $q$insert into public.policy_groups (company_id, name, is_default, max_hotel_price_per_night, max_flight_price)
     values ('e3670000-0000-4000-8000-0000000000c1', 'Second', true, 1, 1)$q$) r) x;

-- 4-5. An employee with no group is checked against the default group.
insert into public.expenses (id, user_id, company_id, amount, category, merchant, expense_date) values
  ('e3670000-0000-4000-8000-0000000000e1', 'e3670000-0000-4000-8000-000000000002', 'e3670000-0000-4000-8000-0000000000c1', 1500, 'Hotel', 'Riad A', current_date),
  ('e3670000-0000-4000-8000-0000000000e2', 'e3670000-0000-4000-8000-000000000002', 'e3670000-0000-4000-8000-0000000000c1', 500,  'Hotel', 'Riad B', current_date);
insert into r367 (test, passed, detail)
select 'hotel 1500 over the default cap 800 is out of policy', not is_compliant, is_compliant::text from public.expenses where id = 'e3670000-0000-4000-8000-0000000000e1';
insert into r367 (test, passed, detail)
select 'hotel 500 under the default cap is in policy', is_compliant, is_compliant::text from public.expenses where id = 'e3670000-0000-4000-8000-0000000000e2';

select test, case when passed then 'PASS' else 'FAIL' end as result, detail from r367 order by n;
rollback;
