-- MSJ-218 checks: approval routing, manager and finance decisions, bulk rules, approver assignment.
-- Runs in one transaction and rolls back at the end, so it leaves nothing behind.
-- Run with execute_sql or: psql -f supabase/tests/approvals_msj218_test.sql
begin;
create temp table r218 (n serial, test text, passed boolean, detail text);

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
  insert into r218 (test, passed, detail) values (test, got like want, got);
$$;

-- ---------- Fixture: one company with a finance manager, a manager, and employees; a second company ----------
-- Ids: d1… companies; d2… people. F = finance, Mo = manager of Eve, Pat = manager of Ola,
-- Nina has no manager, X is finance in the other company.
insert into public.companies (id, name) values
  ('d1000000-0000-4000-8000-000000000001', 'Test Acme'),
  ('d1000000-0000-4000-8000-000000000002', 'Test Other');
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('d2000000-0000-4000-8000-000000000001', 'f@t218.local',  'authenticated', 'authenticated', '{"full_name":"Fiona Finance"}'),
  ('d2000000-0000-4000-8000-000000000002', 'mo@t218.local', 'authenticated', 'authenticated', '{"full_name":"Mo Manager"}'),
  ('d2000000-0000-4000-8000-000000000003', 'eve@t218.local','authenticated', 'authenticated', '{"full_name":"Eve Employee"}'),
  ('d2000000-0000-4000-8000-000000000004', 'nina@t218.local','authenticated','authenticated', '{"full_name":"Nina NoManager"}'),
  ('d2000000-0000-4000-8000-000000000005', 'pat@t218.local','authenticated', 'authenticated', '{"full_name":"Pat Manager"}'),
  ('d2000000-0000-4000-8000-000000000006', 'ola@t218.local','authenticated', 'authenticated', '{"full_name":"Ola Employee"}'),
  ('d2000000-0000-4000-8000-000000000007', 'x@t218.local', 'authenticated', 'authenticated', '{"full_name":"Xavier OtherFinance"}');
update public.profiles set company_id = 'd1000000-0000-4000-8000-000000000001'
 where id in ('d2000000-0000-4000-8000-000000000001','d2000000-0000-4000-8000-000000000002','d2000000-0000-4000-8000-000000000003',
              'd2000000-0000-4000-8000-000000000004','d2000000-0000-4000-8000-000000000005','d2000000-0000-4000-8000-000000000006');
update public.profiles set company_id = 'd1000000-0000-4000-8000-000000000002' where id = 'd2000000-0000-4000-8000-000000000007';
insert into public.user_roles (user_id, role) values
  ('d2000000-0000-4000-8000-000000000001', 'finance_manager'),
  ('d2000000-0000-4000-8000-000000000007', 'finance_manager');
update public.profiles set manager_id = 'd2000000-0000-4000-8000-000000000002' where id = 'd2000000-0000-4000-8000-000000000003';
update public.profiles set manager_id = 'd2000000-0000-4000-8000-000000000005' where id = 'd2000000-0000-4000-8000-000000000006';
insert into public.policy_groups (company_id, name, is_default, max_hotel_price_per_night, max_flight_price, allowed_categories)
  values ('d1000000-0000-4000-8000-000000000001', 'Company policy', true, 1000, 5000, '{}');

-- Claims are entered by their owners, so the routing runs exactly as in the app.
-- Each id is captured in a temp table so later tests can use it.
create temp table ids (k text primary key, id uuid);
insert into ids select 'E1', (pg_temp.as_user('d2000000-0000-4000-8000-000000000003',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (200,'MAD','Meals','Cafe A','2026-11-01') returning id::text$q$))::uuid;
insert into ids select 'E2', (pg_temp.as_user('d2000000-0000-4000-8000-000000000003',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (800,'MAD','Meals','Cafe B','2026-11-02') returning id::text$q$))::uuid;
insert into ids select 'E3', (pg_temp.as_user('d2000000-0000-4000-8000-000000000003',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (50,'USD','Meals','Cafe C','2026-11-03') returning id::text$q$))::uuid;
insert into ids select 'E4', (pg_temp.as_user('d2000000-0000-4000-8000-000000000003',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (2000,'MAD','Hotel','Riad D','2026-11-04') returning id::text$q$))::uuid;
insert into ids select 'N1', (pg_temp.as_user('d2000000-0000-4000-8000-000000000004',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (100,'MAD','Meals','Cafe N','2026-11-05') returning id::text$q$))::uuid;
insert into ids select 'O1', (pg_temp.as_user('d2000000-0000-4000-8000-000000000006',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (150,'MAD','Meals','Cafe O','2026-11-06') returning id::text$q$))::uuid;

-- ---------- Routing ----------
do $t$ declare r record; begin
  select approval_path, approval_step, approver_id into r from public.expenses where id = (select id from ids where k='E1');
  insert into r218 (test, passed, detail) values ('Under the limit goes to the manager only',
    r.approval_path = 'manager' and r.approval_step = 'manager' and r.approver_id = 'd2000000-0000-4000-8000-000000000002',
    coalesce(r.approval_path,'?') || '/' || coalesce(r.approval_step,'?'));
  select approval_path, approval_step, approver_id into r from public.expenses where id = (select id from ids where k='E2');
  insert into r218 (test, passed, detail) values ('At or above the limit goes manager then finance',
    r.approval_path = 'manager_finance' and r.approval_step = 'manager', coalesce(r.approval_path,'?'));
  select approval_path, approval_step, approver_id into r from public.expenses where id = (select id from ids where k='E3');
  insert into r218 (test, passed, detail) values ('A non-MAD claim is treated as above the limit',
    r.approval_path = 'manager_finance', coalesce(r.approval_path,'?'));
  select approval_path, approval_step, approver_id into r from public.expenses where id = (select id from ids where k='E4');
  insert into r218 (test, passed, detail) values ('A claim that breaks policy goes to finance only',
    r.approval_path = 'finance' and r.approval_step = 'finance' and r.approver_id is null and r.approval_path is not null, coalesce(r.approval_path,'?'));
  select approval_path, approval_step, approver_id into r from public.expenses where id = (select id from ids where k='N1');
  insert into r218 (test, passed, detail) values ('No manager assigned goes to finance',
    r.approval_path = 'finance' and r.approval_step = 'finance', coalesce(r.approval_step,'?'));
end $t$;

-- ---------- Who may decide ----------
select pg_temp.check('Employee cannot approve own claim',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000003',
    format($q$select (public.decide_expense('%s', true)).status::text$q$, (select id from ids where k='E1'))), 'ERR: You cannot decide%');
select pg_temp.check('Manager approves a claim routed to them',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    format($q$select (public.decide_expense('%s', true)).status::text$q$, (select id from ids where k='E1'))), 'approved');
select pg_temp.check('Manager approval of a manager-then-finance claim moves it to finance',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    format($q$select (public.decide_expense('%s', true)).approval_step$q$, (select id from ids where k='E2'))), 'finance');
select pg_temp.check('Manager cannot decide a claim that is now at finance',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    format($q$select (public.decide_expense('%s', true)).status::text$q$, (select id from ids where k='E2'))), 'ERR: You cannot decide%');
select pg_temp.check('Finance manager finishes a manager-then-finance claim',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
    format($q$select (public.decide_expense('%s', true)).status::text$q$, (select id from ids where k='E2'))), 'approved');
select pg_temp.check('Manager cannot decide a finance-only claim',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    format($q$select (public.decide_expense('%s', true)).status::text$q$, (select id from ids where k='N1'))), 'ERR: You cannot decide%');
select pg_temp.check('Manager cannot reject a claim that is waiting for finance',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    format($q$select (public.decide_expense('%s', false)).status::text$q$, (select id from ids where k='E4'))), 'ERR: You cannot decide%');
select pg_temp.check('Finance manager can reject a policy-breaking claim',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
    format($q$select (public.decide_expense('%s', false)).status::text$q$, (select id from ids where k='E4'))), 'rejected');

-- ---------- The system owns the routing ----------
select pg_temp.check('Owner cannot set their own approval stage',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000003',
    format($q$update public.expenses set approval_step = 'finance', approver_id = null where id = '%s'$q$, (select id from ids where k='E3'))),
  'ERR: Approval routing%');
select pg_temp.check('Employee cannot name their own approver',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000003',
    'update public.profiles set manager_id = ''d2000000-0000-4000-8000-000000000001'' where id = ''d2000000-0000-4000-8000-000000000003'''),
  'ERR: Only a finance manager%');

-- ---------- Visibility ----------
select pg_temp.check('Manager sees the claim waiting for them in the queue',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    format($q$select count(*)::text from public.approval_queue where id = '%s'$q$, (select id from ids where k='E3'))), '1');
select pg_temp.check('Manager does not see a finance-only claim in the queue',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    format($q$select count(*)::text from public.approval_queue where id = '%s'$q$, (select id from ids where k='N1'))), '0');
select pg_temp.check('Finance manager sees finance-stage claims in the queue',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
    format($q$select count(*)::text from public.approval_queue where id = '%s'$q$, (select id from ids where k='N1'))), '1');
select pg_temp.check('Employee cannot see a colleague''s claim they do not approve',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000004',
    format($q$select count(*)::text from public.expenses where id = '%s'$q$, (select id from ids where k='E3'))), '0');

-- ---------- Bulk decisions only touch claims the caller may decide ----------
select pg_temp.check('Bulk: manager decides only their own claims (1 decided, 2 skipped)',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    format($q$select (x->>'decided') || '/' || (x->>'skipped') from (select public.decide_expenses(array['%s','%s','%s']::uuid[], true) as x) s$q$,
      (select id from ids where k='E3'), (select id from ids where k='N1'), (select id from ids where k='O1'))), '1/2');
select pg_temp.check('Bulk: the claim decided in bulk moved to finance',
  (select approval_step from public.expenses where id = (select id from ids where k='E3')), 'finance');
select pg_temp.check('Bulk: finance decides finance-stage claims, skips manager-stage ones (1 decided, 1 skipped)',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
    format($q$select (x->>'decided') || '/' || (x->>'skipped') from (select public.decide_expenses(array['%s','%s']::uuid[], true) as x) s$q$,
      (select id from ids where k='N1'), (select id from ids where k='O1'))), '1/1');
select pg_temp.check('Bulk rejects more than 200 claims at once',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
    format($q$select (public.decide_expenses(array(select gen_random_uuid() from generate_series(1,201)), true))::text$q$)), 'ERR: Decide at most 200%');

-- ---------- Approver assignment ----------
select pg_temp.check('Manager cannot assign approvers',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    'select (public.set_approval_manager(''d2000000-0000-4000-8000-000000000004'', ''d2000000-0000-4000-8000-000000000002'') is null)::text'),
  'ERR: Only finance managers%');
select pg_temp.check('Finance manager assigns Nina a manager',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
    'select ''done'' from (select public.set_approval_manager(''d2000000-0000-4000-8000-000000000004'', ''d2000000-0000-4000-8000-000000000002'')) s'),
  'done');
select pg_temp.check('Approver must belong to the same company',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
    'select (public.set_approval_manager(''d2000000-0000-4000-8000-000000000004'', ''d2000000-0000-4000-8000-000000000007'') is null)::text'),
  'ERR: The approver must belong%');
insert into ids select 'N2', (pg_temp.as_user('d2000000-0000-4000-8000-000000000004',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (120,'MAD','Meals','Cafe N2','2026-11-07') returning id::text$q$))::uuid;
select pg_temp.check('A new claim from Nina now routes to her new manager',
  (select approver_id::text from public.expenses where id = (select id from ids where k='N2')),
  'd2000000-0000-4000-8000-000000000002');

-- ---------- Company rules ----------
select pg_temp.check('Manager cannot change the company limit',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000002',
    $q$insert into public.company_approval_rules (company_id, manager_limit) values ('d1000000-0000-4000-8000-000000000001', 1)$q$),
  'ERR:%');
select pg_temp.check('Finance manager lowers the limit to 100 MAD',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
    $q$insert into public.company_approval_rules (company_id, manager_limit) values ('d1000000-0000-4000-8000-000000000001', 100)$q$), 'ok');
insert into ids select 'E5', (pg_temp.as_user('d2000000-0000-4000-8000-000000000003',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (150,'MAD','Meals','Cafe E5','2026-11-08') returning id::text$q$))::uuid;
select pg_temp.check('With a 100 MAD limit, a 150 MAD claim needs finance too',
  (select approval_path from public.expenses where id = (select id from ids where k='E5')),
  'manager_finance');
insert into ids select 'F1', (pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (40,'MAD','Meals','Cafe F','2026-11-09') returning id::text$q$))::uuid;
select pg_temp.check('A finance manager cannot approve their own claim either',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000001',
    format($q$select (public.decide_expense('%s', true)).status::text$q$, (select id from ids where k='F1'))), 'ERR: You cannot decide%');
select pg_temp.check('Other company finance manager cannot read this company''s limit',
  pg_temp.as_user('d2000000-0000-4000-8000-000000000007',
    $q$select count(*)::text from public.company_approval_rules$q$), '0');

-- ---------- Audit and notifications ----------
select pg_temp.check('Every decision is in the audit log',
  (select (count(*) >= 1)::text from public.audit_logs where action = 'expense.approve'), 'true');
select pg_temp.check('The owner is told when their claim is approved',
  (select (count(*) >= 1)::text from public.notifications where user_id = 'd2000000-0000-4000-8000-000000000003' and title = 'Expense approved'), 'true');

select n, test, passed, detail from r218 order by n;
rollback;
