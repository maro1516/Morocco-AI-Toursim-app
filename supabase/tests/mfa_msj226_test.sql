-- MSJ-226 checks: admin and finance rights need a second factor once enforcement is on; safe switch; others unchanged.
-- Run: supabase/tests/run-local.sh supabase/tests/mfa_msj226_test.sql
begin;
create temp table r226 (n serial, test text, passed boolean, detail text);

-- as_user with an assurance level (aal1 = password only, aal2 = with a second factor)
create function pg_temp.as_user(who text, aal text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', 'authenticated', 'aal', aal)::text, true);
  execute 'set local role authenticated';
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r226 (test, passed, detail) values (test, got like want, got);
$$;

insert into public.companies (id, name) values ('e6000000-0000-4000-8000-000000000001', 'Acme 226');
insert into auth.users (id, email, aud, role) values
  ('e6100000-0000-4000-8000-000000000002', 'f@t226.local', 'authenticated', 'authenticated'),
  ('e6100000-0000-4000-8000-000000000003', 'e@t226.local', 'authenticated', 'authenticated');
update public.profiles set company_id = 'e6000000-0000-4000-8000-000000000001' where id in ('e6100000-0000-4000-8000-000000000002','e6100000-0000-4000-8000-000000000003');
-- The admin is the platform owner (the only allow-listed admin; run-local.sh creates him).
insert into public.user_roles (user_id, role) values ('e6100000-0000-4000-8000-000000000002', 'finance_manager')
  on conflict do nothing;
insert into public.company_approval_rules (company_id, manager_limit) values ('e6000000-0000-4000-8000-000000000001', 500);

-- Enforcement off (default): nothing changes
select pg_temp.check('Enforcement starts off', (select enabled::text from private.security_settings where key = 'mfa_required_for_privileged'), 'false');
select pg_temp.check('Off: an admin with a password-only session is still admin',
  pg_temp.as_user('00000000-0000-4000-8000-0000000000aa', 'aal1', $q$select private.is_admin()::text$q$), 'true');
select pg_temp.check('Off: finance with a password-only session can change the approval limit',
  pg_temp.as_user('e6100000-0000-4000-8000-000000000002', 'aal1', $q$update public.company_approval_rules set manager_limit = 600 returning 'ok'$q$), 'ok');

-- The switch
select pg_temp.check('An employee cannot switch it on',
  pg_temp.as_user('e6100000-0000-4000-8000-000000000003', 'aal2', $q$select public.set_mfa_enforcement(true)::text$q$), 'ERR:%Only an administrator%');
select pg_temp.check('An admin without a second factor cannot switch it on (no self lock-out)',
  pg_temp.as_user('00000000-0000-4000-8000-0000000000aa', 'aal1', $q$select public.set_mfa_enforcement(true)::text$q$), 'ERR:%second factor first%');
select pg_temp.check('An admin with a second factor switches it on',
  coalesce(nullif(pg_temp.as_user('00000000-0000-4000-8000-0000000000aa', 'aal2', $q$select public.set_mfa_enforcement(true)::text$q$), ''), 'ok'), 'ok');
select pg_temp.check('The change is audited', (select count(*)::text from public.audit_logs where action = 'security.mfa_enforcement' and details = 'on'), '1');

-- Enforcement on
select pg_temp.check('On: admin with a password-only session is NOT admin',
  pg_temp.as_user('00000000-0000-4000-8000-0000000000aa', 'aal1', $q$select private.is_admin()::text$q$), 'false');
select pg_temp.check('On: admin console data (all users'' roles) is unreachable without the second factor',
  pg_temp.as_user('00000000-0000-4000-8000-0000000000aa', 'aal1', $q$select count(*)::text from public.user_roles where user_id <> '00000000-0000-4000-8000-0000000000aa'$q$), '0');
select pg_temp.check('On: admin with the second factor is admin again',
  pg_temp.as_user('00000000-0000-4000-8000-0000000000aa', 'aal2', $q$select private.is_admin()::text$q$), 'true');
select pg_temp.check('On: a token without an aal claim counts as password-only',
  pg_temp.as_user('00000000-0000-4000-8000-0000000000aa', null, $q$select private.is_admin()::text$q$), 'false');
select pg_temp.check('On: finance with a password-only session cannot change the approval limit',
  pg_temp.as_user('e6100000-0000-4000-8000-000000000002', 'aal1', $q$update public.company_approval_rules set manager_limit = 700 returning 'changed'$q$), 'ok');
select pg_temp.check('… the limit is unchanged', (select manager_limit::int::text from public.company_approval_rules where company_id = 'e6000000-0000-4000-8000-000000000001'), '600');
select pg_temp.check('On: finance with the second factor can',
  pg_temp.as_user('e6100000-0000-4000-8000-000000000002', 'aal2', $q$update public.company_approval_rules set manager_limit = 700 returning 'ok'$q$), 'ok');
select pg_temp.check('On: ordinary employees are not affected (they can still add a claim)',
  pg_temp.as_user('e6100000-0000-4000-8000-000000000003', 'aal1', $q$insert into public.expenses (amount, category, merchant, expense_date) values (50,'Meals','Cafe','2026-11-01') returning status::text$q$), 'pending');
select pg_temp.check('mfa_status tells the finance manager what is needed',
  pg_temp.as_user('e6100000-0000-4000-8000-000000000002', 'aal1', $q$select public.mfa_status()::text$q$), '%"aal2": false%"required": true%"privileged": true%');
select pg_temp.check('Background jobs (no signed-in user) are not gated', (select private.privileged_mfa_ok()::text), 'true');
select pg_temp.check('Users cannot read or edit the setting directly',
  pg_temp.as_user('00000000-0000-4000-8000-0000000000aa', 'aal2', $q$update private.security_settings set enabled = false$q$), 'ERR:%permission denied%');

select n, test, passed, detail from r226 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r226;
do $$ begin if exists (select 1 from r226 where not passed) then raise exception 'MSJ-226: % failing', (select count(*) from r226 where not passed); end if; end $$;
rollback;
