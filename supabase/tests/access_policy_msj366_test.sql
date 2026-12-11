-- MSJ-366: the SQL generated from iac/access/policy.json rebuilds the IAM config on demand.
-- 1. After all migrations the database matches the policy (drift.sql returns no row).
-- 2. Drift is detected: a lost grant, an extra grant, a changed description, an unknown permission.
-- 3. apply.sql repairs it; running it a second time changes nothing.
-- Run: supabase/tests/run-local.sh supabase/tests/access_policy_msj366_test.sql
\set ON_ERROR_STOP 1
create temp table _drift (kind text, subject text, detail text);
-- drift.sql is a single read-only SELECT: load its text and run it into _drift (run-local.sh runs from the repo root).
\set drift_sql `cat iac/access/generated/drift.sql`
select set_config('msj366.drift', :'drift_sql', false) \g /dev/null
create function pg_temp.load_drift() returns void language plpgsql as $f$
begin
  truncate _drift;
  execute 'insert into _drift ' || rtrim(btrim(current_setting('msj366.drift'), E' \n'), ';');
end $f$;

-- 1
select pg_temp.load_drift();
do $$ begin
  if exists (select 1 from _drift) then
    raise exception 'FAIL 1: fresh database drifts from policy: %', (select string_agg(kind || ':' || subject || ':' || coalesce(detail, ''), ', ') from _drift);
  end if;
  raise notice 'ok 1 - fresh database matches the policy';
end $$;

-- 2: drift on purpose
delete from public.iam_role_permissions where role = 'admin' and permission = 'admin.audit';
update public.iam_permissions set description = 'tampered' where key = 'iam.read';
insert into public.iam_permissions (key, description, category, admin_only) values ('tmp.extra', 'not in policy', 'app', false);
insert into public.iam_role_permissions (role, permission, granted_by) values ('user', 'tmp.extra', null);
insert into public.iam_role_permissions (role, permission, granted_by) values ('super_admin', 'tmp.extra', null);

select pg_temp.load_drift();
do $$ begin
  if not exists (select 1 from _drift where kind = 'missing_grant' and subject = 'admin' and detail = 'admin.audit') then raise exception 'FAIL 2a: lost grant not reported'; end if;
  if not exists (select 1 from _drift where kind = 'permission_changed' and subject = 'iam.read' and detail = 'description') then raise exception 'FAIL 2b: changed description not reported'; end if;
  if not exists (select 1 from _drift where kind = 'extra_permission' and subject = 'tmp.extra') then raise exception 'FAIL 2c: extra permission not reported'; end if;
  if (select count(*) from _drift where kind = 'extra_grant' and detail = 'tmp.extra') <> 2 then raise exception 'FAIL 2d: extra grants not reported'; end if;
  raise notice 'ok 2 - drift reported (% rows)', (select count(*) from _drift);
end $$;

-- 3: repair, twice
\ir ../../iac/access/generated/apply.sql
\ir ../../iac/access/generated/apply.sql
select pg_temp.load_drift();
do $$ begin
  if exists (select 1 from _drift where kind <> 'extra_permission') then
    raise exception 'FAIL 3a: drift left after apply: %', (select string_agg(kind || ':' || subject, ', ') from _drift);
  end if;
  if exists (select 1 from public.iam_role_permissions where permission = 'tmp.extra') then raise exception 'FAIL 3b: unknown permission still granted'; end if;
  if not exists (select 1 from public.iam_role_permissions where role = 'admin' and permission = 'iam.manage') then raise exception 'FAIL 3c: admin lost iam.manage'; end if;
  raise notice 'ok 3 - apply.sql repaired the drift and is idempotent (unknown permission kept, granted to nobody)';
end $$;

-- 4: the admin allow-list and role holders are untouched
do $$ begin
  if not exists (select 1 from public.user_roles where user_id = '00000000-0000-4000-8000-0000000000aa' and role = 'super_admin') then
    raise exception 'FAIL 4: owner lost super_admin';
  end if;
  raise notice 'ok 4 - role holders untouched';
end $$;

-- Leave the database as the migrations made it, for the next test file of the same run.
delete from public.iam_permissions where key = 'tmp.extra';
select pg_temp.load_drift();
do $$ begin
  if exists (select 1 from _drift) then raise exception 'FAIL 5: drift left at the end'; end if;
  raise notice 'ok 5 - database back to the policy';
end $$;
