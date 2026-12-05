-- MSJ-291/292 checks: IAM map, sole admin, admin-only permissions, internal documents.
begin;
create temp table r91 (n serial, test text, passed boolean, detail text);
grant all on r91 to anon, authenticated;
create function pg_temp.as_role(r text, who text, stmt text) returns text language plpgsql as $$
declare err text; res text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', who, 'role', r)::text, true);
  execute format('set local role %I', r);
  begin
    if stmt ~* '^\s*select|returning' then execute stmt into res; else execute stmt; end if;
  exception when others then err := 'ERR: ' || sqlerrm; end;
  execute 'reset role'; perform set_config('request.jwt.claims', '', true);
  return coalesce(err, res, 'ok');
end $$;
create function pg_temp.check(test text, got text, want text) returns void language sql as $$
  insert into r91 (test, passed, detail) values (test, coalesce(got, '<null>') like want, coalesce(got, '<null>'));
$$;
-- The owner account (m.chaabani@enim.ac.ma) exists, as in production; run-local.sh creates it locally.
-- Its sign-up trigger, or migration 030 for an existing account, gave it admin + super_admin.
insert into auth.users (id, email, aud, role) values
  ('a9100000-0000-4000-8000-000000000002', 'traveller@t91.local', 'authenticated', 'authenticated');
select id::text as owner_id from auth.users where email = 'm.chaabani@enim.ac.ma' \gset
\set owner '''':owner_id''''
\set user '''a9100000-0000-4000-8000-000000000002'''

select pg_temp.check('1 owner holds admin and super_admin',
  (select string_agg(role::text, ',' order by role::text) from public.user_roles where user_id = :owner), '%admin%super_admin%');
select pg_temp.check('2 owner has business_plan.read and view_as.use',
  pg_temp.as_role('authenticated', :owner, 'select array_to_string(public.my_permissions(), '','')'), '%business_plan.read%view_as.use%');
select pg_temp.check('3 traveller has no permission',
  pg_temp.as_role('authenticated', :user, 'select array_to_string(public.my_permissions(), '','')'), '');
select pg_temp.check('4 anon cannot call my_permissions',
  pg_temp.as_role('anon', '', 'select array_to_string(public.my_permissions(), '','')'), 'ERR:%');
select pg_temp.check('5 owner cannot make the traveller admin (not allow-listed)',
  pg_temp.as_role('authenticated', :owner, format('insert into public.user_roles (user_id, role) values (%L, ''admin'') returning role::text', :user)), 'ERR:%reserved%');
do $$ begin
  insert into public.user_roles (user_id, role) values ('a9100000-0000-4000-8000-000000000002', 'super_admin');
  insert into r91 (test, passed, detail) values ('7 superuser insert of super_admin blocked', false, 'inserted');
exception when others then insert into r91 (test, passed, detail) values ('7 superuser insert of super_admin blocked', true, sqlerrm); end $$;
select pg_temp.check('8 admin-only permission cannot go to a non-admin role',
  pg_temp.as_role('authenticated', :owner, 'insert into public.iam_role_permissions (role, permission) values (''employee'', ''business_plan.read'') returning role::text'), 'ERR:%admin-only%');
select pg_temp.check('9 traveller cannot read the IAM map',
  pg_temp.as_role('authenticated', :user, 'select count(*)::text from public.iam_role_permissions'), '0');
select pg_temp.check('10 traveller cannot change the IAM map',
  pg_temp.as_role('authenticated', :user, 'delete from public.iam_role_permissions where role = ''admin'' returning permission'), 'ok');
select pg_temp.check('10b admin map unchanged after traveller delete',
  (select (count(*) = (select count(*) from public.iam_permissions))::text from public.iam_role_permissions where role = 'admin'), 'true');
select pg_temp.check('11 admin keeps iam.manage (cannot lock out)',
  pg_temp.as_role('authenticated', :owner, 'delete from public.iam_role_permissions where role = ''admin'' and permission = ''iam.manage'' returning permission'), 'ok');
select pg_temp.check('11b iam.manage still mapped to admin',
  (select count(*)::text from public.iam_role_permissions where role = 'admin' and permission = 'iam.manage'), '1');
select pg_temp.check('12 owner reads the business plan',
  pg_temp.as_role('authenticated', :owner, 'select title from public.internal_documents where slug = ''business-plan'''), 'Business plan%');
select pg_temp.check('13 traveller cannot read the business plan',
  pg_temp.as_role('authenticated', :user, 'select count(*)::text from public.internal_documents'), '0');
select pg_temp.check('14 anon cannot read the business plan',
  pg_temp.as_role('anon', '', 'select count(*)::text from public.internal_documents'), 'ERR:%');
select pg_temp.check('15 traveller cannot edit the business plan',
  pg_temp.as_role('authenticated', :user, 'update public.internal_documents set title = ''hacked'' returning slug'), 'ok');
select pg_temp.check('15b business plan title unchanged',
  (select title from public.internal_documents where slug = 'business-plan'), 'Business plan%');
select pg_temp.check('16 owner lists admins: only himself',
  pg_temp.as_role('authenticated', :owner, 'select string_agg(email, '','') from public.iam_admins()'), 'm.chaabani@enim.ac.ma');
-- an allow-listed email signing up in a fresh environment (e.g. preprod) is made admin by the trigger
insert into private.iam_admin_allowlist (email, note) values ('second@t91.local', 'test fixture');
insert into auth.users (id, email, aud, role) values ('a9100000-0000-4000-8000-000000000003', 'Second@t91.local', 'authenticated', 'authenticated');
select pg_temp.check('16b allow-listed sign-up (any letter case) gets admin',
  (select string_agg(role::text, ',' order by role::text) from public.user_roles where user_id = 'a9100000-0000-4000-8000-000000000003'), '%admin%super_admin%');
select pg_temp.check('17 traveller sees no admin list',
  pg_temp.as_role('authenticated', :user, 'select count(*)::text from public.iam_admins()'), '0');

select n, test, passed, case when passed then '' else detail end as detail from r91 order by n;
select count(*) filter (where passed) || '/' || count(*) as result from r91;
rollback;
