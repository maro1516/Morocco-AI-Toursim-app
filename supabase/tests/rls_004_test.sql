-- Checks for migration 004: policy compliance in Postgres, metrics RPCs, telemetry tables.
-- Self-cleaning. Run with execute_sql or the SQL editor.
-- MSJ-291: admin is reserved to allow-listed emails; this fixture's admin is listed for the run only.
insert into private.iam_admin_allowlist (email, note) values ('ad4@test.local', 'test fixture') on conflict do nothing;
create temp table r4 (n serial, test text, passed boolean, detail text);

create function pg_temp.as_user(who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  if who = 'anon' then
    perform set_config('request.jwt.claims', '{"role":"anon"}', true); execute 'set local role anon';
  else
    perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated')::text, true);
    execute 'set local role authenticated';
  end if;
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;

create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r4 (test, passed, detail) values (test, got like want, got);
$$;

insert into auth.users (id, email, aud, role, raw_user_meta_data) values
 ('a4000000-0000-4000-8000-000000000001','e4@test.local','authenticated','authenticated','{"full_name":"Employee"}'),
 ('a4000000-0000-4000-8000-000000000002','ad4@test.local','authenticated','authenticated','{"full_name":"Admin"}');
insert into public.companies (id, name) values ('c4000000-0000-4000-8000-000000000001', 'T4 Co');
update public.profiles set company_id = 'c4000000-0000-4000-8000-000000000001' where id = 'a4000000-0000-4000-8000-000000000001';
insert into public.user_roles (user_id, role) values ('a4000000-0000-4000-8000-000000000002', 'admin') on conflict do nothing;
insert into public.policy_groups (company_id, name, is_default, max_hotel_price_per_night, max_flight_price, allowed_categories)
values ('c4000000-0000-4000-8000-000000000001', 'Company policy', true, 1000, 3000, array['Hotel','Meal','Transport']);

select pg_temp.check('Hotel over the cap is non-compliant',
  pg_temp.as_user('a4000000-0000-4000-8000-000000000001',
    $q$insert into public.expenses (amount, category, merchant, expense_date, is_compliant) values (1500,'Accommodation','T4 Riad','2026-11-30',true) returning is_compliant::text$q$),
  'false');
select pg_temp.check('Meal within policy is compliant',
  pg_temp.as_user('a4000000-0000-4000-8000-000000000001',
    $q$insert into public.expenses (amount, category, merchant, expense_date) values (200,'Meals','T4 Cafe','2026-11-30') returning is_compliant::text$q$),
  'true');
select pg_temp.check('Category outside the policy is non-compliant',
  pg_temp.as_user('a4000000-0000-4000-8000-000000000001',
    $q$insert into public.expenses (amount, category, merchant, expense_date) values (90,'Spa','T4 Spa','2026-11-30') returning is_compliant::text$q$),
  'false');
select pg_temp.check('Lowering the amount re-evaluates compliance',
  pg_temp.as_user('a4000000-0000-4000-8000-000000000001',
    $q$update public.expenses set amount = 800 where merchant = 'T4 Riad' returning is_compliant::text$q$),
  'true');
select pg_temp.check('spend_summary counts only the caller''s visible expenses',
  pg_temp.as_user('a4000000-0000-4000-8000-000000000001', $q$select expense_count || '/' || compliance_rate from public.spend_summary()$q$),
  '3/67');
select pg_temp.check('Non-admin cannot read platform metrics',
  pg_temp.as_user('a4000000-0000-4000-8000-000000000001', 'select users::text from public.platform_metrics()'), 'ERR: admins only');
select pg_temp.check('Admin reads platform metrics',
  pg_temp.as_user('a4000000-0000-4000-8000-000000000002', 'select (users > 0)::text from public.platform_metrics()'), 'true');
select pg_temp.check('AI cost stays unknown until a price is set',
  pg_temp.as_user('a4000000-0000-4000-8000-000000000002', $q$select coalesce(est_cost_usd::text, 'unset') from public.ai_cost_summary(30)$q$), 'unset');
select pg_temp.check('Anon can report a client error',
  pg_temp.as_user('anon', $q$insert into public.client_errors (message) values ('T4 test error')$q$), 'ok');
select pg_temp.check('Anon cannot read client errors',
  pg_temp.as_user('anon', $q$select count(*)::text from public.client_errors$q$), 'ERR:%');
select pg_temp.check('Unknown analytics event is rejected',
  pg_temp.as_user('anon', $q$insert into public.analytics_events (session_id, name) values ('00000000-0000-4000-8000-000000000000','spy')$q$), 'ERR:%');
select pg_temp.check('Known analytics event is accepted',
  pg_temp.as_user('anon', $q$insert into public.analytics_events (session_id, name, path) values ('00000000-0000-4000-8000-000000000000','page_view','/t4')$q$), 'ok');
select pg_temp.check('Non-admin cannot read the funnel',
  pg_temp.as_user('a4000000-0000-4000-8000-000000000001', 'select count(*)::text from public.analytics_funnel(30)'), 'ERR: admins only');
select pg_temp.check('GraphQL extension is removed',
  (select count(*)::text from pg_extension where extname = 'pg_graphql'), '0');

-- cleanup
delete from public.client_errors where message = 'T4 test error';
delete from public.analytics_events where path = '/t4';
delete from auth.users where id::text like 'a4000000-0000-4000-8000-00000000000%';
delete from public.companies where id = 'c4000000-0000-4000-8000-000000000001';
select n, test, passed, detail from r4 order by n;
delete from private.iam_admin_allowlist where email = 'ad4@test.local' and note = 'test fixture';
