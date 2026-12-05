-- MSJ-222 checks: cost centres with ERP codes, dashboard figures equal the raw claims, RLS by company, schedules.
-- Run: supabase/tests/run-local.sh supabase/tests/cost_centres_msj222_test.sql
begin;
create temp table r222 (n serial, test text, passed boolean, detail text);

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
  insert into r222 (test, passed, detail) values (test, got like want, got);
$$;

insert into public.companies (id, name) values ('b2000000-0000-4000-8000-000000000001', 'Acme 222'), ('b2000000-0000-4000-8000-000000000002', 'Other 222');
insert into auth.users (id, email, aud, role, raw_user_meta_data) values
  ('b2100000-0000-4000-8000-000000000001', 'f@t222.local', 'authenticated', 'authenticated', '{"full_name":"Fiona"}'),
  ('b2100000-0000-4000-8000-000000000002', 'e@t222.local', 'authenticated', 'authenticated', '{"full_name":"Eve"}'),
  ('b2100000-0000-4000-8000-000000000003', 'o@t222.local', 'authenticated', 'authenticated', '{"full_name":"Olga"}');
update public.profiles set company_id = 'b2000000-0000-4000-8000-000000000001' where id in ('b2100000-0000-4000-8000-000000000001','b2100000-0000-4000-8000-000000000002');
update public.profiles set company_id = 'b2000000-0000-4000-8000-000000000002' where id = 'b2100000-0000-4000-8000-000000000003';
insert into public.user_roles (user_id, role) values ('b2100000-0000-4000-8000-000000000001', 'finance_manager'), ('b2100000-0000-4000-8000-000000000003', 'finance_manager');
create temp table ids (k text primary key, id uuid);

select pg_temp.check('Employee cannot create a cost centre',
  pg_temp.as_user('b2100000-0000-4000-8000-000000000002', $q$insert into public.cost_centres (company_id, code, name) values ('b2000000-0000-4000-8000-000000000001','6125','Travel')$q$), 'ERR:%row-level security%');
select pg_temp.check('ERP codes reject spaces and symbols',
  pg_temp.as_user('b2100000-0000-4000-8000-000000000001', $q$insert into public.cost_centres (company_id, code, name) values ('b2000000-0000-4000-8000-000000000001','61 25;drop','Travel')$q$), 'ERR:%check constraint%');
insert into ids select 'CC', (pg_temp.as_user('b2100000-0000-4000-8000-000000000001',
  $q$insert into public.cost_centres (company_id, code, name) values ('b2000000-0000-4000-8000-000000000001','6125-SALES','Sales travel') returning id::text$q$))::uuid;
insert into ids select 'PJ', (pg_temp.as_user('b2100000-0000-4000-8000-000000000001',
  $q$insert into public.cost_centres (company_id, code, name, kind) values ('b2000000-0000-4000-8000-000000000001','PRJ-042','Riad launch','project') returning id::text$q$))::uuid;
insert into ids select 'OC', (pg_temp.as_user('b2100000-0000-4000-8000-000000000003',
  $q$insert into public.cost_centres (company_id, code, name) values ('b2000000-0000-4000-8000-000000000002','6125-SALES','Their sales') returning id::text$q$))::uuid;
select pg_temp.check('Finance creates a cost centre and a project; the same code is fine in another company',
  (select count(*)::text from ids where k in ('CC','PJ','OC') and id is not null), '3');

-- Claims: E has 3 MAD claims (one rejected) and 1 EUR claim; F has 1 MAD claim
insert into ids select 'E1', (pg_temp.as_user('b2100000-0000-4000-8000-000000000002', format(
  $q$insert into public.expenses (amount, category, merchant, expense_date, cost_centre_id) values (300,'Meals','Cafe','2026-10-05','%s') returning id::text$q$, (select id from ids where k='CC'))))::uuid;
insert into ids select 'E2', (pg_temp.as_user('b2100000-0000-4000-8000-000000000002', format(
  $q$insert into public.expenses (amount, category, merchant, expense_date, cost_centre_id) values (1200,'Hotel','Riad','2026-11-03','%s') returning id::text$q$, (select id from ids where k='PJ'))))::uuid;
insert into ids select 'E3', (pg_temp.as_user('b2100000-0000-4000-8000-000000000002',
  $q$insert into public.expenses (amount, category, merchant, expense_date) values (999,'Meals','Rejected one','2026-11-04') returning id::text$q$))::uuid;
update public.expenses set status = 'rejected', approval_step = null, approver_id = null where id = (select id from ids where k='E3');
insert into ids select 'E4', (pg_temp.as_user('b2100000-0000-4000-8000-000000000002',
  $q$insert into public.expenses (amount, currency, category, merchant, expense_date) values (80,'EUR','Meals','Paris cafe','2026-11-05') returning id::text$q$))::uuid;
insert into ids select 'F1', (pg_temp.as_user('b2100000-0000-4000-8000-000000000001',
  $q$insert into public.expenses (amount, category, merchant, expense_date) values (500,'Transport','Train','2026-11-06') returning id::text$q$))::uuid;
select pg_temp.check('A claim cannot use another company''s cost centre',
  pg_temp.as_user('b2100000-0000-4000-8000-000000000002', format($q$insert into public.expenses (amount, category, merchant, expense_date, cost_centre_id) values (10,'Meals','X','2026-11-01','%s')$q$, (select id from ids where k='OC'))), 'ERR:%active cost centre of your company%');

-- Dashboard for finance: MAD only, rejected excluded, equal to the raw sums
create temp table d as select (pg_temp.as_user('b2100000-0000-4000-8000-000000000001', $q$select public.spend_dashboard()::text$q$))::jsonb j;
select pg_temp.check('Total = sum of non-rejected MAD claims (300 + 1200 + 500 = 2000)',
  (select (j->>'total')::numeric::text from d), '2000%');
select pg_temp.check('Total equals the raw table sum',
  (select ((j->>'total')::numeric = (select sum(amount) from public.expenses where company_id = 'b2000000-0000-4000-8000-000000000001' and currency = 'MAD' and status <> 'rejected'))::text from d), 'true');
select pg_temp.check('EUR is counted apart, never added to MAD', (select j->'other_currencies'->>'EUR' from d), '1');
select pg_temp.check('By cost centre shows the ERP code', (select (j->'by_cost_centre')::text from d), '%PRJ-042 · Riad launch%');
select pg_temp.check('Top spender first: Eve 1500', (select (j->'top_spenders'->0->>'key') || ' ' || ((j->'top_spenders'->0->>'total')::numeric)::text from d), 'Eve 1500%');
select pg_temp.check('By month: 2026-10 then 2026-11', (select string_agg(x->>'key', ',') from d, jsonb_array_elements(j->'by_month') x), '2026-10,2026-11');
select pg_temp.check('Date filter: November only = 1700',
  ((pg_temp.as_user('b2100000-0000-4000-8000-000000000001', $q$select public.spend_dashboard('2026-11-01','2026-11-30')::text$q$))::jsonb->>'total')::numeric::text, '1700%');
select pg_temp.check('RLS: the employee''s dashboard counts only their own claims (1500)',
  ((pg_temp.as_user('b2100000-0000-4000-8000-000000000002', $q$select public.spend_dashboard()::text$q$))::jsonb->>'total')::numeric::text, '1500%');
select pg_temp.check('RLS: the other company sees none of Acme''s spend',
  ((pg_temp.as_user('b2100000-0000-4000-8000-000000000003', $q$select public.spend_dashboard()::text$q$))::jsonb->>'claims'), '0');

-- Schedules
select pg_temp.check('Employee cannot schedule a report',
  pg_temp.as_user('b2100000-0000-4000-8000-000000000002', $q$insert into public.report_schedules (company_id, frequency, recipient_email) values ('b2000000-0000-4000-8000-000000000001','weekly','me@x.ma')$q$), 'ERR:%row-level security%');
select pg_temp.check('Finance schedules a weekly report',
  pg_temp.as_user('b2100000-0000-4000-8000-000000000001', $q$insert into public.report_schedules (company_id, frequency, recipient_email) values ('b2000000-0000-4000-8000-000000000001','weekly','finance@acme.ma') returning 'ok'$q$), 'ok');
select pg_temp.check('A bad address is refused',
  pg_temp.as_user('b2100000-0000-4000-8000-000000000001', $q$insert into public.report_schedules (company_id, frequency, recipient_email) values ('b2000000-0000-4000-8000-000000000001','monthly','not-an-email')$q$), 'ERR:%check constraint%');
select pg_temp.check('A never-sent schedule is due', (select count(*)::text from private.due_report_schedules() where company_id = 'b2000000-0000-4000-8000-000000000001'), '1');
update public.report_schedules set last_sent_at = now() - interval '3 days' where company_id = 'b2000000-0000-4000-8000-000000000001';
select pg_temp.check('Sent 3 days ago: not due yet', (select count(*)::text from private.due_report_schedules() where company_id = 'b2000000-0000-4000-8000-000000000001'), '0');
select pg_temp.check('Signed-in users cannot list due schedules',
  pg_temp.as_user('b2100000-0000-4000-8000-000000000001', $q$select count(*)::text from private.due_report_schedules()$q$), 'ERR:%permission denied%');

select n, test, passed, detail from r222 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r222;
do $$ begin if exists (select 1 from r222 where not passed) then raise exception 'MSJ-222: % failing', (select count(*) from r222 where not passed); end if; end $$;
rollback;
