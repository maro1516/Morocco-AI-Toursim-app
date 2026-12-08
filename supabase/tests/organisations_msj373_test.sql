-- MSJ-373 checks: organisations and memberships mirror companies, partners, stalls and their people; RLS.
-- One transaction, rolled back at the end. Run with supabase/tests/run-local.sh.
begin;
create temp table r373 (n serial, test text, passed boolean, detail text);
grant all on r373 to anon, authenticated;

insert into auth.users (id, email, aud, role) values
  ('e3730000-0000-4000-8000-000000000001', 'fin@t373.local', 'authenticated', 'authenticated'),
  ('e3730000-0000-4000-8000-000000000002', 'emp@t373.local', 'authenticated', 'authenticated'),
  ('e3730000-0000-4000-8000-000000000003', 'host@t373.local', 'authenticated', 'authenticated'),
  ('e3730000-0000-4000-8000-000000000004', 'out@t373.local', 'authenticated', 'authenticated');

insert into public.companies (id, name) values ('e3730000-0000-4000-8000-0000000000c1', 'Acme T373');
insert into public.partners (id, name, kind, published) values
  ('e3730000-0000-4000-8000-0000000000a1', 'Riad T373', 'riad', true),
  ('e3730000-0000-4000-8000-0000000000a2', 'Hidden agency T373', 'agency', false);
insert into public.stalls (id, name) values ('e3730000-0000-4000-8000-0000000000b1', 'Bazaar T373');
update public.profiles set company_id = 'e3730000-0000-4000-8000-0000000000c1'
 where id in ('e3730000-0000-4000-8000-000000000001', 'e3730000-0000-4000-8000-000000000002');
insert into public.user_roles (user_id, role) values ('e3730000-0000-4000-8000-000000000001', 'finance_manager') on conflict do nothing;
insert into public.partner_members (partner_id, user_id) values ('e3730000-0000-4000-8000-0000000000a1', 'e3730000-0000-4000-8000-000000000003');

-- 1-4. Mirror of the source tables
insert into r373 (test, passed, detail)
select 'company, partners and stall mirrored with their kind', count(*) = 4, string_agg(kind, ',' order by kind)
from public.organisations where id::text like 'e3730000-%';
insert into r373 (test, passed, detail)
select 'finance manager membership', exists (select 1 from public.memberships where user_id = 'e3730000-0000-4000-8000-000000000001' and role = 'finance_manager'), '';
insert into r373 (test, passed, detail)
select 'employee with no business role is an employee', exists (select 1 from public.memberships where user_id = 'e3730000-0000-4000-8000-000000000002' and role = 'employee'), '';
insert into r373 (test, passed, detail)
select 'riad member is its hotel manager', exists (select 1 from public.memberships where user_id = 'e3730000-0000-4000-8000-000000000003' and organisation_id = 'e3730000-0000-4000-8000-0000000000a1' and role = 'hotel_manager'), '';

-- 5-6. Updates and deletes follow
update public.partners set name = 'Riad T373 renamed' where id = 'e3730000-0000-4000-8000-0000000000a1';
insert into r373 (test, passed, detail)
select 'rename follows', name = 'Riad T373 renamed', name from public.organisations where id = 'e3730000-0000-4000-8000-0000000000a1';
update public.profiles set company_id = null where id = 'e3730000-0000-4000-8000-000000000002';
insert into r373 (test, passed, detail)
select 'leaving the company ends the membership', not exists (select 1 from public.memberships where user_id = 'e3730000-0000-4000-8000-000000000002'), '';

-- 7-10. RLS
create function pg_temp.count_as(who text, r text, q text) returns int language plpgsql as $$
declare n int;
begin
  if who is not null then perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', r)::text, true); end if;
  execute format('set local role %I', r);
  execute q into n;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return n;
end $$;
insert into r373 (test, passed, detail)
select 'anon sees published riad and bazaar only', n = 2, n::text
from (select pg_temp.count_as(null, 'anon', $q$select count(*) from public.organisations where id::text like 'e3730000-%'$q$) n) x;
insert into r373 (test, passed, detail)
select 'outsider cannot see the client company', n = 0, n::text
from (select pg_temp.count_as('e3730000-0000-4000-8000-000000000004', 'authenticated', $q$select count(*) from public.organisations where id = 'e3730000-0000-4000-8000-0000000000c1'$q$) n) x;
insert into r373 (test, passed, detail)
select 'member sees their company', n = 1, n::text
from (select pg_temp.count_as('e3730000-0000-4000-8000-000000000001', 'authenticated', $q$select count(*) from public.organisations where id = 'e3730000-0000-4000-8000-0000000000c1'$q$) n) x;
insert into r373 (test, passed, detail)
select 'a user sees only their own memberships', n = 1, n::text
from (select pg_temp.count_as('e3730000-0000-4000-8000-000000000001', 'authenticated', $q$select count(*) from public.memberships where user_id::text like 'e3730000-%'$q$) n) x;

-- 11. No direct writes
do $$
declare ok boolean := false;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', 'e3730000-0000-4000-8000-000000000001', 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    insert into public.organisations (id, kind, name) values (gen_random_uuid(), 'riad', 'Sneaky');
  exception when others then ok := true; end;
  reset role;
  insert into r373 (test, passed, detail) values ('users cannot write organisations directly', ok, '');
end $$;

-- 12. Deleting the source deletes the organisation and its memberships
delete from public.partners where id = 'e3730000-0000-4000-8000-0000000000a1';
insert into r373 (test, passed, detail)
select 'delete follows', not exists (select 1 from public.organisations where id = 'e3730000-0000-4000-8000-0000000000a1')
  and not exists (select 1 from public.memberships where organisation_id = 'e3730000-0000-4000-8000-0000000000a1'), '';

select test, case when passed then 'PASS' else 'FAIL' end as result, detail from r373 order by n;
rollback;
